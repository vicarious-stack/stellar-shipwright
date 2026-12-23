import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';

const ROOT = ['FRAMING tag [0,4) 00000010', 'FRAMING present [4,8) 00000001',
  'FRAMING count [8,12) 00000002'];
const SIBLING = ['FRAMING tag [12,16) 0000000e', 'FRAMING len [16,20) 00000004',
  'DATA text [20,24) deck (4 bytes)'];
const INNER = ['FRAMING tag [24,28) 00000010', 'FRAMING present [28,32) 00000001',
  'FRAMING count [32,36) 00000001'];
const prompt = (after) => 'Press Enter: ' + (after ? 'docks -> dock' : 'dock -> docks');
const count = (box) => 2 + box.rows.length + box.children.reduce((n, child) => n + count(child), 0);

function checkBox(lines, box, width) {
  assert.equal(lines.length, count(box));
  const { title, rows, children } = box;
  for (const line of lines) assert.equal(line.length, width);
  assert.equal(lines[0], ('+- ' + title + ' ').padEnd(width - 1, '-') + '+');
  assert.equal(lines.at(-1), '+'.padEnd(width - 1, '-') + '+');
  const body = lines.slice(1, -1).map((line) => {
    assert.ok(line.startsWith('| ') && line.endsWith(' |'), 'enclosing sides: ' + title);
    return line.slice(2, -2);
  });
  assert.deepEqual(body.splice(0, rows.length).map((s) => s.trimEnd()), rows, 'owned rows: ' + title);
  for (const child of children) checkBox(body.splice(0, count(child)), child, width - 4);
  assert.deepEqual(body, [], 'no unaccounted display rows: ' + title);
}

function checkFrame(frame, after) {
  const lines = frame.split('\n');
  const end = after ? 52 : 48;
  assert.ok(lines.length <= 23 && lines.every((line) => /^[ -~]{1,80}$/.test(line)));
  assert.equal(lines.shift(), 'Shipwright | SDK: ' + end + ' bytes' + (after ? ' (+4)' : ''));
  assert.equal(lines.pop(), prompt(after));
  const edit = [
    'FRAMING tag [36,40) 0000000e',
    'FRAMING len [40,44) ' + (after ? '00000005' : '00000004'),
    ...(after ? ['DATA text [44,49) dock + s (5 bytes); NEW DATA [48,49) 73',
      'NEW PADDING pad [49,52) 00 00 00 (3 bytes)'] : ['DATA text [44,48) dock (4 bytes)', 'PADDING 0 bytes'])
  ];

  checkBox(lines, {
    title: 'root vector | ' + end + ' B inclusive [0,' + end + ')',
    rows: ROOT, children: [
      { title: 'sibling deck | 12 B inclusive [12,24)', rows: SIBLING, children: [] },
      {
        title: 'inner vector | ' + (end - 24) + ' B inclusive [24,' + end + ')',
        rows: INNER, children: [{
          title: 'edited ' + (after ? 'docks' : 'dock') + ' | ' + (end - 36) + ' B inclusive [36,' + end + ')',
          rows: edit, children: []
        }]
      }
    ]
  }, 76);
}

// These replay a real terminal through util-linux `script`; cli.test.mjs covers other platforms.
const skip = process.platform !== 'linux' && 'PTY replay needs Linux util-linux script';
const QUIET_MS = 300;
const RESPONSE_MS = 4000;
const SCHEDULING_MARGIN_MS = 350;
const NO_ENTER_MS = QUIET_MS + RESPONSE_MS + SCHEDULING_MARGIN_MS;

