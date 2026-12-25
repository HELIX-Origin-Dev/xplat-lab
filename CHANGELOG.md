# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.0] - 2026-12-25

Cross-platform native layer, per-OS launchers (`bin/xplat*`), `doctor` diagnostics, host-guest `cp`/`copy`, and `@helix-origin-dev/helix-tui` TUI adoption.

### Added

- **Per-OS native platform layer (`src/platform/{linux,macos,windows}.mjs`):** isolates host binary discovery, hypervisor probes (`/dev/kvm` access check on Linux, `sysctl kern.hv_support` on macOS, WHPX probe on Windows), machine defaults, container engine preferences, and process-tree kills behind `src/platform.mjs`.
- **Native per-platform launchers (`bin/`):** added `bin/xplat` (POSIX Bash for Linux & macOS with Homebrew PATH handling), `bin/xplat.ps1` (Windows PowerShell 5.1 & 7+ with native QEMU discovery), and `bin/xplat.cmd` (Windows CMD wrapper), plus `"bin": { "xplat": "./bin/xplat" }` in `package.json`.
- **`doctor` command & TUI action (`d`):** inspects host OS/arch, RAM, CPUs, hypervisor availability, resolved tool paths, and configured roots, with `--json` output.
- **`cp` / `copy` command:** unified host ↔ guest file transfer (`scp` for QEMU, `docker/podman cp` for containers, `adb push/pull` for Android) using `guest:<path>` or `:<path>` syntax.
- **TUI upgrades:** adopted the shared `@helix-origin-dev/helix-tui` package (vendored byte-identically under `vendor/helix-tui/` until registry publication) in place of the hand-rolled terminal engine; added `Screenshot` (`0`) and `Doctor` (`d`) actions, added `android` to the backend cycle with automatic backend switching for Android instances, added async Android `adb get-state` probing, and fixed `Esc` / `Ctrl-C` during active jobs to cancel the running child process via `killTree()`.
- **`format:md` npm script:** exposes `scripts/format-md.mjs` from `package.json`.

### Changed

- **QEMU backend:** fixed `create()` failing on Linux/macOS when `qemuDir` is `null` by resolving binaries through `resolveBinary()`; added automatic `/dev/kvm` fallback to `tcg` (with `-cpu qemu64` on `x86_64`); added stale-PID detection and duplicate-boot refusal; added Windows `shutdown /s /t 0` and QMP `system_powerdown` fallback in `stop()`; tightened `wait()` polling to 2s once the SSH port opens; and added SSH keepalives (`ServerAliveInterval=15`).
- **Container & Android backends:** resolved executables via `resolveBinary()`, added `Acquire::Check-Valid-Until=false` / `Acquire::Check-Date=false` and `DEBIAN_FRONTEND=noninteractive` during container apt provisioning, and cleaned stale Android `avd-state.json` entries.
- **Shared utilities:** extracted `isPortOpen` and `parseCopySpec` into `src/util.mjs` and extracted `qmpCommand` in `src/visual.mjs`.

## [0.3.0] - 2026-12-18

### Added

