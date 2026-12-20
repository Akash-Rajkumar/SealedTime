#!/usr/bin/env bash
set -euo pipefail

FAILED=0

# Check tracked files under apps/ and packages/ for forbidden patterns
PATTERNS=(
  "faker"
  "lorem"
  "John Doe"
  "mockServiceWorker"
  "VITE_USE_MOCKS=true"
  "// MOCK"
  "TODO"
  "FIXME"
  "console\\.log"
)

TRACKED_CODE=$(git ls-files apps/ packages/)
if [ -n "$TRACKED_CODE" ]; then
  for pat in "${PATTERNS[@]}"; do
    MATCHES=$(echo "$TRACKED_CODE" | xargs grep -nE "$pat" 2>/dev/null || true)
    if [ -n "$MATCHES" ]; then
      echo "FAIL: Forbidden pattern '$pat' found in tracked files:"
      echo "$MATCHES"
      FAILED=1
    fi
  done
fi

# Check git ls-files for mock files other than scripts/mocks-gen.ts
MOCK_FILES=$(git ls-files | grep -i mock | grep -vE '^scripts/(mocks-gen\.ts|purge-mocks\.sh)$' || true)
if [ -n "$MOCK_FILES" ]; then
  echo "FAIL: Tracked mock files found:"
  echo "$MOCK_FILES"
  FAILED=1
fi

if [ "$FAILED" -ne 0 ]; then
  exit 1
fi

echo "purge-mocks: OK (no mock data or forbidden markers in tracked files)"