function bounded(promise, label, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out: ' + label)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function openPty(command) {
  const child = spawn('script', [
    '--quiet', '--echo', 'never', '--return', '--flush', '--command',
    'test -t 0 && test -t 1 && exec ' + command, '/dev/null'
  ], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  let stderr = '';
  let failure;
  let closed = false;

  child.stdout.setEncoding('utf8').on('data', (chunk) => { out += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  child.on('error', (error) => { failure = error; });
  child.stdin.on('error', (error) => { failure = error; });
  const exit = new Promise((resolve) => child.once('close', (code, signal) => {
    closed = true;
    resolve({ code, signal });
  }));

  function frame(after) {
    const marker = '\n' + prompt(after) + '\n';
    return new Promise((resolve, reject) => {
      const last = performance.now() + RESPONSE_MS;
      const timer = setInterval(() => {
        const plain = out.replace(/\r\n/g, '\n');
        const at = plain.indexOf(marker);
        if (at >= 0) {
          clearInterval(timer);
          out = plain.slice(at + marker.length);
          resolve(plain.slice(0, at + marker.length - 1));
        } else if (failure || closed || performance.now() > last || out.length > 8192) {
          clearInterval(timer);
          reject(failure || new Error('missing complete ' + (after ? 'after' : 'before') + ' frame'));
        }
      }, 10);
    });
  }

  function stillWaiting(phase = 'before Enter') {
    if (out.length !== 0) throw new Error('unsolicited stdout ' + phase);
    if (failure || closed) throw failure || new Error('child exited ' + phase);
  }

  async function waitForQuiet(duration = QUIET_MS, phase = 'before Enter') {
    const until = performance.now() + duration;
    stillWaiting(phase);
    while (performance.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      stillWaiting(phase);
    }
  }

  function enter() {
    stillWaiting();
    child.stdin.write('\n');
  }

  async function finish() {
    child.stdin.write('\x04');
    assert.deepEqual(await bounded(exit, 'EOF exit', 4000), { code: 0, signal: null });
    assert.equal(stderr, '');
    assert.equal(out, '', 'unexpected additional frame or output');
    assert.equal(failure, undefined);
  }

  async function clean() {
    if (closed) return;
    if (child.stdin.writable) child.stdin.write('\x04');
    try {
      await bounded(exit, 'PTY EOF cleanup', 500);
      return;
    } catch {
      child.kill('SIGTERM');
    }
    try {
      await bounded(exit, 'PTY terminate cleanup', 2500);
    } catch {
      child.kill('SIGKILL');
      child.stdin.destroy();
      child.stdout.destroy();
      child.stderr.destroy();
      await bounded(exit, 'PTY forced cleanup', 1000);
    }
  }

  return { frame, waitForQuiet, enter, finish, clean };
}

for (const lag of [0, 50]) test('preprinted second frame is rejected (delay ' + lag + ' ms)', { skip }, async () => {
  const first = 'static before\n' + prompt(false) + '\n';
  const second = 'static after\n' + prompt(true) + '\n';
  const code = lag === 0
    ? 'process.stdout.write(' + JSON.stringify(first + second) + ');process.stdin.resume()'
    : 'process.stdout.write(' + JSON.stringify(first) + ');setTimeout(()=>process.stdout.write(' +
      JSON.stringify(second) + '),' + lag + ');process.stdin.resume()';
  const pty = openPty("node -e '" + code + "'");
  try {
    await pty.frame(false);
    await assert.rejects(pty.waitForQuiet(), /unsolicited stdout before Enter/);
  } finally {
    await pty.clean();
  }
});

async function proveInputSwitch(command, inspectFrame) {
  // Matched control: normal start, same first frame, no Enter at all.
  const control = openPty(command);
  try {
    inspectFrame(await control.frame(false), false);
    await control.waitForQuiet(NO_ENTER_MS, 'during no-Enter control');
    await control.finish();
  } finally {
    await control.clean();
  }

  // Positive trial: fresh instance of the same command, exactly one Enter.
  const trial = openPty(command);
  try {
    inspectFrame(await trial.frame(false), false);
    await trial.waitForQuiet();
    trial.enter();
    inspectFrame(await trial.frame(true), true);
    await trial.finish();
  } finally {
    await trial.clean();
  }
}

const markerFrame = (after) => 'generic ' + (after ? 'after' : 'before') + '\n' + prompt(after);
const inspectMarker = (frame, after) => assert.equal(frame, markerFrame(after));
const nodeProbe = (code) => "node -e '" + code + "'";
const writeMarker = (after) => 'process.stdout.write(' + JSON.stringify(markerFrame(after) + '\n') + ')';

test('matched control rejects a one-second timer that would pass the short guard', { skip }, async () => {
  const command = nodeProbe(writeMarker(false) + ';setTimeout(()=>' + writeMarker(true) +
    ',1000);process.stdin.resume()');
  await assert.rejects(proveInputSwitch(command, inspectMarker), /unsolicited stdout during no-Enter control/);
});

test('matched control accepts a generic input-driven child', { skip }, async () => {
  const command = nodeProbe('const r=require("node:readline").createInterface({input:process.stdin,terminal:false});' +
    writeMarker(false) + ';r.on("line",line=>{if(line==="")' + writeMarker(true) + '})');
  await proveInputSwitch(command, inspectMarker);
});

test('ordinary TTY entry shows both verified states after exactly one Enter', { skip }, async () => {
  await proveInputSwitch('node src/cli.mjs', checkFrame);
});
