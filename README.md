# Shipwright

See where every byte of a Soroban value goes, and why one extra letter can cost four bytes.

Change `["deck", ["dock"]]` to `["deck", ["docks"]]` and the encoded value grows from 48 to 52 bytes: one new byte of text and three bytes of padding. Shipwright boxes each nested field and accounts for every byte as **framing**, **data** or **padding**, with no gaps and no overlaps.

**For:** Stellar workshop instructors explaining XDR, and Soroban developers who want to know why a stored value is larger than its contents. This is a hackathon demo; no workshop has used it yet.

[Watch the demo video](https://github.com/vicarious-stack/stellar-shipwright/releases/tag/demo-walkthrough) (1:54, captioned MP4).

## How to run

Needs Node.js 22.12 or later and npm. Tested on Windows and Linux.

```sh
npm ci
npm start
```

A 48-byte screen appears. Press **Enter** to switch to `docks` (52 bytes), Enter again to switch back, **Ctrl+C** to quit. Use a terminal at least 80 columns wide. No secrets and no environment variables; this command needs no network.

Run the same demo with the bytes read from Stellar Testnet:

```sh
npm run testnet
```

### Inspect your own values

```sh
echo '["deck",{"seats":[1,2]}]' | node src/cli.mjs value
```

```sh
echo AAAAEAAAAAEAAAACAAAADgAAAARkZWNrAAAAEAAAAAEAAAABAAAADgAAAARkb2Nr | node src/cli.mjs xdr
```

```sh
node src/cli.mjs testnet CCKXXXJE5YSDW4VIRIIUDPTKK6V7PPKDPUQIEJMGNYJWHBXE6GY2ZZNR docks
```

`value` encodes JSON with the Stellar SDK's `nativeToScVal`. `xdr` takes any base64 `ScVal`, for example from the Stellar CLI or Lab. `testnet <contract> <symbol> [persistent|temporary]` reads the value stored under a symbol key in any Testnet contract.

## Stellar Testnet proof

A small contract ([source](contracts/testnet-proof/src/lib.rs)) stores the two teaching values in persistent storage. It has a constructor and no other functions.

| Item | Value |
| --- | --- |
| Contract | [`CCKXXXJE5YSDW4VIRIIUDPTKK6V7PPKDPUQIEJMGNYJWHBXE6GY2ZZNR`](https://lab.stellar.org/r/testnet/contract/CCKXXXJE5YSDW4VIRIIUDPTKK6V7PPKDPUQIEJMGNYJWHBXE6GY2ZZNR) |
| Deploy transaction | [`6b2b57ba110583a5f30927b5295abb982970982b0e3520089927454d8344a8bf`](https://stellar.expert/explorer/testnet/tx/6b2b57ba110583a5f30927b5295abb982970982b0e3520089927454d8344a8bf) |
| Wasm upload | [`f8c8be4e9dbbca0e056bb91f31b01231a4fa3d95c502a94c188813898be32fda`](https://stellar.expert/explorer/testnet/tx/f8c8be4e9dbbca0e056bb91f31b01231a4fa3d95c502a94c188813898be32fda) |
| Deployer (project burner) | [`GBCZTFRHHAUWDLOVQY27BAMAMAHVVHAN4K6YEQ4UC7C6EFOHKUJTTVRP`](https://stellar.expert/explorer/testnet/account/GBCZTFRHHAUWDLOVQY27BAMAMAHVVHAN4K6YEQ4UC7C6EFOHKUJTTVRP) |

```sh
npm run verify:testnet
```

The command checks the burner's signature on the deploy transaction, recomputes the contract ID from it, compares the deployed Wasm with the recorded hash, and reads both entries to confirm they are byte for byte what the SDK encodes. `npm run verify:testnet -- --offline` checks the committed record in [`testnet/deployment.json`](testnet/deployment.json) without a network. The entries' lifetime was extended to about ledger 8,400,000. A Testnet reset removes them; the offline check and `npm start` still work.

## How it works

| File | What it does |
| --- | --- |
| [`src/walk.mjs`](src/walk.mjs) | Walks any `ScVal`'s bytes into half-open ranges `[start,end)`, each labelled by owner, role and kind. |
| [`src/ledger.mjs`](src/ledger.mjs) | Checks the two teaching values against a hand-written reference, so a byte given to the neighbouring field fails even when the totals are right. |
| [`src/frame.mjs`](src/frame.mjs), [`src/table.mjs`](src/table.mjs) | Nested boxes for the demo; a byte table for everything else. |
| [`src/testnet.mjs`](src/testnet.mjs) | Read-only Stellar RPC calls. |

Stack: `@stellar/stellar-sdk` 17.4.0, plain JavaScript modules, Node's built-in test runner, and `soroban-sdk` 30.0.0 for the contract.

```sh
npm test
```

On Linux this also replays the demo in a real terminal through util-linux `script`; elsewhere those five tests are skipped and the piped CLI tests cover the switch. The contract test is `cargo test` in `contracts/testnet-proof`.

## Limits

- Sizes are those of the value's XDR only. The ledger entry also holds the contract ID, key and lifetime data, and Shipwright does not estimate fees.
- The boxed demo covers exactly the two teaching values. Other values get the table view.
- Contract instance entries are not supported. Only symbol keys can be read from a contract.
- `value` uses the SDK's default types (text becomes `string`, whole numbers `u64` or `i64`). For exact types, pass XDR.
- Read-only. No wallet, signing or mainnet support in the app.

## Build record

Built during Stellar Hacks: Full Orbit by a solo entrant with AI assistance. `docs/` holds the planning and gate records; the older ones describe the first stage, which was private and offline only.

## License

[MIT](LICENSE)