- **Podman backend:** the container backend is now one engine-parameterized factory (`--backend docker|podman`, TUI `B` cycles QEMU → Docker → Podman) with distro-portable provisioning (apt/dnf); the Docker backend keeps working unchanged through the same factory.
- **Pristine QEMU snapshots:** the first clean stop captures a `pristine` snapshot of the overlay disk; `reset` rolls back to it instead of reprovisioning from scratch.
- **Catalog expansion:** Fedora Cloud 44 (incl. Fedora's `SHA256 (file) = hash` CHECKSUM format) and arm64 variants of Ubuntu 24.04 / Debian 13, with `fedora`, `ubuntu-arm`, and `debian-arm` instances.
- **Local instance sizing:** `xplat.local.json` `instances` overrides (RAM, CPUs, disk, ports, guest user) merge over tracked profiles at startup — identity keys stay tracked.
- **Three-pane TUI (canonical org design):** separate title/hint bars and pane boxes with border titles, `XPL <version> — <instance>` title with the backend/state segment right-aligned, DETAILS & STATUS with full values and the selected action's description, a dedicated CONSOLE pane, 1-column outer margins, and cursor-following viewport paging for oversized action lists. Hand-written ASCII layout replaced by a rendered preview image in the docs.

### Changed

- **Platform-correct QEMU backend (`src/platform.mjs`):** per-OS accelerator resolution (WHPX/KVM/HVF, `tcg` fallback), arch-aware `qemu-system` binary resolution (x86_64/aarch64 hosts), and portable process liveness/kill/sleep — `stop()` no longer depends on Windows-only `tasklist`/`taskkill`/`ping` and no longer orphans VMs on POSIX hosts. `stop()` also recovers via the QEMU pidfile if state was lost.
- **Image fetch:** downloads resume into a `.part` sidecar (`curl -C -`) and rename into place only after verification; checksum hashing streams in chunks (constant memory on multi-GB images instead of whole-file reads).

## [0.2.0] - 2026-12-18

### Added

- **XPL shorthand** per the org naming scheme (internal-capital split: XPlat = X + Plat), carried into hub.json/portal catalog cards; targeted branding generation (`--only`/`--variant`) in the portal branding tooling.
- **Themed portal site:** light/dark themed images, per-repo `hub.json`, refreshed Obsidian theme from the hub installer, and extensive user/developer documentation with a sidebar homepage.
- **No-asset tag release workflow** + org automation standard workflows (standard display names/run titles, Dependabot PRs retired in favor of lab org-scan issues).

### Fixed

- **Image checksum verification:** hashed downloads with the algorithm matching the distros' published checksum listing length, so verification accepts valid images again.
- **TUI frame padding:** frame rows reserve a right padding column (org TUI padding standard — text inset from borders on both sides).
- **Announcer slug derivation:** the announce-to-hub dispatch substitutes/derives the real repository slug from the GitHub context instead of a hardcoded value.
- Release notes builder defines `$notesPath` in the pwsh notes step (its absence failed release runs at `Set-Content`).

## [0.1.0] - 2026-12-14

### Added

- Named, fetchable Linux test environments driven from the command line: `fetch`, `create`, `start`, `wait`, `status`, `run`, `ssh`, `stop`, `reset`.
- Image catalog with checksum verification against the distros' own published listings (Ubuntu 24.04 LTS, Debian 13) — no images in the repository.
- QEMU backend (default): headless VMs, cloud-init provisioning over a loopback seed, sparse overlay disks, per-instance SSH keys.
- Docker backend (optional): the same command surface over containers, with its fidelity limits documented.
- Two-pane TUI (`node scripts/tui.mjs`): live status, streaming action output, instance/backend switching, output history, prompt inputs.
- Localization via Project Fluent: system-locale detection, per-message fallback to English, CLDR plurals; English, German, French, Spanish, Brazilian Portuguese, Japanese, Simplified Chinese and Russian.
- Portable root resolution: environment variables, `xplat.local.json`, or `~/.xplat` defaults — nothing machine-specific in tracked files.
- Dependency-free `node:test` unit suite and a portal documentation site.

[Unreleased]: https://github.com/HELIX-Origin-Dev/XPlat-Lab/compare/v0.4.0...HEAD

[0.4.0]: https://github.com/HELIX-Origin-Dev/XPlat-Lab/releases/tag/v0.4.0

[0.3.0]: https://github.com/HELIX-Origin-Dev/XPlat-Lab/releases/tag/v0.3.0

[0.2.0]: https://github.com/HELIX-Origin-Dev/XPlat-Lab/releases/tag/v0.2.0

[0.1.0]: https://github.com/HELIX-Origin-Dev/XPlat-Lab/releases/tag/v0.1.0
