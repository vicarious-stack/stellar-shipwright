# Shipwright | private submission planning record

**PRIVATE. NOT FILEABLE.** This document is an internal Stage 4 artifact, not a form ready to send, an entrant declaration, or consent to go outward. The locked campaign authorizes only a private local build and replay. This project as scoped does not meet the captured requirements for a public source repository or Stellar network verification; those deficiencies cannot be resolved by recording the offline demo. No login, submission, wallet, testnet/mainnet action, identity verification, upload, publication, repository flip, payment or recording is authorized.

## Prefilled private project facts

| Field | Value |
|---|---|
| Project name | Shipwright |
| Audience | Stellar workshop instructors rehearsing a small encoding example. No measured prep-time or adoption claim. |
| One-line description | Shipwright shows Stellar workshop instructors how many bytes each field uses, separating its text from what the format adds. |
| Description | The proposed terminal demo uses the pinned Stellar SDK to encode two synthetic nested values. It displays each field's data, framing and padding and lets a single Enter switch “dock” to “docks” while “deck” remains unchanged. Independent range tests are designed to reject incorrect ownership even when total length and coverage remain right. The 48→52 byte result was independently observed in the real private terminal demo after exactly one Enter. Both real raw SDK streams and wrong-owner rejection were verified locally; this is not on-chain evidence or an eligible entry. |
| Event / track | Stellar Hacks: Full Orbit, hosted on DoraHacks by Stellar Hacks on SDF's behalf. One open pool; developer tooling fits, no named track or bounty claimed. |
| Stack | JavaScript ESM, Node ≥22.12 (24.24.0 observed), npm 11.21.3 observed with v3 lock, @stellar/stellar-sdk exactly 17.4.0 in the supplied private toolchain, Protocol 30 “Bell” XDR baseline, Linux util-linux `script` 2.41.5 for replay. No Stellar CLI, Rust SDK, provider or chain call. |
| Team / budget | Solo + AI. USD 0, no paid resources. Not a verified entrant/payee identity. |
| Captured cutoff | 2026-12-29 20:00 UTC. Rules §2 says the event countdown is the official clock. This is a dated supplied fact, not confirmation of live event status or a deadline waiver. |

## Original requirements and honest disposition

| Captured source and requirement | Private status |
|---|---|
| Details, Submission Requirements #1; sidebar “GitHub/Gitlab/Bitbucket Link Required”: a public open-source repo with full source and clear README; any unfinished or mocked work must be disclosed. | **NOT MET / OUT OF SCOPE.** This is a private local Git main without a remote. No public repo link or open-source release is planned. |
| Details, Submission Requirements #2: testnet or mainnet operation; contract IDs or a few transaction hashes are needed for judges to verify it. | **NOT MET / OUT OF SCOPE.** SDK encoding of two synthetic nested values has no on-chain transaction or contract. No contract IDs, wallet/account identifiers, transaction hashes, claims of deployed results, or borrowed/fake proof. |
| Details, Submission Requirements #3: no-secret setup, environment variables and one command to start the demo in a `How to run` section of README or AGENTS.md; a live link is an alternative. | **PLANNED LOCAL ONLY.** Approved Task 6 specifies the exact `How to run` heading, `sh scripts/restore-sdk.sh && node src/cli.mjs` and the optional relocated local cache variable `SHIPWRIGHT_NPM_CACHE`. The command that starts the installed demo is `node src/cli.mjs`. No other environment variable or secret is required. No live link. The finished README and commands have not yet been built or tested. |
| Details, Submission Requirements #4: demo video optional. | **OMITTED BY LOCK.** No recording, hosted preview, video/upload identity or other outward artifact. Not pending. |
| Rules §4: repository as of deadline determines scoring; work during the submission period counts; no disclosure of secrets or private keys. | This record does not attest public repo history, access or scored work. No secret or public release authorized. |
| Rules §5: Working product 30, Innovation 25, Market fit 25, Code quality 20; Working product breaks ties. Unverifiable work is not counted. Disqualifiers include hidden or misleading evaluation content, fake/borrowed on-chain proof, and using several accounts. | No score, public originality, verified market fit or submission is claimed. Maintain ordinary truthful private test evidence only; none of the listed conduct is authorized. |
| Rules §3: entrant age/majority, territorial and sanctions restrictions, local receipt/holding restrictions, organizer/judge/family or household exclusions, and employer-agreement limits. Rules §7: payee identity/tax and controlled Stellar address required if selected. | **IDENTITY / PERSONAL ELIGIBILITY NOT VERIFIED.** No forms, location, personal status, tax details, wallet or payout data collected. This is distinct from the confirmed project-level gaps in #1 and #2. |
| Rules §9: submissions are public and grant the show/describe/link license stated in the rules. | **NOT AUTHORIZED.** No submission, license grant, publicity or publication. |

Source of record: `docs/resources/2026-12-16-stellar-hacks-full-orbit/event.md`, especially Timeline, Judging, Submission requirements, Eligibility, Winner verification and IP and publicity; the raw `_raw/dorahacks-detail.md` and `_raw/dorahacks-rules.md` in the same supplied pack (rules updated December 9, capture December 16, 2026); `tracks.md` and `sponsors/stellar-sdf-core.md` for track/stack; the committed Shipwright brief, reviewed design/plan and `docs/autopilot/2026-12-21-campaign-contract.md`. These are local pointers, not live portal verification. No outward link or actual form field was opened.

## Pending private build evidence only

Verified privately: complete tested code main ed79e200bc3c2502506767b84b77e544941ba9fc; six scoped local gates passed independently. No public source link or application identity.
Verified privately: clean Git clone and portable archive extraction each passed 15 tests, 48→52 on one real Enter, no unsolicited transition without input, wrong byte ownership rejected in both fixtures. No recording or deployment.

The two pending lines are private evidence to verify after Step 2, not authorization to publish, convert, send or file this record.
