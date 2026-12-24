import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('_redirects stays inside the Cloudflare limits, or the deployment fails', () => {
  const from = fs
    .readFileSync(path.resolve('public/_redirects'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((l) => l.trim().split(/\s+/)[0]);
  // Cloudflare counts a rule with * or :name, and every rule after it, as dynamic.
  const first = from.findIndex((f) => /\*|:[a-z]/i.test(f));
  const fixed = first === -1 ? from.length : first;
  assert.ok(from.length - fixed <= 100, `${from.length - fixed} dynamic rules, the limit is 100: move rules with * to the end`);
  assert.ok(fixed <= 2000, `${fixed} static rules, the limit is 2000`);
  assert.equal(new Set(from).size, from.length, 'a path is redirected twice');
});
