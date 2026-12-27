#!/usr/bin/env bash
set -euo pipefail
version=$(node -p "require('./app/package.json').version")
[[ "$GITHUB_REPOSITORY" == 'uniqueopensource/Vey' && "$GITHUB_REF_NAME" == "ship/v$version" ]]
cd out
sha256sum -c SHA256SUMS.txt
case "$1" in
  npm)
    printf '%s\n' '@uniqueopensource:registry=https://npm.pkg.github.com' '//npm.pkg.github.com/:_authToken=${GH_TOKEN}' > "$RUNNER_TEMP/vey.npmrc"
    export NPM_CONFIG_USERCONFIG="$RUNNER_TEMP/vey.npmrc"
    npm publish ./*.tgz --registry=https://npm.pkg.github.com --ignore-scripts
    ;;
  nuget)
    dotnet nuget add source --username "$GITHUB_ACTOR" --password "$GH_TOKEN" --store-password-in-clear-text --name vey-github "https://nuget.pkg.github.com/uniqueopensource/index.json"
    dotnet nuget push ./*.nupkg --source vey-github --api-key "$GH_TOKEN" --skip-duplicate
    ;;
  mcp)
    curl --fail --silent --show-error --location --retry 3 -o publisher.tar.gz https://github.com/modelcontextprotocol/registry/releases/download/v1.8.44/mcp-publisher_linux_amd64.tar.gz
    echo '960236525986bbca8621766bee374a4c10c991293656c4350490ec87633acc0d  publisher.tar.gz' | sha256sum -c -
    tar -xzf publisher.tar.gz mcp-publisher
    node ../pack/registry.cjs
    ./mcp-publisher validate
    ./mcp-publisher login github-oidc
    ./mcp-publisher publish
    ;;
  *) exit 2 ;;
esac
