---
title: "CLI Reference"
description: "Complete command surface for scripts/vm.mjs — every verb, flag, and exit code, with the behaviour behind each one."
slug: "user/cli-reference"
category: "User"
weight: 3
---

The CLI entry point is `node scripts/vm.mjs` (or the native launchers `./bin/xplat`, `.\bin\xplat.ps1`, and `bin\xplat.cmd`). Two axes select what a command acts on; everything else is a verb plus its arguments.

## Global flags

Flags come **before** the verb (they are consumed first):

| Flag | Values | Default | Meaning |
| --- | --- | --- | --- |
| `--instance <name>` | `ubuntu`, `debian`, `fedora`, `windows`, `android`, … (catalog keys in `src/config.mjs`) | `ubuntu` | Which named instance to act on |
| `--backend <name>` | `qemu`, `docker`, `podman`, `android` | `qemu` (or `android` for `android` instance) | Which executor runs the command |

```
node scripts/vm.mjs --instance debian --backend qemu start
node scripts/vm.mjs --backend docker run uname -a
```

With no arguments the CLI prints localized help and exits `0`; an unknown verb prints help and exits `1`.

## `doctor [--json]`

Inspect the host platform, CPU/RAM resources, native hypervisor availability (KVM `/dev/kvm` access on Linux, HVF on macOS, WHPX on Windows), resolved paths for every backend binary (`qemu`, `qemu-img`, `ssh`, `ssh-keygen`, `scp`, `curl`, `docker`, `podman`, `adb`, `emulator`, `avdmanager`), and effective storage roots. Pass `--json` for machine-readable output.

## `fetch [image …]`

Download catalog images and verify them against the distros' own published checksum listings.

- No arguments: fetch **every** catalog entry.
- With arguments: fetch only the named images (`ubuntu-24.04`, `debian-13`).
- The checksum listing is fetched on **every** run (it is small). If the cached file's hash matches, that's all that happens. If it is missing or mismatched, the file is (re)downloaded and verified at the end; a failed verification deletes the download and exits non-zero.
- Hash algorithm follows the listing: 64 hex chars → SHA-256, 128 → SHA-512.
- Unknown image names fail with the known catalog listed.

Examples:

```
node scripts/vm.mjs fetch                        # everything in the catalog
node scripts/vm.mjs fetch ubuntu-24.04           # just Ubuntu (re-verify if cached)
```

## `images`

Report what is cached — no network involved. Prints one line per catalog image (name, distro label, `cached`/`missing`, size) plus the cache directory. The fastest way to confirm your `cacheDir` resolution landed where you expect.

## `create`

Prepare an instance (idempotent):

- **QEMU:** creates the instance directory, generates a per-instance SSH keypair if absent, writes cloud-init seed files, and creates the sparse overlay disk (`disk.qcow2`, backed by the pristine cached image) if absent. Fails fast with the exact missing path if QEMU, `qemu-img`, or the base image is missing — run `fetch` first for the image.
- **Docker/Podman:** creates the named container (`sleep infinity` keeps it alive for `docker exec`) with the instance's memory/CPU limits if absent; Docker pulls the distro image on first use.

Re-running `create` keeps existing keys, seeds, and disks.

## `start`

Boot the instance (creates it first on the Docker backend).

- **QEMU:** spawns the loopback seed server detached, boots the VM headless, and fast-fails within ~2 seconds if QEMU exits immediately (bad flag, missing binary) — the error names `boot.log`. Startup also verifies the seed server is alive; if it died, startup fails at once with the seed log path instead of leaving a guest that can never provision. Records `{ qemuPid, servePid, startedAt }` in `vm-state.json`.
- **Docker:** starts the container, then runs the one-shot provisioning (installs Node.js if absent).

Starting an already-started instance logs that fact and returns.

## `wait [timeoutSeconds]`

Block until the instance answers, then return:

