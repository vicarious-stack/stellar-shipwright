// Re-check that the project's own account deployed the contract and that the ledger holds
// the exact bytes Shipwright teaches.
//   npm run verify:testnet               check against Stellar Testnet
//   npm run verify:testnet -- --offline  check only the committed record
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hash, Keypair, Networks, rpc, StrKey, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { encodeFixture } from '../src/fixtures.mjs';
import { inspectFixture } from '../src/ledger.mjs';
import { deployment, readStored, RPC_URL, symbolKey } from '../src/testnet.mjs';

const offline = process.argv.includes('--offline');
const hex = (bytes) => Buffer.from(bytes).toString('hex');

// The signed envelope alone shows who deployed which code to which contract ID.
const tx = TransactionBuilder.fromXDR(deployment.deployEnvelopeXdr, Networks.TESTNET);
assert.equal(hex(tx.hash()), deployment.deployTransaction, 'envelope hashes to the recorded ID');
assert.equal(tx.source, deployment.account, 'source is the project burner');
const signer = Keypair.fromPublicKey(deployment.account);
assert.ok(tx.signatures.some((s) => signer.verify(tx.hash(), s.signature)), 'signed by the burner');
const create = tx.operations[0].func.createContract;
const preimage = xdr.HashIdPreimage.envelopeTypeContractId(new xdr.HashIdPreimageContractId({
  networkId: hash(Buffer.from(Networks.TESTNET)),
  contractIdPreimage: create.contractIdPreimage
}));
assert.equal(StrKey.encodeContract(hash(Buffer.from(preimage.toXdr()))), deployment.contract,
  'that transaction creates the recorded contract');

const values = {};
for (const name of ['dock', 'docks']) {
  values[name] = Buffer.from(deployment.values[name].base64, 'base64');
  assert.deepEqual(values[name], encodeFixture(name), name + ' record matches the SDK encoding');
}

if (!offline) {
  const response = await fetch('https://horizon-testnet.stellar.org/transactions/' +
    deployment.deployTransaction);
  assert.equal(response.status, 200,
    'Horizon Testnet has the deployment (a Testnet reset erases it; try --offline)');
  const live = await response.json();
  assert.equal(live.successful, true, 'deployment succeeded');
  assert.equal(live.envelope_xdr, deployment.deployEnvelopeXdr);
  const server = new rpc.Server(RPC_URL, { timeout: 15000 });
  const wasm = await server.getContractWasmByContractId(deployment.contract);
  assert.equal(createHash('sha256').update(wasm).digest('hex'), deployment.wasmSha256,
    'deployed Wasm matches the record');
  for (const name of ['dock', 'docks']) {
    const stored = await readStored(deployment.contract, symbolKey(name), 'persistent', server);
    assert.deepEqual(stored.bytes, values[name], name + ' on the ledger');
  }
}

console.log((offline ? 'Offline record' : 'Live Stellar Testnet') + ' check passed');
console.log('  contract    ' + deployment.contract);
console.log('  deployed by ' + deployment.account);
console.log('  deploy tx   ' + deployment.deployTransaction + ' (ledger ' + deployment.deployLedger + ')');
for (const name of ['dock', 'docks']) {
  const { bytes, rows } = inspectFixture(name, values[name]);
  console.log('  ' + name.padEnd(6) + bytes.length + ' bytes in ' + rows.length + ' accounted ranges');
}
