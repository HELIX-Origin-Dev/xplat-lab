---
title: "Testing & CI"
description: "The verification gate: dual-platform local runs, the Linux VM leg, the 3-OS CI matrix, the host lifecycle smoke, and the no-nested-virtualization rule."
slug: "developer/testing-and-ci"
category: "Developer"
weight: 9
---

## The rule

**Every suite run is dual-platform.** `node scripts/test.mjs` on Windows
is only half the gate; the same unmodified suite runs in a real Linux
guest (ext4 semantics, POSIX paths, GNU userland) before a section is
called done. A Windows-only green run never closes work — real-Linux
runs have caught bugs Windows structurally cannot see (a test silently
skipping itself on Linux, plural grammar, path separators).

macOS is covered by CI, not locally: nothing may virtualize macOS on
non-Apple hardware (licensing), and the CI matrix's `macos-latest` leg is
the genuine-macOS execution. Full gate: **Windows + Linux locally, all
three in CI.**

## The unit suite

```
node scripts/test.mjs
```

Dependency-free `node:test` over the pure core (`tests/unit/*.test.mjs`,
auto-discovered). What it pins down:

- catalog/instance invariants (unique ports, pattern uniqueness, cache
  paths outside the repo);
- checksum hashing against known-answer vectors for both SHA-256 and
  SHA-512 listings;
- locale resolution order, normalization, per-message fallback, CLDR
  plural categories, shipped-catalog parity;
- TUI key decoding (including split escape sequences), state
  transitions, prompts, output ring buffer, exact frame geometry;
- remote-command quoting (POSIX-safe for every metacharacter class).

Add tests beside the module they pin; shared fixtures live in
`tests/fixtures/` (i18n catalogs). A new test file needs no registration —
the runner discovers `*.test.mjs` in `tests/unit/`.

## The Linux leg (local)

On a Windows dev host, the second leg runs in an on-demand Linux VM:

1. Boot the test VM (headless Ubuntu, 1.5 GB guest) with your VM harness.
2. Copy `src/`, `scripts/`, `tests/`, `locales/`,
   `package.json` + `package-lock.json` into the guest (e.g. over SSH).
3. In the guest: `npm ci --ignore-scripts --no-audit --no-fund`, then
   `node scripts/test.mjs`.
4. Stop the VM. VMs are on-demand — never leave them running.

Using xplat-lab itself for this leg is fine and encouraged once the host
lifecycle is proven (it dogfoods the tool), but the canonical gate VM is
whatever harness your organisation standardises on; the requirement is
*real Linux*, not a specific harness.

## CI (3-OS matrix)

`.github/workflows/ci.yml` is a thin trigger into the org test gate —
the reusable `test-matrix` workflow in `HELIX-Origin-Dev/helix-test-lab`:

```yaml
jobs:
  cross-platform:
    uses: HELIX-Origin-Dev/helix-test-lab/.github/workflows/test-matrix.yml@main
    with:
      repository: HELIX-Origin-Dev/xplat-lab
      ref: ${{ github.sha }}
      test_command: node scripts/test.mjs
    secrets: inherit
```

The reusable workflow checks out the target repo, installs with
`npm ci`, and runs the gate command on `windows-latest`, `ubuntu-latest`
and `macos-latest`. Two details that bit once already:

- Cross-repo reusable workflows need an explicit `@ref` (`@main`) or
  GitHub rejects the caller at startup.
- Action refs must be real majors (`@v7`), not `@latest` — `@latest`
  does not resolve.

CI runs the **unit suite only** (see the nesting rule below).

## Host lifecycle smoke (host-only)

Lifecycle changes (backends, config, images) need one real end-to-end
pass **on the host**:

```
node scripts/vm.mjs fetch ubuntu-24.04   # checksum-verified
node scripts/vm.mjs create
node scripts/vm.mjs start
node scripts/vm.mjs wait
node scripts/vm.mjs run uname -a
node scripts/vm.mjs stop
node scripts/vm.mjs reset                # leave a clean slate
```

This caught three real bugs before first release: `create` invoking
`ssh-keygen` before the instance directory existed, the seed server being
spawned with the instance *name* instead of its *key* (guest waits
forever for cloud-init data), and the seed process exiting as soon as
its launcher returned. The `wait` implementation now fails loudly on
seed-server death for exactly this reason.

## The no-nested-virtualization rule

**VM lifecycle checks run on hosts only — never inside another VM.**
No VM-in-VM locally, and no hypervisor-spawning tests in CI runners:
nested virtualization is slow, flaky, and proves little. CI therefore
runs the unit suite only; anything that boots a guest belongs to the
host smoke above. The same spirit applies to containers that would
spawn hypervisors — keep CI to the pure suite.

## When a test fails on exactly one platform

Treat it as a finding about the platform layer, not noise to retry
away:

- Path separators (`path.join` semantics differ), case sensitivity of
  filenames, line-ending defaults — the usual suspects.
- Locale/ICU differences (plural categories, negotiation results).
- Tool availability (readers, shells) — probe and skip **visibly**
  (`ctx.skip` with a reason), never a silent early return; a test that
  can quietly decline is a test that lies on some platform.
