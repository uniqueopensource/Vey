# Vey verification record

**27 December 2026 · Windows x64 evaluation package**

## Completed checks

The source and the packaged application were evaluated using Linux x64 with Electron 45.8.2. Both Electron archives were checked against the release checksums. The Windows bridge was cross-compiled with Go 1.27.5. NSIS 3.11 produced the per-user Windows installer.

| Suite | Outcome | Scope |
| --- | --- | --- |
| Browser integration | 49 passed | Electron windows, renderer, private and assistant views, local fixtures, shortcuts, bookmarks, stop, isolation, stale references, parallel reading, batch form actions, saved tasks and stdio connector. |
| Browser logic | 13 passed | Address parsing, command limits, model responses, cancellation and errors. Provider responses were simulated. |
| MCP server | 3 passed | Protocol discovery, initialization, tool schema listing and rejection of invalid input. |
| Static checks | Passed | Go vet on Linux and the Windows target. |
| Packaged application | 49 repeated checks passed | The same browser suite loaded the application archive shipped with the Windows build, using the Linux Electron runtime and Linux bridge. These checks are counted once above. |
| Package integrity | Passed | Windows PE architecture and subsystem, icon and product resources, Electron flags, main archive header hash and source match for 18 application files. |
| Installer payload | Passed | Archive test and extraction. SHA-256 matched all 77 staged application files, including the Windows GUI and connector. |

There are **65 distinct passing checks** across the three automated suites. The integration suite uses locally served test fixtures in real Chromium views and scripted decisions in review dialogs. The stdio test uses the compiled connector, not a simulated MCP client response. No passwords, API keys or real accounts were used.

## Outstanding validation

This build is unsigned. Windows installation, SmartScreen behavior, native rendering, device access, media playback, website authentication, live model responses, downloads and uninstallation have not been verified on a physical or virtual Windows computer. No public release or production certification is implied. The build does not provide automatic updates or guarantee performance relative to another browser.

## Native Windows acceptance checklist

1. Use a separate Windows x64 test account. Check the installer digest against the accompanying SHA256SUMS.txt. Install normally and confirm shortcuts and launch. Do not disable Windows protections.
2. Test resizing, high DPI, light and dark themes, keyboard shortcuts, a cold restart and session restoration.
3. Try Google Search and example.com. Check page navigation, find, bookmark, history, download prompts, cancel, printing and personal sign-in with a test account where supported.
4. Enable the connector, add the server to a compatible client and list the tools. Confirm private tabs stay out of scope. Open three sites, read them, use the change report, review a harmless form on a test site and confirm Stop prevents new requests.
5. Select an installed local Ollama model. Ask it to read an AI tab and verify a heading. With separately authorized test accounts, repeat against the cloud providers. Check usage limits and failure messages.
6. Clear data, check the file list and uninstall. Confirm only the installed app and shortcuts are removed, and preferences are retained as documented.

The check names are in `tests/results.txt`. The Windows archive includes a digest for the installer. The source archive includes additional hashes for the packaged components.
