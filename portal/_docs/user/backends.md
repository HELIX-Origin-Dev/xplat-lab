---
title: "Backends"
description: "QEMU vs Docker vs Podman — fidelity trade-offs, how each executor actually works, the shared command contract, and remote-command quoting."
slug: "user/backends"
category: "User"
weight: 5
---

Every verb works the same on all backends; only the executor changes (`--backend qemu|docker|podman|android`, default `qemu`, or `android` for the `android` instance). Choosing is about **fidelity versus convenience**, and the honest summary is:

| | QEMU (default) | Docker / Podman (optional) | Android (AVD) |
| --- | --- | --- | --- |
| Kernel | Guest's own kernel (Linux or Windows image) | **Host kernel**, shared | Android emulator kernel |
| Filesystem | Real block device (virtio/ide qcow2) | overlayfs | AVD disk images |
| Boot | Cloud-init provisioning, ~30 s to SSH | Seconds; one-shot exec provisioning | Headless emulator boot |
| RAM | Full guest (1.5–2 GB default) | `--memory` cap; typically far less resident | `-memory` cap (1.5 GB default) |
| Systemd | Real PID 1, normal service behaviour | Not PID 1 unless specially run | Android init |
| Networking | Slirp NAT, loopback hostfwd for SSH/QMP | Container network namespace | Emulator loopback `adbPort` |
| Best for | Filename semantics, kernel behaviour, packaging truth, Windows guests | Quick iteration, most test suites | Android app & visual snapshot tests |

For anything where kernel or filesystem behaviour *is* the thing under test, QEMU is ground truth. The container backends are the fast lane for everything else; Podman (rootless by default) is the daemonless alternative to Docker on Linux hosts.

## The shared contract

