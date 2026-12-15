---
title: "Architecture"
description: "Modules, the backend contract, and the design rules that keep the tool portable."
slug: "developer/architecture"
category: "Developer"
weight: 7
---

## Layout

```
src/
  config.mjs         image catalog, instance profiles, root resolution
  images.mjs         fetch + checksum verification
  cli.mjs            command dispatch (no executor knowledge)
  i18n/              localization: locale negotiation + Fluent catalogs
  tui/               the two-pane terminal UI (pure state/render + app loop)
  backends/
    index.mjs        the registry — the only module that knows all backends
    qemu.mjs         VM executor (ground truth)
    docker.mjs       container executor (fast, lighter)
locales/             Fluent catalogs, one .ftl per language
scripts/
  vm.mjs             thin entry point; forwards to src/cli.mjs
  tui.mjs            thin entry point; starts the TUI
tests/
  unit/  fixtures/   dependency-free tests (node:test)
portal/              this documentation site
```

## The backend contract

Every backend implements the same surface, and **nothing outside
`backends/index.mjs` imports a concrete backend**:

```
create() start() wait() status() stop() reset() run(argv) ssh()
```

`run(argv)` accepts `--cwd <dir>` and returns the command's exit code;
`ssh()` is an interactive session (`docker exec -it` in container mode).
QEMU additionally has `serve()` — its internal cloud-init seed server,
spawned detached by `start()`.

Adding a backend means: implement the contract, register it in
`backends/index.mjs`. The CLI and docs do not change.

## Design rules

- **Nothing machine-specific in tracked files.** Roots resolve from
  environment → `xplat.local.json` → portable defaults. A clone works on any
  machine; your layout is your own business.
- **Nothing large in the repository.** Images are fetched and verified at
  first use; instance state lives outside the source tree.
- **Verification is not optional.** An image that fails its published
  checksum is deleted, not used — the catalog points at the distro's own
  release infrastructure.
- **Commands are assembled as argument arrays**, never shell strings. Host
  shells disagree about quoting; exec-spawned arrays do not.
- **Fast-fail over slow lies.** `start` checks the executor survived the first
  seconds; `wait` demands an *authenticated* session, not an open port.
- **The interface is localized, the mechanics are not.** Every user-visible
  string resolves through the Fluent layer (`src/i18n/` + `locales/`) with
  per-message fallback to English; commands, paths and log file contents
  stay language-neutral.

## Host portability

The tool is plain Node and avoids platform APIs where it can. The QEMU
backend's process-cleanup paths (`taskkill`, `ping`) are Windows-flavoured in
this release; the Docker backend is host-neutral. See
[Extending](developer/extending.md) for where to generalize.

## Security posture

- SSH keys are per-instance, ed25519, generated locally.
- SSH and the cloud-init seed bind to **loopback only**; nothing listens on
  the LAN.
- Guests get passwordless sudo *inside their own VM/container* — they are
  test environments, not shared hosts.
