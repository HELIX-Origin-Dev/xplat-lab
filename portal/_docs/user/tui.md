---
title: "The TUI"
description: "The two-pane terminal interface — a live control surface for your test environments, not a menu."
slug: "user/tui"
category: "User"
weight: 2
---

## Launching

```
node scripts/tui.mjs
```

A terminal UI opens on an alternate screen: the CLI does everything the TUI
does and vice versa — the TUI runs the CLI under the hood, so there is one
execution path, not two.

## What it is

A **live control surface**, arranged as two panes inside one frame:

```
╭─ xplat-lab ── ubuntu · qemu · running ────────────────────╮
│ ACTIONS            │ DETAILS & STATUS                    │
│ ❯ [1] Fetch images │ Instance : ubuntu                   │
│   [2] Create       │ Backend  : qemu                     │
│   [3] Start        │ State    : running                  │
│   …                │ SSH      : reachable                │
│                    │ ─────────────────────────────────── │
│                    │ boot log tail / action output …     │
├────────────────────┴─────────────────────────────────────┤
│ [Up/Dn] Move  [Enter/1-9] Run  [Tab] Instance  [Q]uit    │
╰──────────────────────────────────────────────────────────╯
```

- **Left — ACTIONS:** what you can do to the selected instance.
- **Right — DETAILS & STATUS:** live state, refreshed automatically every few
  seconds (running? SSH reachable? image cached?), plus a streaming output
  pane. Action output, boot progress and errors all appear here as they
  happen — nothing blocks the interface while `start`, `wait` or `fetch` runs.

This is deliberately *not* a modal menu tree: you can watch a boot log while
`wait` polls, scroll back through output, switch instances mid-stream.

## Keys

| Key | Action |
|---|---|
| `Up` / `Down` | Move the action cursor |
| `Enter` or `1`–`9` | Run the selected (or numbered) action |
| `Tab` / `Left` / `Right` | Switch instance (`ubuntu` ⇄ `debian` ⇄ …) |
| `B` | Toggle backend (qemu ⇄ docker) |
| `PgUp` / `PgDn` | Scroll the output pane through history |
| `R` | Refresh status now |
| `Esc` | Cancel the running action (or quit when idle) |
| `Q` | Quit |

## Prompts

Two actions ask before acting, in the footer line:

- **Run command…** — type a shell command; it runs inside the instance and
  streams its output to the right pane.
- **Reset** — asks `y/N` before discarding instance state (it only deletes
  the overlay; the verified base image is untouched).

The **Shell** action briefly hands the terminal to a real interactive
session and redraws the TUI when you exit.

## Localization

The TUI follows your system locale — see
[Localization](user/localization.md). If a message has no translation in your
language yet, it appears in English (per message, not per screen).
