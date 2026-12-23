import { scValToNative, xdr } from '@stellar/stellar-sdk';
import { walk } from './walk.mjs';

/** Keep text from a ledger or a shell from moving the cursor or recolouring the terminal. */
const printable = (text) => text.replace(/[^ -~]/g,
  (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const clip = (text, width) => text.length > width ? text.slice(0, width - 3) + '...' : text;

/** One line per byte range, indented by nesting depth, for any ScVal. */
export function renderTable(bytes, title) {
  const { rows, boxes } = walk(bytes);
  xdr.ScVal.fromXdr(bytes); // the SDK must accept the same input
  const total = { framing: 0, data: 0, padding: 0 };
  for (const r of rows) total[r.kind] += r.end - r.start;
  const boxOf = new Map(boxes.map((box) => [box.owner, box]));
  const decode = (box) => {
    const native = scValToNative(xdr.ScVal.fromXdr(bytes.subarray(box.start, box.end)));
    return typeof native === 'string' ? JSON.stringify(native) : String(native);
  };

  const lines = rows.map((r) => {
    const box = boxOf.get(r.owner);
    const part = bytes.subarray(r.start, r.end);
    let note = '';
    if (r.role === 'tag') {
      note = box.type + ' ' + r.owner + ' = ' + (box.end - box.start) + ' B inclusive';
    } else if (r.role === 'len' || r.role === 'count') note = String(part.readUInt32BE(0));
    else if (r.role === 'value' && box.type !== 'error') note = decode(box);
    else if (r.role === 'text' && box.type !== 'bytes') note = decode(box);
    else if (r.role === 'id' && box.type === 'address') note = decode(box);
    const depth = r.owner.split(/[[{]/).length - 1;
    const hex = clip(part.toString('hex'), 19);
    return ('  '.repeat(depth) + '[' + r.start + ',' + r.end + ')').padEnd(16) +
      r.kind.padEnd(8) + r.role.padEnd(13) + hex.padEnd(20) + clip(printable(note), 60);
  });
  return [
    'Shipwright | ' + title + ': ' + bytes.length + ' bytes = ' + total.framing + ' framing + ' +
      total.data + ' data + ' + total.padding + ' padding',
    ...lines.map((line) => line.trimEnd()),
    ''
  ].join('\n');
}
