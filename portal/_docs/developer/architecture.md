---
title: "Architecture"
description: "Layer map of the codebase — config, images, i18n, backends, CLI, and the TUI's pure core — plus the invariants that keep it testable."
slug: "developer/architecture"
category: "Developer"
weight: 7
---

XPlat Lab is deliberately small: two external dependencies (Fluent), a pure core, and thin impure edges. This page is the map.

```mermaid
flowchart TD
    CLI["scripts/vm.mjs<br/>(thin entry)"] --> CLIM["src/cli.mjs<br/>(dispatch)"]
    TUIE["scripts/tui.mjs"] --> APP["src/tui/app.mjs<br/>(terminal I/O)"]
    APP --> STATE["src/tui/state.mjs · render.mjs<br/>keys.mjs · theme.mjs (pure)"]
    APP -->|spawns| CLI
    CLIM --> CFG["src/config.mjs<br/>(catalog, profiles, roots)"]
    CLIM --> IMG["src/images.mjs<br/>(fetch + verify)"]
    CLIM --> DOC["src/doctor.mjs<br/>(host capability report)"]
    CLIM --> REG["src/backends/index.mjs<br/>(registry)"]
    REG --> QEMU["backends/qemu.mjs"]
    REG --> DOCKER["backends/docker.mjs"]
    REG --> ANDROID["backends/android.mjs"]
    QEMU --> PLAT["src/platform.mjs<br/>(platform/{linux,macos,windows}.mjs)"]
    CLIM --> I18N["src/i18n/index.mjs<br/>(Fluent chain)"]
    QEMU -->|"serve (detached child)"| CLI
    IMG --> I18N
    QEMU --> I18N
    DOCKER --> I18N
```

## Module map

| Module | Responsibility | May touch |
| --- | --- | --- |
| `src/config.mjs` | Image catalog, instance profiles, root resolution (env → `xplat.local.json` → `~/.xplat`), QEMU executable paths | `fs` (config file read), `os`, `path` |
| `src/images.mjs` | Fetch + checksum-verify catalog images; repair-on-mismatch; cache listing | `fs`, `crypto`, `curl` subprocess |
| `src/i18n/index.mjs` | Fluent bundles, locale negotiation (gettext-style), per-message fallback chain | `fs` (catalogs) |
| `src/util.mjs` | Shared helpers: POSIX remote quoting, flag extraction, TCP port probe (`isPortOpen`), `parseCopySpec` | `net`, `path` |
| `src/platform.mjs` | OS platform dispatcher (`resolveBinary`, `probeHypervisor`, `machineFor`, `cpuFor`, `hostCapabilities`, `killTree`) | dispatches to `src/platform/{linux,macos,windows}.mjs` |
| `src/platform/{linux,macos,windows}.mjs` | Per-OS binary discovery, hypervisor probes (`/dev/kvm`, `sysctl kern.hv_support`, WHPX), machine defaults, container engine preference, process-tree kill | OS calls (`fs`, `child_process`) |
| `src/doctor.mjs` | Pure `formatDoctorReport` + live `runDoctor` host check | delegates probe to `src/platform.mjs` |
| `src/visual.mjs` | Pure PPM→PNG encoder, QMP JSON-RPC client (`qmpCommand`, `qmpScreendump`), Linux/Windows snapshot script builders | `fs`, `net`, `zlib` |
| `src/backends/index.mjs` | Registry: instance key → profile, backend selection, instance dirs | errors on unknown instance/backend |
| `src/backends/qemu.mjs` | QEMU lifecycle + seed HTTP server; state file; boot log via file chardev; QMP powerdown/screendump; `scp` copy | `child_process`, `net`, `http`, `fs` |
| `src/backends/docker.mjs` | Container backends (Docker/Podman, one engine-parameterized factory); exec-based run/ssh/cp/screenshot | `child_process`, `fs` |
| `src/backends/android.mjs` | Headless Android AVD backend (`emulator -no-window`, `adb push/pull/screencap`) | `child_process`, `fs` |
| `bin/xplat`, `bin/xplat.ps1`, `bin/xplat.cmd` | Native per-platform launchers (Linux/macOS Bash, Windows PowerShell 5.1/7+, Windows CMD) | env/PATH discovery, exec |
| `src/cli.mjs` | Argument parsing (`--instance`/`--backend` consumed first), verb dispatch, localized help | delegates everything |
| `src/tui/state.mjs` | Thin domain state wrapper over `@helix-origin-dev/helix-tui`: actions list, instance/backend cycling, status merge | nothing (pure) |
| `src/tui/render.mjs` | Thin frame adapter mapping localized state to `@helix-origin-dev/helix-tui`'s `renderThreePane()` | nothing (pure) |
| `src/tui/keys.mjs` | Re-export of `decodeKeys` from `@helix-origin-dev/helix-tui` | nothing (pure) |
| `src/tui/theme.mjs` | Re-export of glyphs/styles from `@helix-origin-dev/helix-tui` | nothing (pure) |
| `src/tui/app.mjs` | Thin controller over `@helix-origin-dev/helix-tui`'s `runThreePaneApp()`: status probes, `scripts/vm.mjs` child spawning, cancellation | processes, `fs`/`net` probes |
| `vendor/helix-tui/` | Byte-synced vendored copy of `@helix-origin-dev/helix-tui` (canonical source: `HELIX-Origin-Dev/HELIX-TUI` `node/`) until registry publish | — |
| `scripts/vm.mjs`, `scripts/tui.mjs`, `scripts/test.mjs` | Thin entry points (path resolution + exit-code forwarding) | — |

