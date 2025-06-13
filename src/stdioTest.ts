import * as readline from 'readline';
import fs from 'fs';
import path from 'path';
import { indexDecompiledFiles } from './utils/dllDecompiler';
import { searchDecompiledCode, getFullFunctionContent } from './utils/dllSearch';
import { getConfig } from './config';
import { DllFunctionInfo } from './types';

// Create readline interface
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Initialize data
const config = getConfig();
const outputDir = path.resolve(config.outputDir);
let indexedFunctions: DllFunctionInfo[] = [];

// Show help menu
function showHelp(): void {
  console.log('\n=== RimWorld DLL Search CLI ===');
  console.log('Available commands:');
  console.log('  search <term> [private=true|false] [limit=number] - Search for functions');
  console.log('  show <filePath> - Show full content of a file');
  console.log('  help - Show this help menu');
  console.log('  exit - Exit the application');
  console.log('===============================\n');
}

// Initialize the application
async function init(): Promise<void> {
  console.log('RimWorld DLL Search CLI');
  
  // Check if decompilation output exists
  if (!fs.existsSync(outputDir) || fs.readdirSync(outputDir).length === 0) {
    console.log(`No decompiled files found in ${outputDir}.`);
    console.log(`Please run "npm run decompile" first.`);
    process.exit(1);
  }
  
  // Index the decompiled files
  console.log(`Indexing decompiled files from ${outputDir}...`);
  indexedFunctions = indexDecompiledFiles(outputDir);
  console.log(`Indexed ${indexedFunctions.length} functions.`);
  
  showHelp();
  promptUser();
}

// Process commands
async function processCommand(input: string): Promise<void> {
  const parts = input.trim().split(' ');
  const command = parts[0].toLowerCase();
  
  switch (command) {
    case 'search':
      if (parts.length < 2) {
        console.log('Usage: search <term> [private=true|false] [limit=number]');
        break;
      }
      
      const searchTerm = parts[1];
      let includePrivate = false;
      let limit = config.defaultSearchLimit;
      
      // Parse options
      for (let i = 2; i < parts.length; i++) {
        if (parts[i].toLowerCase().startsWith('private=')) {
          includePrivate = parts[i].split('=')[1].toLowerCase() === 'true';
        } else if (parts[i].toLowerCase().startsWith('limit=')) {
          limit = parseInt(parts[i].split('=')[1], 10);
          if (isNaN(limit) || limit < 1) {
            limit = config.defaultSearchLimit;
          }
        }
      }
      
      console.log(`Searching for "${searchTerm}" (includePrivate=${includePrivate}, limit=${limit})...`);
      const results = await searchDecompiledCode(indexedFunctions, searchTerm, { includePrivate, limit });
      
      if (results.length === 0) {
        console.log('No results found.');
      } else {
        console.log(`Found ${results.length} results:`);
        results.forEach((result, index) => {
          console.log(`\n--- Result ${index + 1} ---`);
          console.log(`File: ${result.file}`);
          console.log(result.content);
        });
      }
      break;
      
    case 'show':
      if (parts.length < 2) {
        console.log('Usage: show <filePath>');
        break;
      }
      
      const filePath = parts[1];
      console.log(`Reading file: ${filePath}`);
      const content = await getFullFunctionContent(filePath);
      
      if (!content) {
        console.log(`Failed to read file: ${filePath}`);
      } else {
        console.log('\n=== File Content ===\n');
        console.log(content);
        console.log('\n=== End of File ===\n');
      }
      break;
      
    case 'help':
      showHelp();
      break;
      
    case 'exit':
      rl.close();
      process.exit(0);
      break;
      
    default:
      console.log(`Unknown command: ${command}`);
      showHelp();
      break;
  }
}

// Prompt for user input
function promptUser(): void {
  rl.question('> ', async (input) => {
    if (input.trim()) {
      await processCommand(input);
    }
    promptUser();
  });
}

// Start the application
init().catch(error => {
  console.error('Error initializing application:', error);
  process.exit(1);
});
