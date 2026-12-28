#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PUBLIC_EDITORS="$ROOT_DIR/apps/web-portal/public/editors"
TMP_DIR="$ROOT_DIR/.tmp/editors-src"

mkdir -p "$PUBLIC_EDITORS" "$TMP_DIR"

inject_theme() {
  local dir="$1"
  cp "$ROOT_DIR/editors/themes/unified-theme.css" "$dir/unified-theme.css"
  cp "$ROOT_DIR/editors/themes/theme-bridge.js" "$dir/theme-bridge.js"
  if [ -f "$dir/index.html" ] && ! grep -q "theme-bridge.js" "$dir/index.html"; then
    node -e '
      const fs = require("fs");
      const p = process.argv[1];
      let html = fs.readFileSync(p, "utf8");
      html = html.replace(
        "</head>",
        "  <link rel=\"stylesheet\" href=\"./unified-theme.css\">\n  <script src=\"./theme-bridge.js\"></script>\n</head>"
      );
      fs.writeFileSync(p, html);
    ' "$dir/index.html"
  fi
}

echo "[1/3] Bundling ZMK Studio (React + Vite)..."
if (
  [ -d "$TMP_DIR/zmk-studio" ] || git clone --depth 1 https://github.com/zmkfirmware/zmk-studio.git "$TMP_DIR/zmk-studio"
  cd "$TMP_DIR/zmk-studio"
  npm ci
  if ! npm run generate-data; then
    mkdir -p src/data
    echo '{"assets":[]}' > src/data/release-data.json
  fi
  npx vite build --base=./
  rm -rf "$PUBLIC_EDITORS/zmk-studio"
  cp -R dist "$PUBLIC_EDITORS/zmk-studio"
  inject_theme "$PUBLIC_EDITORS/zmk-studio"
); then
  echo "ZMK Studio bundled."
else
  echo "Warning: ZMK Studio bundle failed; falling back to external/configured URL."
fi

echo "[2/3] Bundling DYA Studio (cormoran/dya-studio)..."
if (
  [ -d "$TMP_DIR/dya-studio" ] || git clone --depth 1 https://github.com/cormoran/dya-studio.git "$TMP_DIR/dya-studio"
  cd "$TMP_DIR/dya-studio"
  npm ci
  npm run generate
  VITE_BASE=./ npx vite build --base=./
  rm -rf "$PUBLIC_EDITORS/dya"
  cp -R dist "$PUBLIC_EDITORS/dya"
  inject_theme "$PUBLIC_EDITORS/dya"
); then
  echo "DYA Studio bundled."
else
  echo "Warning: DYA Studio bundle failed; falling back to external/configured URL."
fi

echo "[3/3] Staging Vial+ Web (tangbonze/vial-web)..."
rm -rf "$PUBLIC_EDITORS/vial"
if [ -n "${VIAL_WEB_BUNDLE_DIR:-}" ] && [ -d "${VIAL_WEB_BUNDLE_DIR}" ]; then
  cp -R "${VIAL_WEB_BUNDLE_DIR}" "$PUBLIC_EDITORS/vial"
else
  echo "Info: Vial+ Web uses same-origin /vial-web/ on tangbonze.github.io or VIAL_WEB_BUNDLE_DIR."
fi

echo "Done bundling editors into $PUBLIC_EDITORS"
