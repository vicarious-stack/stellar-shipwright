// Piped runs of the real CLI; these work on every platform.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { encodeFixture } from '../src/fixtures.mjs';

const run = (args, input = '') =>
  spawnSync(process.execPath, ['src/cli.mjs', ...args], { input, encoding: 'utf8' });

test('one empty line switches the demo from 48 to 52 bytes', () => {
  const still = run([]);
  assert.equal(still.status, 0, still.stderr);
  assert.equal(still.stdout.match(/^Shipwright \| /gm).length, 1);
  const once = run([], '\n');
  assert.match(once.stdout, /SDK: 48 bytes[^]*SDK: 52 bytes \(\+4\)[^]*NEW PADDING pad \[49,52\)/);
});

test('value and xdr print a byte table from stdin', () => {
  const value = run(['value'], '["deck",["docks"]]\n');
  assert.equal(value.status, 0, value.stderr);
  assert.match(value.stdout, /SDK: 52 bytes = 40 framing \+ 9 data \+ 3 padding/);
  const raw = run(['xdr'], encodeFixture('dock').toString('base64'));
  assert.match(raw.stdout, /XDR: 48 bytes = 40 framing \+ 8 data \+ 0 padding/);
});

test('bad input exits 1 with a reason', () => {
  for (const [args, input, reason] of [
    [['value'], '[deck]', /Not valid JSON/],
    [['xdr'], 'not base64!', /Expected base64/],
    [['bytes'], '', /Unknown command/],
    [['testnet', 'CABC'], '', /Give a contract ID and a symbol key/]
  ]) {
    const result = run(args, input);
    assert.equal(result.status, 1, args.join(' '));
    assert.match(result.stderr, reason);
  }
});
