---
title: "XPlat Lab Documentation"
description: "User and developer documentation for XPlat Lab — fetchable, checksum-verified Linux test environments (QEMU by default; Docker and Podman containers on request) with a three-pane TUI and Fluent localization."
permalink: /
layout: docs
book: docs
modal: false
hero:
  eyebrow: HELIX Origin • Documentation
  title: "XPlat Lab"
  lead: "Fetchable, checksum-verified Linux test environments you can create, boot, and run commands in from any command line — on Windows, macOS, or Linux hosts."
  actions:
    - label: "Getting Started"
      url: /user/getting-started/
      style: primary
    - label: GitHub Repository
      url: https://github.com/HELIX-Origin-Dev/xplat-lab
---

**XPlat Lab** gives you named, repeatable Ubuntu, Debian, and Fedora environments for
testing software where it will actually run — with the images downloaded on
demand and checked against the distro's own published checksums.

Nothing huge lives in the repository. Cloud images are fetched and verified at
first use (and re-verified on every `fetch`); the tool itself is a small set of
dependency-light Node.js scripts. Instance state — keys, disks, logs — lives
in per-machine directories outside the source tree, resolved portably (see
[Getting Started](/user/getting-started/#configuration)).

```mermaid
flowchart LR
    Fetch["fetch<br/>(download +<br/>checksum verify)"] --> Create["create<br/>(keys, seed data,<br/>disk overlay)"]
    Create --> Start["start<br/>(boot VM / container)"]
    Start --> Wait["wait<br/>(SSH or exec<br/>answers)"]
    Wait --> Run["run / ssh / TUI<br/>(work inside)"]
    Run --> Stop["stop<br/>(graceful shutdown)"]
    Stop --> Reset["reset<br/>(discard state,<br/>reprovision fresh)"]
```

> [!TIP]
> The checksum is the point: every image is verified against the distro's own
> published listing before first use, and a mismatch aborts instead of
> booting something unverifiable.

![XPlat Lab TUI — three-pane layout](/assets/img/tui-preview.png)
## What it is for

- Testing software against **real Linux filesystem and kernel behaviour** —
  filename semantics, packaging edge cases, path handling — not approximations.
- Verifying **packaging** (AppImage, `.deb`, tarballs) inside the environment
  it targets, not just on the build host.
- Reproducing *"works on my machine"* precisely and repeatably: the same
  named instance, the same image hash, every time.
- Running your **test suites in Linux** from a Windows, macOS, or Linux host —
  locally via QEMU or a container backend (Docker/Podman), or in CI via the org test gate.
- Keeping **multiple environments side by side** (Ubuntu, Debian, Fedora — amd64 and arm64 images) with one
  command surface: `fetch`, `create`, `start`, `run`, `ssh`, `stop`, `reset`.

## Backends at a glance

| | QEMU (default) | Docker / Podman (optional) |
| --- | --- | --- |
| Fidelity | Ground truth: real VM, real kernel, block filesystem | Host kernel, overlayfs — faster, lighter |
| Boot | ~30s, cloud-init provisioning | Seconds, one-shot provisioning |
| RAM | 1.5 GB guest by default | `--memory` cap, usually far less |
| Best for | Filesystem/kernel/packaging truth | Quick iteration, most suites |

All backends expose the **same verbs**; only the executor changes
(`--backend docker|podman`). See [Backends](/user/backends/) for the deep dive.

## Quick taste

```
node scripts/tui.mjs                   # or drive it from the three-pane TUI
node scripts/vm.mjs fetch              # download + verify the images
node scripts/vm.mjs create             # prepare the ubuntu instance
node scripts/vm.mjs start              # boot it
node scripts/vm.mjs wait               # block until it answers
node scripts/vm.mjs run uname -a       # run anything inside it
node scripts/vm.mjs stop               # shut it down
```

## Where to Start

- **New users:** [Getting Started](/user/getting-started/) takes you from clone to a running environment, then the [CLI Reference](/user/cli-reference/) is the complete command surface.
- **Daily workflows:** [The TUI](/user/tui/) for the three-pane control surface, [Images & Instances](/user/images-and-instances/) for catalog/state management, and [Troubleshooting](/user/troubleshooting/) when something misbehaves.
- **Contributors:** [Architecture](/developer/architecture/), [Extending](/developer/extending/), and [Testing & CI](/developer/testing-and-ci/).
