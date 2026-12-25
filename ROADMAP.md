# xplat-lab — Roadmap

xplat-lab provides fetchable, checksum-verified Linux test environments that run from any command line: named instances (Ubuntu, Debian, Fedora, arm64 variants), QEMU VMs by default and containers (Docker or Podman) on request, a three-pane TUI, and a localized interface. Users write test tooling and verify software against real Linux behaviour without maintaining any images or machine-specific setup.

## Current state (2026-12-18)

Foundation complete and extended:

- **Configuration** — portable root resolution (env → `xplat.local.json` → `~/.xplat` defaults), image catalog, named instance profiles with unique ports, and per-machine instance sizing overrides (`instances` key in `xplat.local.json`: RAM/CPUs/disk/ports/user; identity keys stay tracked).
- **Images** — fetch + verification against the distros' own published checksums (Ubuntu 24.04 LTS amd64/arm64, Debian 13 amd64/arm64, Fedora Cloud 44 — including Fedora's `SHA256 (file) = hash` CHECKSUM format). Downloads resume into a `.part` sidecar (`curl -C -`) and rename into place only after verification; hashing streams in chunks (constant memory on multi-GB images). No images in the repository.
- **Backends** — QEMU (default, ground truth for Linux and Windows), Docker, Podman (one engine-parameterized container factory), and headless Android AVD, behind one contract (`create/start/wait/status/stop/reset/run/cp/ssh/screenshot`) with a single registry module. OS-specific probes and binary discovery live in `src/platform/{linux,macos,windows}.mjs` behind `src/platform.mjs`, with automatic hypervisor fallback (e.g. `/dev/kvm` → `tcg` with `-cpu qemu64` on x86_64).
- **Native launchers** — `bin/xplat` (Linux & macOS), `bin/xplat.ps1` (Windows PowerShell 5.1 & 7+), and `bin/xplat.cmd` (Windows CMD) route `tui`, `test`, `vm`, and direct CLI verbs.
- **Snapshots** — the first clean QEMU stop captures a `pristine` snapshot; `reset` rolls back to it instead of reprovisioning. Headless visual PNG snapshots run via QMP `screendump`, `Xvfb` + `scrot`, PowerShell `CopyFromScreen`, or `adb exec-out screencap -p`.
- **CLI** — `scripts/vm.mjs`, thin entry over `src/cli.mjs` (incl. `doctor [--json]`, `cp <src> <dst>`, and `screenshot`).
- **TUI** — `scripts/tui.mjs`: thin domain adapter over the shared `@helix-origin-dev/helix-tui` three-pane engine (vendored byte-identically in `vendor/helix-tui/` until published to GitHub Packages). Renders title bar (`XPL` + version + instance/backend/state), ACTIONS left with cursor-following viewport paging (incl. `Screenshot` and `Doctor`), DETAILS & STATUS with full values and selected action description, streamed CONSOLE below, framed hint bar, and live `Esc`/`Ctrl-C` cancellation.
- **Localization** — Project Fluent (`@fluent/bundle` + `@fluent/langneg`): system-locale detection, per-message fallback to English, CLDR plurals. Shipped: en, de, fr, es, pt-BR, ja, zh-Hans, ru.
- **Tests** — dependency-free `node:test` suite over the pure core, green on Windows and in CI on all three OSes.
- **Host lifecycle** — `fetch → create → start → wait → run → stop` verified end to end on a real host QEMU boot (checksum-verified Ubuntu 24.04 guest).
- **CI** — `.github/workflows/ci.yml` is a thin trigger into the org test gate (the `helix-test-lab` reusable 3-OS matrix) running the unit suite on Windows, Ubuntu and macOS.
- **Docs** — portal site (`portal/` → xplat-lab.helix-origin.club) covering user and developer guides.
- **Releases** — v0.3.0 published (notes-only tag releases; no assets shipped).

## Next / candidates (none started)

- [ ] Docker/Podman backend live verification on a Linux host (unit-level
      coverage exists; a real podman run is still host-dependent).
- [ ] Translation growth beyond the starter set (per-message fallback
      makes this incremental).
- [ ] Catalog currency: Fedora bumps ride the distro release cadence;
      Ubuntu 26.04 images when published.

## Testing rules

- The unit suite is the cross-platform gate (`node scripts/test.mjs`).
- VM lifecycle checks run **on hosts only — never inside another VM**. Nested virtualization is a bad idea: no VM-in-VM testing locally or in CI runners; CI runs the unit suite only.
- Containers are lighter than VMs but the same spirit applies to anything that spawns a hypervisor.

## Role in the org

XPlat Lab is the org's Node TUI reference implementation (hand-rolled, zero-dependency ANSI core) and its on-demand real-Linux verification tool: the test lab's hosted runners cover the gate's Linux leg, while XPlat Lab covers deep host-side verification (filesystem semantics, VM behaviour) that hosted runners structurally cannot.

The split is deliberate — runners for what they can realistically provide, VMs for what they cannot: routine build/test proof runs on hosted runners (including the lab's manual-dispatch Linux/macOS sandbox workflows for ad-hoc commands, and hosted Mac runners as plain jobs for darwin verification — a local macOS VM is licence- and hardware-bound to Apple machines, and hosted runners need no nesting for build/test work). XPlat Lab VMs remain for the structural gaps: non-Ubuntu distributions (Debian/Fedora), arm64 guests, kernel/boot behaviour, persistent named instances with snapshots, and offline repeatability on the dev host.
