# Vey

[![Windows verification](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml/badge.svg?branch=main)](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-333)](LICENSE)

**A Windows browser that AI assistants can operate by name.** Read six tabs together, find fields by label and approve a batch of edits without moving the mouse.

[Download page](https://uniqueopensource.github.io/Vey/) · [Windows downloads](https://github.com/uniqueopensource/Vey/releases/latest) · [Setup guide](START.txt) · [Measurements](VERIFICATION.md) · [Source](https://github.com/uniqueopensource/Vey)

Vey uses Chromium for web pages and Rust for local command compilation and the MCP connector. Your regular tabs, the built-in assistant and connected assistants each have their own browsing session. This Windows x64 build is unsigned and receives updates by manual download.

[![Vey home screen with the Assistant panel](https://uniqueopensource.github.io/Vey/vey.png)](https://uniqueopensource.github.io/Vey/)

## Try it

Press **Ctrl+I** and run these commands one at a time.

```text
open example.com, wikipedia.org
compare
headings
```

On a page with the labels City and Search in a built-in AI tab, try the following command. Check the site and the proposed values before approving.

```text
/do fill City = Delhi | press Search
```

Use `patterns fill choose check press` to see the short code for a sequence. The command panel can save instructions for later review. Commands run locally. Opening a website still makes a request to that site.

## Installing

Download **Vey-Setup.exe** or extract **Vey-Portable.zip** and start Vey.exe. Check the SHA-256 digest against the release checksum file. The installer puts Vey in `%LOCALAPPDATA%\Programs\UniqueOSS\Vey` and adds desktop and Start menu shortcuts. Vey keeps your default browser unchanged. Both options use the profile in `%APPDATA%\Vey`. Removing the app preserves that profile.

For Scoop, install the [tested versioned manifest](https://github.com/uniqueopensource/Vey/actions/runs/52081227085/job/161038202694).

```powershell
scoop install https://github.com/uniqueopensource/Vey/releases/download/v0.1.1/vey.json
```

You can also follow this repository as a Scoop bucket.

```powershell
scoop bucket add vey-browser https://github.com/uniqueopensource/Vey.git
scoop install vey-browser/vey
```

## Using Vey

Open a new tab and use the address bar or pick one of 16 Google shortcuts. Choose Google, Bing, or DuckDuckGo in Settings. You can set a theme, change the new-tab wallpaper, add shortcuts, bookmark pages, find text, control downloads, zoom, print, or restore up to 12 personal tabs.

The **Assistant** panel works in three ways.

- **Quick tools** run simple commands locally. Try `open example.com, wikipedia.org`, `search open source tools`, `read`, `links`, `controls`, `tabs`, or `help`. With a model connected, prefix simple searches with `/search` and open commands with `/open` to force quick mode. Local reads stay in this app. They look at the active tab.
- **Built-in AI** uses your own Ollama installation or an OpenAI, Anthropic, or Gemini API account. Go to Settings, then Choose a model. Specify a JSON-capable model ID and, for a cloud provider, its key. Vey keeps that configuration in memory for the current run. Model requests send the task and recent results, including page content from built-in AI tabs, to the chosen provider. Review the confirmation and possible charges before starting. Choose local Ollama models for on-device inference.
- **MCP** connects a separate compatible desktop assistant over standard input and output. MCP clients do not need Vey's in-app provider. See below.

The bookmark beside the command box saves a reusable instruction after confirmation. The list icon loads a task into the editor. Saved instructions are plain text. They do not save page contents, completed steps, or authorization. Recheck the site before repeating an interrupted task. The plus button clears the visible conversation. Each model task starts with the current AI tab list and its own prompt. It does not receive previous chats.

To ask about a personal page, choose **Open in AI tab** or **Open in MCP tab** after enabling the corresponding option. This opens a fresh copy of the URL. Only share public URLs without private links, tokens or personal data. Review each action request before allowing it. The Stop button cancels pending model work and disconnects active MCP access. It cannot reverse completed operations.

## Connecting Claude, Codex and other MCP clients

1. Launch Vey. In Settings, open **Connect assistants** and enable the local connector.
2. Use the displayed copy button for your actual installation path. Add `vey-mcp.exe` as a local stdio server with no arguments. In clients that use JSON, merge the `vey` entry into the existing `mcpServers` object. Paths with spaces are supported.
3. Restart or reconnect the client. Leave Vey open. Ask it to list Vey tabs, open `https://example.com` in Vey and return the visible heading.

The bridge is included in both browser downloads. For clients that support a local bundle, install [Vey.mcpb](https://github.com/uniqueopensource/Vey/releases/download/v0.1.1/Vey.mcpb).

| Connector distribution | Package |
| --- | --- |
| Official MCP Registry | [io.github.uniqueopensource/vey](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.uniqueopensource%2Fvey/versions/0.1.1) |
| GitHub Packages for npm | [@uniqueopensource/vey-mcp](https://github.com/orgs/uniqueopensource/packages/npm/package/vey-mcp) |
| GitHub Packages for NuGet | [UniqueOSS.Vey.Mcp](https://github.com/orgs/uniqueopensource/packages/nuget/package/UniqueOSS.Vey.Mcp) |

Each option needs a running Windows x64 copy of Vey. The GitHub registries can require authentication. For a direct download, use the [release files](https://github.com/uniqueopensource/Vey/releases/tag/v0.1.1).

A sample Claude-style configuration follows. Replace the user name or copy the generated configuration.

```json
{
  "mcpServers": {
    "vey": {
      "command": "C:\\Users\\YOUR_NAME\\AppData\\Local\\Programs\\UniqueOSS\\Vey\\vey-mcp.exe",
      "args": []
    }
  }
}
```

For a local CLI that accepts TOML configuration, use the absolute path from Settings.

```toml
[mcp_servers.vey]
command = 'C:\Users\YOUR_NAME\AppData\Local\Programs\UniqueOSS\Vey\vey-mcp.exe'
args = []
```

Support depends on the client and any administrator restrictions. A remote chatbot cannot access this connector directly. No client settings are edited automatically.

| Tool | Action |
| --- | --- |
| `vey_tabs` | List MCP tabs and their current status. |
| `vey_open` | Open up to six HTTPS URLs in the background. |
| `vey_search` | Start a search on the configured search engine. |
| `vey_read` | Choose headings, compact, text, controls or full. Filter by phrase, page with offset, or request a diff after a full read. |
| `vey_read_many` | Read up to six MCP tabs at once. Defaults to headings. |
| `vey_patterns` | Turn a sequence such as fill choose press into a short command. |
| `vey_run` | Execute one reviewed form command using exact, unique labels in the specified tab. |
| `vey_act` | Review and apply up to 24 field edits, choices, toggles or scrolls. Only the final operation can activate a control or submit a form. |
| `vey_verify` | Check visible text for up to ten seconds. |
| `vey_history` | Go back or forward, or reload. |
| `vey_close` | Close an MCP tab. |

Download links use normal browser downloads with review in managed tabs. No tool returns arbitrary local files. A failed action may have partly completed. Read the current state first. Vey limits the in-app model to 14 calls per task. Some actions require a real user gesture or manual handoff.

## Rust form commands

Use the short code when labels are known. Use a fresh reference from `vey_read` when more than one visible control has the same name. Each operation requires a target. Only fill and choose consume a value.

| Code | Operation |
| --- | --- |
| f | Fill a text field |
| c | Choose an option |
| y or n | Check or uncheck |
| a | Press a button or follow a link as the last step |
| e | Submit through a field in a form as the last step |

A sample `vey_run` argument object follows.

```json
{"tab":"id-from-vey-tabs","code":"fcya","targets":["City","Type","Local","Search"],"values":["Delhi","News"]}
```

Up to eight edits with three endings (stop, press, submit) give 262,142 nonempty combinations. Rust builds just the requested pattern. These are parameterized sequences using 11 MCP tools. The unit test compiles and decodes every sequence. A particular page must have the corresponding controls.

## Components

| Path | Responsibility |
| --- | --- |
| `app/main.cjs` | Electron startup and trusted-shell IPC. |
| `app/browser.cjs` | Tab lifecycle, profiles, reviews, navigation, storage and task runner. |
| `app/page.cjs` | Isolated-world page snapshot and reference-based interaction. |
| `app/policy.cjs` | URL restrictions and batch validation. |
| `app/bridge.cjs`, `bridge/` | Loopback transport, stdio server, MCP definitions and local client. |
| `app/model.cjs` | Four model adapters and bounded task loop. |
| `app/ui/` | Local new-tab page, themes, controls and assistant. |
| `pack/` | Packaging, native resources, NSIS and verification. |
| `tests/` | Automated logic and offline Electron checks. |

## Rebuild on Windows

Use a clean Windows x64 development machine with Node.js 24, npm, stable Rust with Clippy and rustfmt, PowerShell 7 and NSIS 3.11 or later. Place makensis.exe on PATH or set the Makensis parameter. The included source ships without download caches. The script downloads pinned Electron 45.8.2 from GitHub, verifies SHA-256, restores locked build dependencies, runs tests, builds the helper, and produces a Windows directory and installer. It requires a new output folder.

```powershell
.\Build-Windows.ps1 -OutputFolder .\out -Makensis 'C:\Program Files (x86)\NSIS\makensis.exe'
```

For an independent check of an unpacked build after restoring the pack dependencies, run `node pack/verify.mjs .\out\Vey`. The release workflow also checks launch, silent install and uninstall on a clean Windows runner.

## Storage and limits

- The personal session persists website storage. History keeps the most recent 200 unique page URLs when enabled. Turning history off stops new entries. Clear existing entries separately. Clear browsing data also closes tabs and removes saved tasks and website storage. Downloaded files, bookmarks, pinned shortcuts and preferences remain.
- MCP and built-in AI tabs use separate in-memory profiles. Web pages run in sandboxed views without the shell preload or Node integration. The connector starts disabled and remembers your preference. While enabled, local programs running as your account can use its connection descriptor, and all connected clients share the MCP profile. Disable it when idle.
- Page instructions can be misleading. Keep private information, passwords and payment tasks out of AI tabs. Common credential and payment fields are excluded from direct actions. Visible page text can contain sensitive data. Label matching and URL filtering do not provide complete protection against malicious sites or private network access.
- The action engine reads the main document and open shadow roots. Cross-origin frame internals, custom canvas controls, visual-only content, passkeys, challenges and protected media may need manual interaction or a supported browser. Some Google sign-ins and pop-ups can fail. Chrome Sync, a Chrome-extension store, and automatic security updates are outside this build.
- This unsigned package should be evaluated in a separate Windows test profile before sensitive or production use. See `VERIFICATION.md` for coverage. There is no speed guarantee against Chrome or Edge.

## Credits

Vey source uses the MIT license. Electron and Chromium notices are included with the Windows package, alongside the Rust dependency licenses. Inter, Lucide and Simple Icons licenses are under `app/ui/assets`. Third-party service names and marks identify their respective websites. No affiliation is implied.
