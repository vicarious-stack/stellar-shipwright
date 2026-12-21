import { nativeToScVal } from '@stellar/stellar-sdk';

export function encodeFixture(state) {
  if (state !== 'dock' && state !== 'docks')
    throw new TypeError('Unknown Shipwright fixture; expected dock or docks');
  return Buffer.from(nativeToScVal(['deck', [state]]).toXdr());
}
