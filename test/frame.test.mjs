import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectFixture } from '../src/ledger.mjs';
import { renderFrame } from '../src/frame.mjs';

for (const [state, n] of [['dock', 48], ['docks', 52]]) test(state + ': readable bounded frame', () => {
  const text = renderFrame(inspectFixture(state));
  const lines = text.trimEnd().split('\n');
  assert.equal(lines[0], 'Shipwright | SDK: ' + n + ' bytes' + (n === 52 ? ' (+4)' : ''));
  assert.equal(lines.at(-1), n === 52 ? 'Press Enter: docks -> dock' : 'Press Enter: dock -> docks');
  assert.ok(lines.length <= 23 && lines.every((line) => /^[ -~]{1,80}$/.test(line)));
  assert.match(text, /sibling deck \|\s+12 B inclusive \[12,24\)/);
  assert.match(text, /edited dock[s]? \|\s+\d+ B inclusive \[36,\d+\)/);
  if (n === 48) {
    assert.match(text, /DATA text \[44,48\) dock \(4 bytes\)/);
    assert.match(text, /PADDING 0 bytes/);
    assert.doesNotMatch(text, /NEW DATA|NEW PADDING/);
  } else {
    assert.match(text, /DATA text \[44,49\) dock \+ s/);
    assert.match(text, /NEW DATA \[48,49\) 73/);
    assert.match(text, /NEW PADDING pad \[49,52\) 00 00 00/);
  }
});
