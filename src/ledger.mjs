import { encodeFixture } from './fixtures.mjs';

const row = (owner, role, kind, start, end) => ({ owner, role, kind, start, end });

function reference(state) {
  if (state !== 'dock' && state !== 'docks') throw new TypeError('Unknown Shipwright fixture');
  const expected = [
    row('$', 'tag', 'framing', 0, 4), row('$', 'present', 'framing', 4, 8),
    row('$', 'count', 'framing', 8, 12), row('$[0]', 'tag', 'framing', 12, 16),
    row('$[0]', 'len', 'framing', 16, 20), row('$[0]', 'text', 'data', 20, 24),
    row('$[1]', 'tag', 'framing', 24, 28), row('$[1]', 'present', 'framing', 28, 32),
    row('$[1]', 'count', 'framing', 32, 36), row('$[1][0]', 'tag', 'framing', 36, 40),
    row('$[1][0]', 'len', 'framing', 40, 44),
    row('$[1][0]', 'text', 'data', 44, state === 'dock' ? 48 : 49)
  ];
  if (state === 'docks') expected.push(row('$[1][0]', 'pad', 'padding', 49, 52));
  return expected;
}

export function verifyOwnership(state, size, rows) {
  const expected = reference(state);
  const limit = expected.at(-1).end;
  if (size !== limit) throw new Error(state + ' SDK size: ' + size + '; expected ' + limit);
  const actualAt = Array(size).fill(null);
  const expectedAt = Array(size).fill(null);
  for (const r of expected) expectedAt.fill(r, r.start, r.end);
  for (const [index, r] of rows.entries()) {
    if (!r || typeof r !== 'object' || typeof r.owner !== 'string' || !r.owner ||
        typeof r.role !== 'string' || !r.role ||
        !['framing', 'data', 'padding'].includes(r.kind) ||
        !Number.isInteger(r.start) || !Number.isInteger(r.end))
      throw new Error(state + ' invalid row syntax at index ' + index);
    if (r.start < 0 || r.end > size || r.start >= r.end)
      throw new Error(state + ' out-of-bounds or empty ' + r.owner + ' [' + r.start + ',' + r.end + ')');
    for (let i = r.start; i < r.end; i++) {
      if (actualAt[i]) throw new Error(state + ' overlap at offset ' + i + ' (' + r.owner + ')');
      actualAt[i] = r;
    }
  }
  // Coverage first. A shortened row must not hide a later missing byte.
  for (let i = 0; i < size; i++) {
    if (!actualAt[i]) throw new Error(state + ' gap at offset ' + i + ' (' + expectedAt[i].owner + ')');
  }
  // Owner and role for the whole stream before comparing exact row shapes.
  for (let i = 0; i < size; i++) {
    const found = actualAt[i];
    const want = expectedAt[i];
    if (want.owner !== found.owner || want.role !== found.role)
      throw new Error(state + ' ownership [' + i + ',' + (i + 1) + '): expected ' +
        want.owner + ' ' + want.role + '; observed ' + found.owner + ' ' + found.role);
  }
  for (let i = 0; i < size; i++) {
    const found = actualAt[i];
    const want = expectedAt[i];
    if (want.kind !== found.kind || want.start !== found.start || want.end !== found.end)
      throw new Error(state + ' interval/category mismatch ' + want.owner + ' ' + want.role +
        ' at offset ' + i);
  }
}

export function inspectFixture(state) {
  const bytes = encodeFixture(state);
  const rows = [];
  const boxes = [];
  let offset = 0;

  function mismatch(owner, start, end, message) {
    throw new Error(state + ' ' + owner + ' [' + start + ',' + end + '): ' + message);
  }
  function range(owner, role, kind, width) {
    const start = offset;
    const end = start + width;
    if (end > bytes.length) mismatch(owner, start, end, 'truncated ' + role);
    rows.push(row(owner, role, kind, start, end));
    offset = end;
    return bytes.subarray(start, end);
  }
  function word(owner, role, required) {
    const start = offset;
    const value = range(owner, role, 'framing', 4).readUInt32BE(0);
    if (value !== required) mismatch(owner, start, offset, role + ' ' + value + '; expected ' + required);
    return value;
  }
  function vector(owner, count) {
    word(owner, 'tag', 16);
    word(owner, 'present', 1);
    word(owner, 'count', count);
  }
  function boxed(owner, decode) {
    const box = { owner, start: offset, end: offset };
    boxes.push(box);
    decode();
    box.end = offset;
  }
  function string(owner, expected) {
    word(owner, 'tag', 14);
    const length = word(owner, 'len', Buffer.byteLength(expected, 'ascii'));
    const start = offset;
    if (!range(owner, 'text', 'data', length).equals(Buffer.from(expected, 'ascii')))
      mismatch(owner, start, offset, 'payload mismatch');
    const pad = (4 - length % 4) % 4;
    const padStart = offset;
    if (pad && range(owner, 'pad', 'padding', pad).some((byte) => byte !== 0))
      mismatch(owner, padStart, offset, 'nonzero padding');
  }

  boxed('$', () => {
    vector('$', 2);
    boxed('$[0]', () => string('$[0]', 'deck'));
    boxed('$[1]', () => {
      vector('$[1]', 1);
      boxed('$[1][0]', () => string('$[1][0]', state));
    });
  });
  if (offset !== bytes.length) mismatch('$', offset, bytes.length, 'unconsumed SDK bytes');
  verifyOwnership(state, bytes.length, rows);
  return { state, bytes, rows, boxes };
}
