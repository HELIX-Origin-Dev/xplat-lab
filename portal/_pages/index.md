---
title: "xplat-lab"
description: "Fetchable, checksum-verified Linux test environments that run from any command line — QEMU VMs by default, containers on request."
slug: "index"
category: "Home"
weight: 0
---

# xplat-lab

**Linux test environments you can fetch, verify and run from any command
line.** xplat-lab gives you named, repeatable Ubuntu and Debian environments
for testing software where it will actually run — with the images downloaded
on demand and checked against the distro's own published checksums.

- **Nothing huge in the repository.** Cloud images are fetched and verified
  at first use; the tool itself is a small set of scripts.
- **QEMU by default** — a real VM with a real kernel and a real block
  filesystem: ground truth for filename semantics, packaging and kernel
  behaviour. **Docker on request** — the same commands, far lighter, for
  quick iteration.
- **Named instances** — `ubuntu`, `debian`, and more: each instance is
  independent, so a two-VM setup is just two names.
- **One command surface.** `fetch`, `create`, `start`, `run`, `ssh`, `stop`,
  `reset` — the same verbs whatever the backend.
- **A two-pane TUI** — `node scripts/tui.mjs` opens a live control surface:
  actions on the left, live status and streaming output on the right.
- **Speaks your language** — the interface follows your system locale, with
  per-message fallback to English.

## What it is for

- testing software against real Linux filesystem and kernel behaviour;
- verifying packaging (AppImage, .deb) in the environment it targets;
- reproducing "works on my machine" — precisely and repeatably;
- running test suites in Linux from a Windows, macOS or Linux host.

## Quick taste

```
node scripts/tui.mjs                   # or drive it from the two-pane TUI
node scripts/vm.mjs fetch            # download + verify the images
node scripts/vm.mjs create           # prepare the ubuntu instance
node scripts/vm.mjs start            # boot it
node scripts/vm.mjs wait             # block until it answers
node scripts/vm.mjs run uname -a     # run anything inside it
node scripts/vm.mjs stop             # shut it down
```

Continue with [Getting started](user/getting-started.md), explore
[the TUI](user/tui.md), or jump to the
[CLI reference](user/cli-reference.md).
