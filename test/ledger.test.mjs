import assert from 'node:assert/strict';
import test from 'node:test';
import { nativeToScVal } from '@stellar/stellar-sdk';
import { inspectFixture, verifyOwnership } from '../src/ledger.mjs';

function snapshot(rows, length) {
  const totals = { framing: 0, data: 0, padding: 0 };
  const owners = Array(length).fill(null);
  for (const r of rows) for (let i = r.start; i < r.end; i++) {
    assert.ok(i >= 0 && i < length && owners[i] === null, 'exclusive index ' + i);
    totals[r.kind]++;
    owners[i] = [r.owner, r.role, r.kind];
  }
  assert.ok(owners.every(Boolean), 'full coverage');
  return { totals, owners };
}

for (const [state, n, counts] of [
  ['dock', 48, { framing: 40, data: 8, padding: 0 }],
  ['docks', 52, { framing: 40, data: 9, padding: 3 }]
]) test(state + ': SDK bytes, roles and inclusive boxes agree', () => {
  const { bytes, rows, boxes } = inspectFixture(state);
  assert.deepEqual(bytes, Buffer.from(nativeToScVal(['deck', [state]]).toXdr()));
  assert.equal(bytes.length, n);
  assert.deepEqual(boxes.map(({ owner, start, end }) => [owner, start, end]), [
    ['$', 0, n], ['$[0]', 12, 24], ['$[1]', 24, n], ['$[1][0]', 36, n]
  ]);
  const expected = [
    ['$', 'tag', 'framing', 0, 4], ['$', 'present', 'framing', 4, 8],
    ['$', 'count', 'framing', 8, 12], ['$[0]', 'tag', 'framing', 12, 16],
    ['$[0]', 'len', 'framing', 16, 20], ['$[0]', 'text', 'data', 20, 24],
    ['$[1]', 'tag', 'framing', 24, 28], ['$[1]', 'present', 'framing', 28, 32],
    ['$[1]', 'count', 'framing', 32, 36], ['$[1][0]', 'tag', 'framing', 36, 40],
    ['$[1][0]', 'len', 'framing', 40, 44], ['$[1][0]', 'text', 'data', 44, n === 48 ? 48 : 49]
  ];
  if (n === 52) expected.push(['$[1][0]', 'pad', 'padding', 49, 52]);
  assert.deepEqual(rows.map(({ owner, role, kind, start, end }) =>
    [owner, role, kind, start, end]), expected);
  assert.deepEqual(snapshot(rows, n).totals, counts);
  assert.doesNotThrow(() => verifyOwnership(state, n, rows));
});

for (const state of ['dock', 'docks']) test(state + ': negative range controls', () => {
  const { bytes, rows } = inspectFixture(state);
  const n = bytes.length;
  const reference = snapshot(rows, n);
  const copy = () => rows.map((r) => ({ ...r }));
  const gap = copy();
  gap[2].end = 11;
  assert.throws(() => verifyOwnership(state, n, gap), /gap at offset 11/);
  const overlap = copy();
  overlap[2].end = 13;
  assert.throws(() => verifyOwnership(state, n, overlap), /overlap at offset 12/);

  const malformed = copy();
  malformed[0].start = '0';
  assert.throws(() => verifyOwnership(state, n, malformed), /invalid row syntax at index 0/);

  const wrong = copy();
  wrong[2].end = 11;
  wrong[3].start = 11;
  const check = snapshot(wrong, n);
  assert.equal(check.owners.length, bytes.length);
  assert.deepEqual(check.totals, reference.totals);
  assert.deepEqual(check.owners.map((r) => r[2]), reference.owners.map((r) => r[2]));
  assert.deepEqual(check.owners.flatMap((r, i) =>
    r[0] === reference.owners[i][0] && r[1] === reference.owners[i][1] ? [] : [i]), [11]);
  assert.throws(() => verifyOwnership(state, n, wrong), (err) =>
    err.message === state + ' ownership [11,12): expected $ count; observed $[0] tag');

  const split = copy();
  const [part] = split.splice(2, 1, { ...split[2], end: 10 }, { ...split[2], start: 10 });
  assert.equal(part.end, 12);
  assert.deepEqual(snapshot(split, n), reference);
  assert.throws(() => verifyOwnership(state, n, split), /interval\/category mismatch \$ count at offset 8/);

  const roleOnly = copy();
  roleOnly[2].role = 'tag';
  assert.throws(() => verifyOwnership(state, n, roleOnly), (err) =>
    err.message === state + ' ownership [8,9): expected $ count; observed $ tag');
  const ownerOnly = copy();
  ownerOnly[2].owner = '$[0]';
  assert.throws(() => verifyOwnership(state, n, ownerOnly), (err) =>
    err.message === state + ' ownership [8,9): expected $ count; observed $[0] count');
});
