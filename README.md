<div align="center">

<h1><img src="app/ui/assets/mark.svg" width="34" alt=""> U Browser</h1>

**Browse with an assistant in the same window.**

Read up to 24 pages in one request, and fill forms by field name.

[Download page](https://uniqueopensource.github.io/Vey/) · [Windows downloads](https://github.com/uniqueopensource/Vey/releases/latest) · [Setup guide](START.txt) · [Measurements](VERIFICATION.md) · [Source](https://github.com/uniqueopensource/Vey)

[![Windows verification](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml/badge.svg?branch=main)](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-333)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/uniqueopensource/Vey?logo=github&label=stars&color=F5B301)](https://github.com/uniqueopensource/Vey/stargazers)

</div>

**Windows, with [Scoop](https://scoop.sh)**

```powershell
scoop bucket add uniqueoss-browser https://github.com/uniqueopensource/Vey.git
scoop install uniqueoss-browser/u-browser
```

Share a signed-in tab only when you choose.

If U Browser is useful to you, please [star the repository](https://github.com/uniqueopensource/Vey) so other Windows users can find it. Bug reports and ideas are welcome in [issues](https://github.com/uniqueopensource/Vey/issues), and [CONTRIBUTING.md](CONTRIBUTING.md) explains how to build and test.

U Browser uses Chromium for web pages and Rust for local command compilation and the MCP connector. Your personal tabs, chat panel, in-browser assistant and local MCP clients use separate browsing sessions by default. This Windows x64 build is unsigned and receives updates by manual download.

[![U Browser home screen with the Assistant panel](https://uniqueopensource.github.io/Vey/u-browser.jpg)](https://uniqueopensource.github.io/Vey/)

## Try it

Press **Ctrl+I** and run these commands one at a time.

```text
scan example.com, wikipedia.org
headings
compare
```

On a page with the labels City and Search in a built-in AI tab, try the following command. Check the site and the proposed values before approving.

```text
/do fill City = Delhi | press Search
```

Use `patterns fill choose check press` to see the short code for a sequence. The command panel can save instructions for later review. Commands run locally. Opening a website still makes a request to that site.

## Installing

Download **U-Browser-Setup.exe** or extract **U-Browser-Portable.zip** and start UBrowser.exe. Check the SHA-256 digest against the release checksum file. The installer puts U Browser in `%LOCALAPPDATA%\Programs\UniqueOSS\Vey` and adds desktop and Start menu shortcuts. U Browser keeps your default browser unchanged. Both options use the profile in `%APPDATA%\Vey`. Removing the app preserves that profile.

Close the previous version and any running connector before updating. The repository URL, profile, installer directory, package IDs and `vey-mcp.exe` name retain the original Vey identifiers to keep existing profiles, bookmarks and client configurations working.

For Scoop, install the manifest attached to the release. The [public download test](https://github.com/uniqueopensource/Vey/actions/runs/52205364369) installed the ZIP and launched U Browser on Windows.

```powershell
scoop install https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/u-browser.json
```

To follow updates from this repository instead, use the Scoop bucket. Existing installations with the `vey` manifest can continue using it. Choose one installation method.

```powershell
scoop bucket add uniqueoss-browser https://github.com/uniqueopensource/Vey.git
scoop install uniqueoss-browser/u-browser
```

## Using U Browser

Open a new tab and use the address bar or pick one of 16 Google shortcuts. Choose Google, Bing, or DuckDuckGo in Settings. You can set a theme, change the new-tab wallpaper, add shortcuts, bookmark pages, find text, control downloads, zoom, print, or restore up to 12 personal tabs.

## New in 0.3.0

These features are in the source on `main` and ship with the 0.3.0 Windows release. The 0.2.0 downloads above do not include them.

- **Local browser check.** Press **Ctrl+I**, type `test browser` and press Enter. It lists tabs, reads a heading, fills a field and clicks a button on a temporary page without contacting a model provider.
- **Offline models.** Open **Assistant > Offline models** and download Qwen 2.5 0.5B, Qwen 2.5 1.5B or Qwen 3 4B from Hugging Face. Each file is pinned to a revision and checked against its SHA-256 digest. Downloads pause and resume. **Chat offline** keeps the conversation on this PC. **Browser tasks** lets the model use the same reviewed tab tools as the other models. The packaged llama.cpp CPU runtime runs on loopback only.
- **Profiles and Incognito.** The profile button keeps bookmarks and website logins separate per profile. **Ctrl+Shift+N** opens an Incognito window that forgets site data when closed. AI access is off there.
- **Tab groups and U Search.** Name, color and collapse groups of tabs. Choose the search engine beside the search field. U Search ranks local matches on your PC and sends only the submitted terms to Wikipedia for extra results.
- **File tools.** Press **Ctrl+O** to open a PDF, DOCX, XLSX, PPTX, image or text file up to 64 MB. Type on PDF pages, add, reorder, merge, split or compress pages, read English text from images with bundled OCR, and export between formats. **Ctrl+S** saves and **Ctrl+Shift+S** saves a copy. The editor refuses to overwrite a file that changed on disk.
- **Windows VPN and network speed.** Use an existing Windows VPN profile or add your own IKEv2 server. Windows stores the credentials and can keep the tunnel connected after U Browser exits. The network button shows download speed and offers a manual 10 MB test.
- **Developer tools.** On a personal page, **F12** opens Inspect, **Ctrl+U** opens an HTML snapshot and **Alt+Shift+R** opens reading mode. **Developer tools > Start local testing** opens a separate test window with a private Selenium WebDriver URL limited to one origin you choose.
- **Embedded form engine.** The in-app assistant compiles form commands with the same Rust code as `vey-mcp.exe`, built as WebAssembly, so no helper process starts for a command.

The editors handle simple content. Complex layout, advanced formulas, embedded objects, macros and signatures may be lost, and compression flattens PDF pages. Keep your originals and open trusted files only.

## Choose how to work

| In U Browser | How it works |
| --- | --- |
| **Quick tools** | Press **Ctrl+I**. Try `scan example.org, wikipedia.org`, `search open source tools`, `read`, `links`, `controls`, `tabs` or `help`. Quick commands run locally. Prefix an open or search command with a slash to use it when a model is connected. |
| **Sign in with ChatGPT** | Approve the optional OpenAI Codex app server download on first use (about 78 MB, 314 MB on disk). U Browser checks the archive and executable digests. Sign in with OpenAI in the default browser, return to U Browser and type a task. Your account must have Codex access. Use **Sign out of ChatGPT** in the model panel to remove this sign-in. |
| **Claude & other models** | Choose Anthropic, OpenAI or Gemini and enter your API key and model ID. Alternatively, start Ollama locally and select a JSON-capable model. API keys are kept in memory for this run. A cloud model receives the task, accessible tab information and page results. Provider charges or account limits may apply. |
| **Connect a desktop assistant** | Connect a compatible local MCP client. Both Windows downloads include the Rust connector. You can use this independently of the in-browser model. |
| **Chat websites** | Press **Ctrl+Shift+I** to open ChatGPT, Claude, Codex, Gemini, Copilot, Perplexity or a custom public HTTPS homepage. Sign in directly when the service allows it. A chat website cannot operate tabs by itself. Select a supported command in its reply and choose **Review in U Browser** to run it manually. You control what goes back into the chat. |

## Work in a signed-in tab

1. Connect the assistant you want to use. In a regular tab, sign in yourself and navigate to the page where you need help.
2. Choose **Share tab**. Select the in-browser assistant or all clients using the local MCP connector. Check the exact site shown before granting access. Shared content may include personal information.
3. Ask for a task such as “Find the title field and fill it with Weekly report. Leave the draft unsent.” Review the target, values and actions before allowing changes.
4. Click **Stop sharing** to revoke access. Sharing also ends on a change of origin, tab closure or app exit. Switching the in-app model revokes the in-browser assistant's grants.

A shared tab uses its existing website session. The assistant receives visible page data and can request interactions. No API exports cookies, passwords or authentication tokens. Common sign-in, card and one-time-code forms block shared reads. Detection is incomplete, so never share sensitive pages. **Open a separate AI copy** loads the address without the personal profile. Use only public URLs for copies.

The bookmark button saves a task as local plain text after confirmation. Load it later to review and run it. **Stop current tasks** cancels pending work and clears grants. It cannot undo a completed action. Turn off the connector to prevent new MCP requests.

## Connecting Claude, Codex and other MCP clients

1. Launch U Browser. Press **Ctrl+I**, select **Connect a desktop assistant** and enable the local connector.
2. Select your client and copy the generated settings for your installation. Add `vey-mcp.exe` as a local stdio server with no arguments. In clients that use JSON, merge the `u-browser` entry into the existing `mcpServers` object. Paths with spaces are supported.
3. Run **Test local connection**, then restart or reconnect the client. Leave U Browser open. Ask it to list U Browser tabs, open `https://example.com` in U Browser and return the visible heading.

**Local plugin for Codex** is an alternative to configuring the server manually. With the connector enabled, pick ChatGPT Desktop or Codex CLI and expand **Local plugin for Codex**. Click **Prepare local plugin**, review the two commands and run them in PowerShell with Codex CLI installed. The first adds a local marketplace in your U Browser profile. The second installs `u-browser@uniqueoss-browser`. Restart your client. Using both methods at once can expose duplicate tools. If you move the portable browser, regenerate the plugin and reinstall it. Use the following commands to remove the plugin and its local marketplace.

```powershell
codex plugin remove u-browser@uniqueoss-browser
codex plugin marketplace remove uniqueoss-browser
```

The bridge is included in both browser downloads. For clients that support a local bundle, install [U-Browser.mcpb](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/U-Browser.mcpb).

| Connector distribution | Package |
| --- | --- |
| Official MCP Registry | [io.github.uniqueopensource/vey](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.uniqueopensource%2Fvey/versions/0.2.0) |
| GitHub Packages for npm | [@uniqueopensource/vey-mcp](https://github.com/orgs/uniqueopensource/packages/npm/package/vey-mcp) |
| GitHub Packages for NuGet | [UniqueOSS.Vey.Mcp](https://github.com/orgs/uniqueopensource/packages/nuget/package/UniqueOSS.Vey.Mcp) |

Each option needs a running Windows x64 copy of U Browser. The GitHub registries can require authentication. For a direct download, use the [release files](https://github.com/uniqueopensource/Vey/releases/tag/v0.2.0).

A sample Claude-style configuration follows. Replace the user name or copy the generated configuration.

```json
{
  "mcpServers": {
    "u-browser": {
      "command": "C:\\Users\\YOUR_NAME\\AppData\\Local\\Programs\\UniqueOSS\\Vey\\vey-mcp.exe",
      "args": []
    }
  }
}
```

For a local CLI that accepts TOML configuration, use the absolute path from Settings.

```toml
[mcp_servers.u-browser]
command = 'C:\Users\YOUR_NAME\AppData\Local\Programs\UniqueOSS\Vey\vey-mcp.exe'
args = []
```

Support depends on the client and any administrator restrictions. A remote chatbot cannot access this connector directly. No client settings are edited automatically.

| Tool | Action |
| --- | --- |
| `vey_tabs` | List MCP tabs and explicitly shared tabs. |
| `vey_open` | Open up to six HTTPS URLs in the background. |
| `vey_search` | Start a search on the configured search engine. |
| `vey_read` | Choose headings, compact, text, controls or full. Filter by phrase, page with offset, or request a diff after a full read. |
| `vey_read_many` | Read up to 24 accessible tabs in input order. Defaults to headings. |
| `vey_scan` | Open and read up to 24 public URLs. Set `keep` to false to close temporary tabs automatically. |
| `vey_write_many` | Review and apply 1–6 label-based form commands on distinct tabs. Each tab returns its own result. |
| `vey_patterns` | Turn a sequence such as fill choose press into a short command. |
| `vey_run` | Execute one reviewed form command using exact, unique labels in the specified tab. |
| `vey_act` | Review and apply up to 24 field edits, choices, toggles or scrolls. Only the final operation can activate a control or submit a form. |
| `vey_verify` | Check visible text for up to ten seconds. |
| `vey_history` | Go back or forward, or reload. |
| `vey_close` | Close an MCP tab. |

Download links use normal browser downloads with review in managed tabs. No tool returns arbitrary local files. A failed action may have partly completed. Read the current state first. U Browser limits the in-app model to 14 calls per task. Some actions require a real user gesture or manual handoff.

## Rust form commands

Use the short code when labels are known. Use a fresh reference from `vey_read` when more than one visible control has the same name. Each operation requires a target. Only fill and choose consume a value.

| Code | Operation |
| --- | --- |
| f | Fill a text field or plain contenteditable editor |
| c | Choose an option |
| y or n | Check or uncheck |
| a | Press a button or follow a link as the last step |
| e | Submit through a field in a form as the last step |

A sample `vey_run` argument object follows.

```json
{"tab":"id-from-vey-tabs","code":"fcya","targets":["City","Type","Local","Search"],"values":["Delhi","News"]}
```

Up to eight edits with three endings (stop, press, submit) give 262,142 nonempty combinations. Rust builds just the requested pattern. The connector exposes 13 MCP tools. The patterns are combinations of operations. The unit test compiles and decodes every sequence. A particular page must have the corresponding controls.

## Components

| Path | Responsibility |
| --- | --- |
| `app/main.cjs` | Electron startup and trusted-shell IPC. |
| `app/browser.cjs` | Tab lifecycle, grants, reviews, navigation, storage and task runner. |
| `app/page.cjs` | Isolated-world page snapshot and reference-based interaction. |
| `app/policy.cjs` | URL restrictions and batch validation. |
| `app/bridge.cjs`, `bridge/` | Loopback transport, stdio server, MCP definitions and local client. |
| `app/model.cjs` | Four model adapters and bounded task loop. |
| `app/models.cjs`, `app/local.cjs`, `app/catalog.json` | Pinned offline model downloads, digest checks and the loopback llama.cpp server. |
| `app/profiles.cjs`, `app/groups.cjs`, `app/search.cjs` | Profiles and Incognito windows, tab groups and U Search ranking. |
| `app/editor.cjs`, `app/ui/editor.js`, `app/ui/pdf.js`, `app/ui/formats.js` | Local document, spreadsheet, image and PDF tools. |
| `app/page-menu.cjs`, `app/webdriver.cjs` | Page context menu, Inspect, reading mode and the single-origin WebDriver test session. |
| `app/vpn.cjs` | Windows VPN profiles through the built-in Windows client. |
| `app/embedded.cjs`, `bridge/src/lib.rs` | The Rust command engine compiled to WebAssembly for the app. |
| `app/check.cjs` | The local `test browser` check. |
| `app/ui/` | Local new-tab page, themes, controls and assistant. |
| `pack/` | Packaging, native resources, NSIS and verification. |
| `tests/` | Automated logic and offline Electron checks. |

## Rebuild on Windows

Use a clean Windows x64 development machine with Node.js 24, npm, stable Rust with Clippy, rustfmt and the `wasm32-unknown-unknown` target, PowerShell 7, Python 3 with `selenium` 4.31 for the optional WebDriver test, and NSIS 3.11 or later. Place makensis.exe on PATH or set the Makensis parameter. The included source ships without download caches. The script downloads pinned Electron 45.8.2 and the pinned llama.cpp CPU runtime from GitHub, verifies SHA-256, restores locked build dependencies and the local document tools, runs tests, builds the helper and its WebAssembly engine, and produces a Windows directory and installer. It requires a new output folder.

```powershell
.\Build-Windows.ps1 -OutputFolder .\out -Makensis 'C:\Program Files (x86)\NSIS\makensis.exe'
```

For an independent check of an unpacked build after restoring the pack dependencies, run `node pack/verify.mjs .\out\UBrowser`. The release workflow also checks launch, silent install and uninstall on a clean Windows runner.

## Storage and limits

- A batch can read 24 tabs with six parallel workers or write to six distinct tabs. The browser permits up to 120 tabs in total. The assistant tab limit is 96 for a single automation profile. Temporary scans release tabs for the next batch. Available memory and page complexity affect throughput.
- The chat panel has its own persistent website session. Use **Clear chat website data** to clear it. Codex manages a separate sign-in in the profile. Sign out from the model panel before uninstalling on a shared PC.
- The personal session persists website storage. History keeps the most recent 200 unique page URLs when enabled. Turning history off stops new entries. Clear existing entries separately. Clear browsing data also closes tabs and removes saved tasks and website storage. Downloaded files, bookmarks, pinned shortcuts and preferences remain.
- MCP and built-in AI tabs use separate in-memory profiles. Web pages run in sandboxed views without the shell preload or Node integration. The connector starts disabled and remembers your preference. While enabled, local programs running as your account can use its connection descriptor, and all connected clients share the MCP profile. Disable it when idle.
- Page instructions can be misleading. Keep private information, passwords and payment tasks out of AI tabs. Common credential and payment fields are excluded from direct actions. Visible page text can contain sensitive data. Label matching and URL filtering do not provide complete protection against malicious sites or private network access.
- The action engine reads the main document and open shadow roots. Cross-origin frame internals, custom canvas controls, visual-only content, passkeys, challenges and protected media may need manual interaction or a supported browser. Some Google sign-ins and pop-ups can fail. Chrome Sync, Google Chrome Web Store extensions and automatic security updates are outside this build. Official ChatGPT and Claude Chrome extensions do not run here. Use the built-in connection or MCP.
- This unsigned package should be evaluated in a separate Windows test profile before sensitive or production use. See `VERIFICATION.md` for coverage. There is no speed guarantee against Chrome or Edge.

## Credits

U Browser source uses the MIT license. Electron and Chromium notices are included with the Windows package, alongside the Rust dependency licenses. Inter, Lucide and Simple Icons licenses are under `app/ui/assets`. Third-party service names and marks identify their respective websites. No affiliation is implied.

<!-- CONTRIBUTORS:START -->
<h2>Contributors <a href="https://github.com/uniqueopensource/Vey/graphs/contributors"><img src="https://raw.githubusercontent.com/uniqueopensource/Vey/main/.github/contributors/count.svg" alt="2" height="20" align="top"/></a></h2>
<p>
  <a href="https://github.com/KPhanindraReddy" title="KPhanindraReddy"><img src="https://raw.githubusercontent.com/uniqueopensource/Vey/main/.github/contributors/kphanindrareddy.svg" width="40" height="40" alt="KPhanindraReddy"/></a>
  <a href="https://github.com/claude" title="claude"><img src="https://raw.githubusercontent.com/uniqueopensource/Vey/main/.github/contributors/claude.svg" width="40" height="40" alt="claude"/></a>
</p>
<!-- CONTRIBUTORS:END -->
