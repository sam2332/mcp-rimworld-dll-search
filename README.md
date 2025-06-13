# RimWorld DLL Search Tool

A tool for decompiling RimWorld's Assembly-CSharp.dll and searching for functions that can be patched with Harmony.

## Features

- **DLL Decompilation**: Uses ILSpy CLI to decompile RimWorld's Assembly-CSharp.dll
- **Function Indexing**: Indexes all classes and functions from the decompiled code
- **Search Capabilities**: Search for functions by name, return type, or other criteria
- **Interactive CLI**: Command-line interface for searching and viewing decompiled code
- **MCP Server**: Model Context Protocol server for integration with AI assistants

## Prerequisites

- Node.js 14+ and npm
- .NET SDK (required for ILSpy CLI)
- RimWorld game installed

## Installation

1. Clone this repository
2. Install dependencies:

```bash
npm install
```

3. Install ILSpy CLI (if not already installed):

```bash
dotnet tool install -g ilspycmd
```

## Configuration

The default configuration assumes RimWorld is installed at `C:/Program Files (x86)/Steam/steamapps/common/RimWorld`. 

If your RimWorld installation is in a different location, you can set the environment variable `RIMWORLD_PATH` to the correct location.

## Usage

### Decompile the Assembly

First, decompile the Assembly-CSharp.dll:

```bash
npm run decompile
```

This will:
1. Locate Assembly-CSharp.dll in your RimWorld installation
2. Decompile it using ILSpy CLI
3. Store the decompiled files in the `./decompile` directory

### Search for functions

#### Using the CLI tool

Run the interactive CLI:

```bash
node build/stdioTest.js
```

Commands:
- `search <term> [private=true|false] [limit=number]` - Search for functions
- `show <filePath>` - Show full content of a file
- `help` - Show help
- `exit` - Exit

#### Using the automated test

```bash
npm run test
```

You can modify the search terms in `src/autoTest.ts`.

#### Using the MCP server

Start the MCP server:

```bash
npm start
```

Then use the following tools:
- `search` - Search for functions with parameters: `searchTerm`, `includePrivate` (optional), `limit` (optional)
- `getFullContent` - Get full file content with parameter: `filePath`

## Harmony Patching

Once you've found functions you want to patch:

1. Get the full class name and function signature
2. Create your Harmony patch using the standard Harmony patching syntax
3. Apply the patch in your mod's initialization

## Harmony Patching Example

Once you've found a function to patch, you can use Harmony to patch it in your mod:

```csharp
using HarmonyLib;

[HarmonyPatch(typeof(ThingComp))]
[HarmonyPatch("GetComp")]
[HarmonyPatch(new Type[] { })]
public class Patch_ThingComp_GetComp
{
    public static void Prefix(ThingComp __instance)
    {
        // Your code here
    }
}
```

## License

MIT

## Acknowledgments

- [RimWorld](https://rimworldgame.com/) by Ludeon Studios
- [ILSpy](https://github.com/icsharpcode/ILSpy) for .NET decompilation
- [Harmony](https://github.com/pardeike/Harmony) for runtime .NET patching
MIT
