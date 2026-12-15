---
title: "Images & Instances"
description: "How images are fetched and verified, and how named instances work — including multi-VM setups."
slug: "user/images-and-instances"
category: "User"
weight: 4
---

## Images: fetched, verified, never in the repository

The tool ships **no images**. A catalog in `src/config.mjs` names what to
fetch and where its published checksum lives; `fetch` does the rest:

```
node scripts/vm.mjs fetch              # every catalog entry
node scripts/vm.mjs fetch ubuntu-24.04 # just one
node scripts/vm.mjs images             # what is cached now
```

Verification is against the **distro's own release infrastructure** —
Ubuntu's `SHA256SUMS`, Debian's `SHA512SUMS` — fetched fresh each time, so a
superseded or corrupted local file is caught rather than trusted. A mismatch
deletes the file and fails loudly.

| Image | Distro | Size (approx.) |
|---|---|---|
| `ubuntu-24.04` | Ubuntu 24.04 LTS | 600 MB |
| `debian-13` | Debian 13 | 400 MB |

Cached images are shared by every instance of that image — instances are
overlays on top, so `reset` never touches the verified base.

## Instances: named environments

An instance is a named environment with its own disk, SSH key, logs and port
assignments. Two are defined out of the box:

| Instance | Image | SSH port | Notes |
|---|---|---|---|
| `ubuntu` | Ubuntu 24.04 LTS | 2222 | The default |
| `debian` | Debian 13 | 2223 | Independent — run either, or both on capable hosts |

Select one with `--instance`:

```
node scripts/vm.mjs --instance debian create
node scripts/vm.mjs --instance debian start
node scripts/vm.mjs --instance debian run cat /etc/os-release
```

A **multi-VM setup** (Ubuntu *and* Debian, say) is therefore just two
instances: no configuration ceremony, no shared state. Ports are offset per
instance so they never collide. On small hosts, run one at a time — the
defaults (1.5 GB RAM, 2 vCPU) are sized for modest machines, and each
instance's profile can be edited in `src/config.mjs`.

## Where things live

```
<cacheDir>/            verified base images (shared, pristine)
<instancesDir>/<name>/
  disk.qcow2           the instance's overlay disk (sparse; grows with use)
  id_ed25519[.pub]     its SSH key
  user-data, meta-data the cloud-init seed served on first boot
  boot.log             serial console
  vm-state.json        running-process bookkeeping
```

Everything is an overlay on the pristine image: deleting an instance's
directory is always safe, and re-creating it is always fresh.