- **QEMU:** requires a real authenticated SSH session (an open TCP port proves nothing). Default timeout 420s. Progress is one dot per probe; banner-exchange noise from a half-booted SSH daemon is suppressed. On timeout the last SSH error is shown. If the seed server process dies mid-wait, `wait` fails immediately with the tail of `serve.log` — a guest without seed data can never provision, and waiting it out would only hide the cause.
- **Docker:** polls `docker exec` until it answers (no SSH involved).

## `status`

Print instance state: not started (no state file), or start time/PIDs plus SSH reachability (QEMU) / running-or-stopped (Docker). Read-only; safe to script against.

## `stop`

Graceful shutdown: asks the guest to power off (`sudo poweroff` over SSH, or `docker stop`), waits up to ~30s for QEMU to exit, then force-kills any surviving QEMU/seed processes and removes `vm-state.json`. Safe to run when nothing is running.

## `reset`

`stop`, then discard instance state so the next `create` reprovisions from scratch: deletes the QEMU overlay disk (Docker: removes the container). Keys and seed files are regenerated on demand by the next `create` as needed. There is no un-remove — the pristine cached image is never touched, so a reset instance is a few seconds of disk creation away.

## `run [--cwd <dir>] <command…>`

Run a command inside the instance; output streams through and the exit code is the guest command's.

- **QEMU:** over SSH. Arguments are joined and quoted for the guest's POSIX shell (`sh`-style single-quoting, see [Backends](/user/backends/#remote-command-quoting)).
- **Docker:** via `docker exec`, wrapped in `bash -lc`.
- `--cwd <dir>` runs the command in a guest directory (`cd` for QEMU, `docker exec -w` for Docker).

```
node scripts/vm.mjs run uname -a
node scripts/vm.mjs run --cwd /tmp make test
node scripts/vm.mjs --backend docker run cat /etc/os-release
```

Because the guest shell parses the joined string, prefer passing explicit argv (`run bash -lc "make test"`) for anything with pipes, redirects, or quotes of its own — see [Backends](/user/backends/#remote-command-quoting).

## `cp <src> <dst>` (alias: `copy`)

Copy files or directories between host and guest. Exactly one side uses the `guest:<path>` (or `:<path>`) prefix:

- **QEMU:** `scp` using the instance key and loopback SSH port (`-r` for directories and `from-guest`).
- **Docker/Podman:** `<engine> cp`.
- **Android:** `adb push` / `adb pull`.

```
node scripts/vm.mjs cp ./artifact.deb guest:/tmp/artifact.deb
node scripts/vm.mjs cp guest:/tmp/result.log ./result.log
```

## `screenshot <out.png> [--cmd <app>] [--delay <s>] [--geometry WxHxD] [--framebuffer] [--ssh]` (alias: `snapshot`)

Capture a headless PNG screenshot without opening a GUI window on the host: QEMU QMP `screendump` (converted PPM → PNG in pure Node), Linux `Xvfb` + `scrot`, Windows PowerShell `CopyFromScreen`, or Android `adb exec-out screencap -p`.

## `ssh`

Open an interactive shell in the instance. QEMU: a real SSH session as the instance user. Docker: the container equivalent (`docker exec -it … bash -l`) — there is no SSH daemon in container mode.

## `serve` (internal)

Runs the QEMU cloud-init seed HTTP server in the foreground. This is an internal building block spawned detached by `start`; you should never need to invoke it directly. It exists so the guest can fetch user-data keyed by its SMBIOS serial (`ds=nocloud;s=http://10.0.2.2:<seedPort>/`) over QEMU's NAT — loopback only on the host.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success (for `run`/`ssh`: the guest command's own exit code) |
| `1` | Tooling failure: unknown verb/instance/backend, missing binary or image, checksum mismatch, timeout, seed-server death, or a guest-side error as reported by the backend |

Errors are prefixed with the instance label (`[xplat-ubuntu] ERROR: …`) and localized when a catalog message exists.
