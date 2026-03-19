#!/usr/bin/env node

/**
 * MCPR Registry MCP Server
 *
 * This is the registry eating its own dogfood — it exposes search and info
 * as MCP tools so agents can query the registry via the MCP protocol directly.
 *
 * Transport: stdio (JSON-RPC over stdin/stdout)
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REMOTE_INDEX_URL = 'https://raw.githubusercontent.com/divesky2373-design/mcpr-registry/main/index.json';

let cachedIndex = null;

async function loadIndex() {
  if (cachedIndex) return cachedIndex;

  // Try remote first, fall back to local
  try {
    const res = await fetch(REMOTE_INDEX_URL);
    if (res.ok) {
      cachedIndex = await res.json();
      return cachedIndex;
    }
  } catch {
    // fall through to local
  }

  const data = await readFile(join(__dirname, 'index.json'), 'utf-8');
  cachedIndex = JSON.parse(data);
  return cachedIndex;
}

function searchPackages(index, { query, tag, category }) {
  const results = [];

  for (const [name, pkg] of Object.entries(index.packages)) {
    const card = pkg.versions[pkg.latest]?.card;
    if (!card) continue;

    let match = false;

    if (query) {
      const q = query.toLowerCase();
      match =
        card.name.toLowerCase().includes(q) ||
        card.title.toLowerCase().includes(q) ||
        card.description.toLowerCase().includes(q) ||
        (card.tags || []).some((t) => t.toLowerCase().includes(q));
    }

    if (tag) {
      const cardTags = (card.tags || []).map((t) => t.toLowerCase());
      match = cardTags.includes(tag.toLowerCase());
    }

    if (category) {
      match = card.category === category;
    }

    if (!query && !tag && !category) match = true;

    if (match) {
      results.push({
        name,
        title: card.title,
        description: card.description,
        version: card.version,
        category: card.category,
        tags: card.tags,
        install: card.runtime?.install,
        transport: card.runtime?.transport,
        tools: (card.capabilities?.tools || []).map((t) => t.name),
        downloads: pkg.stats.downloads,
        rating: pkg.stats.rating,
      });
    }
  }

  return results;
}

function getPackageInfo(index, name) {
  const pkg = index.packages[name];
  if (!pkg) return null;

  const card = pkg.versions[pkg.latest]?.card;
  return {
    name,
    title: card?.title,
    description: card?.description,
    latest: pkg.latest,
    versions: Object.keys(pkg.versions),
    card,
    stats: pkg.stats,
  };
}

// JSON-RPC helpers
function respond(id, result) {
  const msg = JSON.stringify({ jsonrpc: '2.0', id, result });
  process.stdout.write(msg + '\n');
}

function respondError(id, code, message) {
  const msg = JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } });
  process.stdout.write(msg + '\n');
}

async function handleRequest(req) {
  const { id, method, params } = req;

  if (method === 'initialize') {
    return respond(id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: '@mcpr/registry', version: '0.1.0' },
    });
  }

  if (method === 'notifications/initialized') {
    return; // no response needed for notifications
  }

  if (method === 'tools/list') {
    return respond(id, {
      tools: [
        {
          name: 'search',
          description: 'Search the MCP Server registry by keyword, tag, or category',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Free-text search query' },
              tag: { type: 'string', description: 'Filter by tag' },
              category: { type: 'string', description: 'Filter by category' },
            },
          },
        },
        {
          name: 'info',
          description: 'Get detailed information about a specific MCP Server package',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Package name' },
            },
            required: ['name'],
          },
        },
      ],
    });
  }

  if (method === 'tools/call') {
    const index = await loadIndex();
    const toolName = params?.name;
    const args = params?.arguments || {};

    if (toolName === 'search') {
      const results = searchPackages(index, args);
      return respond(id, {
        content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
      });
    }

    if (toolName === 'info') {
      const info = getPackageInfo(index, args.name);
      if (!info) {
        return respond(id, {
          content: [{ type: 'text', text: `Package "${args.name}" not found.` }],
          isError: true,
        });
      }
      return respond(id, {
        content: [{ type: 'text', text: JSON.stringify(info, null, 2) }],
      });
    }

    return respondError(id, -32601, `Unknown tool: ${toolName}`);
  }

  if (id !== undefined) {
    respondError(id, -32601, `Method not found: ${method}`);
  }
}

// Read JSON-RPC messages from stdin
const rl = createInterface({ input: process.stdin });

rl.on('line', (line) => {
  if (!line.trim()) return;
  try {
    const req = JSON.parse(line);
    handleRequest(req).catch((err) => {
      if (req.id !== undefined) {
        respondError(req.id, -32603, err.message);
      }
    });
  } catch {
    // ignore parse errors
  }
});
