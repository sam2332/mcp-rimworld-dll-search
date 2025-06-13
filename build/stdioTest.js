"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
const readline = __importStar(require("readline"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dllDecompiler_1 = require("./utils/dllDecompiler");
const dllSearch_1 = require("./utils/dllSearch");
const config_1 = require("./config");
// Create readline interface
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
// Initialize data
const config = (0, config_1.getConfig)();
const outputDir = path_1.default.resolve(config.outputDir);
let indexedFunctions = [];
// Show help menu
function showHelp() {
    console.log('\n=== RimWorld DLL Search CLI ===');
    console.log('Available commands:');
    console.log('  search <term> [private=true|false] [limit=number] - Search for functions');
    console.log('  show <filePath> - Show full content of a file');
    console.log('  help - Show this help menu');
    console.log('  exit - Exit the application');
    console.log('===============================\n');
}
// Initialize the application
function init() {
    return __awaiter(this, void 0, void 0, function* () {
        console.log('RimWorld DLL Search CLI');
        // Check if decompilation output exists
        if (!fs_1.default.existsSync(outputDir) || fs_1.default.readdirSync(outputDir).length === 0) {
            console.log(`No decompiled files found in ${outputDir}.`);
            console.log(`Please run "npm run decompile" first.`);
            process.exit(1);
        }
        // Index the decompiled files
        console.log(`Indexing decompiled files from ${outputDir}...`);
        indexedFunctions = (0, dllDecompiler_1.indexDecompiledFiles)(outputDir);
        console.log(`Indexed ${indexedFunctions.length} functions.`);
        showHelp();
        promptUser();
    });
}
// Process commands
function processCommand(input) {
    return __awaiter(this, void 0, void 0, function* () {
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
                    }
                    else if (parts[i].toLowerCase().startsWith('limit=')) {
                        limit = parseInt(parts[i].split('=')[1], 10);
                        if (isNaN(limit) || limit < 1) {
                            limit = config.defaultSearchLimit;
                        }
                    }
                }
                console.log(`Searching for "${searchTerm}" (includePrivate=${includePrivate}, limit=${limit})...`);
                const results = yield (0, dllSearch_1.searchDecompiledCode)(indexedFunctions, searchTerm, { includePrivate, limit });
                if (results.length === 0) {
                    console.log('No results found.');
                }
                else {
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
                const content = yield (0, dllSearch_1.getFullFunctionContent)(filePath);
                if (!content) {
                    console.log(`Failed to read file: ${filePath}`);
                }
                else {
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
    });
}
// Prompt for user input
function promptUser() {
    rl.question('> ', (input) => __awaiter(this, void 0, void 0, function* () {
        if (input.trim()) {
            yield processCommand(input);
        }
        promptUser();
    }));
}
// Start the application
init().catch(error => {
    console.error('Error initializing application:', error);
    process.exit(1);
});
