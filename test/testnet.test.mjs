import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { xdr } from '@stellar/stellar-sdk';
import { encodeFixture } from '../src/fixtures.mjs';
import { inspectFixture } from '../src/ledger.mjs';
import { deployment, readStored, symbolKey } from '../src/testnet.mjs';

test('the committed Testnet record passes the offline verifier', () => {
  const run = spawnSync(process.execPath, ['scripts/verify-testnet-proof.mjs', '--offline'],
    { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /Offline record check passed/);
});

test('ledger bytes are accepted only when they equal the SDK encoding', () => {
  const recorded = Buffer.from(deployment.values.docks.base64, 'base64');
  assert.equal(inspectFixture('docks', recorded).bytes.length, 52);
  assert.throws(() => inspectFixture('dock', recorded), /differ from the SDK encoding/);
});

test('a stored value is returned as its ScVal bytes, and a missing one is explained', async () => {
  const value = xdr.ScVal.fromXdr(encodeFixture('dock'));
  const found = { getContractData: async () => ({ val: { contractData: { val: value } },
    lastModifiedLedgerSeq: 1, liveUntilLedgerSeq: 2 }) };
  const stored = await readStored(deployment.contract, symbolKey('dock'), 'persistent', found);
  assert.deepEqual(stored.bytes, encodeFixture('dock'));
  const missing = { getContractData: async () => { throw new Error('not found'); } };
  await assert.rejects(readStored(deployment.contract, symbolKey('x'), 'persistent', missing),
    /Could not read that entry from Testnet: not found/);
  await assert.rejects(readStored(deployment.contract, symbolKey('x'), 'instance', found), /Durability/);
});
