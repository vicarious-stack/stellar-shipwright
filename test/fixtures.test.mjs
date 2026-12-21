import assert from 'node:assert/strict';
import test from 'node:test';
import { nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { encodeFixture } from '../src/fixtures.mjs';

const sdk = (value) => Buffer.from(nativeToScVal(value).toXdr());

for (const [state, total, tail] of [
  ['dock', 48, '646f636b'],
  ['docks', 52, '646f636b73000000']
]) {
  test(state + ': whole SDK fixture and independent subtree slices', () => {
    const actual = encodeFixture(state);
    const tree = ['deck', [state]];
    assert.ok(Buffer.isBuffer(actual));
    assert.equal(actual.length, total);
    assert.deepEqual(actual, sdk(tree));
    assert.deepEqual(scValToNative(xdr.ScVal.fromXdr(actual)), tree);
    assert.deepEqual(actual.subarray(12, 24), sdk('deck'));
    assert.deepEqual(actual.subarray(24, total), sdk([state]));
    assert.deepEqual(actual.subarray(36, total), sdk(state));
    assert.equal(actual.subarray(12, 24).toString('hex'), '0000000e000000046465636b');
    for (const [offset, word] of [16, 1, 2, 14, 4, 16, 1, 1, 14, state.length]
      .map((word, index) => [index < 5 ? index * 4 : index * 4 + 4, word]))
      assert.equal(actual.readUInt32BE(offset), word, 'word at ' + offset);
    assert.equal(actual.subarray(44).toString('hex'), tail);
  });
}
test('only the two literal states are valid', () => {
  for (const value of [undefined, 'deck', 'docks!', ['deck', ['dock']]])
    assert.throws(() => encodeFixture(value), /Unknown Shipwright fixture/);
});
