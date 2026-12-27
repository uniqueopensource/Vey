## Install Vey on Windows x64

Download **Vey-Setup.exe** for a per-user installation, or extract **Vey-Portable.zip** and run Vey.exe. Both use your Vey profile in AppData. The portable build needs no installer. Vey does not change your default browser.

Press **Ctrl+I** to open Assistant. Try `open example.com, wikipedia.org` and then `compare`. To work on a form in an AI tab, use exact field labels, for example `/do fill City = Delhi | press Search`. Check the destination and values before approving.

## Connect an AI client

In Settings, enable **Connect assistants** and copy the MCP configuration. The native Rust helper comes with the browser. **Vey.mcpb**, the standalone helper, npm archive and NuGet package are alternative ways to install that connector. They require a running copy of Vey.

## Verification and limits

This build is unsigned. Windows may show a warning. Verify the files using SHA256SUMS.txt. Install updates manually. Use a separate test profile and keep credentials, payments and private data out of AI tabs. Some sign-ins, embedded frames and custom page controls require manual handling.

See benchmark.json for timings measured on the Windows test machine. Heading reads, full reads and form actions are separate measurements. The form fixture automatically approves the test action. Real website, user and AI response times vary.
