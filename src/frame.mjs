const interval = (start, end) => '[' + start + ',' + end + ')';

function panel(title, width, body) {
  const top = '+- ' + title + ' ';
  if (top.length >= width || body.some((line) => line.length > width - 4))
    throw new Error('Panel exceeds width: ' + title);
  return [
    top.padEnd(width - 1, '-') + '+',
    ...body.map((line) => '| ' + line.padEnd(width - 4) + ' |'),
    '+'.padEnd(width - 1, '-') + '+'
  ];
}

export function renderFrame(model, source = 'SDK') {
  const { bytes, state, rows, boxes } = model;
  const after = state === 'docks';
  const span = (box) => (box.end - box.start) + ' B inclusive ' + interval(box.start, box.end);
  const owned = (owner) => rows.filter((r) => r.owner === owner);
  const bytesOf = (r) => bytes.subarray(r.start, r.end);
  const fmt = (r) => {
    const where = interval(r.start, r.end);
    if (r.kind === 'data') {
      const text = bytesOf(r).toString('ascii');
      const display = after && r.owner === '$[1][0]' ? text.slice(0, -1) + ' + ' + text.at(-1) : text;
      const length = r.end - r.start;
      const highlight = after && r.owner === '$[1][0]'
        ? '; NEW DATA ' + interval(r.end - 1, r.end) + ' ' +
          bytes.subarray(r.end - 1, r.end).toString('hex')
        : '';
      return 'DATA ' + r.role + ' ' + where + ' ' + display + ' (' + length + ' bytes)' + highlight;
    }
    if (r.kind === 'padding') {
      return 'NEW PADDING ' + r.role + ' ' + where + ' ' +
        Array.from(bytesOf(r), (n) => n.toString(16).padStart(2, '0')).join(' ') +
          ' (' + (r.end - r.start) + ' bytes)';
    }
    return 'FRAMING ' + r.role + ' ' + where + ' ' + bytesOf(r).toString('hex');
  };

  const edit = owned('$[1][0]');
  const editedBox = panel('edited ' + state + ' | ' + span(boxes[3]), 68, [
    ...edit.slice(0, 3).map(fmt),
    ...(after ? [fmt(edit[3])] : ['PADDING 0 bytes'])
  ]);
  const sibling = panel('sibling deck | ' + span(boxes[1]), 72, owned('$[0]').map(fmt));
  const inner = panel('inner vector | ' + span(boxes[2]), 72, [...owned('$[1]').map(fmt), ...editedBox]);
  const root = panel('root vector | ' + span(boxes[0]), 76, [...owned('$').map(fmt), ...sibling, ...inner]);
  const added = after ? edit[3].end - edit[3].start + 1 : 0;
  return [
    'Shipwright | ' + source + ': ' + bytes.length + ' bytes' + (after ? ' (+' + added + ')' : ''),
    ...root,
    'Press Enter: ' + (after ? 'docks -> dock' : 'dock -> docks'),
    ''
  ].join('\n');
}
