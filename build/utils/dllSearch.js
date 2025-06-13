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
exports.searchDecompiledCode = searchDecompiledCode;
exports.getFullFunctionContent = getFullFunctionContent;
const fs_1 = __importDefault(require("fs"));
const fuzzy_1 = __importDefault(require("fuzzy"));
function searchDecompiledCode(indexedData_1, searchTerm_1) {
    return __awaiter(this, arguments, void 0, function* (indexedData, searchTerm, options = {}) {
        const { includePrivate = false, limit = 10 } = options;
        let data = [...indexedData];
        // Filter by privacy level if requested
        if (!includePrivate) {
            data = data.filter(item => item.isPublic);
        }
        // Use fuzzy search for better matching
        const results = fuzzy_1.default
            .filter(searchTerm, data, {
            extract: item => `${item.className}.${item.functionName} ${item.signature}`,
        })
            .map(result => {
            const item = result.original;
            const fileContent = fs_1.default.existsSync(item.filePath) ?
                fs_1.default.readFileSync(item.filePath, 'utf-8') : '';
            // Extract the function context (10 lines before and after)
            let contextLines = [];
            if (item.lineNumber && fileContent) {
                const lines = fileContent.split('\n');
                const start = Math.max(0, item.lineNumber - 10);
                const end = Math.min(lines.length, item.lineNumber + 10);
                contextLines = lines.slice(start, end);
            }
            return {
                file: item.filePath,
                content: `Class: ${item.className}\nFunction: ${item.functionName}\nSignature: ${item.signature}\nIsPublic: ${item.isPublic}\nIsStatic: ${item.isStatic}\n\nContext:\n${contextLines.join('\n')}`,
                relevance: result.score,
                truncated: contextLines.length > 0,
                fullContent: true,
            };
        })
            .sort((a, b) => b.relevance - a.relevance)
            .slice(0, limit);
        return results;
    });
}
function getFullFunctionContent(filePath) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!fs_1.default.existsSync(filePath)) {
            return null;
        }
        return fs_1.default.readFileSync(filePath, 'utf-8');
    });
}
