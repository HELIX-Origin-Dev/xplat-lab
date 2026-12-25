## xplat-lab — English (source locale).
## Project Fluent syntax. Missing keys in other locales fall back to these.

# ── TUI: panes and title ─────────────────────────────────────────────────
pane-actions = ACTIONS
pane-details = DETAILS & STATUS
pane-console = CONSOLE
console-empty = (no output yet — run an action)
title-brand = xplat-lab

# ── TUI: actions (left pane) ─────────────────────────────────────────────
action-fetch-label = Fetch images
action-fetch-desc = download + verify
action-create-label = Create
action-create-desc = keys, seed, disk
action-start-label = Start
action-start-desc = boot the instance
action-wait-label = Wait
action-wait-desc = block until ready
action-status-label = Status
action-status-desc = is it up?
action-stop-label = Stop
action-stop-desc = graceful shutdown
action-reset-label = Reset
action-reset-desc = discard state
action-run-label = Run command…
action-run-desc = inside the instance
action-shell-label = Shell
action-shell-desc = interactive session
action-screenshot-label = Screenshot
action-screenshot-desc = capture headless PNG
action-doctor-label = Doctor
action-doctor-desc = check host capabilities

# ── TUI: details pane ────────────────────────────────────────────────────
kv-instance = Instance
kv-backend = Backend
kv-state = State
kv-ssh = SSH
kv-image = Image
kv-output = Output
status-running = running
status-stopped = stopped
status-unknown = unknown
status-working = working
ssh-reachable = reachable
ssh-unreachable = unreachable
image-cached = cached
image-missing = missing
output-lines = { $count ->
    [one] { $count } line
   *[other] { $count } lines
}

# ── TUI: hints and prompts ───────────────────────────────────────────────
hints-nav = [Up/Dn] Move  [Enter/0-9/D] Run  [Tab] Instance  [B] Backend  [PgUp/PgDn] Scroll  [R]efresh  [Q]uit
prompt-run-label = Run in instance
prompt-reset-label = Discard instance state? y/N
prompt-screenshot-label = Screenshot PNG path
prompt-hint = [Enter] OK  [Esc] Cancel

# ── TUI: output lines ────────────────────────────────────────────────────
banner-line = xplat-lab — cross-platform test environments
banner-help = Select an action on the left; output streams here.
flash-cancel = action running — [Esc] cancels it, or let it finish
flash-cancelled = action cancelled.
flash-busy = an action is already running
done-exit = ── done (exit { $code }) ──
spawn-failed = spawn failed: { $error }

# ── CLI: usage ───────────────────────────────────────────────────────────
cli-help-title = xplat-lab — cross-platform test VMs ({ $entry })
cli-help-commands =     node scripts/vm.mjs doctor [--json]          check host hypervisor & tools
    node scripts/vm.mjs fetch [image…]          download + verify images
    node scripts/vm.mjs images                 show the image cache
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <command…>
    node scripts/vm.mjs cp <src> <dst>         copy host <-> guest:<path>
    node scripts/vm.mjs screenshot <out.png> [--cmd <app>] [--delay <s>]
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <name>   { $instances }
    --backend  <name>   { $backends }
cli-backends-list = qemu (default, ground truth) | docker (optional) | podman (optional) | android (AVD)

# ── Generic words ────────────────────────────────────────────────────────
generic-created = created.

# ── CLI: error ───────────────────────────────────────────────────────────
cli-error = [xplat] ERROR: { $error }

# ── Images: fetching and verification ────────────────────────────────────
img-fetching-checksums = fetching checksums: { $url }
img-verifying = verifying { $file }…
img-verified = { $name }: verified (sha256 { $hash }…)
img-mismatch-redownload = { $name }: local file does not match the published checksum — re-downloading
img-downloading = downloading { $url }
img-checksum-mismatch = checksum mismatch for { $file }: expected { $expected }, got { $actual }
img-unknown = unknown image "{ $name }" — known: { $known }
img-no-checksum-entry = no checksum entry for { $file } in { $url }
img-cache-dir = cache: { $dir }

# ── QEMU backend ─────────────────────────────────────────────────────────
qemu-need-qemu = QEMU not found: { $path }
qemu-need-img = qemu-img not found: { $path }
qemu-need-image = base image not found: { $path } — run: node scripts/vm.mjs fetch
qemu-generating-key = generating SSH key (ed25519)…
qemu-seed-written = wrote user-data + meta-data
qemu-disk-exists = disk overlay already exists: { $path }
qemu-creating-disk = creating disk overlay (backing file = pristine image)…
qemu-created = created.
qemu-no-disk = no disk overlay — run: create first
qemu-already-state = note: state file exists — is it already running? (status)
qemu-already-running = already running (qemu pid { $qemuPid })
qemu-stale-cleaned = cleaned stale vm-state.json (previous pid { $qemuPid } exited)
qemu-booting = booting { $name } ({ $ram } MB, { $cpus } vCPU)…
qemu-started = started (qemu pid { $qemuPid }, seed pid { $servePid })
qemu-exited-at-startup = qemu exited at startup — see { $log }
qemu-waiting-ssh = waiting for SSH on 127.0.0.1:{ $port } (timeout { $timeout }s)…
qemu-ssh-up = SSH is up.
qemu-ssh-timeout = SSH did not come up within { $timeout }s — inspect { $log }
qemu-ssh-last-error = Last SSH error: { $error }
qemu-serve-died = seed server exited — see { $log }
qemu-not-started = not started (no vm-state.json)
qemu-status-stale = stopped (stale vm-state.json — pid { $qemuPid } is not running)
qemu-status-started = started { $time } (qemu pid { $qemuPid }, seed pid { $servePid })
qemu-ssh-reachable = SSH: reachable
qemu-ssh-unreachable = SSH: not reachable (booting, or dead — see boot.log)
qemu-stopping = requesting guest shutdown…
qemu-not-running = not running
qemu-stopped = stopped.
qemu-snapshot-created = pristine snapshot saved (reset will roll back to it).
qemu-snapshot-restored = rolled back to the pristine snapshot.
qemu-reset = disk overlay deleted — next boot reprovisions from the pristine image.
qemu-cwd-requires = --cwd requires a guest directory
qemu-usage-run = usage: run [--cwd <dir>] <linux command…>

# ── Docker backend ───────────────────────────────────────────────────────
docker-no-image = no container image mapped for { $image }
docker-exists = container already exists: { $container }
docker-creating = creating container { $container } from { $image }…
docker-create-failed = { $engine } create failed
docker-already-running = container already running: { $container }
docker-start-failed = { $engine } start failed
docker-started = started { $container } ({ $ram } MB cap, { $cpus } CPUs)
docker-provisioning = provisioning (node + npm if missing)…
docker-ready = container is ready.
docker-never-ready = container never became ready — see: { $engine } logs { $container }
docker-status = container: { $container } ({ $state })
docker-not-running = not running
docker-stopped = stopped.
docker-reset = container removed — next create rebuilds from { $image }
docker-cwd-requires = --cwd requires a directory
docker-usage-run = usage: run [--cwd <dir>] <command…>

# ── Headless visual snapshots ────────────────────────────────────────────
visual-saved = snapshot saved: { $path } ({ $bytes } bytes)
