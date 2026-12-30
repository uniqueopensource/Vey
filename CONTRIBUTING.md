# Contributing to U Browser

Thanks for helping improve U Browser. Bug reports, documentation fixes and code changes are all welcome.

## Before you start

- Search the [open issues](https://github.com/uniqueopensource/Vey/issues) to see whether someone already reported the problem or idea.
- Issues labelled [good first issue](https://github.com/uniqueopensource/Vey/labels/good%20first%20issue) are a good place to begin.
- For a larger change, open an issue first so we can agree on the approach.
- When you report a bug, include your Windows version, the U Browser version from Settings, and the steps that reproduce it. Leave out personal pages, cookies and account details.

## Project layout

- `app/` is the Electron app: browser windows, the Assistant panel and the UI in `app/ui/`.
- `bridge/` is the Rust MCP connector and command compiler (`vey-mcp.exe`).
- `pack/` builds and checks the Windows installer and portable ZIP.
- `tests/` holds the Windows UI, component and benchmark checks.

## Build and test

You need a Windows x64 machine with Node.js 24, stable Rust with Clippy, rustfmt and the `wasm32-unknown-unknown` target, PowerShell 7, and NSIS 3.11 or later. See [Rebuild on Windows](README.md#rebuild-on-windows) for the full list.

```powershell
.\Build-Windows.ps1 -OutputFolder .\out -Makensis 'C:\Program Files (x86)\NSIS\makensis.exe'
node pack/verify.mjs .\out\UBrowser
```

The build script runs the tests and produces the installer. For Rust-only changes you can also run, inside `bridge/`:

```powershell
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

The [Windows verification workflow](.github/workflows/windows.yml) runs the same build on every pull request.

## Pull requests

- Keep each pull request focused on one change.
- Describe what changed and how you tested it, with a screenshot for UI changes.
- Keep the existing Vey identifiers (profile folder, package IDs, `vey-mcp.exe`) so current installs keep working.
- Changes that let a model act on pages should keep the user's review and approval step.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
