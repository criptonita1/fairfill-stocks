#!/usr/bin/env python3
"""Pattern scan for secrets. Complements gitleaks and runs without the binary."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", "node_modules", ".next", "coverage", "dist", "out"}
SKIP_FILES = {"pnpm-lock.yaml", "package-lock.json"}

PATTERNS = [
    ("private-key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("aws-access-key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("coingecko-demo-value", re.compile(r"x-cg-demo-api-key['\"\s:=]+[A-Za-z0-9_\-]{16,}", re.I)),
    ("coingecko-pro-value", re.compile(r"x-cg-pro-api-key['\"\s:=]+[A-Za-z0-9_\-]{16,}", re.I)),
    (
        "env-secret",
        re.compile(
            r"(?:COINGECKO_API_KEY|JUPITER_API_KEY|RIFT_API_KEY|PYTH_API_KEY|SNAPSHOT_SECRET)\s*=\s*['\"]?[A-Za-z0-9_\-]{12,}"
        ),
    ),
]

ALLOW_LINES = (
    "replace-with-a-long-random-string",
    "your-demo-api-key",
    "dev-snapshot-secret-not-for-production",
)


def iter_files():
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.name in SKIP_FILES:
            continue
        if path.suffix in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".woff", ".woff2"}:
            continue
        yield path


def main() -> int:
    findings = []
    for path in iter_files():
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for lineno, line in enumerate(text.splitlines(), 1):
            if any(token in line for token in ALLOW_LINES):
                continue
            for name, pattern in PATTERNS:
                if pattern.search(line):
                    findings.append(f"{path.relative_to(ROOT)}:{lineno}: {name}")
    if findings:
        print("Possível segredo:")
        print("\n".join(findings))
        return 1
    print("scan_secrets.py: nenhum padrão de segredo.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
