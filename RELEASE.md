## U Browser for Windows x64

Install **U-Browser-Setup.exe** or extract **U-Browser-Portable.zip** and run **UBrowser.exe**. Close the previous browser and its connector before updating. Existing Vey users keep their local profile, installation path and MCP command. Neither download changes your system default browser.

## What changed

- Press **Ctrl+I** and try `scan example.com, wikipedia.org` without a model account. A single request can read up to 24 pages with six active workers.
- To work in an existing login, sign in yourself in a personal tab. Choose **Share tab** and select the in-browser assistant or connected MCP clients. Review changes before they run. Stop sharing at any time.
- Use **Sign in with ChatGPT** to connect through the optional OpenAI Codex component. For Claude, select **Claude & other models** with an Anthropic API key or use a compatible desktop client with **U-Browser.mcpb**.
- For Codex CLI, open **Connect a desktop assistant**, enable the connector and choose **Local plugin for Codex** to generate a plugin for this installation.
- Use **Ctrl+Shift+I** to open a chat website alongside a page. A web chat alone has no control over your tabs.
- The Rust controller reuses a running process for repeated form commands. It supports batches across up to six tabs, plain-text editors and checks for text that appears after an action.

## Verification and limits

This build is unsigned and requires manual updates. Check **SHA256SUMS.txt** against your downloads. Try it in a separate Windows profile before sensitive use. Keep passwords, payment information and private content out of AI tasks. Sharing with MCP gives access to all local clients using the enabled connector.

U Browser provides its own tools. It does not install ChatGPT or Claude Chrome extensions. Website sign-in, model access and usage limits depend on the provider. The Windows checks exercised the signed-out Codex connection and simulated model replies. Live account sessions remain unverified.

See **benchmark.json** for the Windows results. Local test approvals are automatic. Model inference, human review and live website speeds vary.

[Setup guide](https://github.com/uniqueopensource/Vey/blob/v0.2.0/START.txt) · [Source and instructions](https://github.com/uniqueopensource/Vey/tree/v0.2.0) · [All downloads](https://github.com/uniqueopensource/Vey/releases/tag/v0.2.0)
