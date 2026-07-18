#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE="${NODE:-/home/andrew/.hermes/node/bin/node}"
cd "$ROOT"

"$NODE" calculator.test.js
"$NODE" --check calculator.js
"$NODE" --check app.js
"$NODE" --check sw.js
python3 - <<'PY'
import json
from pathlib import Path
root = Path('.')
required = ['index.html', 'calculator.js', 'app.js', 'manifest.webmanifest', 'sw.js', 'icon.svg']
for path in required:
    p = root / path
    assert p.exists() and p.stat().st_size > 0, f'missing or empty: {path}'
manifest = json.loads((root / 'manifest.webmanifest').read_text())
assert manifest['name'] == 'RentPaid'
assert manifest['display'] == 'standalone'
html = (root / 'index.html').read_text()
for marker in ['RentPaid', 'manifest.webmanifest', 'calculator.js?v=4', 'app.js?v=4', 'Green days are covered', 'Update / refresh app', 'Rent due date', 'Where your rent stands today', 'Free from Elias Silver Library', 'at least four free novels', 'at least one new free novel added every month', 'https://library.wagecheckapp.com.au/']:
    assert marker in html, f'missing marker: {marker}'
sw = (root / 'sw.js').read_text()
assert 'rentpaid-v4' in sw
print('PASS local RentPaid checks')
PY
