import fs from 'fs';
import path from 'path';
import { indexDecompiledFiles } from "./utils/dllDecompiler";
import { searchDecompiledCode } from "./utils/dllSearch";
import { getConfig } from "./config";

// Set your search term here
const searchTerm = "GetComp";
// Whether to include private methods in search results
const includePrivate = true;
// Maximum number of results to return
const limit = 10;

(async () => {
  try {
    // Get configuration
    const config = getConfig();
    const outputDir = path.resolve(config.outputDir);
    
    // Check if decompilation output exists
    if (!fs.existsSync(outputDir) || fs.readdirSync(outputDir).length === 0) {
      console.log(`No decompiled files found in ${outputDir}. Please run decompilation first.`);
      console.log(`Run: npm run decompile`);
      process.exit(1);
    }
    
    // Index the decompiled files
    console.log(`Indexing decompiled files from ${outputDir}...`);
    const indexedFunctions = indexDecompiledFiles(outputDir);
    console.log(`Indexed ${indexedFunctions.length} functions.`);
    
    // Search for functions
    console.log(`Searching for "${searchTerm}"...`);
    const results = await searchDecompiledCode(indexedFunctions, searchTerm, { includePrivate, limit });
    
    if (results.length === 0) {
      console.log("No results found.");
    } else {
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
  } catch (err) {
    console.error("Error during search:", err);
  }
})();
