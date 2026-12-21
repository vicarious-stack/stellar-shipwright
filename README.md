<!-- readme-schema: R3-cli-tool v1 + event-overlay -->
# Shipwright

See which Stellar encoding bytes change when a workshop example gains one letter.

## Demo

The two bundled teaching states are 48 bytes (dock) and 52 bytes (docks). In the running demo, one Enter adds the visible s at [48,49) and three zero pad bytes at [49,52). The sibling deck stays unchanged at [12,24). The private local test exercises the actual terminal process.

## What it does

When a workshop example gains one letter, the encoded value can grow by more than one byte. Shipwright puts the nested fields in boxes and labels their payload, framing and padding ranges. It uses two fixed Stellar SDK fixtures so instructors can rehearse that explanation without setting up an account or contacting a chain.

## Quickstart

From the private repo root, with Node 22.12 or later and the supplied local cache available:

```sh
sh scripts/restore-sdk.sh && node src/cli.mjs
```

Use a monospace terminal at least 80 columns by 24 lines. Press Enter once to switch dock to docks. Ctrl-D exits.

## Built at Stellar Hacks: Full Orbit

Built as a private solo + AI prototype for the Stellar Hacks: Full Orbit brief: developer tooling in the single open pool, not a separate bounty. The work here is the local sample encoder, field ledger, terminal demo and repeatable checks. This is not a public event submission or on-chain verification.

## Install

Use Node 22.12 or later and npm with the supplied populated private npm cache. The restore strictly installs the locked SDK 17.4.0, with lifecycle scripts, audit and funding checks disabled, without a registry request. On the prepared computer the restore script uses the supplied `toolchain/npm-cache`. If the cache was relocated, set `SHIPWRIGHT_NPM_CACHE` to its local directory before invoking the restore. A clone with an empty cache is not an offline install source. No environment variables are needed by the demo.

## Usage

Start the demo, read the 48-byte screen and press Enter. The next frame shows 52 bytes, with NEW DATA and NEW PADDING inside the edited box. The earlier four-byte length word changes value, but is still framing. Press Enter again to return or Ctrl-D to quit.

## Commands / API reference

- `sh scripts/restore-sdk.sh`: restore the locked dependency from the supplied private cache.
- `node src/cli.mjs`: run the normal terminal demo.
- `node --test`: verify both SDK streams, the overlap/gap/wrong-owner controls and the live terminal interaction. The automated replay additionally needs Linux util-linux `script` with PTY support.

## How it works

The local Stellar SDK encodes the two nested values. Shipwright walks only that known shape and assigns each byte to one half-open range, [start,end), labeled by owner and role. Box widths are visual; inclusive box sizes include their descendants but do not add to the total again. Local encoding is not a ledger or deployment observation.

## How to run

Use Node 22.12 or later and npm. From the private repo root, restore SDK 17.4.0 offline from the supplied populated `toolchain/npm-cache`, then start the demo:

```sh
sh scripts/restore-sdk.sh && node src/cli.mjs
```

The start command is `node src/cli.mjs`. Setup uses the supplied cache by default; if the same cache is in `../npm-cache` next to this repo, point the setup command at it:

```sh
SHIPWRIGHT_NPM_CACHE="$PWD/../npm-cache" sh scripts/restore-sdk.sh && node src/cli.mjs
```

`SHIPWRIGHT_NPM_CACHE` is optional and names a local directory containing the supplied npm cache; it is used only for setup. No other environment variables or secrets are needed. The restore cannot fetch replacements. With the SDK installed, `node --test` uses a real private terminal and sends one Enter to verify both frames without recording.

## License

This is a private local prototype; this README grants no public license. Third-party dependencies remain under their own licenses.
