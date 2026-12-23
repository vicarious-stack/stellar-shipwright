import { readFileSync } from 'node:fs';
import { rpc, xdr } from '@stellar/stellar-sdk';

export const RPC_URL = 'https://soroban-testnet.stellar.org';

/** The contract this project deployed; see testnet/deployment.json. */
export const deployment = JSON.parse(
  readFileSync(new URL('../testnet/deployment.json', import.meta.url), 'utf8'));

/** Read the stored value of one contract-data entry and return its ScVal bytes. */
export async function readStored(contract, key, durability = 'persistent',
  server = new rpc.Server(RPC_URL, { timeout: 15000 })) {
  if (durability !== 'persistent' && durability !== 'temporary') {
    throw new TypeError('Durability must be persistent or temporary');
  }
  const entry = await server.getContractData(contract, key,
    durability === 'temporary' ? rpc.Durability.Temporary : rpc.Durability.Persistent)
    .catch((error) => {
      throw new Error('Could not read that entry from Testnet: ' +
        (error.message ?? 'no such entry, or it has expired'));
    });
  return {
    bytes: Buffer.from(entry.val.contractData.val.toXdr()),
    modifiedLedger: entry.lastModifiedLedgerSeq,
    liveUntilLedger: entry.liveUntilLedgerSeq
  };
}

export const symbolKey = (name) => xdr.ScVal.scvSymbol(name);
