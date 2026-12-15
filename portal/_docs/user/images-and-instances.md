---
title: "Images & Instances"
description: "The image catalog, checksum verification, cache layout, instance profiles, ports, state files, and reset semantics."
slug: "user/images-and-instances"
category: "User"
weight: 4
---

## The image catalog

Two cloud images ship in the catalog (`src/config.mjs`). Nothing is stored
in the repository; `fetch` downloads on demand into your cache directory.

| Catalog name | Distro | Image file | Checksum source |
| --- | --- | --- | --- |
| `ubuntu-24.04` | Ubuntu 24.04 LTS (noble) | `noble-server-cloudimg-amd64.img` from `cloud-images.ubuntu.com/noble/current/` | `SHA256SUMS` in the same directory |
| `debian-13` | Debian 13 (trixie) | `debian-13-genericcloud-amd64.qcow2` from `cloud.debian.org/images/cloud/trixie/latest/` | `SHA512SUMS` in the same directory |

Each catalog entry declares its download URL, checksum URL, and a pattern
that uniquely targets its own line in the listing — the pattern is
unit-tested against the filename so a distro-side rename fails loudly in
CI rather than silently verifying the wrong file.

## Fetch and verification lifecycle

`fetch` is deliberately paranoid, every time:

1. Download the distro's checksum listing (small, always fresh).
2. Find our file's line by pattern; take its hash.
3. If the cached file exists, hash it:
   - **match** → done (`verified (sha256 …)`);
   - **mismatch** → delete it and re-download (repair).
4. Download via `curl -fL --retry 3`, then hash the result.
5. **Mismatch after download → delete and abort.** An unverifiable image
   is never booted.

The hash algorithm follows the listing: 64 hex characters → SHA-256,
128 → SHA-512. (Ubuntu lists SHA-256, Debian lists SHA-512; both are
handled.) The initial download is ~600 MB per image; re-verification of a
cached image is just the listing fetch plus a local hash.

`images` reports cache state without any network access:

```
[xplat] ubuntu-24.04 Ubuntu 24.04 LTS     cached  579.7 MB
[xplat] debian-13    Debian 13 (trixie)   missing  —
[xplat] cache: D:\VMs\cache
```

## Cache layout

```
<cacheDir>/
  noble-server-cloudimg-amd64.img
  debian-13-genericcloud-amd64.qcow2
```

The cache is shared by all instances and both backends' `create` (QEMU
overlays are backed by these pristine files; Docker uses its own image
store). Deleting a cached image is safe — the next `fetch` re-downloads
and re-verifies it. `cacheDir` resolves as described in
[Getting Started](/user/getting-started/#configuration).

## Instance profiles

Instances are named profiles in `src/config.mjs`. Each gets its own
directory, SSH keypair, ports, and disk:

| Instance | Image | RAM | vCPUs | Virtual disk | SSH port | Seed port | Guest user |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ubuntu` (default) | `ubuntu-24.04` | 1536 MB | 2 | 20 GB sparse | 2222 | 18888 | `dev` |
| `debian` | `debian-13` | 1536 MB | 2 | 20 GB sparse | 2223 | 18889 | `dev` |

Ports are loopback-only (`127.0.0.1`) and offset per instance so several
instances can exist without edits — though on small hosts you still run
one VM at a time and `stop` between switches. The seed port deliberately
avoids 8000, which development tooling habitually binds.

Disk sizes are **virtual**: qcow2 overlays are sparse, so a "20 GB" disk
occupies only written blocks on the host. Cloud-init also adds a 2 GB
guest swapfile on first boot (host RAM is the binding constraint, not
disk).

### Two-VM setup

```
node scripts/vm.mjs fetch                       # both images, verified
node scripts/vm.mjs --instance ubuntu create
node scripts/vm.mjs --instance debian create
node scripts/vm.mjs --instance ubuntu start
node scripts/vm.mjs --instance ubuntu wait
node scripts/vm.mjs --instance ubuntu stop
node scripts/vm.mjs --instance debian start     # same verbs, other name
```

Adding a third named instance (or changing sizes/ports) is a small
`src/config.mjs` edit — see [Extending](/developer/extending/).

## Instance directory layout

`<instancesDir>/<instance-name>/` (e.g. `xplat-ubuntu/`):

| File | Contents |
| --- | --- |
| `disk.qcow2` | Sparse overlay backed by the pristine cached image (QEMU) |
| `id_ed25519` / `id_ed25519.pub` | Per-instance SSH keypair (private key never leaves this directory) |
| `user-data` / `meta-data` | Generated cloud-init seed files |
| `vm-state.json` | `{ qemuPid, servePid, startedAt }` while running |
| `qemu.pid` | QEMU's own pidfile |
| `boot.log` | Guest serial console output (kernel + cloud-init) |
| `serve.log` | Seed-server log (requests + lifecycle) |
| `known_hosts` | Per-instance SSH host keys (no shared-keys warnings, no cross-instance bleed) |

The first place to look when something goes wrong is always this
directory: `boot.log` for guest-side boot/provisioning, `serve.log` for
seed fetches. See [Troubleshooting](/user/troubleshooting/).

## Reset semantics

`reset` = `stop` + discard the instance's execution state:

- QEMU: deletes `disk.qcow2` (the pristine cached image is untouched).
- Docker: removes the container (the pulled distro image stays in
  Docker's store).

Keys and seed files are *not* deleted by `reset` — the next `create`
reuses or regenerates them as needed, and writes a fresh overlay. To
fully remove an instance, `stop` it and delete its directory by hand.
