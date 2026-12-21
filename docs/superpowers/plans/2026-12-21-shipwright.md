# Shipwright Implementation Plan

**Goal:** Let a workshop instructor see which bytes change when the supplied nested "dock" sample becomes "docks" on one Enter.
**Architecture:** Encode two fixed fixtures with the pinned SDK, verify the byte ranges and owner paths, and render the validated model as an ordinary terminal process. Gate the ordinary entry point in a real local pseudo-terminal and verify SDK bytes independently of the model.
**Tech Stack:** Stellar Protocol 30 (Bell) XDR; JavaScript ESM; Node ≥22.12 (observed v24.24.0), npm 11.21.3 and lockfile v3, @stellar/stellar-sdk 17.4.0, Node built-in tests, Linux util-linux script 2.41.5 for automated replay.
**Source spec:** docs/superpowers/specs/2026-12-21-shipwright-design.md

---

Layout: `package.json` / `package-lock.json` pin the runtime dependency; `scripts/restore-sdk.sh` restores it from the supplied private cache; `src/fixtures.mjs` owns the two SDK inputs; `src/ledger.mjs` owns byte accounting and exclusive validation; `src/frame.mjs` owns text display; `src/cli.mjs` is the normal terminal entry; `test/*.test.mjs` hold dependency, SDK, range, display and interactive checks; `README.md` documents the demo. One spec/plan cycle, no independent service or deployment. Every task is private, local-only, and excludes credentials, wallet activity, network, filing, repository remotes, recording and publication. Starting a build is a later gate.

### Task 1: Lock and restore the offline toolchain

**Files:**
- Create: `package.json`
- Create: `package-lock.json`
- Create: `scripts/restore-sdk.sh`
- Test: `test/bootstrap.test.mjs`

**Effort:** low
**Model tier:** fast
**Provides:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`
**Requires:**

- [ ] **Step 1: Add the failing lock and runtime test** (2–5 min). Put this in `test/bootstrap.test.mjs`. `node_modules/` is ignored already and never a tracked task file.
      ```js
      import assert from 'node:assert/strict';
      import { readFileSync } from 'node:fs';
      import test from 'node:test';

      const read = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
      test('private project and its lock bind the installed offline SDK', async () => {
        const pkg = read('package.json');
        const lock = read('package-lock.json');
        assert.equal(pkg.name, 'shipwright');
        assert.equal(pkg.private, true);
        assert.equal(pkg.type, 'module');
        assert.equal(pkg.engines.node, '>=22.12.0');
        assert.deepEqual(pkg.dependencies, { '@stellar/stellar-sdk': '17.4.0' });
        assert.equal(lock.lockfileVersion, 3);
        assert.equal(lock.name, pkg.name);
        assert.equal(lock.version, pkg.version);
        assert.equal(lock.packages[''].name, pkg.name);
        assert.equal(lock.packages[''].version, pkg.version);
        assert.deepEqual(lock.packages[''].dependencies, pkg.dependencies);
        assert.deepEqual(lock.packages[''].engines, pkg.engines);
        assert.equal(Object.keys(lock.packages).length - 1, 41);
        assert.equal(lock.packages['node_modules/@stellar/stellar-sdk'].version, '17.4.0');
        assert.equal(read('node_modules/@stellar/stellar-sdk/package.json').version, '17.4.0');
        const { nativeToScVal } = await import('@stellar/stellar-sdk');
        assert.equal(typeof nativeToScVal, 'function');
      });
      ```
- [ ] **Step 2: Confirm missing setup fails** (2–5 min).
      Run: `node --test test/bootstrap.test.mjs`
      Expected: FAIL — ENOENT for package.json on the clean build base.
- [ ] **Step 3: Write the private package metadata** (2–5 min). Put this in `package.json`.
      ```json
      {
        "name": "shipwright",
        "version": "1.0.0",
        "private": true,
        "type": "module",
        "engines": { "node": ">=22.12.0" },
        "dependencies": { "@stellar/stellar-sdk": "17.4.0" }
      }
      ```
- [ ] **Step 4: Derive the exact lock without resolving packages** (2–5 min). Execute this from the repo root. Source is the supplied immutable `toolchain/js/package-lock.json` at the Dot cloud path below, or set `SHIPWRIGHT_LOCK_FILE` to a local copy of that same artifact. This command checks the source checksum and changes root metadata only. It creates only `package-lock.json`.
      ```sh
      node --input-type=module <<'JS'
      import { createHash } from 'node:crypto';
      import { readFileSync, writeFileSync } from 'node:fs';
      const source = process.env.SHIPWRIGHT_LOCK_FILE ||
        '/workspace/shared/stellar-queue-9697c6fd/toolchain/js/package-lock.json';
      const raw = readFileSync(source);
      const digest = createHash('sha256').update(raw).digest('hex');
      if (digest !== '9676541d14184d3b805c1f62c235ca0d42a875aa635e442484fad597bf612b2f')
        throw new Error('Supplied SDK lock checksum mismatch: ' + source);
      const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
      const lock = JSON.parse(raw);
      lock.name = pkg.name;
      lock.version = pkg.version;
      lock.packages[''] = {
        name: pkg.name, version: pkg.version, dependencies: pkg.dependencies, engines: pkg.engines
      };
      writeFileSync('package-lock.json', JSON.stringify(lock, null, 2) + '\n');
      JS
      ```
- [ ] **Step 5: Write the strictly offline restore** (2–5 min). Put this in `scripts/restore-sdk.sh`; invoke via `sh`. It needs the supplied populated `toolchain/npm-cache` (or the same local cache at `SHIPWRIGHT_NPM_CACHE`), never an account, connection, device or remote registry request.
      ```sh
      #!/bin/sh
      set -eu
      command -v node >/dev/null || { echo 'Missing Node >=22.12.0' >&2; exit 1; }
      command -v npm >/dev/null || { echo 'Missing npm' >&2; exit 1; }
      node -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<22||(a===22&&b<12)) {console.error("Node >=22.12.0 required; found "+process.version);process.exit(1)}'
      cache='/workspace/shared/stellar-queue-9697c6fd/toolchain/npm-cache'
      if [ -n "$(printenv SHIPWRIGHT_NPM_CACHE || true)" ]; then cache="$SHIPWRIGHT_NPM_CACHE"; fi
      [ -d "$cache/_cacache" ] || { printf 'Missing populated local npm cache: %s\n' "$cache" >&2; exit 1; }
      npm_config_update_notifier=false npm ci --offline --ignore-scripts --no-audit --no-fund --logs-max=0 --cache "$cache" ||
        { printf 'Locked SDK restore failed; check package-lock.json and cached tarballs in %s (offline only).\n' "$cache" >&2; exit 1; }
      node -e 'const p=require("./node_modules/@stellar/stellar-sdk/package.json"); if(p.version!=="17.4.0"){console.error("SDK 17.4.0 required; found "+p.version);process.exit(1)}'
      ```
- [ ] **Step 6: Run the offline setup gate** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/bootstrap.test.mjs && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 7: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits the four listed paths.
      Message: `chore: lock and restore Shipwright SDK offline`

---

### Task 2: Encode only the two workshop fixtures

**Files:**
- Create: `src/fixtures.mjs`
- Test: `test/fixtures.test.mjs`

**Depends on:** Task 1
**Effort:** medium
**Provides:** `encodeFixture(state: 'dock' | 'docks') -> Buffer`
**Requires:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`

