import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const README = join(ROOT, 'README.md');
const SERVER_JSON = join(ROOT, 'server.json');

// Regression: the README shipped an "Install from npm" section for a
// package that was never published. The scope @hussain-alsaibai was
// reserved and the package name was free, but nothing was pushed to npm --
// `npm install -g @hussain-alsaibai/context-bridge` fails with 404 Not Found.
// The README documented a path that did not work, and nothing checked.
//
// This test is the guard: an install path may only be documented as working
// if it actually works. The npm path is allowed to exist in the README, but
// only while it is explicitly marked as not published.
test('the README does not advertise the npm install path as working', () => {
  const readme = readFileSync(README, 'utf-8');

  const npmSection = readme.match(
    /##\s+Install from npm[^\n]*\n([\s\S]*?)(?=\n##\s|$)/
  );
  assert.ok(npmSection, 'expected an "Install from npm" section');

  const body = npmSection[1];

  // The section heading itself must say it is not published yet, and the
  // body must repeat it. A reader who skims to the code block has to hit
  // the warning before the command.
  assert.match(
    npmSection[0],
    /not published/i,
    'the npm install section heading must say the package is not published'
  );
  assert.match(
    body,
    /not published/i,
    'the npm install section must state that the package is not published'
  );
  assert.match(
    body,
    /404/i,
    'the npm install section must state the actual failure mode (404 Not Found)'
  );
});

// The working install path is the MCPB bundle. Its sha256 is published in
// server.json, which is what the MCP Registry verifies against the uploaded
// asset. If the README quotes a different hash, a user following the README
// will reject a perfectly good download -- and the registry entry is the
// thing the hash exists to protect, so the two must not drift apart.
test('the sha256 in the README matches the one published in server.json', () => {
  const readme = readFileSync(README, 'utf-8');
  const serverJson = JSON.parse(readFileSync(SERVER_JSON, 'utf-8'));

  const mcpb = (serverJson.packages || []).find((p) => p.registryType === 'mcpb');
  assert.ok(mcpb, 'expected server.json to publish an mcpb package');
  assert.ok(mcpb.fileSha256, 'expected the mcpb package to carry a fileSha256');

  assert.ok(
    readme.includes(mcpb.fileSha256),
    `the README does not quote the published sha256 (${mcpb.fileSha256})`
  );

  // The bundle URL in the README must point at the version server.json
  // publishes, not at some other tag.
  assert.ok(
    readme.includes(mcpb.identifier),
    'the README does not link the exact bundle URL published in server.json'
  );
});

// The README quotes a test count. It was wrong once (it said "10 tests" when
// the suite had 11, and "11 tests" when it had 13), because nothing tied the
// number in the prose to the number of tests that exist. A reader who trusts
// the count uses it to decide whether the suite is intact.
test('the test count quoted in the README is the real count', () => {
  const readme = readFileSync(README, 'utf-8');
  const testDir = join(ROOT, 'test');

  let actual = 0;
  for (const file of readdirSync(testDir)) {
    if (!file.endsWith('.test.js')) continue;
    const src = readFileSync(join(testDir, file), 'utf-8');
    actual += (src.match(/^test\(/gm) || []).length;
  }

  const quoted = readme.match(/`npm test`\s*\((\d+)\s+tests?\)/);
  assert.ok(quoted, 'expected the README to quote the test count');

  assert.equal(
    Number(quoted[1]),
    actual,
    `the README claims ${quoted[1]} tests but the suite has ${actual}`
  );
});
