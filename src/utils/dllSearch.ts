import { DllFunctionInfo, SearchResult } from '../types';
import fs from 'fs';
import path from 'path';
import fuzzy from 'fuzzy';

export async function searchDecompiledCode(
  indexedData: DllFunctionInfo[], 
  searchTerm: string,
  options: { 
    includePrivate?: boolean,
    limit?: number
  } = {}
): Promise<SearchResult[]> {
  const { includePrivate = false, limit = 10 } = options;
  let data = [...indexedData];
  
  // Filter by privacy level if requested
  if (!includePrivate) {
    data = data.filter(item => item.isPublic);
  }

  // Use fuzzy search for better matching
  const results = fuzzy
    .filter(searchTerm, data, {
      extract: item => `${item.className}.${item.functionName} ${item.signature}`,
    })
    .map(result => {
      const item = result.original;
      const fileContent = fs.existsSync(item.filePath) ? 
        fs.readFileSync(item.filePath, 'utf-8') : '';
        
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
      } as SearchResult;
    })
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, limit);

  return results;
}

export async function getFullFunctionContent(filePath: string): Promise<string | null> {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  
  return fs.readFileSync(filePath, 'utf-8');
}
