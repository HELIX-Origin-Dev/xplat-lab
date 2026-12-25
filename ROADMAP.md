# 🗺️ XPlat Lab — Project Roadmap

Fetchable, checksum-verified cross-platform test environments (Linux, Windows, Android) with headless visual snapshots, native per-OS launchers, a localized CLI, and a three-pane TUI.

## 📊 Status At A Glance

| Area | Current State | Notes |
| --- | --- | --- |
| Version | `0.4.0` (preparing) | Previous published release: `v0.3.0` |
| Backends | 4 Live | QEMU (default), Docker, Podman, Android AVD |
| Native Launchers | 3 Live | `bin/xplat` (POSIX), `bin/xplat.ps1` (PS 5.1/7+), `bin/xplat.cmd` (CMD) |
| TUI Engine | Shared ESM | `@helix-origin-dev/helix-tui` (vendored until npm publish) |
| Localization | 8 Locales | `en`, `de`, `fr`, `es`, `pt-BR`, `ja`, `zh-Hans`, `ru` |
| Release Type | No-Asset Tag | Notes rendered from `CHANGELOG.md` via `release.yml` |

## 🧱 Architecture & Execution Flow

```mermaid
flowchart LR
  User["CLI / Native Launchers (bin/xplat*)"] --> Core["CLI & TUI Adapters (src/cli.mjs, scripts/tui.mjs)"]
  Core --> Plat["Platform Layer (src/platform/{linux,macos,windows}.mjs)"]
  Plat --> QEMU["QEMU VMs + Pristine Snapshots"]
  Plat --> Cntr["Containers (Docker / Podman)"]
  Plat --> AVD["Headless Android AVD"]
  QEMU --> Cap["Headless Visual Snapshots & cp/copy"]
  Cntr --> Cap
  AVD --> Cap
```

## ✅ Current State

- **Platform Layer & Native Launchers:**
  - Per-OS adapter modules (`src/platform/{linux,macos,windows}.mjs`) behind `src/platform.mjs` isolate binary discovery, hypervisor probes (`/dev/kvm`, `sysctl kern.hv_support`, WHPX), machine defaults, container engine preferences, and process-tree kills.
  - Native launchers (`bin/xplat`, `bin/xplat.ps1`, `bin/xplat.cmd`) and `"bin": { "xplat": "./bin/xplat" }` route `tui`, `test`, `vm`, and direct CLI verbs cleanly across Linux, macOS, and Windows.
  - `doctor [--json]` reports host OS/arch, RAM, CPUs, hypervisor availability, resolved tool paths, and configured roots.
- **Images, Backends & Snapshots:**
  - Resumable image fetch (`.part` sidecar via `curl -C -`) with streaming checksum verification against official distro listings for Ubuntu 24.04 LTS (`amd64`/`arm64`), Debian 13 (`amd64`/`arm64`), and Fedora Cloud 44 (no images stored in the repo).
  - Unified backend contract (`create`, `start`, `wait`, `status`, `stop`, `reset`, `run`, `cp`, `ssh`, `screenshot`) covering QEMU (with automatic `/dev/kvm` → `tcg` fallback, stale-PID detection, and `pristine` overlay snapshots), Docker/Podman (parameterized container factory with noninteractive provisioning), and headless Android AVD.
  - Unified `cp` / `copy` command using `guest:<path>` or `:<path>` syntax (`scp`, `docker/podman cp`, `adb push/pull`).
  - Headless visual PNG snapshots via QMP `screendump`, `Xvfb` + `scrot`, PowerShell `CopyFromScreen`, or `adb exec-out screencap -p`.
- **CLI, Three-Pane TUI & Localization:**
  - Thin `scripts/tui.mjs` adapter over `@helix-origin-dev/helix-tui` (vendored byte-identically under `vendor/helix-tui/`) with cursor-following viewport paging, `Screenshot` (`0`) and `Doctor` (`d`) actions, async Android `adb get-state` probing, backend cycling, and live `Esc`/`Ctrl-C` job cancellation.
  - Project Fluent localization (`@fluent/bundle`, `@fluent/langneg`) with system-locale detection, per-message English fallback, and CLDR plurals across 8 languages.
  - Portable root resolution (`env` → `xplat.local.json` → `~/.xplat` defaults) with per-machine instance sizing overrides.
- **Testing, Docs & CI:**
  - Dependency-free `node:test` suite green across Windows, Ubuntu, and macOS in CI (`.github/workflows/ci.yml`).
  - Portal docs site (`xplat-lab.helix-origin.club`) covering user guides, developer architecture, and troubleshooting.
  - Release prepared at `v0.4.0` (no-asset tag releases; no binary assets shipped).

## 🚀 Planned Features & Next Milestones

| Milestone | Target | Status | Scope |
| --- | --- | --- | --- |
| Native Layer & TUI Adoption | `v0.4.0` | Preparing | Per-OS layer, native launchers, `doctor`, `cp`, shared TUI package |
| Registry TUI Dependency | `v0.4.x` | Planned | Switch `@helix-origin-dev/helix-tui` from `vendor/helix-tui/` to GitHub Packages |
| Distro Catalog Updates | Rolling | Planned | Track Fedora Cloud bumps and add Ubuntu 26.04 LTS when published |
| Expanded Live Host Matrix | `v0.5.0` | Planned | Expand documented live QEMU/Android/Podman verification recipes |
| Localization Growth | Rolling | Ongoing | Grow Fluent translations beyond the initial 8-locale set |

- **Packaging & Ecosystem:**
  - Replace the vendored copy under `vendor/helix-tui/` with the published `@helix-origin-dev/helix-tui` package once published to GitHub Packages.
- **Distro & Host Coverage:**
  - Refresh Fedora Cloud checksum profiles with distro releases and add Ubuntu 26.04 LTS images upon availability.
  - Continue incremental translation contributions backed by automatic English fallback.

## 🧪 Testing Rules & Boundaries

- **Cross-Platform Unit Gate (`bin/xplat test` / `node scripts/test.mjs`):**
  - Pure-core `node:test` suite runs on Windows, Ubuntu, and macOS runners without spawning hypervisors.
- **Host-Only VM Lifecycle Verification:**
  - QEMU and container lifecycle checks run directly on physical dev hosts — never nested inside another VM.
  - Persistent named instances, non-Ubuntu distros, arm64 guests, kernel/boot behavior, and offline repeatability remain the core host-side verification targets.
