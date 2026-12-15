# xplat-lab — Roadmap

xplat-lab provides fetchable, checksum-verified Linux test environments that
run from any command line: named instances (Ubuntu, Debian, …), QEMU VMs by
default and containers on request, a two-pane TUI, and a localized interface.
Users write test tooling and verify software against real Linux behaviour
without maintaining any images or machine-specific setup.

## Current work (2026-12-14)

Foundation complete:

- **Configuration** — portable root resolution (env → `xplat.local.json` →
  `~/.xplat` defaults), image catalog, named instance profiles with unique
  ports. Nothing machine-specific in tracked files.
- **Images** — fetch + verification against the distros' own published
  checksums (Ubuntu 24.04 LTS, Debian 13). No images in the repository.
- **Backends** — QEMU (default, ground truth) and Docker (optional, lighter),
  behind one contract (`create/start/wait/status/stop/reset/run/ssh`) with a
  single registry module.
- **CLI** — `scripts/vm.mjs`, thin entry over `src/cli.mjs`.
- **TUI** — `scripts/tui.mjs`: two-pane live control surface (actions left,
  live status + streaming output right), instance/backend switching,
  scrollable output, prompt inputs. Part of the project's core design, not a
  menu wrapper.
- **Localization** — Project Fluent (`@fluent/bundle` + `@fluent/langneg`):
  system-locale detection, per-message fallback to English, CLDR plurals.
  Shipped: en, de, fr, es, pt-BR, ja, zh-Hans, ru.
- **Tests** — dependency-free `node:test` suite over the pure core
  (69 tests), green on Windows and in a real Linux guest.
- **Host lifecycle** — `fetch → create → start → wait → run → stop` verified
  end to end on a real host QEMU boot (checksum-verified Ubuntu 24.04 guest).
- **CI** — `.github/workflows/ci.yml` is a thin trigger into the org test
  gate (the `helix-test-lab` reusable 3-OS matrix) running the unit suite
  on Windows, Ubuntu and macOS.
- **Docs** — portal site (`portal/` → xplat-lab.helix-origin.club) covering
  user and developer guides.

## Next

1. **Publish** — initialise the repository, push, and wire the portal
   Pages deployment.
2. **Release** — tag `v0.1.0`.

## Testing rules

- The unit suite is the cross-platform gate (`node scripts/test.mjs`).
- VM lifecycle checks run **on hosts only — never inside another VM**.
  Nested virtualization is a bad idea: no VM-in-VM testing locally or in CI
  runners; CI runs the unit suite only.
- Containers are lighter than VMs but the same spirit applies to anything
  that spawns a hypervisor.

## Growth (backlog)

- POSIX equivalents for the QEMU backend's Windows-flavoured process cleanup
  (`taskkill`/`ping` paths in `stop()`).
- Arch-aware QEMU executable resolution (aarch64 hosts) and more catalog
  images (Fedora, …) as demand appears.
- Docker backend verification on Linux hosts.
- Translation growth beyond the starter set (per-message fallback makes this
  incremental).
- Instance profiles editable via `xplat.local.json` (sizing without editing
  source).
