#!/usr/bin/env bash
set -e

case "$1" in
measure)
  samples=()
  for _ in {1..5}; do
    started=$(date +%s%3N)
    pnpm check
    samples+=("$(($(date +%s%3N) - started))")
  done
  mapfile -t sorted < <(printf '%s\n' "${samples[@]}" | sort -n)
  printf 'Prepared `pnpm check` samples (ms): %s. Median: **%s ms** (budget: **30000 ms**). Maximum: **%s ms** (limit: **60000 ms**).\n' "${samples[*]}" "${sorted[2]}" "${sorted[4]}" | tee -a "$GITHUB_STEP_SUMMARY"
  test "${sorted[2]}" -le 30000
  test "${sorted[4]}" -le 60000
  exit
  ;;
core)
  set -- exec run-p check:test:core check:test:ast-grep check:test:node-consumer \
    check:issue-forms check:catalog check:yaml check:markdownlint-cli2 \
    check:plugin-version check:production-audit check:skill-metadata \
    check:typecheck check:lint-rule-ownership check:typescript-scripts check:ultracite
  ;;
toolchain) set -- exec run-p check:test:toolchain check:go check:shell check:shfmt check:workflows ;;
kotlin) set -- check:kotlin ;;
all) set -- check ;;
*) exit 1 ;;
esac
started=$(date +%s%3N)
if pnpm "$@"; then
  status=0
else
  status=$?
fi
elapsed=$(($(date +%s%3N) - started))
printf 'Initial `pnpm %s`: **%s ms**, exit **%s**.\n\n' "$*" "$elapsed" "$status" | tee -a "$GITHUB_STEP_SUMMARY"
exit "$status"
