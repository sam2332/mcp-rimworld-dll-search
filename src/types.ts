export interface SearchResult {
  file: string;
  content: string;
  relevance: number;
  truncated?: boolean; // true if content is truncated
  fullContent?: boolean; // true if user can request full content
}

export interface DllFunctionInfo {
  className: string;
  functionName: string;
  signature: string;
  filePath: string;
  lineNumber?: number;
  isPublic?: boolean;
  isStatic?: boolean;
  returnType?: string;
  parameters?: string[];
}

export interface DecompileOptions {
  rimworldPath: string;
  outputDir: string;
}
