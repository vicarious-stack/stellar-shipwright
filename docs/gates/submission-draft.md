# Shipwright — DoraHacks submission draft

Ready to paste. The entrant signs in to DoraHacks, fills the form and presses Submit; none of that has been done.

| Field | Value |
| --- | --- |
| BUIDL name | Shipwright |
| One-line summary | See where every byte of a Soroban value goes, and why one extra letter can cost four bytes. |
| Event and track | Stellar Hacks: Full Orbit, open pool (developer tooling) |
| Repository | https://github.com/vicarious-stack/stellar-shipwright |
| Stack | Stellar JavaScript SDK 17.4.0, Soroban Rust SDK 30.0.0, Stellar RPC, Node terminal app |
| Demo video | [Captioned demo video](https://github.com/vicarious-stack/stellar-shipwright/releases/tag/demo-walkthrough) |
| Live link | None; runs locally with `npm ci && npm start` |
| Team | Solo entrant with AI assistance. Confirm profile details when filing. |

## Description

XDR adds type tags, length words and padding around your data, so the size of a Soroban value is rarely the size of its contents. Changing "dock" to "docks" inside a nested value adds four bytes: one letter and three bytes of padding.

Shipwright is a terminal tool that boxes each nested field and assigns every byte to exactly one range, labelled framing, data or padding. The demo switches the two teaching values with one Enter. The same values are stored in a project contract on Stellar Testnet, and the tool reads them back and boxes the ledger's own bytes.

It also prints a byte table for any JSON value, any base64 ScVal, or a value stored under a symbol key in any Testnet contract.

Limits: sizes cover the value's XDR only, not the whole ledger entry, and there is no fee estimate. No workshop has used it yet.

## How to run

```sh
npm ci
npm start
```

Press Enter. For the on-chain bytes, `npm run testnet`. Node 22.12 or later, no environment variables.

## Stellar Testnet evidence

- Contract: https://lab.stellar.org/r/testnet/contract/CCKXXXJE5YSDW4VIRIIUDPTKK6V7PPKDPUQIEJMGNYJWHBXE6GY2ZZNR
- Deploy transaction: https://stellar.expert/explorer/testnet/tx/6b2b57ba110583a5f30927b5295abb982970982b0e3520089927454d8344a8bf
- Re-check: `npm run verify:testnet`

[Event requirements](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)
