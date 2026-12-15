---
title: "Troubleshooting"
description: "Symptom-by-symptom fixes: QEMU/Docker discovery, checksum failures, seed-server deaths, SSH problems, port conflicts, and stale state."
slug: "user/troubleshooting"
category: "User"
weight: 7
---

Most failures announce their cause in the error line or in the instance
directory (`boot.log`, `serve.log`). Work from the symptom:

## QEMU not found

**`no such file … qemu-system-x86_64`** (or `.exe`) at `create`/`start`.

QEMU resolves from `qemuDir` config if set, else `PATH`. Fixes:

- Put QEMU on `PATH`, or extract a build anywhere and set `qemuDir` in
  `xplat.local.json` / `XPLAT_QEMU_DIR` (see
  [Getting Started](/user/getting-started/#configuration)).
- Both `qemu-system-x86_64` **and** `qemu-img` must exist in that
  directory.
- `node scripts/vm.mjs images` confirms where your cache resolved, which
  usually exposes a config pointing at the wrong tree.

## VM boots extremely slowly (or `wait` takes minutes)

Hardware acceleration is off. QEMU falls back to emulation, which works
but crawls:

- **Windows:** WHPX requires Hyper-V/virtualization enabled in firmware
  and Windows features. Occasional `WHPX: Failed to set register …`
  warnings are known noise on some CPUs and are non-fatal.
- **macOS:** HVF is automatic on Apple Silicon/Intel with virtualization
  support.
- **Linux:** KVM needs `/dev/kvm` access (your user in the `kvm` group).

If acceleration is unavailable, expect slow boots and provisioning;
`wait`'s 420s default exists for this. Reducing guest RAM/CPUs doesn't
help — CPU emulation speed is the bottleneck.

## Checksum mismatch on every fetch

**`fetch` re-downloads the image every time, or fails verification.**

The cached file doesn't match the distro's current listing:

- Corrupted/truncated earlier download → `fetch` already repairs this
  (mismatch → delete → re-download → verify). If it loops, check disk
  space and network path to the distro mirror.
- Hash algorithm mismatch is handled (SHA-256 vs SHA-512 by listing
  length) — if you edited the catalog, verify `checksumPattern` targets
  exactly one listing line and the file name matches.
- Deleting the cached file by hand also forces a clean re-download.

## `wait` times out; SSH never answers

Work the logs in the instance directory, in this order:

1. **`serve.log`** — did the seed server stay up? Newer builds fail
   `wait` immediately if it dies, printing its log tail. A dead seed
   server means the guest never received cloud-init data: no `dev` user,
   no SSH.
2. **`boot.log`** — guest serial console. Look for cloud-init stages and
   the point where boot stalls or errors. `login:` prompt with no SSH
   progress usually means networking (below) or missing seed data.
3. **`status`** — distinguishes "no state file" (never started / already
   stopped) from "started, SSH unreachable".

Common root causes:

- **Seed server died at startup** — fixed in current builds (the
  `serve` child must not exit when its launcher returns); if you see
  `unknown instance` in `serve.log`, you're on an old build — update.
- **Port conflict:** the instance's SSH/seed ports are already bound by
  another process (often a stale QEMU from a crashed session). `stop`
  the instance (it force-kills by recorded PIDs) or free the port.
- **Guest still provisioning:** first boot installs Node.js from the
  network; on slow links this legitimately takes minutes. `boot.log`
  shows cloud-init progress.

## SSH: permission denied / host key problems

- **Permission denied (publickey):** the guest was provisioned without
  your instance key — typically the seed server wasn't reachable on
  first boot. `reset` + `create` + `start` reprovisions cleanly.
- **Host key changed warnings:** per-instance `known_hosts` lives in the
  instance directory; a `reset` keeps keys but the guest host key
  changes. Delete that instance's `known_hosts` line (or the file) and
  reconnect — never reuse one `known_hosts` across instances.
- **`run` works but `ssh` doesn't (or vice versa):** both use the same
  key/ports; check `status` reachability and `boot.log` for sshd.

## Docker backend problems

| Symptom | Fix |
| --- | --- |
| `docker: command not found` / daemon unreachable | Start Docker Engine (or your compatible runtime) — probes surface its error verbatim |
| `create` fails: unknown image | The instance's image has no container mapping (only `ubuntu-24.04`/`debian-13` do) — see [Extending](/developer/extending/#add-a-catalog-image) |
| Container exits immediately | Something removed/stopped it externally; `start` recreates via `create` |
| `exec` fails: container not running | `start` it first; `run` does not auto-start |
| Node missing inside container | Provisioning runs at `start`; if interrupted, re-run `start` (it re-provisions when Node is absent) |

## Ports already in use

Each instance binds loopback SSH (2222/2223…) and seed (18888/18889…)
ports. Symptoms: `start` seems fine but `wait` never connects, or QEMU
exits at startup with a bind error in `boot.log`'s stderr... (check with
`status` + your OS's port listing). Causes: a second copy of xplat-lab
managing the same instance, a stale QEMU from a killed host process, or
another dev tool on 2222. `stop` the instance first (it cleans up by
recorded PIDs); change ports only via `src/config.mjs` instance profiles
(developer change) — there is intentionally no per-invocation port flag.

## Stale state after a crash

If the host rebooted or xplat-lab was killed mid-flight, `vm-state.json`
may point at dead PIDs. `status` will show it; `stop` cleans up (guest
shutdown request fails harmlessly, survivors are force-killed by PID,
state file removed). If a PID got recycled by an unrelated process,
verify before force-killing — `stop`'s grace loop checks the recorded
QEMU PID specifically.

## Disk space

- Cloud images: ~600 MB each in the cache dir.
- Instance overlays: sparse — host usage grows with guest writes only,
  whatever the 20 GB virtual size says.
- `reset` reclaims an instance's overlay immediately.

## TUI problems

See the [TUI troubleshooting table](/user/tui/#troubleshooting) — garbled
rendering (terminal size/UTF-8), instant exit (not a TTY), split escape
sequences, busy-state quits.

## Still stuck?

Collect, in order: `node scripts/vm.mjs status` output, the last ~50
lines of the instance's `boot.log`, `serve.log` in full, and the exact
verb + flags you ran. That set distinguishes every failure class above.
