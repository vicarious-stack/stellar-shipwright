import assert from 'node:assert/strict';
import test from 'node:test';
import { Address, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk';
import { renderTable } from '../src/table.mjs';
import { walk } from '../src/walk.mjs';

const encode = (value) => Buffer.from(value.toXdr());
const account = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 7));
const contract = StrKey.encodeContract(Buffer.alloc(32, 9));
const samples = {
  bool: nativeToScVal(true),
  void: nativeToScVal(null),
  u32: nativeToScVal(7, { type: 'u32' }),
  i64: nativeToScVal(-5n, { type: 'i64' }),
  i128: nativeToScVal(10n ** 30n, { type: 'i128' }),
  u256: nativeToScVal(1n << 200n, { type: 'u256' }),
  bytes: nativeToScVal(Buffer.from([1, 2, 3, 4, 5])),
  emptyString: nativeToScVal(''),
  symbol: nativeToScVal('dock', { type: 'symbol' }),
  account: new Address(account).toScVal(),
  contract: new Address(contract).toScVal(),
  nested: nativeToScVal({ seats: [1, 2], venue: 'deck' })
};

test('every byte of every sample value belongs to exactly one range', () => {
  for (const [name, value] of Object.entries(samples)) {
    const bytes = encode(value);
    const { rows, boxes } = walk(bytes);
    let next = 0;
    for (const r of rows) {
      assert.equal(r.start, next, name + ' has a gap or overlap at ' + next);
      assert.ok(r.end > r.start, name + ' has an empty range');
      next = r.end;
    }
    assert.equal(next, bytes.length, name);
    assert.deepEqual([boxes[0].start, boxes[0].end], [0, bytes.length], name);
  }
});

test('the table reports totals and decoded values', () => {
  const table = renderTable(encode(samples.nested), 'SDK');
  const [head] = table.split('\n');
  assert.match(head, new RegExp('^Shipwright \\| SDK: ' + encode(samples.nested).length + ' bytes = '));
  assert.match(table, /string \$\{1\}\.val = 12 B inclusive/);
  assert.match(table, /"deck"/);
  assert.match(renderTable(encode(samples.account), 'SDK'), new RegExp(account.slice(0, 20)));
});

test('text from a value cannot send control codes to the terminal', () => {
  const table = renderTable(encode(nativeToScVal('a\u001b[2Jb\u009bc')), 'XDR');
  assert.match(table, /^[\n -~]*$/);
});

test('truncated, padded, trailing and unknown input is refused', () => {
  const good = encode(nativeToScVal('docks'));
  assert.throws(() => walk(good.subarray(0, good.length - 1)), /truncated pad/);
  assert.throws(() => walk(Buffer.concat([good, Buffer.alloc(4)])), /unconsumed bytes/);
  const dirty = Buffer.from(good);
  dirty[dirty.length - 1] = 1;
  assert.throws(() => walk(dirty), /nonzero padding/);
  assert.throws(() => walk(Buffer.from([0, 0, 0, 99])), /unsupported value type 99/);
  const huge = encode(xdr.ScVal.scvVec([]));
  huge.writeUInt32BE(0xffffffff, 8);
  assert.throws(() => walk(huge), /truncated tag/);
  const deep = Buffer.concat(Array(100).fill(Buffer.from([0, 0, 0, 16, 0, 0, 0, 1, 0, 0, 0, 1])));
  assert.throws(() => walk(deep), /nested deeper/);
});