All executors implement: `create`, `start`, `wait`, `status`, `stop`, `reset`, `run`, `copy`, `ssh`, and `screenshot` (plus QEMU's internal `serve`). The CLI and TUI never know which executor is behind a verb — that is the point of the registry in `src/backends/index.mjs`, and it is also what makes adding a new backend a bounded job (see [Extending](/developer/extending/)).

| Verb | QEMU | Docker / Podman | Android |
| --- | --- | --- | --- |
| `create` | Keys + seed files + sparse overlay disk | Container (`sleep infinity`) with memory/CPU limits | Install system image & create AVD |
| `start` | Boot VM; detached seed server feeds cloud-init (Linux) | `<engine> start`, then install Node if absent | Boot headless emulator (`-no-window`) |
| `wait` | Authenticated SSH probe (2s poll once port opens) | `<engine> exec` probe | Poll `sys.boot_completed` via `adb` |
| `status` | State file + PID liveness + TCP reachability | `<engine> inspect` running state | State file + PID liveness + `adb get-state` |
| `stop` | SSH `poweroff` / `shutdown /s /t 0`, QMP `system_powerdown` fallback | `<engine> stop` | `adb emu kill` + PID fallback |
| `reset` | Roll back to the pristine snapshot (or delete overlay) | Remove container | Wipe AVD user data |
| `run` | SSH + remote shell | `<engine> exec` + `bash -lc` | `adb shell` |
| `copy` | `scp` (`guest:<path>`) | `<engine> cp` | `adb push` / `adb pull` |
| `screenshot` | QMP `screendump`, `Xvfb` + `scrot`, or `CopyFromScreen` | `Xvfb` + `scrot` | `adb exec-out screencap -p` |
| `ssh` | Interactive SSH as `dev` | Interactive `bash -l` via exec (no SSH daemon exists in container mode) | Interactive `adb shell` |

## QEMU in detail

The backend boots a headless VM (`-display none`) with these choices, each hard-won:

- **Machine/CPU:** `q35,kernel-irqchip=off`, `-cpu max`, and the host's native accelerator resolved per platform (WHPX on Windows, KVM on Linux, HVF on macOS, `tcg` emulation elsewhere) against an arch-resolved `qemu-system-<arch>` binary. The `max` CPU and irqchip settings exist because some hosts fault otherwise; if your host refuses, the fallbacks are `-accel tcg` (slow emulation) and `-cpu qemu64`.
- **Storage:** virtio disk from the per-instance qcow2 overlay, backed by the pristine cached image — resets are instant, first boot provisions the copy.
- **Networking:** user-mode NAT (`-netdev user`) with a single loopback host-forward: `127.0.0.1:<sshPort>` → guest `:22`. Nothing is exposed beyond loopback, ever.
- **Cloud-init seed:** instead of fabricating an ISO, the guest is told its datasource via SMBIOS serial (`ds=nocloud;s=http://10.0.2.2:<seedPort>/`) and fetches `user-data`/`meta-data` from a tiny loopback HTTP server (`serve`, detached). First boot creates user `dev` with your instance public key, a 2 GB swapfile, and Node.js matching your host major.
- **Serial console:** to a **file chardev** (`boot.log`). On Windows a stdio redirect silently discards serial output, and opening the same path via stdio *and* file kills QEMU at startup — file-only avoids both. `-monitor none` keeps the monitor off stdio.
- **Fast-fail startup:** QEMU exits within milliseconds on a bad flag or missing binary, so `start` checks both QEMU *and* the seed server are alive after ~2 s and fails immediately with the relevant log path. `wait` re-checks seed-server liveness throughout: without it the guest can never provision, and that must be a loud error, not a silent timeout.
- **Reboot behaviour:** `-no-reboot` turns a guest reboot request into a QEMU exit, so `stop`'s "ask nicely, then confirm exit" flow is deterministic.

Per-instance SSH keys live in the instance directory; `known_hosts` is per-instance too, so reinstalls never trip host-key warnings and keys never bleed between instances.

## Container backends in detail (Docker & Podman)

One engine-parameterized backend drives both `docker` and `podman` (Podman on Linux hosts is the common daemonless, rootless choice). Containers use the distros' own images (`ubuntu:24.04`, `debian:trixie`, `fedora:44`), pulled by the engine on first use — like cloud images, nothing is stored in the repository.

- `create` runs `docker create` with `--memory <instance RAM>` and `--cpus <instance vCPUs>`, command `sleep infinity` so the container stays alive for `docker exec`.
- `start` provisions Node.js with a one-shot exec (apt on Debian-family images, dnf on Fedora; QEMU guests get the NodeSource line matching your host major — container images track their distro's Node).
- `run` wraps your command in `bash -lc` inside the container; `--cwd` maps to `docker exec -w`.
- `ssh` is `docker exec -it … bash -l`. There is no SSH server, no per-instance key, and no seed server in this mode.

Documented limits (by design, not oversights): filesystem semantics are overlayfs; kernel behaviour is the host's; swap sizing doesn't apply (containers inherit host behaviour); systemd is not PID 1.

## Remote command quoting

`run` ultimately sends **one string** to the guest's shell, so quoting is where cross-platform bugs breed. XPlat Lab's rule (`src/util.mjs`):

- Host-side, commands are always argv arrays (`execFileSync`/`spawn` with argument lists — never a shell string, never `shell: true`).
- For the remote hop, each argument is left bare only if it matches `[A-Za-z0-9_./:=@%+-]+`; anything else — whitespace, quotes, `$`, globs — is single-quoted the POSIX way (`'` → `'\''`).

This means `run ls -la /tmp` "just works", and arguments containing spaces or metacharacters survive intact. For pipelines, redirects, or your own quoting, wrap explicitly:

```
node scripts/vm.mjs run bash -lc "make test 2>&1 | tail -20"
```

## Switching backends

`--backend` is per-invocation; instance *names* are shared, execution state is not (a QEMU overlay disk and a container with the same instance name are independent artifacts — `stop`/`reset` only affect the selected backend's). The TUI's `B` key cycles QEMU → Docker → Podman → Android for the session (and switching to the `android` instance selects the `android` backend automatically). Typical pattern: iterate on a container backend, verify on QEMU before calling something done.
