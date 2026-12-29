#!/usr/bin/env bash
# Stops any job that would write to, or publish from, a repository other than this one.
set -euo pipefail
want="sahiljangra12/tensor-ignition"; have="${GITHUB_REPOSITORY:-$(git remote get-url origin | sed -E 's#^.*github\.com[:/]##; s#\.git$##')}"
[ "$have" = "$want" ] || { echo "Refusing to continue: this is $have, not $want" >&2; exit 1; }
[ ! -e public/CNAME ] && [ ! -e dist/CNAME ] || { echo "Refusing to continue: a CNAME file exists" >&2; exit 1; }
if git remote -v | awk '{print $2}' | grep -vq "$want"; then echo "Refusing to continue: another remote is configured" >&2; exit 1; fi
echo "Destination confirmed: $have"