## Invariants worth preserving

- **Pure core, impure edges.** Everything under `src/tui/` except `app.mjs` is pure and unit-tested without a terminal. The backends are the impure edge for lifecycle; their *decisions* (paths, ports, flags) live in config/data, their *effects* in subprocess calls with argv arrays — never shell strings (`shell: true` is banned by convention; host shells disagree and orphan grandchildren).
- **One execution path.** The TUI spawns `scripts/vm.mjs` for every action; there is no second implementation of lifecycle logic in the UI. The CLI is likewise the only caller of backends (plus the internal `serve` child, which re-enters through the same CLI).
- **Nothing machine-specific in tracked files.** Roots resolve from env → `xplat.local.json` (gitignored) → `~/.xplat` defaults. Tests pin that cache paths resolve outside the repository.
- **Backend contract.** Every backend implements `create/start/wait/status/stop/reset/run(argv)/ssh()` and reports through localized messages. `index.mjs` is the only importer of concrete backends.
- **Verification before use.** Images are hashed against distro-published listings before first boot; instance disks are overlays on pristine images, so `reset` is always a clean reproach.
- **Fail loud, fail early.** Startup checks liveness of *both* QEMU and the seed server within seconds; `wait` re-checks seed liveness (a dead seed server means provisioning can never happen) and suppresses expected SSH banner noise, surfacing only the last real error on timeout. Silent hangs are treated as bugs — this codebase has caught three (missing instance-dir creation before `ssh-keygen`, seed spawned with the instance *name* instead of its *key*, seed process exiting when its launcher returned) precisely because they presented as minutes of unexplained waiting.

## Data flow: a lifecycle command

`start` (QEMU) end to end:

1. `cli.mjs` resolves `--instance` → profile + dir, `--backend` → factory.
2. `qemu.mjs` ensures the instance dir exists, spawns itself via the CLI
   entry as detached `serve --instance <key>` (seed HTTP server on the instance seed port, loopback only), then spawns QEMU detached with serial → `boot.log` file chardev and stdio inherited for QEMU's own startup errors.
3. After 2 s both PIDs are probed; state is written to `vm-state.json`.
4. The guest reads its SMBIOS serial (`ds=nocloud;s=http://10.0.2.2:<seedPort>/`),
   fetches user-data/meta-data, provisions (user `dev`, key, swap, Node), and starts sshd.
5. `wait` probes with real SSH sessions until one authenticates.

`fetch` flow: listing → expected hash → cached-file hash (repair path) or download → post-download hash → abort-and-delete on mismatch. See [Images & Instances](/user/images-and-instances/#fetch-and-verification-lifecycle).

## Security posture

- Everything binds to **loopback** (`127.0.0.1`): SSH hostfwd, seed server. Nothing is exposed to the LAN.
- Per-instance SSH keys and `known_hosts`; the private key never leaves the instance directory.
- Remote commands are quoted for the guest's POSIX shell (`src/util.mjs`): bare only for `[A-Za-z0-9_./:=@%+-]`, single-quoted otherwise — the suite pins metacharacter handling.
- Checksums come from the distros' own HTTPS release infrastructure; downloads use `curl -fsSL --retry 3` against catalog URLs only.

## Where to look next

- [Extending](/developer/extending/) — adding images, instances, backends, locales, TUI actions.
- [Testing & CI](/developer/testing-and-ci/) — the dual-platform gate and how to run the Linux leg.