- [ ] **Step 1: Write the failing independent SDK fixture check** (2–5 min). Upstream contract: `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`. Put this in `test/fixtures.test.mjs`.
      ```js
      import assert from 'node:assert/strict';
      import test from 'node:test';
      import { nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
      import { encodeFixture } from '../src/fixtures.mjs';

      const sdk = (value) => Buffer.from(nativeToScVal(value).toXdr());

      for (const [state, total, tail] of [
        ['dock', 48, '646f636b'],
        ['docks', 52, '646f636b73000000']
      ]) {
        test(state + ': whole SDK fixture and independent subtree slices', () => {
          const actual = encodeFixture(state);
          const tree = ['deck', [state]];
          assert.ok(Buffer.isBuffer(actual));
          assert.equal(actual.length, total);
          assert.deepEqual(actual, sdk(tree));
          assert.deepEqual(scValToNative(xdr.ScVal.fromXdr(actual)), tree);
          assert.deepEqual(actual.subarray(12, 24), sdk('deck'));
          assert.deepEqual(actual.subarray(24, total), sdk([state]));
          assert.deepEqual(actual.subarray(36, total), sdk(state));
          assert.equal(actual.subarray(12, 24).toString('hex'), '0000000e000000046465636b');
          for (const [offset, word] of [16, 1, 2, 14, 4, 16, 1, 1, 14, state.length]
            .map((word, index) => [index < 5 ? index * 4 : index * 4 + 4, word]))
            assert.equal(actual.readUInt32BE(offset), word, 'word at ' + offset);
          assert.equal(actual.subarray(44).toString('hex'), tail);
        });
      }
      test('only the two literal states are valid', () => {
        for (const value of [undefined, 'deck', 'docks!', ['deck', ['dock']]])
          assert.throws(() => encodeFixture(value), /Unknown Shipwright fixture/);
      });
      ```
