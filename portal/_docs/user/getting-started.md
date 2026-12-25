---
title: "Getting Started"
description: "Requirements, install, configuration, and your first instance — from clone to a running, checksum-verified Linux environment in a few minutes."
slug: "user/getting-started"
category: "User"
weight: 1
---

## Requirements

- **Node.js 20 or newer.** The harness is plain Node.js with two runtime dependencies (`@fluent/bundle`, `@fluent/langneg`); everything else is the standard library. Your host Node version also decides which Node major is installed inside QEMU guests, so suites run under the same toolchain on both sides.
- **One backend:**
  - **QEMU** (default) — `qemu-system-x86_64` and `qemu-img` on your `PATH`,
    or an explicit directory (see [Configuration](#configuration)). On
    Windows, extract a community QEMU build anywhere you like — no installer
    or system-directory changes are required. On macOS/Linux, install via
    your package manager.
  - **Docker** (optional) — Engine or compatible runtime, only if you want
    the container backend.
- **OpenSSH client** (`ssh`, `ssh-keygen`) and **curl** — present by default on Windows 10+, macOS, and every mainstream Linux distribution.
- **Disk and RAM:** each cloud image is ~600 MB (cached once, verified on every `fetch`); instance disks are sparse 20 GB overlays that only occupy written blocks. A QEMU guest defaults to **1.5 GB RAM and 2 vCPUs** — fine on small hosts, and the reason environments run on demand rather than staying booted.

Host hardware acceleration matters for QEMU speed: WHPX on Windows, HVF on macOS, KVM on Linux. Without it QEMU falls back to emulation (slow but functional); see [Troubleshooting](/user/troubleshooting/).

## Install

```
git clone https://github.com/HELIX-Origin-Dev/XPlat-Lab.git
cd xplat-lab
npm install
```

There is nothing to build and nothing to install globally. The three entry points are plain scripts:

| Entry point | Purpose |
| --- | --- |
| `./bin/xplat` / `.\bin\xplat.ps1` / `bin\xplat.cmd` | Native per-platform launchers (Linux/macOS Bash, Windows PowerShell 5.1/7+, Windows CMD) |
| `node scripts/vm.mjs` | The CLI (`doctor`, `fetch`, `create`, `start`, `cp`, `screenshot`, …) |
| `node scripts/tui.mjs` | The three-pane interactive TUI |
| `node scripts/test.mjs` | The unit test suite |

## Configuration

All per-machine layout resolves in this order, per key (first hit wins):

1. **Environment variables** — `XPLAT_QEMU_DIR`, `XPLAT_CACHE_DIR`,
   `XPLAT_INSTANCES_DIR`, and `XPLAT_CONFIG` (path to an override file).
2. **`xplat.local.json`** beside the repository root (gitignored) — the
   intended place for per-machine layout, e.g. keeping everything on a second disk.
3. **Portable defaults** — `~/.xplat/cache` and `~/.xplat/instances`;
   QEMU found on `PATH`.

Example `xplat.local.json`:

```json
{
  "qemuDir": "<path-to-qemu>",
  "cacheDir": "<path-to-cache>",
  "instancesDir": "<path-to-instances>"
}
```

| Key | Env var | Default | Meaning |
| --- | --- | --- | --- |
| `qemuDir` | `XPLAT_QEMU_DIR` | `PATH` lookup | Directory holding `qemu-system-x86_64` + `qemu-img` (`.exe` suffix added on Windows) |
| `cacheDir` | `XPLAT_CACHE_DIR` | `~/.xplat/cache` | Where fetched cloud images are cached and verified |
| `instancesDir` | `XPLAT_INSTANCES_DIR` | `~/.xplat/instances` | Parent of per-instance directories |
| *(file path)* | `XPLAT_CONFIG` | `./xplat.local.json` | Alternate override file to read |

Nothing machine-specific is ever tracked: the repository contains no absolute paths, and the defaults work anywhere. See [Images & Instances](/user/images-and-instances/) for what lives in the cache and instance directories.

## Your first instance, step by step

```
node scripts/vm.mjs fetch              # download + verify images (all catalog entries)
node scripts/vm.mjs create             # prepare the default `ubuntu` instance
node scripts/vm.mjs start              # boot it
node scripts/vm.mjs wait               # block until SSH answers
node scripts/vm.mjs run uname -a       # Linux xplat-ubuntu 6.8.0-... x86_64
node scripts/vm.mjs stop               # shut it down
```

What happens at each step:

1. **`fetch`** downloads the checksum listing from the distro's own release
   infrastructure, then the image (first run only, ~600 MB). The file is hashed and compared against the listing; a mismatch aborts and deletes the download. Later runs re-fetch the (small) listing and re-verify the cached file — and automatically repair it if it no longer matches. Debian listings are SHA-512; Ubuntu's are SHA-256 — verification uses whichever algorithm the listing's hash length dictates.
2. **`create`** prepares the instance directory: a fresh per-instance SSH
   keypair, cloud-init seed data (user `dev`, your public key, a 2 GB swapfile, Node.js matching your host major), and a sparse qcow2 overlay disk backed by the pristine cached image. Re-running `create` is safe: existing artifacts are kept.
3. **`start`** boots the VM headless (QEMU) with the seed served over a
   loopback HTTP endpoint the guest fetches at first boot. It fails fast (within seconds) if QEMU itself exits, and writes boot output to `boot.log` in the instance directory.
4. **`wait`** blocks until an *authenticated* SSH session succeeds — an
   open port is not proof. Progress is one dot per probe; only a real timeout surfaces the last SSH error. If the seed server dies, `wait` fails immediately with its log tail instead of burning the whole timeout.
5. **`run`** executes a command inside the guest over SSH and streams its
   output; the exit code is the guest command's.
6. **`stop`** asks the guest to power off, waits briefly, then force-kills
   any survivors and clears the state file.

The parallel Debian instance works identically: `node scripts/vm.mjs --instance debian fetch debian-13` (or just `fetch` with no arguments to fetch every catalog image), then the same verbs with `--instance debian`. See [Images & Instances](/user/images-and-instances/) for instance profiles, ports, and state layout.

## The TUI in ten seconds

```
node scripts/tui.mjs
```

A three-pane live control surface: numbered actions on the left (keys `1`–`9`, `0` Screenshot, `D` Doctor), DETAILS & STATUS on the right, and the streaming CONSOLE below. `Tab`/`←`/`→` switch instance, `B` cycles QEMU → Docker → Podman → Android, `R` refreshes status, `Esc`/`Ctrl-C` cancels a running action or quits, `q` quits. The full guide — prompts, scrollback, resize behaviour — is [The TUI](/user/tui/).

## Updating

```
git pull
npm install
```

Test suites and any cached images carry over; instance disks are untouched by updates. To reprovision an instance from scratch, `reset` it (discards its disk and state; the next `create` starts clean).

## Containers instead of QEMU

```
node scripts/vm.mjs --backend docker create   # or --backend podman
node scripts/vm.mjs --backend docker start
node scripts/vm.mjs --backend docker run uname -a
```

Same verbs, same instance names; containers use the distro's own container images (`ubuntu:24.04`, `debian:trixie`, `fedora:44`) fetched by the engine first use. Read [Backends](/user/backends/) before choosing — the fidelity trade-offs matter for filesystem/kernel-sensitive tests.

## Next steps

- [CLI Reference](/user/cli-reference/) — every command, flag, and exit code.
- [Images & Instances](/user/images-and-instances/) — catalog, cache, profiles, state files.
- [Troubleshooting](/user/troubleshooting/) — symptom-by-symptom fixes.
