# Shipwright: one press explains four bytes

- **Project:** Shipwright, P03 / private local git main, no remote.
- **Platform:** Stellar Protocol 30 (Bell) SDK/XDR in a private local-only run; no chain calls.
- **Stack:** JavaScript (Node 22.12+; observed v24.24.0), pinned `@stellar/stellar-sdk` 17.4.0. Verified build/replay baseline: Linux, npm 11.21.3 and util-linux `script` 2.41.5.
- **Team:** solo + AI. **Budget:** USD 0. **Event:** Stellar Hacks: Full Orbit (single open pool; developer tooling fit, not a named bounty). **Hard event deadline:** 2026-12-29 20:00 UTC, from the supplied capture. This is not a submission authorization or a verified live eligibility claim.
- **Gate:** The design was approved before this spec was written. This written artifact requires separate approval before any implementation planning.

## Purpose and boundaries

Show a Stellar workshop instructor which bytes a nested sample uses before and after one extra letter, separating the payload from what the encoding adds. This is one bounded teaching example, not a claim of classroom adoption, prep-time savings, broad XDR support or novelty. Stellar Lab already decodes XDR and compares decoded values; this example attributes byte ranges in the two actual SDK encodings.

Sources: [approved brief](../../idea-forge/2026-12-21-shipwright-brief.md), [locked private campaign](../../autopilot/2026-12-21-campaign-contract.md), [run and design-gate record](../../guide/2026-12-21-stellar-hacks-full-orbit-runsheet.md#step-1-design-gate), [captured event and rules](../../resources/2026-12-16-stellar-hacks-full-orbit/event.md), and [captured Stellar baseline](../../resources/2026-12-16-stellar-hacks-full-orbit/sponsors/stellar-sdf-core.md). The supplied Protocol 30 Resources capture supersedes the October Protocol 29 capture for this private version pin. Rust SDK, Stellar CLI, chain access, providers and contract IDs are not build requirements.

Only the two exact literal inputs `['deck', ['dock']]` and `['deck', ['docks']]` are supported. No general parser, arbitrary inputs, arbitrary imports, additional XDR types, budget recommendations, ledger reader, network calls or web service. No transactions, contract execution or deployment, signatures, wallets, extensions, funds, faucets, accounts, provider keys, owner device, paid services, public/remote repo activity, recording, upload, publication or event filing. Private replay is not on-chain verification. Public repository and on-chain submission requirements are not met, and eligibility, submission identity and outward consent remain unverified.

## Exactly three demo features

1. **Visible nested field boxes.** Render the root vector containing a sibling string and an inner vector; render the edited string inside the inner vector. Label each box, including its inclusive span and size. Label the owned bytes by their visible range and whether they are data, framing or padding. The overall encoded size comes from the real SDK output. Offset accounting is exclusive; inclusive extents are not charged again.
2. **One real local switch.** Start with “deck” and “dock” visible and an SDK total of 48 bytes. A single Enter in the normal terminal process shows “docks” and 52 bytes, preserving the contents and ranges of the visible “deck” sibling. In the edited field, distinguish the one added data byte `73` (ASCII s) at `[48,49)` and three added zero pad bytes `00 00 00` at `[49,52)`. The edited length word changes value from 4 to 5 but its four bytes are existing framing. Do not portray it as new payload.
3. **Both states trace to the SDK stream.** A repeatable check verifies the rendered ranges, inclusive field extents, exclusive ownership and complete coverage against actual SDK bytes in both states. It rejects gaps, overlaps and a byte credited to the wrong field even when total length, unique coverage and all category totals are identical. See the exact control case under Verification.

## Architecture and data flow

A single deployless program and one spec/plan cycle suffice. Internal responsibilities are independently testable, not independent subprojects: they have the same fixtures, invariant and acceptance path.

- **Fixture/encoder:** accepts only the internally selected one of two literal states. Generate raw bytes with `nativeToScVal(fixture).toXdr()` from the pinned package; treat the result as bytes and get the total from its byte length. `nativeToScVal` encodes arrays as `scvVec` and plain strings as `scvString`. `xdr.ScVal.fromXdr(bytes)` and `scValToNative(decoded)` support inspection/verification; none of these uses a chain service.
- **Bounded mapper and validation:** walk the known root/vector/string shape in on-wire order, reading 4-byte unsigned big-endian framing words and checking the expected type, optional-vector presence and element count. For each fixed ASCII string, read its byte length, match its payload and require zero-valued alignment bytes through the next word boundary. Every exclusive row carries owner path, role, category, absolute start and exclusive end. Inclusive node extents contextualize these rows, not allocate bytes. No helper accepts unfamiliar shapes, nested depth or values as a feature. Reject inconsistent structure, coverage or ownership before presenting a frame.
- **Presenter and local input:** format the validated model as nested, visibly bordered text boxes and print one whole frame to terminal stdout. Start in the 48-byte state. Use ordinary line input from Node stdin in the foreground; an empty line from pressing Enter switches to the other state, re-runs encoding and validation and prints its complete frame. No raw keyboard handling, web UI, server, network socket, account or second confirmation. Another empty line switches back; ignore nonempty lines without changing or reprinting the state, and end cleanly at EOF (Ctrl-D on Linux). Do not use a separate test-only path to toggle the state.

Flow: fixed fixture selector → SDK bytes → validated bounded byte ledger and inclusive tree → terminal frame. The real stdin switch restarts this flow with the other fixture. The unchanged sibling comes through the same pipeline, not a separately drawn illustration.

## Byte and presentation contract

All ranges below are absolute, zero-based, half-open `[start,end)`. A width is `end - start`. There is no zero-length owned row.

| Owner, nested field | Framing in both states, except noted value | Data before → after | Padding before → after |
|---|---|---|---|
| `$`, root vector | [0,4) tag 16; [4,8) present 1; [8,12) count 2 | none | none |
| `$[0]`, sibling string | [12,16) tag 14; [16,20) byte length 4 | [20,24) deck, unchanged | none |
| `$[1]`, inner vector | [24,28) tag 16; [28,32) present 1; [32,36) count 1 | none | none |
| `$[1][0]`, edited string | [36,40) tag 14; [40,44) byte length 4→5 | [44,48) dock → [44,49) docks | none → [49,52), three zeroes |

Inclusive boxes are root [0,48)/[0,52), sibling [12,24) in both, inner [24,48)/[24,52), edit [36,48)/[36,52). The framing/data/padding counts are 40/8/0 and 40/9/3. These are acceptance expectations, not the renderer's source of bytes or totals. The fixture probes also verified that the sibling's exact SDK slice in both states equals `0000000e000000046465636b`.

Show the SDK total, all four nested boxes, all occupied ranges, the sibling “deck” and the editable value in each complete frame. Use a fixed-width plain-text presentation (no reliance on color, terminal-control redraw or text styling): at most 80 columns and 24 lines per frame including its prompt, for a standard monospace terminal. The readable before frame shows 4 text bytes and 0 padding bytes for the edited field (with no phantom pad range). The after frame shows 5 text bytes and 3 padding bytes, with distinct words such as “NEW DATA” and “NEW PADDING” plus their offsets and hex bytes inside the edit box. The preserved prefix and new s must be visually distinguishable. The new-data annotation is a subrange of [44,49), not a second allocated row. Show the sibling at the same indentation with the same value, ranges and bytes in both frames. The last line of each frame is the visible Enter prompt naming the current switch direction, making the frame observable as complete without recording or manual timing.

## Errors

A missing SDK, incomplete cache or incompatible runtime stops setup with the unmet prerequisite; never fall back to a network install or invented fixture. If SDK encoding or bounded validation fails, exit nonzero with the state and reason, and identify owner path/offset whenever there is a byte mismatch. Never print a misleading success frame for that state. Terminal test failures include timeout, truncated frame, unexpected EOF, wrong or stale state, unbalanced outlines or line wrapping beyond the target size; always clean up the child.

## Verification

**Independent SDK and ledger oracle.** For both fixtures, encode the whole tree and decode the bytes via `scValToNative(xdr.ScVal.fromXdr(bytes))`. Separately encode the sibling scalar, inner vector and selected scalar with the same SDK and compare their exact inclusive slices of the whole stream. Check tag, presence, count, string length, payload and padding bytes at the anchored offsets. Compare the mapper's ledger to an expected per-offset owner path and role, with category and exact interval endpoints checked against the byte contract above. The expected map must not call the mapper or use the renderer's ranges to decide what is correct. Compare the rendered intervals with those independent expectations too. Check that offsets 0 through SDK length minus one occur exactly once and no out-of-bounds offsets occur in the exclusive ledger. Both valid states must pass.

**Three negative controls per state.** Mutate a copy of each valid ledger while leaving the SDK bytes alone. Remove a covered byte to force a gap; extend a row over a covered byte to force an overlap. For wrong ownership, move **only byte 11**: replace the root count interval [8,12) with [8,11), and the sibling's adjacent tag interval [12,16) with [11,16). Before invoking the ownership check, assert no gaps, overlap or out-of-bounds offsets and unchanged exact SDK length and framing/data/padding totals, in each state. The per-offset oracle must diagnose expected root `$` / count versus observed sibling `$[0]` / tag at [11,12). Mere range width, total, alignment or coverage errors do not satisfy that negative control.

**Real UI switch, normal entry point.** Run the same process that an instructor starts, inside a Linux pseudo-terminal via `script`; use a child with actual terminal stdin/stdout, input echo disabled, status forwarded and transcript sink `/dev/null`. Observe the real child stdout through the PTY, normalize only line endings and wait for the complete first frame through its visible prompt. Assert 48, dock, 4/0, nested box outlines, all correct ranges and the visible sibling. Then send exactly one empty line via the PTY input and wait for the complete second frame. Assert 52, docks, 5/3, the unchanged sibling and its offsets, the two new byte ranges and their annotations, the nested box outlines and screen bounds again. The input must reach normal stdin; calling a function, passing a second fixture on the command line, or printing an SDK result is not acceptance. Use a bounded wait, terminate with EOF and verify clean exit, and clean up on failure. Frame text is inspected transiently, without a recording; report test verdicts. This is terminal display evidence, not browser DOM, a recording or classroom evidence.

## Reproducible local prerequisites and limits

Use the exact SDK version in a locked npm dependency tree (lockfile v3), with no separate runtime package, compiler, bundler or browser. Restore the lock's tarballs from the supplied populated **private local npm cache** with npm in offline mode, lifecycle scripts disabled, and audit and fund disabled; a clean clone plus a cold/empty cache cannot restore the SDK offline. Do not commit the cache or node_modules, consult global module resolution or fetch replacements. Reserve roughly 16 MiB for the shared cache and 73 MiB per installed clone; the isolated verification restored 41 packages in about six seconds on the observed environment. The runtime has no network dependency. Verify Node ≥22.12, npm, access to the populated cache, SDK 17.4.0 after locked restore, and usable Linux PTY support before declaring the future build ready. `script` is only needed for the automated terminal replay, not the normal foreground demo. Existing SDK/PTY probes are evidence of ingredients, not of an implemented demo; no reliable browser, cross-platform runner or readability outside the stated terminal target is asserted.

## Design decisions

Each line records one question answered from the committed brief and lock, or identifies a design inference taken through approval. Brief line numbers refer to the file linked above.

- Who is this for? → A Stellar workshop instructor rehearsing a two-state encoding explanation; usefulness is not yet measured. → Brief Problem and Solution (L3–7) and Assumptions (L38–39).
- What can change? → Only the bundled nested dock/docks string; deck stays unchanged. → Brief demo features (L9–12), money shot (L23–28), scope and fixture evidence (L30–36).
- What must be visible? → Field boxes, real SDK total, exclusive data/framing/padding ranges and the new s and three pad bytes, without charging inclusive parent sizes again. → Brief demo features (L9–12) and money shot (L23–28).
- What is the independent reference? → The actual pinned local SDK for both exact fixtures and an expected role/owner map that rejects wrong neighboring ownership without relying on coverage failure. → Brief L9–12, L33–36; contract fields 4, 6, 13–14.
- Which interaction surface fits? → A local terminal with one Enter and real pseudo-terminal replay; fixed static panels fail the interaction, and HTML needs a working offline renderer that was not verified. → Inferred from brief L9–12, L23–36 and contract fields 2, 4–9, 12–15; approved with measured terminal capability in the design gate.
- What may we demonstrate or claim? → USD 0 private SDK execution and local replay only, single open pool, no outward actions, live proof, eligibility or demand claim. → Brief L14–18, L28–39; contract fields 1–16; captured event, rules and Stellar baseline.
