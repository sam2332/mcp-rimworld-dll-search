import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { DecompileOptions, DllFunctionInfo } from '../types';

export async function decompileAssembly(options: DecompileOptions): Promise<string> {
  const { rimworldPath, outputDir } = options;
  const dllPath = path.join(rimworldPath, 'RimWorldWin64_Data', 'Managed', 'Assembly-CSharp.dll');
  
  if (!fs.existsSync(dllPath)) {
    throw new Error(`Assembly-CSharp.dll not found at path: ${dllPath}`);
  }

  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Check if ilspycmd is installed
  try {
    const checkIlSpyCmd = spawn('where', ['ilspycmd']);
    let found = false;
    
    checkIlSpyCmd.stdout.on('data', (data) => {
      found = true;
    });

    await new Promise<void>((resolve) => {
      checkIlSpyCmd.on('close', (code) => {
        if (!found) {
          console.log('ILSpy CLI not found. Attempting to install it...');
          const installProcess = spawn('dotnet', ['tool', 'install', '-g', 'ilspycmd']);
          
          installProcess.stdout.pipe(process.stdout);
          installProcess.stderr.pipe(process.stderr);
          
          installProcess.on('close', (installCode) => {
            if (installCode !== 0) {
              throw new Error(`Failed to install ilspycmd. Please install manually: dotnet tool install -g ilspycmd`);
            }
            resolve();
          });
        } else {
          resolve();
        }
      });
    });

    console.log(`Decompiling ${dllPath} to ${outputDir}...`);
    
    // Run ILSpy CLI to decompile the assembly
    const ilspyProcess = spawn('ilspycmd', [
      dllPath,
      '-o', outputDir,
      '-p', // Create project
      '--no-dead-code',
      '--no-dead-stores'
    ]);

    ilspyProcess.stdout.pipe(process.stdout);
    ilspyProcess.stderr.pipe(process.stderr);

    return new Promise((resolve, reject) => {
      ilspyProcess.on('close', (code) => {
        if (code === 0) {
          console.log('Decompilation completed successfully.');
          resolve(outputDir);
        } else {
          reject(new Error(`Decompilation failed with code ${code}`));
        }
      });
    });
  } catch (error) {
    console.error('Error during decompilation:', error);
    throw error;
  }
}

export function indexDecompiledFiles(directory: string): DllFunctionInfo[] {
  const results: DllFunctionInfo[] = [];
  
  const processFile = (filePath: string) => {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile() || !filePath.endsWith('.cs')) {
      return;
    }
    
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    let currentClassName = '';
    let inClassDefinition = false;
    
    lines.forEach((line, index) => {
      // Find class definitions
      const classMatch = line.match(/\bclass\s+(\w+)/);
      if (classMatch) {
        currentClassName = classMatch[1];
        inClassDefinition = true;
      }
      
      // Find method definitions
      if (inClassDefinition) {
        const methodMatch = line.match(/(?:public|private|protected|internal|static)\s+(?:static\s+)?([\w<>\[\]]+)\s+(\w+)\s*\(([^)]*)/);
        
        if (methodMatch) {
          const returnType = methodMatch[1];
          const functionName = methodMatch[2];
          const parameters = methodMatch[3].trim();
          
          const isPublic = line.includes('public');
          const isStatic = line.includes('static');
          
          results.push({
            className: currentClassName,
            functionName,
            signature: `${returnType} ${functionName}(${parameters})`,
            filePath,
            lineNumber: index + 1,
            isPublic,
            isStatic,
            returnType,
            parameters: parameters.split(',').map(p => p.trim()).filter(p => p),
          });
        }
      }
      
      // Check for end of class
      if (inClassDefinition && line.includes('}') && line.trim() === '}') {
        inClassDefinition = false;
      }
    });
  };
  
  const processDirectory = (dirPath: string) => {
    if (!fs.existsSync(dirPath)) {
      return;
    }
    
    const entries = fs.readdirSync(dirPath);
    
    entries.forEach(entry => {
      const fullPath = path.join(dirPath, entry);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        processDirectory(fullPath);
      } else if (stat.isFile() && fullPath.endsWith('.cs')) {
        processFile(fullPath);
      }
    });
  };
  
  processDirectory(directory);
  return results;
}
