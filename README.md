# mcpr-registry

Central registry index for [MCPR](https://github.com/divesky2373-design/mcpr) — the MCP Server Registry Protocol.

## Files

| File | Purpose |
|------|---------|
| `index.json` | Full registry — all packages, versions, metadata |
| `api.json` | Machine-readable API endpoint for agent discovery |
| `mcpr.json` | Service card — registry itself is an MCP Server |
| `server.js` | MCP Server implementation (search + info tools) |

## Usage

### CLI
```bash
npx mcpr search github
npx mcpr info @anthropic/mcp-server-github
```

### Agent (MCP protocol)
The registry is itself an MCP Server. Add it to your client:

```json
{
  "mcpServers": {
    "@mcpr/registry": {
      "command": "node",
      "args": ["server.js"]
    }
  }
}
```

Then agents can call `search` and `info` tools to discover MCP servers.

### Direct fetch
```bash
curl https://raw.githubusercontent.com/divesky2373-design/mcpr-registry/main/index.json
```

## Contributing

Add your MCP Server to the registry by submitting a PR that adds your package entry to `index.json`.
