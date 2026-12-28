# U Browser verification

[Windows automation](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml) · [Benchmark JSON](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/benchmark.json) · [Checksums](https://github.com/uniqueopensource/Vey/releases/download/v0.2.0/SHA256SUMS.txt)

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

- JavaScript tests cover request routing, provider payloads, local command handling, access limits, cancelation, the Rust helper queue and ordering after failures.
- Six Rust tests include enumerating and compiling all 262,142 supported nonempty operation sequences. A page still needs matching controls.
- Chromium tests exercise keyboard and toolbar actions, reading and applying form changes, reviewed multi-tab writes, plain editable elements, protected forms, grant revocation, distinct sessions, 24-page temporary scans and the real Rust stdio connection.
- The optional OpenAI component test downloads the pinned Codex app server, verifies its checksum, initializes a signed-out instance and opens a read-only thread with the browser tool. The job also installs the local plugin in the disposable profile and asks Codex to list the 13 native tools. Tests simulate provider replies and do not sign in, make paid calls or validate subscriber entitlements.
- A smoke test opens public homepages and records what the runner can reach. It requires at least one of the three ordinary pages to load. A portal title or a verification page does not demonstrate a working chat session.
- The workflow checks the app archive against source files, executable architecture, Electron settings, installer startup, uninstall, the extracted portable app, MCP bundle, npm launcher, NuGet payload and Scoop manifest digest. The publishing job compares each release asset digest against its tested file.

## Limits

No signed-in end-to-end ChatGPT or Claude session has been verified by this suite. Some sites challenge embedded browsers or require manual interaction. There is no Chrome extension compatibility test. The desktop application is unsigned, with manual updates. These checks do not constitute an independent security audit.

## Earlier results

The [0.1.1 verification](https://github.com/uniqueopensource/Vey/blob/v0.1.1/VERIFICATION.md) documents the previous release. The Linux measurement and terminal logs in `tests` were taken during that earlier development cycle.
