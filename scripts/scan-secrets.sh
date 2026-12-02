#!/usr/bin/env bash
# Pre-commit friendly secret scan. Exits 1 on a finding.
# Usage: pnpm scan-secrets
# Install as a hook with: ln -sf ../../scripts/scan-secrets.sh .git/hooks/pre-commit
set -euo pipefail
cd "$(dirname "$0")/.."

python3 scripts/scan_secrets.py

if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --source . --config .gitleaks.toml --redact --no-banner
else
  echo "gitleaks não está no PATH. A varredura por padrões passou; o CI roda o gitleaks completo."
fi
