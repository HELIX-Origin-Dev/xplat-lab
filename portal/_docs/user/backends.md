---
title: "Backends"
description: "QEMU or Docker — the same commands, different fidelity. Which to choose, and what each one really proves."
slug: "user/backends"
category: "User"
weight: 5
---

## Two executors, one command surface

| | QEMU (default) | Docker (optional) |
|---|---|---|
| What runs | A full VM — own kernel, own firmware | A container — host's kernel |
| Filesystem | ext4 on a real block device | overlayfs |
| Boot time | ~30–60 s | ~1–2 s |
| Memory | 1.5 GB fixed per instance | whatever the work uses |
| Proves | filenames, kernel behaviour, packaging, boot | userspace behaviour, fast test loops |
| Needs | QEMU | Docker |

**The rule of thumb:** when the question is *"does this behave like it will
on a real Linux machine?"* — especially around filenames, filesystems,
permissions or packaging — use **QEMU**. When the question is *"does this
test suite pass with a POSIX userland?"* — Docker is faster and lighter.

## QEMU (default)

```
node scripts/vm.mjs create
node scripts/vm.mjs start
node scripts/vm.mjs wait
```

Boot is headless: serial console to `boot.log`, control over SSH on
loopback only. On Windows hosts with the Windows Hypervisor Platform enabled,
virtualization acceleration (WHPX) gives near-native speed; without it the
harness still runs, slower (software emulation).

First boot provisions through cloud-init — a swap file for small hosts and
Node.js matching your host's major version — over a loopback HTTP seed. No
fabricated seed ISOs, no display servers, no LAN exposure.

## Docker (optional)

```
node scripts/vm.mjs --backend docker create
node scripts/vm.mjs --backend docker start
node scripts/vm.mjs --backend docker run cat /etc/os-release
```

The same verbs map to `docker create/start/exec/rm` with the distro's own
container image. Honest differences:

- **no swap provisioning** — containers inherit host memory behaviour;
- **no cloud-init** — provisioning is a one-shot install of Node.js;
- **the kernel is the host's** — kernel- and filesystem-level behaviour
  cannot be tested here (that is what QEMU is for).

## What each backend is good for

| Task | Backend |
|---|---|
| Filename/path semantics (case, length, encoding) | QEMU |
| AppImage / .deb packaging checks | QEMU |
| Test suites, linters, typecheck | either — Docker is faster |
| Reproducing a distro-specific bug | QEMU (its own kernel) |
| CI-ish quick iteration | Docker |
