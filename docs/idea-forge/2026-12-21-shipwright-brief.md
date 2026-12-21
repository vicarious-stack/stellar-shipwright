# Shipwright: See why one letter adds four bytes

## Problem
A Stellar workshop instructor adds one letter to a sample before class, and the encoded example gets four bytes larger. Working out which extra bytes hold the letter and which are padding can take time away from rehearsal.

## Solution
Shipwright shows Stellar workshop instructors how many bytes each field uses, separating its text from what the format adds.

## Must-have demo features
1. Render one labeled, synthetic nested Stellar value as boxes for its fields. Show the exact size from the locally installed Stellar SDK, with data, type/length framing and padding distinguished. Each byte belongs to exactly one range; inclusive parent sizes are not extra bytes.
2. Let the instructor switch the nested string from “dock” to “docks” in one action. Keep the sibling visible and unchanged, and highlight the one added data byte and three added padding bytes in the edited field. Verify the displayed before and after states by exercising the actual switch in the local demo; an SDK printout or static diagram does not meet this feature.
3. Make each displayed field range traceable to the SDK byte offsets in both states. A repeatable local check must reject gaps, overlaps and incorrect ownership. It must reject a boundary byte moved to the neighboring field even if every byte is still covered exactly once and both totals remain correct.

## Target sponsor track(s)
Stellar Hacks: Full Orbit, sole open pool. Developer tooling is a fit, not a separate prize or required sponsor integration. [Official event rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)

## Judging criteria (published)
Working product 30 points (builds, runs, and matches its README); Innovation 25 (new for Stellar or a real twist); Market fit 25 (who would use it and why); Code quality 20 (would another developer trust and build on it). Ties favor Working product; unverifiable claims do not count. These criteria guide a private prototype and are not a claim of public submission eligibility.

## Why it wins
[Stellar Lab’s XDR-to-JSON](https://developers.stellar.org/docs/tools/lab/view-xdr/xdr-to-json) decodes fields, [Diff XDRs](https://developers.stellar.org/docs/tools/lab/view-xdr/diff-xdr) highlights changed decoded values, and [RFC 4506](https://www.rfc-editor.org/rfc/rfc4506) gives static byte layouts. Shipwright’s proposed Innovation edge is showing, for this nested SDK-encoded sample, which actual byte ranges hold each field’s text, which are framing or padding, and how those non-overlapping ranges account for the exact total; with only these fixtures, the result may be an interactive illustration of a known rule, not evidence of broader novelty.

## Demo money shot
- **Before (4s):** A nested sample contains “dock” and shows 48 encoded bytes.
- **One action (3s):** Switch “dock” to “docks.”
- **After (7s):** The total rises to 52. The edited field’s box highlights one new byte of text and three padding bytes; the neighboring field stays the same.

The sizes and attribution are from actual Stellar SDK output over synthetic teaching fixtures, not a transaction or deployment. The local view and its screen timing are proposed, not an observed run.

## Out of scope (explicit)
Only the bundled nested vectors and short ASCII strings needed for this lesson. No general XDR parser, arbitrary imports, other XDR value types, byte-budget recommendations, ledger reader, live network calls, contract execution, deployment, transaction creation or submission, signing, wallets, accounts, credentials, paid services, recording, publication, or hackathon filing. Original event requirements for public repository and on-chain verification are not satisfied by this private demo.

## Feasibility notes for the architect (primitives, not design)
The supplied sponsor pack `sponsors/stellar-sdf-core.md` transcribes the official baseline: “Mainnet and testnet both run Protocol 30 "Bell". Use Stellar CLI 30.0.1, Soroban Rust SDK 30.0.0 and JavaScript SDK 17.4.0 (Node 22.12 or later).” Only the JavaScript SDK and Node are in scope here. Use the local `@stellar/stellar-sdk 17.4.0` package; the offline probe used Node v24.24.0. No network passphrase, provider, contract ID, RPC method, account, CLI or Rust SDK is required.

The local probe exercised `nativeToScVal(value)`, the resulting value’s `toXdr()`, and a decode with `xdr.ScVal.fromXdr(bytes)` followed by `scValToNative(...)` in the pinned package. This validates the exact two inputs `['deck', ['dock']]` and `['deck', ['docks']]`: 48 and 52 output bytes; the selected string has 4→5 payload bytes and 0→3 padding bytes under XDR alignment. Its unchanged sibling occupies [12,24) in both outputs. The probe checked tags, length words, payload, padding, and non-overlapping coverage of all bytes for these two fixtures. Use the real encoded bytes as the demo’s reference, not a hard-coded count or an invented network observation. No external dependency to request.

## Assumptions
All five Idea Forge inputs were supplied; no defaults were assumed. The committed private campaign contract governs this local prototype. No instructor has confirmed that this problem warrants a tool instead of a prepared slide, and prep-time savings have not been measured. The pain and usefulness are hypotheses for the private demonstration, not claims of adoption.
