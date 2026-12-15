---
title: "Extending"
description: "New images, new instances, new backends — and the honest list of what is not portable yet."
slug: "developer/extending"
category: "Developer"
weight: 8
---

## Adding an image

Add one entry to `IMAGES` in `src/config.mjs`:

```js
'fedora-42': {
  url: 'https://download.fedoraproject.org/.../Fedora-Cloud-Base-42.x86_64.qcow2',
  checksumUrl: 'https://download.fedoraproject.org/.../CHECKSUM',
  checksumPattern: /Fedora-Cloud-Base-42.*\.qcow2$/,
  file: 'Fedora-Cloud-Base-42.x86_64.qcow2',
  distro: 'Fedora 42',
},
```

Rules of thumb:

- point `checksumUrl` at the distro's **published** checksum listing;
- `checksumPattern` is a regex that uniquely matches our file's line;
- images must be **cloud images** (cloud-init present) — the QEMU backend
  provisions through it.

## Adding an instance

Also `src/config.mjs` — a profile is a name, an image, sizing and unique
ports:

```js
fedora: {
  name: 'xplat-fedora',
  image: 'fedora-42',
  ramMb: 1536,
  cpus: 2,
  diskVirtualSize: '20G',
  sshPort: 2224,
  seedPort: 18890,
  user: 'dev',
  instanceId: 'iid-xplat-fedora-001',
},
```

Ports must be unique across instances. Bump `instanceId` to re-run first-boot
provisioning on an existing disk.

## Adding a backend

Implement the contract from
[Architecture](developer/architecture.md#create-start-wait-status-stop-reset-run-argv-ssh)
and register it in `backends/index.mjs`. Two rules: honour `--cwd` in `run`,
and keep everything loopback.

## Known portability gaps (honest list)

- **Process cleanup in the QEMU backend** uses `taskkill` and `ping` —
  Windows commands. On POSIX hosts these paths need `kill`/`pgrep` equivalents
  (small, isolated in `stop()`).
- **Executable names**: the QEMU paths assume `qemu-system-x86_64.exe` under
  an explicit `qemuDir`, or the extension-less name on `PATH`. macOS's
  `qemu-system-aarch64` hosts would need an arch-aware catalog entry.
- **Large-file extraction tests** and Windows-host-only CI have not yet run
  against the Docker backend on Linux hosts.

Each of these is contained — the backend contract is where host differences
belong, and the tests in `tests/unit/` cover the pure logic regardless of
host.

## Testing your changes

```
node scripts/test.mjs        # the dependency-free unit suite
```

The unit suite covers the pure parts: catalog shape, checksum parsing,
command assembly, quoting. Backend behaviour is verified by running the real
commands — `fetch`, `create`, `start`, `run uname -a`, `stop` — on each
backend you touched.
