---
title: "The TUI"
description: "The two-pane interactive control surface — layout, every keybinding, prompts, status probing, and terminal requirements."
slug: "user/tui"
category: "User"
weight: 2
---

```
node scripts/tui.mjs
```

The TUI is a **live control surface**, not a menu wrapper around the CLI:
actions on the left, live status and streaming output on the right, with
the CLI remaining the single execution path underneath (every action
spawns `scripts/vm.mjs` as a child and streams its output into the pane —
so the TUI can never drift from CLI behaviour).

The interface is localized through the same Fluent catalogs as the CLI
(see [Localization](/user/localization/)).

## Layout

```
┌─ actions ─────────────┐┌─ xplat-ubuntu · qemu ──────────────────────┐
│ ▸ 1 Fetch             ┊│ state: stopped      ssh: unreachable      │
│   2 Create            ┊│ image: cached       pid: —                │
│   3 Start             ┊│ ────────────────────────────────────────── │
│   4 Wait              ┊│ [xplat] ubuntu-24.04: verified (sha256 …) │
│   5 Status            ┊│ [xplat-ubuntu] created.                   │
│   6 Stop              ┊│                                           │
│   7 Reset             ┊│                                           │
│   8 Run command…      ┊│                                           │
│   9 Shell             ┊│                                           │
├───────────────────────┤│                                           │
│ ready                 ┊│                                           │
└───────────────────────┘└───────────────────────────────────────────┘
```

- **Left pane:** the nine actions, numbered `1`–`9`. The cursor row is
  inverted; the footer line shows transient messages (busy, cancel
  needed, spawn failures).
- **Right pane:** instance/backend header, a live status block
  (state, SSH reachability, image cache state, PID), then the output
  stream — child process stdout+stderr, live, capped at the newest 500
  lines.
- The terminal uses the alternate screen with the cursor hidden; on exit
  both are restored.

## Keybindings

| Key | Action |
| --- | --- |
| `↑` / `↓` | Move the action cursor (wraps) |
| `1`–`9` | Fire that action immediately |
| `Enter` | Fire the cursor's action |
| `Tab` or `→` | Next instance |
| `←` | Previous instance |
| `B` | Toggle backend (QEMU ↔ Docker) |
| `R` | Refresh status probe now |
| `PgUp` / `PgDn` | Scroll output history (10 lines) |
| `Home` / `End` | Jump cursor to first / last action |
| `q` or `Esc` | Quit (when idle; see busy note below) |
| `Ctrl-C` | Quit (same busy rules) |

Status is probed automatically every 3 seconds (state file + TCP
reachability for QEMU; `docker inspect` for Docker) and immediately on
instance/backend switches — the status block is live data, not a
snapshot from launch.

**Busy behaviour:** while an action child is running, firing another
action flashes a busy message instead of queueing, and quitting flashes
a cancel-needed message — the running child is never orphaned or killed
out from under you. Wait for it to finish (output shows `done (exit N)`),
then quit normally.

## Prompts

Two actions prompt before acting; the prompt line appears at the footer
with inline text editing (`Backspace`, `Esc` cancels, `Enter` submits):

- **Run command…** (`8`): type any guest command; it executes via `bash -lc` semantics in the instance. Empty submissions do nothing.
- **Reset confirmation** (`7`): type `y` or `yes` to confirm — anything
  else aborts. Reset discards the instance disk/container; there is no
  undo (see [Images & Instances](/user/images-and-instances/#reset-semantics)).

## Actions

| # | Action | CLI equivalent |
| --- | --- | --- |
| 1 | Fetch | `fetch <instance image>` |
| 2 | Create | `create` |
| 3 | Start | `start` |
| 4 | Wait | `wait` |
| 5 | Status | `status` |
| 6 | Stop | `stop` |
| 7 | Reset | `reset` (via confirmation prompt) |
| 8 | Run command… | `run bash -lc <your command>` (via prompt) |
| 9 | Shell | `ssh` — TUI suspends, terminal handed to the interactive shell, resumes on exit |

## Output pane

- Streams child stdout and stderr interleaved, line-buffered (partial
  lines are held until completed).
- Keeps the newest **500 lines**; when you scroll up into history, new
  output doesn't yank your viewport — the offset grows with arriving
  lines until you scroll back to the bottom.
- `PgUp`/`PgDn` move 10 lines at a time. There is no search; output also
  exists in the instance's `boot.log`/`serve.log` files where relevant.

## Terminal requirements

- Any terminal supporting raw mode + ANSI escape sequences: Windows
  Terminal, macOS Terminal.app, Linux terminals, SSH sessions.
- Frames render at your terminal's exact size (minimum tested geometry
  includes 60×12; **80×24 or larger is the comfortable recommendation** —
  below that the panes get cramped but remain usable).
- Escape sequences arriving split across reads are handled (partial
  sequences are held briefly, then interpreted as the Escape key) — this
  is covered by unit tests because terminals really do this.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Garbled borders or mystery spacing | Terminal without UTF-8, or a very narrow window — widen it; on Windows use Windows Terminal rather than legacy conhost |
| TUI exits instantly | Stdin is not a TTY (piped/redirected) — run it in a real terminal |
| `Esc` seems to do nothing once | A split escape sequence was held for the next keystroke; press `Esc` again, or use `q` |
| Quit flashes "cancel" and stays | An action child is still running — let it finish, then quit |
| Status stuck on `unknown` | Backend binary missing (Docker not running / QEMU not found) — the flashed/output lines name the failure; press `R` after fixing |