- [ ] **Step 2: Restore offline and confirm the red check** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/fixtures.test.mjs`
      Expected: FAIL — module src/fixtures.mjs missing after successful local restore.
- [ ] **Step 3: Write the bounded encoder** (2–5 min). Put this in `src/fixtures.mjs`.
      ```js
      import { nativeToScVal } from '@stellar/stellar-sdk';

      export function encodeFixture(state) {
        if (state !== 'dock' && state !== 'docks')
          throw new TypeError('Unknown Shipwright fixture; expected dock or docks');
        return Buffer.from(nativeToScVal(['deck', [state]]).toXdr());
      }
      ```
- [ ] **Step 4: Run the fixture gate** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/fixtures.test.mjs && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 5: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits the two listed paths.
      Message: `feat: encode and verify two fixed Stellar fixtures`

---


### Task 3: Account for the fixed byte ranges and enforce ownership

**Files:**
- Create: `src/ledger.mjs`
- Test: `test/ledger.test.mjs`

**Depends on:** Task 1, Task 2
**Effort:** high
**Provides:** `inspectFixture(state: 'dock' | 'docks') -> Model`, `type Model = { state, bytes: Buffer, rows: Row[], boxes: Box[] }`, `type Row = { owner: string, role: string, kind: 'framing' | 'data' | 'padding', start: number, end: number }`, `type Box = { owner: string, start: number, end: number }`, `verifyOwnership(state: 'dock' | 'docks', size: number, rows: Row[]) -> void`
**Requires:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `encodeFixture(state: 'dock' | 'docks') -> Buffer`

- [ ] **Step 1: Write the failing positive accounting test** (2–5 min). Upstream contracts: `sh scripts/restore-sdk.sh -> installed SDK 17.4.0` and `encodeFixture(state: 'dock' | 'docks') -> Buffer`. Initialize `test/ledger.test.mjs` with this complete positive case and independent test expectations.
      ```js
      import assert from 'node:assert/strict';
      import test from 'node:test';
      import { nativeToScVal } from '@stellar/stellar-sdk';
      import { inspectFixture, verifyOwnership } from '../src/ledger.mjs';

      function snapshot(rows, length) {
        const totals = { framing: 0, data: 0, padding: 0 };
        const owners = Array(length).fill(null);
        for (const r of rows) for (let i = r.start; i < r.end; i++) {
          assert.ok(i >= 0 && i < length && owners[i] === null, 'exclusive index ' + i);
          totals[r.kind]++;
          owners[i] = [r.owner, r.role, r.kind];
        }
        assert.ok(owners.every(Boolean), 'full coverage');
        return { totals, owners };
      }

      for (const [state, n, counts] of [
        ['dock', 48, { framing: 40, data: 8, padding: 0 }],
        ['docks', 52, { framing: 40, data: 9, padding: 3 }]
      ]) test(state + ': SDK bytes, roles and inclusive boxes agree', () => {
        const { bytes, rows, boxes } = inspectFixture(state);
        assert.deepEqual(bytes, Buffer.from(nativeToScVal(['deck', [state]]).toXdr()));
        assert.equal(bytes.length, n);
        assert.deepEqual(boxes.map(({ owner, start, end }) => [owner, start, end]), [
          ['$', 0, n], ['$[0]', 12, 24], ['$[1]', 24, n], ['$[1][0]', 36, n]
        ]);
        const expected = [
          ['$', 'tag', 'framing', 0, 4], ['$', 'present', 'framing', 4, 8],
          ['$', 'count', 'framing', 8, 12], ['$[0]', 'tag', 'framing', 12, 16],
          ['$[0]', 'len', 'framing', 16, 20], ['$[0]', 'text', 'data', 20, 24],
          ['$[1]', 'tag', 'framing', 24, 28], ['$[1]', 'present', 'framing', 28, 32],
          ['$[1]', 'count', 'framing', 32, 36], ['$[1][0]', 'tag', 'framing', 36, 40],
          ['$[1][0]', 'len', 'framing', 40, 44], ['$[1][0]', 'text', 'data', 44, n === 48 ? 48 : 49]
        ];
        if (n === 52) expected.push(['$[1][0]', 'pad', 'padding', 49, 52]);
        assert.deepEqual(rows.map(({ owner, role, kind, start, end }) =>
          [owner, role, kind, start, end]), expected);
        assert.deepEqual(snapshot(rows, n).totals, counts);
        assert.doesNotThrow(() => verifyOwnership(state, n, rows));
      });
      ```
- [ ] **Step 2: Append the failing mutation cases** (2–5 min). Append this exact block to `test/ledger.test.mjs`. No mutation touches SDK bytes. Assert preservation of per-offset categories, totals and exact unique coverage before asking the ownership oracle to reject the boundary.
      ```js
      for (const state of ['dock', 'docks']) test(state + ': negative range controls', () => {
        const { bytes, rows } = inspectFixture(state);
        const n = bytes.length;
        const reference = snapshot(rows, n);
        const copy = () => rows.map((r) => ({ ...r }));
        const gap = copy();
        gap[2].end = 11;
        assert.throws(() => verifyOwnership(state, n, gap), /gap at offset 11/);
        const overlap = copy();
        overlap[2].end = 13;
        assert.throws(() => verifyOwnership(state, n, overlap), /overlap at offset 12/);

        const malformed = copy();
        malformed[0].start = '0';
        assert.throws(() => verifyOwnership(state, n, malformed), /invalid row syntax at index 0/);

        const wrong = copy();
        wrong[2].end = 11;
        wrong[3].start = 11;
        const check = snapshot(wrong, n);
        assert.equal(check.owners.length, bytes.length);
        assert.deepEqual(check.totals, reference.totals);
        assert.deepEqual(check.owners.map((r) => r[2]), reference.owners.map((r) => r[2]));
        assert.deepEqual(check.owners.flatMap((r, i) =>
          r[0] === reference.owners[i][0] && r[1] === reference.owners[i][1] ? [] : [i]), [11]);
        assert.throws(() => verifyOwnership(state, n, wrong), (err) =>
          err.message === state + ' ownership [11,12): expected $ count; observed $[0] tag');

        const split = copy();
        const [part] = split.splice(2, 1, { ...split[2], end: 10 }, { ...split[2], start: 10 });
        assert.equal(part.end, 12);
        assert.deepEqual(snapshot(split, n), reference);
        assert.throws(() => verifyOwnership(state, n, split), /interval\/category mismatch \$ count at offset 8/);

        const roleOnly = copy();
        roleOnly[2].role = 'tag';
        assert.throws(() => verifyOwnership(state, n, roleOnly), (err) =>
          err.message === state + ' ownership [8,9): expected $ count; observed $ tag');
        const ownerOnly = copy();
        ownerOnly[2].owner = '$[0]';
        assert.throws(() => verifyOwnership(state, n, ownerOnly), (err) =>
          err.message === state + ' ownership [8,9): expected $ count; observed $[0] count');
      });
      ```
- [ ] **Step 3: Confirm the red check** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/ledger.test.mjs`
      Expected: FAIL — module src/ledger.mjs missing after successful local restore.
