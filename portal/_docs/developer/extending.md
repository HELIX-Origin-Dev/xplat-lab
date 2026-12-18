---
title: "Extending"
description: "How to add a catalog image, an instance profile, a backend, a locale, or a TUI action — the four extension points and their checklists."
slug: "developer/extending"
category: "Developer"
weight: 8
---

There are four sanctioned extension points. Each is a small, tested
change; none requires touching the CLI or TUI dispatch.

## Add a catalog image

In `src/config.mjs`, add an `IMAGES` entry:

```js
'fedora-42': {
  url: 'https://…/Fedora-Cloud-Base-Generic.x86_64.qcow2',
  checksumUrl: 'https://…/CHECKSUM',
  checksumPattern: /Fedora-Cloud-Base-Generic\.x86_64\.qcow2$/,
  file: 'Fedora-Cloud-Base-Generic.x86_64.qcow2',
  distro: 'Fedora 42',
},
```

Rules the suite enforces (and `fetch` relies on):

- URLs are `https://`; `file` is the basename used in the cache dir.
- `checksumPattern` must match **its own** file name and no other
  catalog file's (tested for uniqueness).
- The listing hash length picks the algorithm (64 hex → SHA-256,
  128 → SHA-512) — match whatever the distro publishes; don't force one.
- For the container backends, also add the container-image mapping in
  `src/backends/docker.mjs` (`CONTAINER_IMAGES`), or Docker `create`
  will (correctly) refuse the instance.

Then: `node scripts/vm.mjs fetch <name>` once locally, and add/adjust
tests in `tests/unit/config.test.mjs` if the entry needs mattering
beyond the generic catalog assertions (which already cover every entry).

## Add an instance profile

In `src/config.mjs`, add an `INSTANCES` entry:

```js
fedora: {
  name: 'xplat-fedora',
  image: 'fedora-42',
  ramMb: 1536,
  cpus: 2,
  diskVirtualSize: '20G',
  sshPort: 2224,     // unique across profiles (tested)
  seedPort: 18890,   // unique, loopback only
  user: 'dev',
  instanceId: 'iid-xplat-fedora-001',
},
```

- `image` must reference a catalog entry (tested).
- Ports must be unique across profiles (tested) — pick the next offsets
  in sequence (222x/1888x ranges).
- `name` becomes the directory under the instances root and the guest
  hostname; keep it `xplat-<key>`.
- `instanceId` is the cloud-init identity: **bump it** when you change
  seed behaviour for an existing disk (that's the supported way to
  re-run provisioning on an existing overlay), keep it stable otherwise.
- The TUI picks instances up automatically (switch with `Tab`/`←`/`→`);
  help text lists keys from `INSTANCES` dynamically.

## Add a backend

Implement the contract in a new `src/backends/<name>.mjs`:

```js
export function buildXBackend(instance, dir) {
  return {
    kind: '<name>',
    dir,
    sshPort: null, // or the instance's port, QEMU-style
    create() {}, start() {}, async wait() {}, async status() {},
    stop() {}, reset() {}, run(argv) {}, ssh() {},
  };
}
```

Checklist:

1. Register in `src/backends/index.mjs` (`BACKEND_NAMES` + switch case).
   Nothing else imports concrete backends.
2. Respect the invariants from [Architecture](/developer/architecture/):
   argv-array subprocess calls only (never a host shell string);
   localized messages via `t()` for everything user-visible; fail fast
   with the exact missing-binary/path message; `run` returns the guest
   command's exit code; `--cwd` support in `run`.
3. Hiding fidelity limits is a bug: document what your executor cannot
   do (kernel sharing, filesystem type, systemd absence) in code
   comments and here in the user docs ([Backends](/user/backends/)).
4. `serve` is QEMU-only by design (cloud-init HTTP seed). If your backend
   needs an internal helper process, it must stay alive for the whole
   session — a returned promise from the CLI entry exits the process, so
   long-lived helpers must never resolve (see `cli.mjs`).

## Add a locale

1. Copy `locales/en.ftl` to `locales/<locale>.ftl`; translate values,
   keep ids and `{ $placeholder }` names untouched.
2. Plurals: implement **every CLDR category your locale has** (select
   expressions in Fluent) — the suite checks plural completeness per
   locale, plus placeholder parity and non-empty strings.
3. Partial translations are shippable: missing messages fall back to
   English per-message. But a catalog that exists must parse cleanly.
4. No registry edit needed — catalogs are discovered from disk. The
   shipped-catalogs test enumerates `locales/` automatically; if your
   locale must be pinned in docs, update
   [Localization](/user/localization/#shipped-catalogs).

Locale tags are BCP 47 (`pt-BR`, `zh-Hans`); filenames are the tag +
`.ftl`.

## Add a TUI action

1. Add to `ACTIONS` in `src/tui/state.mjs` (id, key `1`–`9` or a letter
   binding in `app.mjs`, `labelId`, `descId`).
2. Add the two message ids to `locales/en.ftl` (other locales fall back
   until translated).
3. Wire execution in `app.mjs`: plain verbs go through
   `childArgsFor(id)` → the CLI; prompts follow the `run`/`reset`
   pattern in `state.mjs` (`promptEdit`).
4. Tests: state transitions in `tests/unit/tui-state.test.mjs`, key
   decoding in `keys.test.mjs` if you touch input handling.

## Conventions

- **Dependencies stay at the two Fluent packages.** Everything else is
  Node's standard library plus system tools (`curl`, `ssh`,
  `qemu-*`, `docker`) invoked with argv arrays.
- **No machine-specific paths** in tracked files — roots resolve from
  configuration (see [Architecture](/developer/architecture/)).
- **LF line endings**; `npm install` rewrites `package.json` with CRLF
  on Windows — normalize after installs.
- **Tests travel with changes**: pure-core logic gets unit tests in
  `tests/unit/`; lifecycle-affecting changes get the host smoke
  ([Testing & CI](/developer/testing-and-ci/)).
