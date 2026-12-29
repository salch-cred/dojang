import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { ABI_TARGETS, DEPLOYMENT_FILES } from '../scripts/constants.mjs';

test('verify rejects stale generated keys after a source entry is removed', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'dojang-verify-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pkg = join(root, 'packages', 'contracts');
  cpSync(new URL('../scripts/', import.meta.url), join(pkg, 'scripts'), { recursive: true });
  mkdirSync(join(pkg, 'src'));
  mkdirSync(join(root, 'deployments'));
  for (const { source } of ABI_TARGETS) {
    const path = join(root, 'out', source);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify({ abi: [] }));
  }
  for (const { file } of DEPLOYMENT_FILES) {
    writeFileSync(join(root, 'deployments', file), JSON.stringify({ Removed: 'fixture' }));
  }
  const run = (script) => spawnSync(process.execPath, [`scripts/${script}.mjs`], {
    cwd: pkg, encoding: 'utf8',
  });
  const generated = run('generate');
  assert.equal(generated.status, 0, generated.stderr);
  const fresh = run('verify');
  assert.equal(fresh.status, 0, fresh.stderr);

  writeFileSync(join(root, 'deployments', DEPLOYMENT_FILES[0].file), '{}');
  const stale = run('verify');
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /unexpected.*Removed/);
});