- [ ] **Step 4: Write the reference and ownership verifier** (2–5 min). Initialize `src/ledger.mjs` with this code. The verifier's ranges are anchored independently; it does not call the mapper.
      ```js
      import { encodeFixture } from './fixtures.mjs';

      const row = (owner, role, kind, start, end) => ({ owner, role, kind, start, end });

      function reference(state) {
        if (state !== 'dock' && state !== 'docks') throw new TypeError('Unknown Shipwright fixture');
        const expected = [
          row('$', 'tag', 'framing', 0, 4), row('$', 'present', 'framing', 4, 8),
          row('$', 'count', 'framing', 8, 12), row('$[0]', 'tag', 'framing', 12, 16),
          row('$[0]', 'len', 'framing', 16, 20), row('$[0]', 'text', 'data', 20, 24),
          row('$[1]', 'tag', 'framing', 24, 28), row('$[1]', 'present', 'framing', 28, 32),
          row('$[1]', 'count', 'framing', 32, 36), row('$[1][0]', 'tag', 'framing', 36, 40),
          row('$[1][0]', 'len', 'framing', 40, 44),
          row('$[1][0]', 'text', 'data', 44, state === 'dock' ? 48 : 49)
        ];
        if (state === 'docks') expected.push(row('$[1][0]', 'pad', 'padding', 49, 52));
        return expected;
      }

      export function verifyOwnership(state, size, rows) {
        const expected = reference(state);
        const limit = expected.at(-1).end;
        if (size !== limit) throw new Error(state + ' SDK size: ' + size + '; expected ' + limit);
        const actualAt = Array(size).fill(null);
        const expectedAt = Array(size).fill(null);
        for (const r of expected) expectedAt.fill(r, r.start, r.end);
        for (const [index, r] of rows.entries()) {
          if (!r || typeof r !== 'object' || typeof r.owner !== 'string' || !r.owner ||
              typeof r.role !== 'string' || !r.role ||
              !['framing', 'data', 'padding'].includes(r.kind) ||
              !Number.isInteger(r.start) || !Number.isInteger(r.end))
            throw new Error(state + ' invalid row syntax at index ' + index);
          if (r.start < 0 || r.end > size || r.start >= r.end)
            throw new Error(state + ' out-of-bounds or empty ' + r.owner + ' [' + r.start + ',' + r.end + ')');
          for (let i = r.start; i < r.end; i++) {
            if (actualAt[i]) throw new Error(state + ' overlap at offset ' + i + ' (' + r.owner + ')');
            actualAt[i] = r;
          }
        }
        // Coverage first. A shortened row must not hide a later missing byte.
        for (let i = 0; i < size; i++) {
          if (!actualAt[i]) throw new Error(state + ' gap at offset ' + i + ' (' + expectedAt[i].owner + ')');
        }
        // Owner and role for the whole stream before comparing exact row shapes.
        for (let i = 0; i < size; i++) {
          const found = actualAt[i];
          const want = expectedAt[i];
          if (want.owner !== found.owner || want.role !== found.role)
            throw new Error(state + ' ownership [' + i + ',' + (i + 1) + '): expected ' +
              want.owner + ' ' + want.role + '; observed ' + found.owner + ' ' + found.role);
        }
        for (let i = 0; i < size; i++) {
          const found = actualAt[i];
          const want = expectedAt[i];
          if (want.kind !== found.kind || want.start !== found.start || want.end !== found.end)
            throw new Error(state + ' interval/category mismatch ' + want.owner + ' ' + want.role +
              ' at offset ' + i);
        }
      }
      ```
- [ ] **Step 5: Append the bounded mapper** (2–5 min). Append this exact code to `src/ledger.mjs`. Its size is the byte buffer length; it only maps the two internally encoded shapes.
      ```js
      export function inspectFixture(state) {
        const bytes = encodeFixture(state);
        const rows = [];
        const boxes = [];
        let offset = 0;

        function mismatch(owner, start, end, message) {
          throw new Error(state + ' ' + owner + ' [' + start + ',' + end + '): ' + message);
        }
        function range(owner, role, kind, width) {
          const start = offset;
          const end = start + width;
          if (end > bytes.length) mismatch(owner, start, end, 'truncated ' + role);
          rows.push(row(owner, role, kind, start, end));
          offset = end;
          return bytes.subarray(start, end);
        }
        function word(owner, role, required) {
          const start = offset;
          const value = range(owner, role, 'framing', 4).readUInt32BE(0);
          if (value !== required) mismatch(owner, start, offset, role + ' ' + value + '; expected ' + required);
          return value;
        }
        function vector(owner, count) {
          word(owner, 'tag', 16);
          word(owner, 'present', 1);
          word(owner, 'count', count);
        }
        function boxed(owner, decode) {
          const box = { owner, start: offset, end: offset };
          boxes.push(box);
          decode();
          box.end = offset;
        }
        function string(owner, expected) {
          word(owner, 'tag', 14);
          const length = word(owner, 'len', Buffer.byteLength(expected, 'ascii'));
          const start = offset;
          if (!range(owner, 'text', 'data', length).equals(Buffer.from(expected, 'ascii')))
            mismatch(owner, start, offset, 'payload mismatch');
          const pad = (4 - length % 4) % 4;
          const padStart = offset;
          if (pad && range(owner, 'pad', 'padding', pad).some((byte) => byte !== 0))
            mismatch(owner, padStart, offset, 'nonzero padding');
        }

        boxed('$', () => {
          vector('$', 2);
          boxed('$[0]', () => string('$[0]', 'deck'));
          boxed('$[1]', () => {
            vector('$[1]', 1);
            boxed('$[1][0]', () => string('$[1][0]', state));
          });
        });
        if (offset !== bytes.length) mismatch('$', offset, bytes.length, 'unconsumed SDK bytes');
        verifyOwnership(state, bytes.length, rows);
        return { state, bytes, rows, boxes };
      }
      ```
