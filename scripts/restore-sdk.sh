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
