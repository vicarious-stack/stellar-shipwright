import { createInterface } from 'node:readline';
import { stdin, stdout, stderr } from 'node:process';

let state = 'dock';
let input;
try {
  const { inspectFixture } = await import('./ledger.mjs');
  const { renderFrame } = await import('./frame.mjs');
  const show = () => stdout.write(renderFrame(inspectFixture(state)));
  show();
  input = createInterface({ input: stdin, terminal: false, crlfDelay: Infinity });
  for await (const line of input) {
    if (line !== '') continue;
    state = state === 'dock' ? 'docks' : 'dock';
    show();
  }
} catch (error) {
  stderr.write('Shipwright ' + state + ': ' + error.message + '\n');
  process.exitCode = 1;
} finally {
  if (input) {
    input.close();
    stdin.pause();
  }
}
