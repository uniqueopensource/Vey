## U Browser for Windows x64

Close U Browser and any connected clients before running **U-Browser-Setup.exe**. To use the portable build, extract the whole **U-Browser-Portable.zip** and open **UBrowser.exe**. Both use the existing local U Browser profile.

### Try the controls

Open **Assistant** with **Ctrl+I**, type `test browser` and press Enter. The local test lists tabs, reads a heading, fills a field and clicks a button on a temporary test page. It makes no provider request.

The in-app form engine now runs embedded Rust code. Codex prepares an empty thread after connection and between tasks. Enter starts the task directly. Connecting a provider can send it your prompts and accessible page data. Sharing signed-in pages and making changes still need your approval.

### New in this build

- **Offline models** downloads one of three Qwen models from Hugging Face. Pause and resume downloads, chat on this PC or explicitly enable browser tasks.
- **Profiles** keeps website logins separate. Open Google sign-in from the profile menu. **Ctrl+Shift+N** opens an Incognito window. AI access is disabled there.
- **Tab groups** lets you name, color and collapse related tabs. Pick your search engine beside the search field. U Search ranks local results and adds Wikipedia matches.
- **File tools** opens local documents, spreadsheets, PDFs and images. Press **Ctrl+O** to open a file. Type on PDFs, merge, split and convert pages, or export a basic Word document as PDF. Use **Save as** for a separate copy.
- **Windows VPN** uses a personal Windows VPN profile or your own IKEv2 endpoint. It may change routes for other apps and stay connected after the browser exits. The network indicator offers a manual 10 MB download speed test.
- **Developer tools** includes Inspect, an HTML snapshot, reading mode and a local Selenium WebDriver subset in a separate test window.

### Before installing

This build is unsigned and updates are manual. Compare your download to **SHA256SUMS.txt**. The Windows workflow checks local browser controls, a signed-out Codex server using a simulated provider, file round trips, a disconnected VPN profile, packaged inference and Selenium. Live account entitlements and VPN service connectivity depend on your setup. Google website access is subject to Google's browser checks. Chrome Sync, vendor Chrome extensions and a hosted VPN service are unavailable.

Keep original files. The Office editors support basic content. Complex layout, advanced formulas, embedded objects, macros and signatures may be lost. Compression flattens PDFs. Use trusted files only.

[Setup](https://github.com/uniqueopensource/Vey/blob/v0.3.0/START.txt) · [Features and limitations](https://github.com/uniqueopensource/Vey/tree/v0.3.0) · [All downloads](https://github.com/uniqueopensource/Vey/releases/tag/v0.3.0)
