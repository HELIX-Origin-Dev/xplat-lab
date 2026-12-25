<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/branding/banners/readme-banner-1280x320-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/branding/banners/readme-banner-1280x320-light.png">
    <img src=".github/branding/banners/readme-banner-1280x320-dark.png" alt="xplat-lab banner" width="100%">
  </picture>
</p>

# xplat-lab

<p>
  <a href="https://github.com/HELIX-Origin-Dev/XPlat-Lab/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/HELIX-Origin-Dev/XPlat-Lab/ci.yml?branch=main&amp;label=CI&amp;style=plastic&amp;labelColor=090b12" alt="CI" height="22" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-38bdf8?style=plastic&amp;labelColor=090b12" alt="License: MIT" height="22" /></a>
</p>

**Fetchable, checksum-verified Linux test environments that run from any
command line** — QEMU virtual machines by default, containers (Docker or
Podman) on request.

xplat-lab gives you named, repeatable Ubuntu, Debian, and Fedora
environments for
testing software where it will actually run. Images are downloaded on demand
and checked against the distro's own published checksums; the tool itself is
a small set of dependency-light Node.js scripts.

- **Nothing huge in the repository.** Cloud images are fetched and verified
  at first use; instance state lives outside the source tree.
- **QEMU by default** — a real VM with a real kernel and a real block
  filesystem: ground truth for filename semantics, packaging and kernel
  behaviour. **Docker or Podman on request** — the same commands, far lighter, for
  quick iteration.
- **Named instances** — `ubuntu`, `debian`, `fedora`, and arm64 variants:
  each instance is
  independent, so a two-VM setup is just two names.
- **One command surface.** `fetch`, `create`, `start`, `run`, `ssh`, `stop`,
  `reset` — the same verbs whatever the backend.
- **A three-pane TUI** — `node scripts/tui.mjs` opens a live control surface:
  actions left, DETAILS & STATUS right, streaming CONSOLE below.
- **Speaks your language** — the interface follows your system locale
  (English, German, French, Spanish, Brazilian Portuguese, Japanese,
  Simplified Chinese, Russian), with per-message fallback to English.

![XPlat Lab TUI — three-pane layout](portal/assets/img/tui-preview.png)
## Quick start

Requirements: Node.js 20+, one backend (QEMU, Docker, or Podman), OpenSSH
and curl; on Linux/macOS hosts the same commands work with KVM/HVF —
see [the docs](https://xplat-lab.helix-origin.club/) for details.

```
node scripts/vm.mjs fetch            # download + verify the images
node scripts/vm.mjs create           # prepare the ubuntu instance
node scripts/vm.mjs start            # boot it
node scripts/vm.mjs wait             # block until it answers
node scripts/vm.mjs run uname -a     # run anything inside it
node scripts/vm.mjs stop             # shut it down
```

Or open the TUI and do the same with arrow keys:

```
node scripts/tui.mjs
```

## Documentation

Full documentation lives at
[**xplat-lab.helix-origin.club**](https://xplat-lab.helix-origin.club/) —
getting started, the CLI reference, the TUI, images and instances, backends,
localization, and the developer guides. The site is built from the `portal/`
folder in this repository.

## What it is for

- testing software against real Linux filesystem and kernel behaviour;
- verifying packaging (AppImage, .deb) in the environment it targets;
- reproducing "works on my machine" — precisely and repeatably;
- running test suites in Linux from a Windows, macOS or Linux host.

## Testing

```
node scripts/test.mjs
```

The unit suite is dependency-free (`node:test`) and covers the pure core:
catalog shape, checksum parsing, quoting, key decoding, TUI state and frame
geometry, and localization. VM lifecycle checks are run on hosts only — never
boot a VM inside another VM.

## License

MIT — see [LICENSE](LICENSE).
