import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const README = join(ROOT, 'README.md');
const SERVER = join(ROOT, 'src', 'server.js');

// Regression: the README advertised five MCP tools. The server implemented
// four and advertised one. 'get_callers' never existed, and the
// 'relationships' table it would have queried was created and never
// populated -- so the README described a graph feature that was not in the
// code at all. Nothing checked, because the only tools/list assertion was
// that 'search_code' is present.
//
// This test is the guard: every tool named in the README must be implemented
// in the server's dispatch switch AND advertised by tools/list. A new tool
// cannot be documented without being reachable.
test('every tool in the README is implemented and advertised by tools/list', () => {
  const readme = readFileSync(README, 'utf-8');
  const server = readFileSync(SERVER, 'utf-8');

  // The README tool table: | `name` | description |
  const table = readme.match(/##\s+MCP Tools[\s\S]*?\n\|[-| ]+\|\n([\s\S]*?)\n\n/);
  assert.ok(table, 'expected an "## MCP Tools" section with a table');

  const documented = [...table[1].matchAll(/^\|\s*`([a-z_]+)`\s*\|/gm)].map((m) => m[1]);
  assert.ok(documented.length > 0, 'expected at least one tool in the README table');

  // Implemented: a dispatch case exists for it.
  const implemented = new Set(
    [...server.matchAll(/case '([a-z_]+)':/g)].map((m) => m[1])
  );

  // Advertised: tools/list declares it with a name and an inputSchema.
  const listBlock = server.match(/method === 'tools\/list'[\s\S]*?tools:\s*\[([\s\S]*?)\n      \],/);
  assert.ok(listBlock, 'expected a tools/list handler');
  const advertised = new Set(
    [...listBlock[1].matchAll(/name:\s*'([a-z_]+)'/g)].map((m) => m[1])
  );

  for (const tool of documented) {
    assert.ok(
      implemented.has(tool),
      `README documents '${tool}' but the server has no case for it`
    );
    assert.ok(
      advertised.has(tool),
      `README documents '${tool}' but tools/list does not advertise it, so a client that discovers tools by listing cannot reach it`
    );
  }

  // The reverse direction: a tool that is implemented but not advertised is
  // invisible to every client that follows the discovery protocol.
  for (const tool of implemented) {
    if (tool === 'search_code') continue; // the fallback case, always reachable
    assert.ok(
      advertised.has(tool),
      `server implements '${tool}' but tools/list does not advertise it`
    );
  }
});

// Regression: the README claimed "FTS5 + precomputed embeddings" and
// "Semantic Code Search -- Query code with natural language". There are no
// embeddings anywhere: no embeddings table, no vector column, no embedding
// code, and the word 'embed' does not appear in src/ at all.
//
// search_code passes the query straight to an FTS5 MATCH, which is a keyword
// engine. 'index file' matches nothing; 'index*' matches. The README
// overstated what ships.
test('the README does not claim embeddings or semantic search that do not exist', () => {
  const readme = readFileSync(README, 'utf-8');
  const server = readFileSync(SERVER, 'utf-8');

  assert.ok(
    !/embed/i.test(server),
    'the server now mentions embeddings; update this test to check the real implementation'
  );

  // Only the sections that make promises are checked. The Status section
  // quotes the old claims on purpose, to record what was wrong -- and that
  // is exactly the kind of sentence a naive grep would trip over.
  const claims = ['## Features', '## MCP Tools']
    .map((heading) => {
      const start = readme.indexOf(heading);
      if (start === -1) return '';
      const rest = readme.slice(start + heading.length);
      const end = rest.indexOf('\n## ');
      return end === -1 ? rest : rest.slice(0, end);
    })
    .join('\n');

  assert.ok(claims.length > 0, 'expected a Features or MCP Tools section');

  assert.ok(
    !/embed/i.test(claims),
    'the README claims precomputed embeddings, but the server has none'
  );
  assert.ok(
    !/natural language/i.test(claims),
    'the README claims natural-language search, but search_code is a raw FTS5 MATCH'
  );
});
