import assert from 'node:assert/strict';
import test from 'node:test';

import { searchPackages } from '../search.mjs';

const index = {
  packages: {
    'example/files': {
      latest: '1.0.0',
      versions: {
        '1.0.0': {
          card: {
            name: 'example/files',
            title: 'Filesystem Tools',
            description: 'Secure local storage',
            version: '1.0.0',
            category: 'data',
            tags: ['files', 'local'],
            capabilities: { tools: [{ name: 'read' }] },
            runtime: { install: 'npx files', transport: 'stdio' },
          },
        },
      },
      stats: { downloads: 10, rating: 4 },
    },
    'example/search': {
      latest: '2.0.0',
      versions: {
        '2.0.0': {
          card: {
            name: 'example/search',
            title: 'Remote Search',
            description: 'Search the web',
            version: '2.0.0',
            category: 'search',
            tags: ['remote', 'search'],
            capabilities: { tools: [{ name: 'search' }] },
            runtime: { install: 'npx search', transport: 'stdio' },
          },
        },
      },
      stats: { downloads: 20, rating: 5 },
    },
    'example/missing-latest': {
      latest: '3.0.0',
      versions: {},
      stats: { downloads: 0, rating: 0 },
    },
  },
};

test('returns every package with a current card when filters are absent', () => {
  assert.deepEqual(
    searchPackages(index).map(({ name }) => name),
    ['example/files', 'example/search'],
  );
});

test('matches free text without case sensitivity', () => {
  assert.deepEqual(
    searchPackages(index, { query: 'SECURE' }).map(({ name }) => name),
    ['example/files'],
  );
});

test('combines query and tag filters instead of overwriting query', () => {
  assert.deepEqual(searchPackages(index, { query: 'filesystem', tag: 'remote' }), []);
});

test('combines case-insensitive tag and category filters', () => {
  assert.deepEqual(
    searchPackages(index, { tag: 'REMOTE', category: 'SEARCH' }).map(({ name }) => name),
    ['example/search'],
  );
});
