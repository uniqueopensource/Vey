# Vey verification

[Windows runs](https://github.com/uniqueopensource/Vey/actions/workflows/windows.yml) · [Local results](tests/results.txt) · [Local measurements](tests/linux-benchmark.json)

## Windows release

The [release run](https://github.com/uniqueopensource/Vey/actions/runs/52080643362) succeeded. All 82 logic, Rust and browser checks passed. The three public pages were Example Domain, Wikipedia and Google. The installer and extracted portable app both opened to a working new tab and closed cleanly. The installed copy uninstalled successfully. An additional [Scoop check](https://github.com/uniqueopensource/Vey/actions/runs/52081227085/job/161038202694) installed and opened the published ZIP.

[Windows benchmark](tests/windows-benchmark.json) · [Release checksums](tests/windows-sha256.txt) · [Download files](https://github.com/uniqueopensource/Vey/releases/tag/v0.1.1)

| 600-link fixture | Earlier median | Release median | Earlier tokens | Release tokens |
| --- | ---: | ---: | ---: | ---: |
| Get headings | 8.930 ms | 0.419 ms | 3,734 | 31 |
| Full read | 9.103 ms | 1.408 ms | 3,734 | 3,740 |
| Unchanged diff | 9.247 ms | 1.521 ms | 845 | 51 |

The four-operation form test on Windows took 22.03 ms at the median, 24.10 ms at the 95th percentile and 24.16 ms at the maximum. The test harness supplied immediate approval. The benchmark method and limits are described below.

## What the release workflow checks

The Windows x64 job tests 13 logic cases, six Rust tests and 63 Chromium integration checks. The Rust suite generates 262,142 nonempty command patterns, compiles each one with sample parameters and checks the decoded operation sequence. The browser suite uses offline fixtures. It tests exact and ambiguous labels, approved and declined batches, stale targets, navigation, pane rendering, tab separation, cancellation, and real stdio connections to the Rust process. Provider responses are simulated.

The job also requests three public HTTPS home pages without signing in. It requires at least one to load and records each result in the release benchmark file. A page title and visible content alone do not establish that a site's other features work.

The workflow verifies the source files inside the app archive, executable architecture, Electron settings and integrity metadata. It checks that the app opens to a new tab and closes, runs a per-user install and uninstall, and launches the extracted portable build. It checks the npm launcher, MCP bundle, Scoop digest and NuGet payload. The public release step verifies asset checksums against the files tested by the Windows job.

## Local measurement

The table records an x64 Linux run with Electron 45.8.2. Compare the Windows release's `benchmark.json` for machine-specific results. Each page has two headings, a paragraph and the listed number of links.

| Links | Task | Earlier median | Current median | Earlier tokens | Current tokens |
| ---: | --- | ---: | ---: | ---: | ---: |
| 12 | Get headings | 0.472 ms | 0.235 ms | 501 | 31 |
| 150 | Get headings | 2.705 ms | 0.318 ms | 3,120 | 31 |
| 600 | Get headings | 13.623 ms | 0.721 ms | 3,509 | 31 |
| 600 | Full read | 11.410 ms | 1.931 ms | 3,509 | 3,515 |
| 600 | Unchanged diff | 11.462 ms | 2.001 ms | 845 | 51 |

The baseline is the earlier Vey 0.1.0 reader, preserved in `tests/page-baseline.cjs`. The two implementations run in separate isolated worlds in the same Chromium window. After five warmups the test alternates their order for 41 measured trials. The heading task used to require a full response. The optimized version returns just the headings with page metadata. For full reads the harness compares text, controls and pagination. Randomized reference strings can change token counts. Full reads and small diffs can cost more tokens than before.

Read timing includes renderer communication and JSON serialization. Token counts use o200k_base on the result JSON. Model instructions, tool listings, inference, networking and page loading are excluded. Other tokenizers can give different results. These tests do not measure total AI billing or compare browsers.

The form test runs 21 timed batches after three warmups on a loaded fixture. Each includes starting a local Rust process, selecting controls by label, filling text, choosing an option, checking or unchecking a box and pressing a button. The harness immediately approves the test. Median time was 8.64 ms and the 95th percentile was 10.32 ms. Human decisions, internet calls and remote responses can take much longer.

## Remaining limits

The binaries are unsigned and updates are manual. Before broader deployment, check a non-administrator Windows desktop with your endpoint protection, real client versions and intended websites. Validate provider costs with your own account settings. Tests do not establish compatibility with every site, production reliability, an independent security assessment or a one-second guarantee.
