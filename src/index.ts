#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

import { DllFunctionInfo, SearchResult } from './types';
import { decompileAssembly, indexDecompiledFiles } from './utils/dllDecompiler';
import { searchDecompiledCode, getFullFunctionContent } from './utils/dllSearch';
import { getConfig } from './config';

// Define request schemas
const SearchRequestSchema = z.object({
  searchTerm: z.string(),
  includePrivate: z.boolean().optional().default(false),
  limit: z.number().optional().default(20).refine((val) => val >= 1 && val <= 100, {
    message: 'Limit must be between 1 and 100',
  }),
});

const GetFullContentRequestSchema = z.object({
  filePath: z.string(),
});

const DecompileRequestSchema = z.object({
  rimworldPath: z.string().optional(),
  outputDir: z.string().optional(),
});

class RimWorldDllSearchServer {
  private server: Server;
  private indexedFunctions: DllFunctionInfo[] = [];
  private config = getConfig();
  private isDecompiled = false;

  constructor() {
    this.server = new Server(
      {
        name: 'rimworld-dll-search',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Check if we have already decompiled files
    const outputDir = path.resolve(this.config.outputDir);
    if (fs.existsSync(outputDir) && fs.readdirSync(outputDir).length > 0) {
      console.log(`Found existing decompiled files in ${outputDir}. Indexing...`);
      this.indexExistingFiles(outputDir);
      this.isDecompiled = true;
    }

    this.setupToolHandlers();
    this.server.onerror = (error) => console.error('[MCP Error]', error);
    
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private async indexExistingFiles(directory: string): Promise<void> {
    try {
      console.log(`Indexing decompiled files from ${directory}...`);
      this.indexedFunctions = indexDecompiledFiles(directory);
      console.log(`Indexed ${this.indexedFunctions.length} functions.`);
    } catch (error) {
      console.error('Error indexing files:', error);
    }
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'decompile',
          description: 'Decompile RimWorld Assembly-CSharp.dll using ILSpy',
          inputSchema: zodToJsonSchema(DecompileRequestSchema),
        },
        {
          name: 'search',
          description: 'Search decompiled RimWorld code for classes and functions to harmony patch',
          inputSchema: zodToJsonSchema(SearchRequestSchema),
        },
        {
          name: 'getFullContent',
          description: 'Retrieve the full content of a source file',
          inputSchema: zodToJsonSchema(GetFullContentRequestSchema),
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      if (request.params.name === 'decompile') {
        const parsedArgs = DecompileRequestSchema.safeParse(request.params.arguments);
        if (!parsedArgs.success) {
          throw new McpError(ErrorCode.InvalidParams, parsedArgs.error.message);
        }

        const { rimworldPath, outputDir } = parsedArgs.data;
        const options = {
          rimworldPath: rimworldPath || this.config.rimworldPath,
          outputDir: outputDir || path.resolve(this.config.outputDir),
        };

        try {
          const result = await decompileAssembly(options);
          await this.indexExistingFiles(options.outputDir);
          this.isDecompiled = true;
          
          return {
            content: [
              {
                type: 'text',
                text: `Successfully decompiled Assembly-CSharp.dll to ${result}. Indexed ${this.indexedFunctions.length} functions.`,
              },
            ],
          };
        } catch (error) {
          throw new McpError(ErrorCode.InternalError, `Decompilation failed: ${error.message}`);
        }
      }

      if (request.params.name === 'search') {
        if (!this.isDecompiled) {
          throw new McpError(
            ErrorCode.InvalidParams,
            'No decompiled files found. Please run the decompile tool first.'
          );
        }

        const parsedArgs = SearchRequestSchema.safeParse(request.params.arguments);
        if (!parsedArgs.success) {
          throw new McpError(ErrorCode.InvalidParams, parsedArgs.error.message);
        }

        const { searchTerm, includePrivate, limit } = parsedArgs.data;
        const results = await searchDecompiledCode(this.indexedFunctions, searchTerm, { 
          includePrivate,
          limit 
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(results, null, 2),
            },
          ],
        };
      }

      if (request.params.name === 'getFullContent') {
        const args = request.params.arguments as { filePath: string };
        const { filePath } = args;
        
        if (!fs.existsSync(filePath)) {
          throw new McpError(ErrorCode.InvalidParams, `File not found: ${filePath}`);
        }
        
        const content = await getFullFunctionContent(filePath);
        
        if (!content) {
          throw new McpError(ErrorCode.InternalError, `Failed to read file content: ${filePath}`);
        }
        
        const result: SearchResult = { file: filePath, content, relevance: 0 };
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      throw new McpError(
        ErrorCode.MethodNotFound,
        `Unknown tool: ${request.params.name}`
      );
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
  }
}

// Check if this is being run directly
if (require.main === module) {
  const args = process.argv.slice(2);
  const server = new RimWorldDllSearchServer();
  
  if (args[0] === 'decompile') {
    // Run the decompile command directly
    const config = getConfig();
    decompileAssembly({
      rimworldPath: config.rimworldPath,
      outputDir: path.resolve(config.outputDir),
    })
      .then((result) => {
        console.log(`Successfully decompiled to ${result}`);
        process.exit(0);
      })
      .catch((error) => {
        console.error('Failed to decompile:', error);
        process.exit(1);
      });
  } else {
    // Run the server
    server.run().catch(console.error);
  }
}