- [ ] **Step 6: Run the byte attribution gate** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/fixtures.test.mjs test/ledger.test.mjs && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 7: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits the two listed paths.
      Message: `feat: verify exclusive scoped byte ownership`

---


### Task 4: Format the validated model as four nested field boxes

**Files:**
- Create: `src/frame.mjs`
- Test: `test/frame.test.mjs`

**Depends on:** Task 1, Task 3
**Effort:** medium
**Provides:** `renderFrame(model: Model) -> string`
**Requires:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `inspectFixture(state: 'dock' | 'docks') -> Model`, `type Model = { state, bytes: Buffer, rows: Row[], boxes: Box[] }`, `type Row = { owner: string, role: string, kind: 'framing' | 'data' | 'padding', start: number, end: number }`, `type Box = { owner: string, start: number, end: number }`

- [ ] **Step 1: Add the failing frame checks** (2–5 min). Upstream contracts: `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `inspectFixture(state: 'dock' | 'docks') -> Model`, `type Model = { state, bytes: Buffer, rows: Row[], boxes: Box[] }`, `type Row = { owner: string, role: string, kind: 'framing' | 'data' | 'padding', start: number, end: number }`, `type Box = { owner: string, start: number, end: number }`. Save as `test/frame.test.mjs`.
      ```js
      import assert from 'node:assert/strict';
      import test from 'node:test';
      import { inspectFixture } from '../src/ledger.mjs';
      import { renderFrame } from '../src/frame.mjs';

      for (const [state, n] of [['dock', 48], ['docks', 52]]) test(state + ': readable bounded frame', () => {
        const text = renderFrame(inspectFixture(state));
        const lines = text.trimEnd().split('\n');
        assert.equal(lines[0], 'Shipwright | SDK: ' + n + ' bytes' + (n === 52 ? ' (+4)' : ''));
        assert.equal(lines.at(-1), n === 52 ? 'Press Enter: docks -> dock' : 'Press Enter: dock -> docks');
        assert.ok(lines.length <= 23 && lines.every((line) => /^[ -~]{1,80}$/.test(line)));
        assert.match(text, /sibling deck \|\s+12 B inclusive \[12,24\)/);
        assert.match(text, /edited dock[s]? \|\s+\d+ B inclusive \[36,\d+\)/);
        if (n === 48) {
          assert.match(text, /DATA text \[44,48\) dock \(4 bytes\)/);
          assert.match(text, /PADDING 0 bytes/);
          assert.doesNotMatch(text, /NEW DATA|NEW PADDING/);
        } else {
          assert.match(text, /DATA text \[44,49\) dock \+ s/);
          assert.match(text, /NEW DATA \[48,49\) 73/);
          assert.match(text, /NEW PADDING pad \[49,52\) 00 00 00/);
        }
      });
      ```
- [ ] **Step 2: Confirm the red check** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/frame.test.mjs`
      Expected: FAIL — module src/frame.mjs missing after successful local restore.
- [ ] **Step 3: Implement the fixed-width presenter** (2–5 min). Put this in `src/frame.mjs`. Allow one row for the trailing newline on the 24-line terminal. Inclusive extents are labels only. Counts and content come from the validated SDK model; the new-data text is an annotation, not a Row.
      ```js
      const interval = (start, end) => '[' + start + ',' + end + ')';

      function panel(title, width, body) {
        const top = '+- ' + title + ' ';
        if (top.length >= width || body.some((line) => line.length > width - 4))
          throw new Error('Panel exceeds width: ' + title);
        return [
          top.padEnd(width - 1, '-') + '+',
          ...body.map((line) => '| ' + line.padEnd(width - 4) + ' |'),
          '+'.padEnd(width - 1, '-') + '+'
        ];
      }

      export function renderFrame(model) {
        const { bytes, state, rows, boxes } = model;
        const after = state === 'docks';
        const span = (box) => (box.end - box.start) + ' B inclusive ' + interval(box.start, box.end);
        const owned = (owner) => rows.filter((r) => r.owner === owner);
        const bytesOf = (r) => bytes.subarray(r.start, r.end);
        const fmt = (r) => {
          const where = interval(r.start, r.end);
          if (r.kind === 'data') {
            const text = bytesOf(r).toString('ascii');
            const display = after && r.owner === '$[1][0]' ? text.slice(0, -1) + ' + ' + text.at(-1) : text;
            const length = r.end - r.start;
            const highlight = after && r.owner === '$[1][0]'
              ? '; NEW DATA ' + interval(r.end - 1, r.end) + ' ' +
                bytes.subarray(r.end - 1, r.end).toString('hex')
              : '';
            return 'DATA ' + r.role + ' ' + where + ' ' + display + ' (' + length + ' bytes)' + highlight;
          }
          if (r.kind === 'padding') {
            return 'NEW PADDING ' + r.role + ' ' + where + ' ' +
              Array.from(bytesOf(r), (n) => n.toString(16).padStart(2, '0')).join(' ') +
                ' (' + (r.end - r.start) + ' bytes)';
          }
          return 'FRAMING ' + r.role + ' ' + where + ' ' + bytesOf(r).toString('hex');
        };

        const edit = owned('$[1][0]');
        const editedBox = panel('edited ' + state + ' | ' + span(boxes[3]), 68, [
          ...edit.slice(0, 3).map(fmt),
          ...(after ? [fmt(edit[3])] : ['PADDING 0 bytes'])
        ]);
        const sibling = panel('sibling deck | ' + span(boxes[1]), 72, owned('$[0]').map(fmt));
        const inner = panel('inner vector | ' + span(boxes[2]), 72, [...owned('$[1]').map(fmt), ...editedBox]);
        const root = panel('root vector | ' + span(boxes[0]), 76, [...owned('$').map(fmt), ...sibling, ...inner]);
        const added = after ? edit[3].end - edit[3].start + 1 : 0;
        return [
          'Shipwright | SDK: ' + bytes.length + ' bytes' + (after ? ' (+' + added + ')' : ''),
          ...root,
          'Press Enter: ' + (after ? 'docks -> dock' : 'dock -> docks'),
          ''
        ].join('\n');
      }
      ```
