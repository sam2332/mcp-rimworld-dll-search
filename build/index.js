#!/usr/bin/env node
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
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const zod_1 = require("zod");
const zod_to_json_schema_1 = require("zod-to-json-schema");
const dllDecompiler_1 = require("./utils/dllDecompiler");
const dllSearch_1 = require("./utils/dllSearch");
const config_1 = require("./config");
// Define request schemas
const SearchRequestSchema = zod_1.z.object({
    searchTerm: zod_1.z.string(),
    includePrivate: zod_1.z.boolean().optional().default(false),
    limit: zod_1.z.number().optional().default(20).refine((val) => val >= 1 && val <= 100, {
        message: 'Limit must be between 1 and 100',
    }),
});
const GetFullContentRequestSchema = zod_1.z.object({
    filePath: zod_1.z.string(),
});
const DecompileRequestSchema = zod_1.z.object({
    rimworldPath: zod_1.z.string().optional(),
    outputDir: zod_1.z.string().optional(),
});
class RimWorldDllSearchServer {
    constructor() {
        this.indexedFunctions = [];
        this.config = (0, config_1.getConfig)();
        this.isDecompiled = false;
        this.server = new index_js_1.Server({
            name: 'rimworld-dll-search',
            version: '1.0.0',
        }, {
            capabilities: {
                tools: {},
            },
        });
        // Check if we have already decompiled files
        const outputDir = path_1.default.resolve(this.config.outputDir);
        if (fs_1.default.existsSync(outputDir) && fs_1.default.readdirSync(outputDir).length > 0) {
            console.log(`Found existing decompiled files in ${outputDir}. Indexing...`);
            this.indexExistingFiles(outputDir);
            this.isDecompiled = true;
        }
        this.setupToolHandlers();
        this.server.onerror = (error) => console.error('[MCP Error]', error);
        process.on('SIGINT', () => __awaiter(this, void 0, void 0, function* () {
            yield this.server.close();
            process.exit(0);
        }));
    }
    indexExistingFiles(directory) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                console.log(`Indexing decompiled files from ${directory}...`);
                this.indexedFunctions = (0, dllDecompiler_1.indexDecompiledFiles)(directory);
                console.log(`Indexed ${this.indexedFunctions.length} functions.`);
            }
            catch (error) {
                console.error('Error indexing files:', error);
            }
        });
    }
    setupToolHandlers() {
        this.server.setRequestHandler(types_js_1.ListToolsRequestSchema, () => __awaiter(this, void 0, void 0, function* () {
            return ({
                tools: [
                    {
                        name: 'decompile',
                        description: 'Decompile RimWorld Assembly-CSharp.dll using ILSpy',
                        inputSchema: (0, zod_to_json_schema_1.zodToJsonSchema)(DecompileRequestSchema),
                    },
                    {
                        name: 'search',
                        description: 'Search decompiled RimWorld code for classes and functions to harmony patch',
                        inputSchema: (0, zod_to_json_schema_1.zodToJsonSchema)(SearchRequestSchema),
                    },
                    {
                        name: 'getFullContent',
                        description: 'Retrieve the full content of a source file',
                        inputSchema: (0, zod_to_json_schema_1.zodToJsonSchema)(GetFullContentRequestSchema),
                    },
                ],
            });
        }));
        this.server.setRequestHandler(types_js_1.CallToolRequestSchema, (request) => __awaiter(this, void 0, void 0, function* () {
            if (request.params.name === 'decompile') {
                const parsedArgs = DecompileRequestSchema.safeParse(request.params.arguments);
                if (!parsedArgs.success) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidParams, parsedArgs.error.message);
                }
                const { rimworldPath, outputDir } = parsedArgs.data;
                const options = {
                    rimworldPath: rimworldPath || this.config.rimworldPath,
                    outputDir: outputDir || path_1.default.resolve(this.config.outputDir),
                };
                try {
                    const result = yield (0, dllDecompiler_1.decompileAssembly)(options);
                    yield this.indexExistingFiles(options.outputDir);
                    this.isDecompiled = true;
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Successfully decompiled Assembly-CSharp.dll to ${result}. Indexed ${this.indexedFunctions.length} functions.`,
                            },
                        ],
                    };
                }
                catch (error) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, `Decompilation failed: ${error.message}`);
                }
            }
            if (request.params.name === 'search') {
                if (!this.isDecompiled) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidParams, 'No decompiled files found. Please run the decompile tool first.');
                }
                const parsedArgs = SearchRequestSchema.safeParse(request.params.arguments);
                if (!parsedArgs.success) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidParams, parsedArgs.error.message);
                }
                const { searchTerm, includePrivate, limit } = parsedArgs.data;
                const results = yield (0, dllSearch_1.searchDecompiledCode)(this.indexedFunctions, searchTerm, {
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
                const args = request.params.arguments;
                const { filePath } = args;
                if (!fs_1.default.existsSync(filePath)) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidParams, `File not found: ${filePath}`);
                }
                const content = yield (0, dllSearch_1.getFullFunctionContent)(filePath);
                if (!content) {
                    throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, `Failed to read file content: ${filePath}`);
                }
                const result = { file: filePath, content, relevance: 0 };
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify(result, null, 2),
                        },
                    ],
                };
            }
            throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${request.params.name}`);
        }));
    }
    run() {
        return __awaiter(this, void 0, void 0, function* () {
            const transport = new stdio_js_1.StdioServerTransport();
            yield this.server.connect(transport);
        });
    }
}
// Check if this is being run directly
if (require.main === module) {
    const args = process.argv.slice(2);
    const server = new RimWorldDllSearchServer();
    if (args[0] === 'decompile') {
        // Run the decompile command directly
        const config = (0, config_1.getConfig)();
        (0, dllDecompiler_1.decompileAssembly)({
            rimworldPath: config.rimworldPath,
            outputDir: path_1.default.resolve(config.outputDir),
        })
            .then((result) => {
            console.log(`Successfully decompiled to ${result}`);
            process.exit(0);
        })
            .catch((error) => {
            console.error('Failed to decompile:', error);
            process.exit(1);
        });
    }
    else {
        // Run the server
        server.run().catch(console.error);
    }
}
