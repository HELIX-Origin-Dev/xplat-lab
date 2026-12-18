# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-18

### Added

- **XPL shorthand** per the org naming scheme (internal-capital split: XPlat = X + Plat), carried into hub.json/portal catalog cards; targeted branding generation (`--only`/`--variant`) in the portal branding tooling.
- **Themed portal site:** light/dark themed images, per-repo `hub.json`, refreshed Obsidian theme from the hub installer, and extensive user/developer documentation with a sidebar homepage.
- **No-asset tag release workflow** + org automation standard workflows (standard display names/run titles, Dependabot PRs retired in favor of lab org-scan issues).

### Fixed

- **Image checksum verification:** hashed downloads with the algorithm matching the distros' published checksum listing length, so verification accepts valid images again.
- **TUI frame padding:** frame rows reserve a right padding column (org TUI padding standard — text inset from borders on both sides).
- **Announcer slug derivation:** the announce-to-hub dispatch substitutes/derives the real repository slug from the GitHub context instead of a hardcoded value.
- Release notes builder defines `$notesPath` in the pwsh notes step (its absence failed release runs at `Set-Content`).

## [0.1.0] - 2026-12-14

### Added

- Named, fetchable Linux test environments driven from the command line:
  `fetch`, `create`, `start`, `wait`, `status`, `run`, `ssh`, `stop`, `reset`.
- Image catalog with checksum verification against the distros' own published
  listings (Ubuntu 24.04 LTS, Debian 13) — no images in the repository.
- QEMU backend (default): headless VMs, cloud-init provisioning over a
  loopback seed, sparse overlay disks, per-instance SSH keys.
- Docker backend (optional): the same command surface over containers, with
  its fidelity limits documented.
- Two-pane TUI (`node scripts/tui.mjs`): live status, streaming action
  output, instance/backend switching, output history, prompt inputs.
- Localization via Project Fluent: system-locale detection, per-message
  fallback to English, CLDR plurals; English, German, French, Spanish,
  Brazilian Portuguese, Japanese, Simplified Chinese and Russian.
- Portable root resolution: environment variables, `xplat.local.json`, or
  `~/.xplat` defaults — nothing machine-specific in tracked files.
- Dependency-free `node:test` unit suite and a portal documentation site.

[Unreleased]: https://github.com/HELIX-Origin-Dev/xplat-lab/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/HELIX-Origin-Dev/xplat-lab/releases/tag/v0.2.0
[0.1.0]: https://github.com/HELIX-Origin-Dev/xplat-lab/releases/tag/v0.1.0
