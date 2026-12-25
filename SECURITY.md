# Security Policy

## Security Posture

**xplat-lab** runs test environments on your machine. By design:

- **No images in the repository.** Cloud images are fetched at first use and
  verified against the **distro's own published checksums** (Ubuntu
  `SHA256SUMS`, Debian `SHA512SUMS`); a mismatched file is deleted, never
  booted.
- **Nothing listens on the LAN.** SSH forwarding and the cloud-init seed
  server bind to **loopback only**; guests reach the seed through QEMU's NAT.
- **Per-instance SSH keys** (ed25519), generated locally, never shared
  between instances and never tracked in git.
- **No secrets are handled at all.** The tool stores no credentials; the
  repository tracks no key material (`xplat.local.json`, instance state and
  caches are gitignored).
- **Guests are test environments.** The provisioning gives the guest user
  passwordless sudo *inside the VM/container* — treat every guest as
  disposable and untrusted, and do not run xplat-lab guests as a service for
  others.
- **Local config is data, not code.** `xplat.local.json` holds directory
  paths only and is read as JSON — never sourced as a script.

## Reporting a Vulnerability

If you discover a security flaw — such as an image verification gap, a
service escaping loopback, or unsafe command construction — please report it
responsibly:

- Open a **Private Security Advisory** on [GitHub Security Advisories](https://github.com/HELIX-Origin-Dev/XPlat-Lab/security/advisories/new).
- Do not publicly disclose vulnerabilities before a fix is published.
- Include the command or backend involved, reproduction steps, and expected
  vs. actual behavior.
