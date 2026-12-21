import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
test('private project and its lock bind the installed offline SDK', async () => {
  const pkg = read('package.json');
  const lock = read('package-lock.json');
  assert.equal(pkg.name, 'shipwright');
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.engines.node, '>=22.12.0');
  assert.deepEqual(pkg.dependencies, { '@stellar/stellar-sdk': '17.4.0' });
  assert.equal(lock.lockfileVersion, 3);
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].name, pkg.name);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.deepEqual(lock.packages[''].dependencies, pkg.dependencies);
  assert.deepEqual(lock.packages[''].engines, pkg.engines);
  assert.equal(Object.keys(lock.packages).length - 1, 41);
  assert.equal(lock.packages['node_modules/@stellar/stellar-sdk'].version, '17.4.0');
  assert.equal(read('node_modules/@stellar/stellar-sdk/package.json').version, '17.4.0');
  const { nativeToScVal } = await import('@stellar/stellar-sdk');
  assert.equal(typeof nativeToScVal, 'function');
});
