#!/usr/bin/env bash
set -euo pipefail
version=$(node -p "require('./app/package.json').version")
tag="v$version"
[[ "$GITHUB_REPOSITORY" == 'uniqueopensource/Vey' && "$GITHUB_REF_NAME" == "ship/$tag" ]]
[[ "$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)" == "$GITHUB_SHA" ]]
cd out
sed -i 's/\r$//' SHA256SUMS.txt
sha256sum -c SHA256SUMS.txt
for file in U-Browser-Setup.exe U-Browser-Portable.zip vey-mcp.exe U-Browser.mcpb benchmark.json u-browser.json *.tgz *.nupkg; do
  [[ -s "$file" ]]
  grep -Fq "  $file" SHA256SUMS.txt
done
if ! gh release view "$tag" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
  gh release create "$tag" ./* --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --title "U Browser $version for Windows" --notes-file ../RELEASE.md
fi
gh api "repos/$GITHUB_REPOSITORY/releases/tags/$tag" > "$RUNNER_TEMP/release.json"
jq -e --arg sha "$GITHUB_SHA" '.target_commitish==$sha and (.draft|not)' "$RUNNER_TEMP/release.json"
for file in *; do
  hash="$(sha256sum "$file" | cut -d' ' -f1)"
  jq -e --arg name "$file" --arg hash "sha256:$hash" '.assets[]|select(.name==$name and .digest==$hash and .state=="uploaded")|.name' "$RUNNER_TEMP/release.json"
done
echo 'All release assets matched the tested artifacts.'
