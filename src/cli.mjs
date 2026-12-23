import { createInterface } from 'node:readline';
import { argv, stdin, stdout, stderr } from 'node:process';

const usage = `Usage:
  node src/cli.mjs                     teaching demo: press Enter to go from 48 to 52 bytes
  node src/cli.mjs testnet             the same demo, with the bytes read from Stellar Testnet
  node src/cli.mjs value [json]        byte table for a JSON value (reads stdin if omitted)
  node src/cli.mjs xdr [base64]        byte table for any ScVal XDR (reads stdin if omitted)
  node src/cli.mjs testnet <contract> <symbol> [persistent|temporary]
                                       byte table for a value stored by any Testnet contract
`;

async function readAll() {
  let text = '';
  for await (const chunk of stdin.setEncoding('utf8')) text += chunk;
  return text.trim();
}

/** Show dock; every empty line switches between dock and docks. */
async function toggle(models, renderFrame, source) {
  let state = 'dock';
  const show = () => stdout.write(renderFrame(models[state], source));
  show();
  const input = createInterface({ input: stdin, terminal: false, crlfDelay: Infinity });
  try {
    for await (const line of input) {
      if (line !== '') continue;
      state = state === 'dock' ? 'docks' : 'dock';
      show();
    }
  } finally {
    input.close();
    stdin.pause();
  }
}

async function main([mode, ...args]) {
  if (mode === '--help' || mode === '-h' || mode === 'help') return stdout.write(usage);
  if (mode !== undefined && !['testnet', 'value', 'xdr'].includes(mode)) {
    throw new Error('Unknown command ' + JSON.stringify(mode) + '\n' + usage);
  }
  // Loaded here so that a missing install is reported, not crashed on.
  const { inspectFixture } = await import('./ledger.mjs');
  const { renderFrame } = await import('./frame.mjs');
  const { renderTable } = await import('./table.mjs');

  if (mode === undefined) {
    return toggle({ dock: inspectFixture('dock'), docks: inspectFixture('docks') }, renderFrame, 'SDK');
  }
  if (mode === 'value') {
    const { nativeToScVal } = await import('@stellar/stellar-sdk');
    const text = args.length ? args.join(' ') : await readAll();
    let value;
    try {
      value = JSON.parse(text);
    } catch {
      throw new Error('Not valid JSON: ' + JSON.stringify(text) +
        '\nSome shells strip quotes from arguments; pipe the JSON in instead.');
    }
    return stdout.write(renderTable(Buffer.from(nativeToScVal(value).toXdr()), 'SDK'));
  }
  if (mode === 'xdr') {
    const text = args[0] ?? await readAll();
    const bytes = Buffer.from(text, 'base64');
    if (!bytes.length || bytes.toString('base64') !== text) throw new Error('Expected base64 ScVal XDR');
    return stdout.write(renderTable(bytes, 'XDR'));
  }

  const { deployment, readStored, symbolKey } = await import('./testnet.mjs');
  if (args.length) {
    const [contract, name, durability] = args;
    if (!name) throw new Error('Give a contract ID and a symbol key\n' + usage);
    const stored = await readStored(contract, symbolKey(name), durability);
    return stdout.write(renderTable(stored.bytes, 'Testnet'));
  }
  const models = {};
  for (const name of ['dock', 'docks']) {
    const stored = await readStored(deployment.contract, symbolKey(name));
    models[name] = inspectFixture(name, stored.bytes);
  }
  stdout.write('Read from Stellar Testnet contract ' + deployment.contract + '\n');
  return toggle(models, renderFrame, 'Testnet');
}

try {
  await main(argv.slice(2));
} catch (error) {
  stderr.write('Shipwright: ' + error.message + '\n');
  process.exitCode = 1;
}
