// Walk the XDR bytes of any Stellar ScVal and give every byte to exactly one row.
// Rows are half-open ranges [start,end) labelled by owner, role and kind.
// Boxes are the inclusive span of each value, nested values included.

const TYPES = ['bool', 'void', 'error', 'u32', 'i32', 'u64', 'i64', 'timepoint', 'duration',
  'u128', 'i128', 'u256', 'i256', 'bytes', 'string', 'symbol', 'vec', 'map', 'address',
  'contract instance', 'ledger key contract instance', 'ledger key nonce'];
const FIXED = { bool: 4, u32: 4, i32: 4, u64: 8, i64: 8, timepoint: 8, duration: 8,
  u128: 16, i128: 16, u256: 32, i256: 32, 'ledger key nonce': 8 };
const MAX_DEPTH = 64;

export function walk(bytes) {
  const rows = [];
  const boxes = [];
  let offset = 0;

  function fail(owner, message) {
    throw new Error(owner + ' at byte ' + offset + ': ' + message);
  }
  function range(owner, role, kind, width) {
    const start = offset;
    const end = start + width;
    if (end > bytes.length) fail(owner, 'truncated ' + role);
    rows.push({ owner, role, kind, start, end });
    offset = end;
    return bytes.subarray(start, end);
  }
  const word = (owner, role) => range(owner, role, 'framing', 4).readUInt32BE(0);
  const data = (owner, role, width) => range(owner, role, 'data', width);

  /** Variable-length payload: a length word, the bytes, then zero padding to a multiple of 4. */
  function opaque(owner) {
    const length = word(owner, 'len');
    if (length) data(owner, 'text', length);
    const pad = (4 - length % 4) % 4;
    if (pad && range(owner, 'pad', 'padding', pad).some((byte) => byte !== 0)) {
      fail(owner, 'nonzero padding');
    }
  }

  function address(owner) {
    const kind = word(owner, 'address type');
    if (kind === 0) word(owner, 'key type');
    else if (kind === 2) data(owner, 'muxed id', 8);
    else if (kind === 3) word(owner, 'id type');
    else if (kind !== 1 && kind !== 4) fail(owner, 'unknown address type ' + kind);
    data(owner, 'id', 32);
  }

  function value(owner, depth) {
    if (depth > MAX_DEPTH) fail(owner, 'nested deeper than ' + MAX_DEPTH);
    const box = { owner, type: '', start: offset, end: offset };
    boxes.push(box);
    const tag = word(owner, 'tag');
    const type = TYPES[tag];
    box.type = type;
    if (Object.hasOwn(FIXED, type)) data(owner, 'value', FIXED[type]);
    else if (type === 'bytes' || type === 'string' || type === 'symbol') opaque(owner);
    else if (type === 'address') address(owner);
    else if (type === 'error') { word(owner, 'error type'); data(owner, 'value', 4); }
    else if (type === 'vec' || type === 'map') {
      const present = word(owner, 'present');
      if (present > 1) fail(owner, 'invalid presence flag ' + present);
      if (present) {
        const count = word(owner, 'count');
        for (let i = 0; i < count; i++) {
          if (type === 'vec') value(owner + '[' + i + ']', depth + 1);
          else {
            value(owner + '{' + i + '}.key', depth + 1);
            value(owner + '{' + i + '}.val', depth + 1);
          }
        }
      }
    } else if (type !== 'void' && type !== 'ledger key contract instance') {
      fail(owner, 'unsupported value type ' + (type ?? tag));
    }
    box.end = offset;
  }

  value('$', 0);
  if (offset !== bytes.length) fail('$', 'unconsumed bytes after the value');
  return { rows, boxes };
}
