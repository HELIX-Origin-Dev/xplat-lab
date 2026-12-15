---
title: "CLI Reference"
description: "Every command, flag and exit code — the complete command surface."
slug: "user/cli-reference"
category: "User"
weight: 3
---

## Synopsis

```
node scripts/vm.mjs [--instance <name>] [--backend <name>] <command> [args…]
```

| Global flag | Values | Default | Meaning |
|---|---|---|---|
| `--instance` | `ubuntu`, `debian`, … | `ubuntu` | Which named environment |
| `--backend` | `qemu`, `docker` | `qemu` | Which executor |

## Commands

| Command | What it does |
|---|---|
| `fetch [image…]` | Download and checksum-verify cloud images (all catalog entries when no names are given). Safe to re-run: already-verified files are skipped, mismatches are re-downloaded. |
| `images` | Show the image cache: what is present, its size, the cache location. |
| `create` | Prepare an instance: SSH key, cloud-init seed, sparse disk overlay (QEMU) or container (Docker). Idempotent. |
| `start` | Boot it. Fails fast if the executor exits at startup. |
| `wait [seconds]` | Block until a **real** authenticated session answers (default 420 s). An open port is not proof. |
| `status` | Is it running and reachable? |
| `run [--cwd <dir>] <command…>` | Run a command inside and stream the output. Exit code matches the command's. |
| `ssh` | Interactive shell (`exec bash` equivalent on Docker). |
| `stop` | Graceful shutdown, then force-kill whatever remains. |
| `reset` | Stop and discard the instance state; the next `create` reprovisions from the pristine image. |

## Examples

```
# The quick loop
node scripts/vm.mjs start && node scripts/vm.mjs wait
node scripts/vm.mjs run --cwd /home/dev npm test
node scripts/vm.mjs stop

# A second, independent environment
node scripts/vm.mjs --instance debian create
node scripts/vm.mjs --instance debian start

# Same commands, container backend
node scripts/vm.mjs --backend docker create
node scripts/vm.mjs --backend docker run cat /etc/os-release

# Verify what an instance will boot from
node scripts/vm.mjs images
```

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | Failure — the message says what; `run` passes through the command's own code |

## Notes on `run`

Arguments are joined into one remote command line; arguments containing
spaces are quoted for you. Compound shell syntax (`&&`, pipes) is best given
as a single argument to a shell:

```
node scripts/vm.mjs run bash -lc "cd /home/dev && npm ci && npm test"
```

`--cwd` runs the command in a directory without any quoting games — the
harness assembles the `cd` itself.
