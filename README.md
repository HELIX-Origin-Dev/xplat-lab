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

**Fetchable, checksum-verified cross-platform test environments that run from any command line** — QEMU virtual machines (Linux and Windows) by default, containers (Docker or Podman) and headless Android emulators (AVD) on request.

xplat-lab gives you named, repeatable Ubuntu, Debian, Fedora, Windows, and Android environments for testing software where it will actually run. Images are downloaded on demand and checked against the distro's own published checksums; the tool itself is a small set of dependency-light Node.js scripts with native per-platform launchers.

- **Nothing huge in the repository.** Cloud images are fetched and verified at first use; instance state lives outside the source tree.
- **QEMU by default** — a real VM with a real kernel and a real block filesystem: ground truth for filename semantics, packaging and kernel behaviour. **Docker, Podman, or Android on request** — the same commands for containers and headless AVDs.
- **Named instances** — `ubuntu`, `debian`, `fedora`, arm64 variants, `windows`, and `android`: each instance is independent, so a multi-VM setup is just more names.
- **One command surface.** `doctor`, `fetch`, `create`, `start`, `wait`, `status`, `run`, `cp`, `screenshot`, `ssh`, `stop`, `reset` — the same verbs whatever the backend.
- **Native per-platform launchers** — `bin/xplat` (Linux & macOS), `bin/xplat.ps1` (Windows PowerShell 5.1 & 7+), and `bin/xplat.cmd` (Windows CMD) with OS-native hypervisor and binary discovery.
- **A three-pane TUI** — `node scripts/tui.mjs` (or `./bin/xplat tui`) opens a live control surface: actions left, DETAILS & STATUS right, streaming CONSOLE below.
- **Speaks your language** — the interface follows your system locale (English, German, French, Spanish, Brazilian Portuguese, Japanese, Simplified Chinese, Russian), with per-message fallback to English.

![XPlat Lab TUI — three-pane layout](portal/assets/img/tui-preview.png)
## Quick start

Requirements: Node.js 20+, one backend (QEMU, Docker, Podman, or Android SDK), OpenSSH and curl; on Linux/macOS/Windows the native launchers automatically locate host tools and hardware acceleration (KVM/HVF/WHPX, with `tcg` fallback) — see [the docs](https://xplat-lab.helix-origin.club/) for details.

```
./bin/xplat doctor                   # check host OS, hypervisor & tools
./bin/xplat fetch                    # download + verify the images
./bin/xplat create                   # prepare the ubuntu instance
./bin/xplat start                    # boot it
./bin/xplat wait                     # block until it answers
./bin/xplat run uname -a             # run anything inside it
./bin/xplat cp ./file guest:/tmp/f   # copy host <-> guest
./bin/xplat screenshot out.png       # capture headless PNG snapshot
./bin/xplat stop                     # shut it down
```

On Windows, use `.\bin\xplat.ps1` (PowerShell) or `bin\xplat.cmd` (CMD) — or invoke `node scripts/vm.mjs` directly on any platform.

Or open the TUI and do the same with arrow keys:

```
./bin/xplat tui
```

## Documentation

Full documentation lives at [**xplat-lab.helix-origin.club**](https://xplat-lab.helix-origin.club/) — getting started, the CLI reference, the TUI, images and instances, backends, localization, and the developer guides. The site is built from the `portal/` folder in this repository.

## What it is for

- testing software against real Linux filesystem and kernel behaviour;
- verifying packaging (AppImage, .deb) in the environment it targets;
- reproducing "works on my machine" — precisely and repeatably;
- running test suites in Linux from a Windows, macOS or Linux host.

## Testing

```
node scripts/test.mjs
```

The unit suite is dependency-free (`node:test`) and covers the pure core: catalog shape, checksum parsing, quoting, key decoding, TUI state and frame geometry, and localization. VM lifecycle checks are run on hosts only — never boot a VM inside another VM.

## License

MIT — see [LICENSE](LICENSE).
