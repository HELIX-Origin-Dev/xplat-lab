---
title: "The TUI"
description: "The three-pane interactive control surface — layout, every keybinding, prompts, status probing, and terminal requirements."
slug: "user/tui"
category: "User"
weight: 2
---

```
node scripts/tui.mjs
```

The TUI is built on the shared `@helix-origin-dev/helix-tui` three-pane engine (vendored byte-identically under `vendor/helix-tui/` until registry publication) and is a **live control surface**, not a menu wrapper around the CLI: actions on the left, DETAILS & STATUS on the right, and streaming output in the CONSOLE pane below, with the CLI remaining the single execution path underneath (every action spawns `scripts/vm.mjs` as a child and streams its output into the console — so the TUI can never drift from CLI behaviour).

The interface is localized through the same Fluent catalogs as the CLI (see [Localization](/user/localization/)).

## Layout

![XPlat Lab TUI — three-pane layout: title bar, ACTIONS and DETAILS & STATUS panes, CONSOLE pane, hint bar](/assets/img/tui-preview.png)

- **Title bar:** abbreviation + version + current view (instance · backend · state), so the frame always says which environment you are driving.
- **Left pane (ACTIONS):** eleven actions (`1`–`9`, `0` Screenshot, `D` Doctor); the cursor row is inverted. When the list exceeds the viewport it splits into pages (marked `1/3` in the header) and follows the cursor as you arrow through it.
- **Right pane (DETAILS & STATUS):** full current values — instance, backend, state, SSH reachability, image cache state, output line count — plus the selected action's description.
- **CONSOLE pane:** the child process stdout+stderr stream, live, capped at the newest 500 lines; the hint bar below shows transient messages (busy, cancel needed, spawn failures).
- The terminal uses the alternate screen with the cursor hidden; on exit both are restored.

## Keybindings

| Key | Action |
| --- | --- |
| `↑` / `↓` | Move the action cursor (wraps) |
| `1`–`9`, `0`, `D` | Fire that action immediately |
| `Enter` | Fire the cursor's action |
| `Tab` or `→` | Next instance |
| `←` | Previous instance |
| `B` | Cycle backend (QEMU → Docker → Podman → Android) |
| `R` | Refresh status probe now |
| `PgUp` / `PgDn` | Scroll output history (10 lines) |
| `Home` / `End` | Jump cursor to first / last action |
| `Esc` / `Ctrl-C` | Cancel the running action (if busy) or quit (when idle) |
| `q` | Quit (when idle; warns if busy) |

Status is probed automatically every 3 seconds (state file + PID liveness + TCP reachability for QEMU; `<engine> inspect` for Docker/Podman; `avd-state.json` + `adb get-state` for Android) and immediately on instance/backend switches — the status block is live data, not a snapshot from launch.

**Busy behaviour:** while an action child is running, firing another action flashes a busy message instead of queueing; pressing `Esc` or `Ctrl-C` cancels the running child process tree cleanly, while `q` warns and stays open until it finishes or is cancelled.

## Prompts

Two actions prompt before acting; the prompt line appears at the footer with inline text editing (`Backspace`, `Esc` cancels, `Enter` submits):

- **Run command…** (`8`): type any guest command; it executes via `bash -lc` semantics in the instance. Empty submissions do nothing.
- **Reset confirmation** (`7`): type `y` or `yes` to confirm — anything else aborts. Reset discards the instance disk/container; there is no undo (see [Images & Instances](/user/images-and-instances/#reset-semantics)).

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
| 0 | Screenshot | `screenshot <path>` (via prompt, defaults to `<instanceDir>/snapshot.png`) |
| D | Doctor | `doctor` — inspect host hypervisor, tools, and roots |

## Output pane

- Streams child stdout and stderr interleaved, line-buffered (partial lines are held until completed).
- Keeps the newest **500 lines**; when you scroll up into history, new output doesn't yank your viewport — the offset grows with arriving lines until you scroll back to the bottom.
- `PgUp`/`PgDn` move 10 lines at a time. There is no search; output also exists in the instance's `boot.log`/`serve.log` files where relevant.

## Terminal requirements

- Any terminal supporting raw mode + ANSI escape sequences: Windows Terminal, macOS Terminal.app, Linux terminals, SSH sessions.
- Frames render at your terminal's exact size (minimum tested geometry includes 60×12; **80×24 or larger is the comfortable recommendation** — below that the panes get cramped but remain usable).
- Escape sequences arriving split across reads are handled (partial sequences are held briefly, then interpreted as the Escape key) — this is covered by unit tests because terminals really do this.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Garbled borders or mystery spacing | Terminal without UTF-8, or a very narrow window — widen it; on Windows use Windows Terminal rather than legacy conhost |
| TUI exits instantly | Stdin is not a TTY (piped/redirected) — run it in a real terminal |
| `Esc` seems to do nothing once | A split escape sequence was held for the next keystroke; press `Esc` again, or use `q` |
| Quit flashes "cancel" and stays | An action child is still running — let it finish, then quit |
| Status stuck on `unknown` | Backend binary missing (Docker not running / QEMU not found) — the flashed/output lines name the failure; press `R` after fixing |
