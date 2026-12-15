---
title: "Getting Started"
description: "Requirements, install, first instance — from clone to a running Linux environment in a few minutes."
slug: "user/getting-started"
category: "User"
weight: 1
---

## Requirements

- **Node.js 20+** (the harness is dependency-free JavaScript).
- **One backend:**
  - **QEMU** (default) — `qemu-system-x86_64` and `qemu-img` on your `PATH`,
    or an explicit directory (see [configuration](#configuration)). On
    Windows, the community QEMU installer works; extract it anywhere you
    like — no installation into system directories is required.
  - **Docker** (optional) — only if you want the container backend.
- **OpenSSH client** (`ssh`, `ssh-keygen`) and **curl** — present by default
  on Windows 10+, macOS and every mainstream Linux distribution.
- A few GB of free disk (images are ~600 MB each; instance disks grow
  sparsely).

## First instance in five commands

```
node scripts/vm.mjs fetch
node scripts/vm.mjs create
node scripts/vm.mjs start
node scripts/vm.mjs wait
node scripts/vm.mjs run uname -a
```

Prefer not to type all that? `node scripts/tui.mjs` opens a
[two-pane TUI](user/tui.md) with the same actions and live status. And
everything above — CLI and TUI alike — displays in your system locale; see
[Localization](user/localization.md).

`fetch` downloads the cloud image and verifies it against the **distro's own
published checksum** — a mismatched file is deleted, never used. `create`
makes an SSH key, the cloud-init seed and a sparse disk overlay on top of the
pristine image. `start` boots headless; `wait` blocks until a real SSH
session answers (an open port is not proof). `run` executes anything inside:

```
node scripts/vm.mjs run --cwd /home/dev bash -lc "apt-get update && apt-get install -y hello"
```

When you are done: `node scripts/vm.mjs stop`. Sessions are meant to be
**on-demand** — a test environment running all day is a test environment
lying to you about timing.

## Configuration

Roots resolve in this order (first match per setting):

1. **Environment:** `XPLAT_QEMU_DIR`, `XPLAT_CACHE_DIR`,
   `XPLAT_INSTANCES_DIR`, `XPLAT_CONFIG`.
2. **`xplat.local.json`** beside the repository root (gitignored) — your
   machine's layout:

   ```json
   {
     "qemuDir": "D:\\Tools\\QEMU",
     "cacheDir": "D:\\VMs\\cache",
     "instancesDir": "D:\\VMs"
   }
   ```

3. **Defaults:** `~/.xplat/cache` and `~/.xplat/instances`; QEMU from `PATH`.

Images are cached in `cacheDir`; each instance keeps its own disk, key and
logs in `instancesDir/<instance>`.

## Housekeeping

```
node scripts/vm.mjs images    # what is cached and verified
node scripts/vm.mjs status    # is an instance up?
node scripts/vm.mjs reset     # discard it entirely; next create reprovisions
```

`reset` deletes only the instance's *overlay* — the verified base image is
pristine and shared. Reprovisioning is therefore cheap and always starts from
a known state.
