# U Browser verification

[Windows automation](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml) · [Benchmark JSON](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/benchmark.json) · [Checksums](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/SHA256SUMS.txt)

## Windows 0.2.0 results

The [Windows release job](https://github.com/uniqueopensource/Vey/actions/runs/52204771501) passed **130 checks** across 28 JavaScript tests, seven Rust tests and 95 browser checks. The official Codex app server installed the local plugin in a fresh profile and discovered all 13 native tools without signing in.

The [upgrade test](https://github.com/uniqueopensource/Vey/actions/runs/52204621444) moved a 0.1.1 installation to U Browser. The test bookmark, theme and connector survived. The [Scoop test](https://github.com/uniqueopensource/Vey/actions/runs/52205364369) installed the published ZIP and opened the browser.

| Local operation | Comparison | U Browser |
| --- | ---: | ---: |
| Four form actions, fresh vs reused Rust process | 20.79 ms | 5.14 ms |
| Six pages, separate open and read vs scan | 214.54 ms | 216.46 ms |
| Six pages, returned JSON | 478 tokens | 269 tokens |
| Six forms with two actions each, one trial | — | 13.27 ms |

Reusing the Rust process made the four-action form about four times faster. Combining two calls into one reduced the six-page output by 44%. Both methods took about the same time locally.

| 600-link test page | 0.1.0 time | Current time | 0.1.0 tokens | Current tokens |
| --- | ---: | ---: | ---: | ---: |
| Full read | 8.837 ms | 1.409 ms | 3,584 | 3,590 |
| Extract headings | 9.305 ms | 0.451 ms | 3,584 | 31 |
| Unchanged diff | 8.929 ms | 1.515 ms | 845 | 51 |

The release run loaded Example Domain, Wikipedia and Google. The chat panel reached the ChatGPT, Codex and Gemini homepages. Claude displayed a verification page. The test neither signed in nor sent chat messages.

The [repository copy](tests/windows-benchmark.json) uses LF line endings. Use the original release files and [checksums](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/SHA256SUMS.txt) to verify downloads.

## Reading the results

The Windows x64 release workflow reruns the build and its checks before publishing. Download the JSON file for the values from that exact build. Each timing describes a local operation. Website latency, model inference time, human review, provider billing and the performance of Chrome or Edge are outside these measurements.

| Measurement | Method |
| --- | --- |
| Form | One field, one dropdown, one checkbox and one button on a local page. The harness compares a new Rust process with an already running one in each pair, with three warmup pairs and 21 measured pairs. It approves immediately. |
| Six-tab scan | Five measured rounds per method after warmup, alternating order. Both retrieve the same six headings and return tab IDs. The two-call variant opens then reads. The single-call variant uses `vey_scan`. This includes opening local test pages. |
| Six-tab write | One trial with a field and button in each of six tabs, including preflight and one simulated approval. The harness checks results on all six pages afterwards. |
| Page read | Compare the bundled 0.1.0 reader to the current reader in the same Chromium runtime, alternating order over 41 measured rounds. Each local fixture has two headings and 12, 150 or 600 links. |
| Tokens | `o200k_base` token counts of the returned JSON only. References vary by session. Model instructions, inputs, protocol framing and follow-up calls are excluded. Other model tokenizers can differ. |

A heading-only result answers a narrower question than a full read. The benchmark checks that both return the expected headings. The full-read comparison checks equal visible text and controls after excluding random reference IDs. Full reads can cost more tokens. The unchanged diff comparison requires no new text or controls.

## What runs on Windows

- JavaScript tests cover request routing, provider payloads, local command handling, access limits, cancellation, the Rust helper queue and ordering after failures.
- Seven Rust tests include enumerating and compiling all 262,142 supported nonempty operation sequences. A page still needs matching controls.
- Chromium tests exercise keyboard and toolbar actions, reading and applying form changes, reviewed multi-tab writes, plain editable elements, protected forms, grant revocation, distinct sessions, 24-page temporary scans and the real Rust stdio connection.
- The optional OpenAI component test downloads the pinned Codex app server, verifies its checksum, initializes a signed-out instance and opens a read-only thread with the browser tool. The job also installs the local plugin in the disposable profile and asks Codex to list the 13 native tools. Tests simulate provider replies and do not sign in, make paid calls or validate subscriber entitlements.
- A smoke test opens public homepages and records what the runner can reach. It requires at least one of the three ordinary pages to load. A portal title or a verification page does not demonstrate a working chat session.
- The workflow checks the app archive against source files, executable architecture, Electron settings, installer startup, uninstall, the extracted portable app, MCP bundle, npm launcher, NuGet payload and Scoop manifest digest. The publishing job compares each release asset digest against its tested file.

## Limits

No signed-in end-to-end ChatGPT or Claude session has been verified by this suite. Some sites challenge embedded browsers or require manual interaction. There is no Chrome extension compatibility test. The desktop application is unsigned, with manual updates. These checks do not constitute an independent security audit.

## Earlier results

The [0.1.1 verification](https://github.com/uniqueopensource/Vey/blob/v0.1.1/VERIFICATION.md) documents the previous release. The Linux measurement and terminal logs in `tests` were taken during that earlier development cycle.
