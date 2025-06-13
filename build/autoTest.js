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
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dllDecompiler_1 = require("./utils/dllDecompiler");
const dllSearch_1 = require("./utils/dllSearch");
const config_1 = require("./config");
// Set your search term here
const searchTerm = "GetComp";
// Whether to include private methods in search results
const includePrivate = true;
// Maximum number of results to return
const limit = 10;
(() => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get configuration
        const config = (0, config_1.getConfig)();
        const outputDir = path_1.default.resolve(config.outputDir);
        // Check if decompilation output exists
        if (!fs_1.default.existsSync(outputDir) || fs_1.default.readdirSync(outputDir).length === 0) {
            console.log(`No decompiled files found in ${outputDir}. Please run decompilation first.`);
            console.log(`Run: npm run decompile`);
            process.exit(1);
        }
        // Index the decompiled files
        console.log(`Indexing decompiled files from ${outputDir}...`);
        const indexedFunctions = (0, dllDecompiler_1.indexDecompiledFiles)(outputDir);
        console.log(`Indexed ${indexedFunctions.length} functions.`);
        // Search for functions
        console.log(`Searching for "${searchTerm}"...`);
        const results = yield (0, dllSearch_1.searchDecompiledCode)(indexedFunctions, searchTerm, { includePrivate, limit });
        if (results.length === 0) {
            console.log("No results found.");
        }
        else {
            console.log(`Found ${results.length} results:`);
            results.forEach((result, index) => {
                console.log(`\n--- Result ${index + 1} ---`);
                console.log(`File: ${result.file}`);
                console.log(result.content);
                if (result.truncated) {
                    console.log("[Context truncated. Use getFullContent feature to see all.]");
                }
            });
        }
    }
    catch (err) {
        console.error("Error during search:", err);
    }
}))();