- [ ] **Step 4: Run the presenter gate** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/frame.test.mjs && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 5: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits the two listed paths.
      Message: `feat: render nested field boxes and the added bytes`

---

### Task 5: Exercise one real switch through the normal terminal entry

**Files:**
- Create: `src/cli.mjs`
- Test: `test/terminal.test.mjs`

**Depends on:** Task 1, Task 3, Task 4
**Effort:** high
**Provides:** `node src/cli.mjs -> interactive terminal demo`, `node --test -> full local verification`
**Requires:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `inspectFixture(state: 'dock' | 'docks') -> Model`, `type Model = { state, bytes: Buffer, rows: Row[], boxes: Box[] }`, `renderFrame(model: Model) -> string`

- [ ] **Step 1: Write independent terminal frame expectations** (2–5 min). Upstream contracts: `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `inspectFixture(state: 'dock' | 'docks') -> Model`, `type Model = { state, bytes: Buffer, rows: Row[], boxes: Box[] }`, `renderFrame(model: Model) -> string`. Initialize `test/terminal.test.mjs` with this exact code. It asserts rows inside their enclosing boxes, never invokes the renderer and never infers expected ownership from stdout.
      ```js
      import assert from 'node:assert/strict';
      import { spawn } from 'node:child_process';
      import test from 'node:test';

      const ROOT = ['FRAMING tag [0,4) 00000010', 'FRAMING present [4,8) 00000001',
        'FRAMING count [8,12) 00000002'];
      const SIBLING = ['FRAMING tag [12,16) 0000000e', 'FRAMING len [16,20) 00000004',
        'DATA text [20,24) deck (4 bytes)'];
      const INNER = ['FRAMING tag [24,28) 00000010', 'FRAMING present [28,32) 00000001',
        'FRAMING count [32,36) 00000001'];
      const prompt = (after) => 'Press Enter: ' + (after ? 'docks -> dock' : 'dock -> docks');
      const count = (box) => 2 + box.rows.length + box.children.reduce((n, child) => n + count(child), 0);

      function checkBox(lines, box, width) {
        assert.equal(lines.length, count(box));
        const { title, rows, children } = box;
        for (const line of lines) assert.equal(line.length, width);
        assert.equal(lines[0], ('+- ' + title + ' ').padEnd(width - 1, '-') + '+');
        assert.equal(lines.at(-1), '+'.padEnd(width - 1, '-') + '+');
        const body = lines.slice(1, -1).map((line) => {
          assert.ok(line.startsWith('| ') && line.endsWith(' |'), 'enclosing sides: ' + title);
          return line.slice(2, -2);
        });
        assert.deepEqual(body.splice(0, rows.length).map((s) => s.trimEnd()), rows, 'owned rows: ' + title);
        for (const child of children) checkBox(body.splice(0, count(child)), child, width - 4);
        assert.deepEqual(body, [], 'no unaccounted display rows: ' + title);
      }

      function checkFrame(frame, after) {
        const lines = frame.split('\n');
        const end = after ? 52 : 48;
        assert.ok(lines.length <= 23 && lines.every((line) => /^[ -~]{1,80}$/.test(line)));
        assert.equal(lines.shift(), 'Shipwright | SDK: ' + end + ' bytes' + (after ? ' (+4)' : ''));
        assert.equal(lines.pop(), prompt(after));
        const edit = [
          'FRAMING tag [36,40) 0000000e',
          'FRAMING len [40,44) ' + (after ? '00000005' : '00000004'),
          ...(after ? ['DATA text [44,49) dock + s (5 bytes); NEW DATA [48,49) 73',
            'NEW PADDING pad [49,52) 00 00 00 (3 bytes)'] : ['DATA text [44,48) dock (4 bytes)', 'PADDING 0 bytes'])
        ];

        checkBox(lines, {
          title: 'root vector | ' + end + ' B inclusive [0,' + end + ')',
          rows: ROOT, children: [
            { title: 'sibling deck | 12 B inclusive [12,24)', rows: SIBLING, children: [] },
            {
              title: 'inner vector | ' + (end - 24) + ' B inclusive [24,' + end + ')',
              rows: INNER, children: [{
                title: 'edited ' + (after ? 'docks' : 'dock') + ' | ' + (end - 36) + ' B inclusive [36,' + end + ')',
                rows: edit, children: []
              }]
            }
          ]
        }, 76);
      }
      ```
- [ ] **Step 2: Append the bounded real PTY exercise and negative static renderer** (2–5 min). Append to `test/terminal.test.mjs`. Before any Enter, require 300 ms without extra stdout, including no already buffered partial or full frame. Use a separate matched no-Enter run of the same normal entry point for the full 300 ms quiet + 4000 ms response + 350 ms scheduling margin from the completed before frame. This is an extra test control, not an additional demo action. Keep the immediate and delayed preprint controls, and test the same matched helper with both a one-second timer-only fixture and an input-driven fixture. Stdout is held only through assertions, never persisted or reported as a transcript.
      ```js
      const QUIET_MS = 300;
      const RESPONSE_MS = 4000;
      const SCHEDULING_MARGIN_MS = 350;
      const NO_ENTER_MS = QUIET_MS + RESPONSE_MS + SCHEDULING_MARGIN_MS;

      function bounded(promise, label, ms) {
        let timer;
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timed out: ' + label)), ms);
        });
        return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
      }

      function openPty(command) {
        const child = spawn('script', [
          '--quiet', '--echo', 'never', '--return', '--flush', '--command',
          'test -t 0 && test -t 1 && exec ' + command, '/dev/null'
        ], { stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        let stderr = '';
        let failure;
        let closed = false;

        child.stdout.setEncoding('utf8').on('data', (chunk) => { out += chunk; });
        child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
        child.on('error', (error) => { failure = error; });
        child.stdin.on('error', (error) => { failure = error; });
        const exit = new Promise((resolve) => child.once('close', (code, signal) => {
          closed = true;
          resolve({ code, signal });
        }));

        function frame(after) {
          const marker = '\n' + prompt(after) + '\n';
          return new Promise((resolve, reject) => {
            const last = performance.now() + RESPONSE_MS;
            const timer = setInterval(() => {
              const plain = out.replace(/\r\n/g, '\n');
              const at = plain.indexOf(marker);
              if (at >= 0) {
                clearInterval(timer);
                out = plain.slice(at + marker.length);
                resolve(plain.slice(0, at + marker.length - 1));
              } else if (failure || closed || performance.now() > last || out.length > 8192) {
                clearInterval(timer);
                reject(failure || new Error('missing complete ' + (after ? 'after' : 'before') + ' frame'));
              }
            }, 10);
          });
        }

        function stillWaiting(phase = 'before Enter') {
          if (out.length !== 0) throw new Error('unsolicited stdout ' + phase);
          if (failure || closed) throw failure || new Error('child exited ' + phase);
        }

        async function waitForQuiet(duration = QUIET_MS, phase = 'before Enter') {
          const until = performance.now() + duration;
          stillWaiting(phase);
          while (performance.now() < until) {
            await new Promise((resolve) => setTimeout(resolve, 10));
            stillWaiting(phase);
          }
        }

        function enter() {
          stillWaiting();
          child.stdin.write('\n');
        }

        async function finish() {
          child.stdin.write('\x04');
          assert.deepEqual(await bounded(exit, 'EOF exit', 4000), { code: 0, signal: null });
          assert.equal(stderr, '');
          assert.equal(out, '', 'unexpected additional frame or output');
          assert.equal(failure, undefined);
        }

        async function clean() {
          if (closed) return;
          if (child.stdin.writable) child.stdin.write('\x04');
          try {
            await bounded(exit, 'PTY EOF cleanup', 500);
            return;
          } catch {
            child.kill('SIGTERM');
          }
          try {
            await bounded(exit, 'PTY terminate cleanup', 2500);
          } catch {
            child.kill('SIGKILL');
            child.stdin.destroy();
            child.stdout.destroy();
            child.stderr.destroy();
            await bounded(exit, 'PTY forced cleanup', 1000);
          }
        }

        return { frame, waitForQuiet, enter, finish, clean };
      }

      for (const lag of [0, 50]) test('preprinted second frame is rejected (delay ' + lag + ' ms)', async () => {
        const first = 'static before\n' + prompt(false) + '\n';
        const second = 'static after\n' + prompt(true) + '\n';
        const code = lag === 0
          ? 'process.stdout.write(' + JSON.stringify(first + second) + ');process.stdin.resume()'
          : 'process.stdout.write(' + JSON.stringify(first) + ');setTimeout(()=>process.stdout.write(' +
            JSON.stringify(second) + '),' + lag + ');process.stdin.resume()';
        const pty = openPty("node -e '" + code + "'");
        try {
          await pty.frame(false);
          await assert.rejects(pty.waitForQuiet(), /unsolicited stdout before Enter/);
        } finally {
          await pty.clean();
        }
      });

      async function proveInputSwitch(command, inspectFrame) {
        // Matched control: normal start, same first frame, no Enter at all.
        const control = openPty(command);
        try {
          inspectFrame(await control.frame(false), false);
          await control.waitForQuiet(NO_ENTER_MS, 'during no-Enter control');
          await control.finish();
        } finally {
          await control.clean();
        }

        // Positive trial: fresh instance of the same command, exactly one Enter.
        const trial = openPty(command);
        try {
          inspectFrame(await trial.frame(false), false);
          await trial.waitForQuiet();
          trial.enter();
          inspectFrame(await trial.frame(true), true);
          await trial.finish();
        } finally {
          await trial.clean();
        }
      }

      const markerFrame = (after) => 'generic ' + (after ? 'after' : 'before') + '\n' + prompt(after);
      const inspectMarker = (frame, after) => assert.equal(frame, markerFrame(after));
      const nodeProbe = (code) => "node -e '" + code + "'";
      const writeMarker = (after) => 'process.stdout.write(' + JSON.stringify(markerFrame(after) + '\n') + ')';

      test('matched control rejects a one-second timer that would pass the short guard', async () => {
        const command = nodeProbe(writeMarker(false) + ';setTimeout(()=>' + writeMarker(true) +
          ',1000);process.stdin.resume()');
        await assert.rejects(proveInputSwitch(command, inspectMarker), /unsolicited stdout during no-Enter control/);
      });

      test('matched control accepts a generic input-driven child', async () => {
        const command = nodeProbe('const r=require("node:readline").createInterface({input:process.stdin,terminal:false});' +
          writeMarker(false) + ';r.on("line",line=>{if(line==="")' + writeMarker(true) + '})');
        await proveInputSwitch(command, inspectMarker);
      });

      test('ordinary TTY entry shows both verified states after exactly one Enter', async () => {
        await proveInputSwitch('node src/cli.mjs', checkFrame);
      });
      ```
- [ ] **Step 3: Confirm the normal entry point is not present** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test test/terminal.test.mjs`
      Expected: FAIL — missing complete before frame because the child cannot open src/cli.mjs.
- [ ] **Step 4: Implement the normal interactive entry point** (2–5 min). Put this in `src/cli.mjs`. Node uses ordinary stdin; no handler shortcut, network, logging or recording.
      ```js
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
      ```
- [ ] **Step 5: Gate the real terminal interaction and all SDK checks** (2–5 min).
      Run: `sh scripts/restore-sdk.sh && node --test && printf 'PASS\n'`
      Expected: PASS
- [ ] **Step 6: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits the two listed paths.
      Message: `feat: verify the one-Enter Shipwright demo in a real PTY`

---


### Task 6: Document the reproducible private demo

**Files:**
- Modify: `README.md`

**Depends on:** Task 1, Task 5
**Effort:** medium
**Provides:** `README.md -> R3-cli-tool v1 + event-overlay`
**Requires:** `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `node src/cli.mjs -> interactive terminal demo`, `node --test -> full local verification`

- [ ] **Step 1: Confirm the old README fails the exact schema check** (2–5 min). Upstream contracts: `sh scripts/restore-sdk.sh -> installed SDK 17.4.0`, `node src/cli.mjs -> interactive terminal demo`, `node --test -> full local verification`. Use **R3-cli-tool v1 + event-overlay**. The supplied event.md submission requirement 3 names the exact **How to run** heading. The resolved headings in order are `# Shipwright`, `## Demo`, `## What it does`, `## Quickstart`, `## Built at Stellar Hacks: Full Orbit`, `## Install`, `## Usage`, `## Commands / API reference`, `## How it works`, `## How to run`, `## License`. Stamp line 1 exactly `<!-- readme-schema: R3-cli-tool v1 + event-overlay -->`. Omit optional Roadmap and every outward or recorded asset; this private build has no deferred asset.
      Run: `node -e 'const a=require("node:assert/strict");const l=require("node:fs").readFileSync("README.md","utf8").split(/\r?\n/);const w=["# Shipwright","## Demo","## What it does","## Quickstart","## Built at Stellar Hacks: Full Orbit","## Install","## Usage","## Commands / API reference","## How it works","## How to run","## License"];const f=String.fromCharCode(96).repeat(3);let inFence=false;const got=l.filter(s=>{if(s.startsWith(f)){inFence=!inFence;return false}return !inFence&&/^#{1,2} /.test(s)});a.equal(inFence,false);a.equal(l[0],"<!-- readme-schema: R3-cli-tool v1 + event-overlay -->");a.deepEqual(got,w);const how=l.slice(l.indexOf("## How to run")+1,l.indexOf("## License")).join("\n");for(const text of ["sh scripts/restore-sdk.sh && node src/cli.mjs","toolchain/npm-cache","SHIPWRIGHT_NPM_CACHE=","No other environment variables or secrets are needed."])a.ok(how.includes(text),"How to run missing: "+text);console.log("PASS")'`
      Expected: FAIL — the bootstrap README lacks the mandatory schema stamp.
- [ ] **Step 2: Replace the bootstrap README** (2–5 min). Write the entire `README.md` as follows. The private prototype is not an event entry; do not add addresses, publication links, a license grant or an adoption claim.
      ````markdown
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
      ````
- [ ] **Step 3: Run the fence-aware schema and required run-path gate** (2–5 min).
      Run: `node -e 'const a=require("node:assert/strict");const l=require("node:fs").readFileSync("README.md","utf8").split(/\r?\n/);const w=["# Shipwright","## Demo","## What it does","## Quickstart","## Built at Stellar Hacks: Full Orbit","## Install","## Usage","## Commands / API reference","## How it works","## How to run","## License"];const f=String.fromCharCode(96).repeat(3);let inFence=false;const got=l.filter(s=>{if(s.startsWith(f)){inFence=!inFence;return false}return !inFence&&/^#{1,2} /.test(s)});a.equal(inFence,false);a.equal(l[0],"<!-- readme-schema: R3-cli-tool v1 + event-overlay -->");a.deepEqual(got,w);const how=l.slice(l.indexOf("## How to run")+1,l.indexOf("## License")).join("\n");for(const text of ["sh scripts/restore-sdk.sh && node src/cli.mjs","toolchain/npm-cache","SHIPWRIGHT_NPM_CACHE=","No other environment variables or secrets are needed."])a.ok(how.includes(text),"How to run missing: "+text);console.log("PASS")'`
      Expected: PASS
- [ ] **Step 4: Commit (orchestrator-performed, no worker git commands)**.
      The orchestrator re-runs the gate, scope-checks and commits only `README.md`.
      Message: `docs: document Shipwright local demo and its verification`
