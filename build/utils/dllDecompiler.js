"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.decompileAssembly = decompileAssembly;
exports.indexDecompiledFiles = indexDecompiledFiles;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
function decompileAssembly(options) {
    return __awaiter(this, void 0, void 0, function* () {
        const { rimworldPath, outputDir } = options;
        const dllPath = path_1.default.join(rimworldPath, 'RimWorldWin64_Data', 'Managed', 'Assembly-CSharp.dll');
        if (!fs_1.default.existsSync(dllPath)) {
            throw new Error(`Assembly-CSharp.dll not found at path: ${dllPath}`);
        }
        // Ensure output directory exists
        if (!fs_1.default.existsSync(outputDir)) {
            fs_1.default.mkdirSync(outputDir, { recursive: true });
        }
        // Check if ilspycmd is installed
        try {
            const checkIlSpyCmd = (0, child_process_1.spawn)('where', ['ilspycmd']);
            let found = false;
            checkIlSpyCmd.stdout.on('data', (data) => {
                found = true;
            });
            yield new Promise((resolve) => {
                checkIlSpyCmd.on('close', (code) => {
                    if (!found) {
                        console.log('ILSpy CLI not found. Attempting to install it...');
                        const installProcess = (0, child_process_1.spawn)('dotnet', ['tool', 'install', '-g', 'ilspycmd']);
                        installProcess.stdout.pipe(process.stdout);
                        installProcess.stderr.pipe(process.stderr);
                        installProcess.on('close', (installCode) => {
                            if (installCode !== 0) {
                                throw new Error(`Failed to install ilspycmd. Please install manually: dotnet tool install -g ilspycmd`);
                            }
                            resolve();
                        });
                    }
                    else {
                        resolve();
                    }
                });
            });
            console.log(`Decompiling ${dllPath} to ${outputDir}...`);
            // Run ILSpy CLI to decompile the assembly
            const ilspyProcess = (0, child_process_1.spawn)('ilspycmd', [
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
                    }
                    else {
                        reject(new Error(`Decompilation failed with code ${code}`));
                    }
                });
            });
        }
        catch (error) {
            console.error('Error during decompilation:', error);
            throw error;
        }
    });
}
function indexDecompiledFiles(directory) {
    const results = [];
    const processFile = (filePath) => {
        if (!fs_1.default.existsSync(filePath) || !fs_1.default.statSync(filePath).isFile() || !filePath.endsWith('.cs')) {
            return;
        }
        const content = fs_1.default.readFileSync(filePath, 'utf-8');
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
    const processDirectory = (dirPath) => {
        if (!fs_1.default.existsSync(dirPath)) {
            return;
        }
        const entries = fs_1.default.readdirSync(dirPath);
        entries.forEach(entry => {
            const fullPath = path_1.default.join(dirPath, entry);
            const stat = fs_1.default.statSync(fullPath);
            if (stat.isDirectory()) {
                processDirectory(fullPath);
            }
            else if (stat.isFile() && fullPath.endsWith('.cs')) {
                processFile(fullPath);
            }
        });
    };
    processDirectory(directory);
    return results;
}
