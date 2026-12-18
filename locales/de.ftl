## xplat-lab — Deutsch.
## Fehlende Schlüssel fallen pro Nachricht auf Englisch zurück.

# ── TUI: Bereiche und Titel ─────────────────────────────────────────────
pane-actions = AKTIONEN
pane-details = DETAILS & STATUS
pane-console = KONSOLE
title-brand = xplat-lab

# ── TUI: Aktionen (linker Bereich) ───────────────────────────────────────
action-fetch-label = Images laden
action-fetch-desc = herunterladen + prüfen
action-create-label = Erstellen
action-create-desc = Schlüssel, Seed, Disk
action-start-label = Starten
action-start-desc = Instanz booten
action-wait-label = Warten
action-wait-desc = bis SSH bereit
action-status-label = Status
action-status-desc = läuft sie?
action-stop-label = Stoppen
action-stop-desc = sauber herunterfahren
action-reset-label = Zurücksetzen
action-reset-desc = Instanz verwerfen
action-run-label = Befehl ausführen…
action-run-desc = in der Instanz
action-shell-label = Shell
action-shell-desc = interaktive Sitzung

# ── TUI: Detailbereich ───────────────────────────────────────────────────
kv-instance = Instanz
kv-backend = Backend
kv-state = Zustand
kv-ssh = SSH
kv-image = Image
kv-output = Ausgabe
status-running = läuft
status-stopped = gestoppt
status-unknown = unbekannt
status-working = arbeitet
ssh-reachable = erreichbar
ssh-unreachable = nicht erreichbar
image-cached = im Cache
image-missing = fehlt
output-lines = { $count ->
    [one] { $count } Zeile
   *[other] { $count } Zeilen
}

# ── TUI: Tastenhilfe und Eingaben ────────────────────────────────────────
hints-nav = [Up/Dn] Bewegen  [Enter/1-9] Starten  [Tab] Instanz  [B] Backend  [PgUp/PgDn] Scrollen  [R] Aktualisieren  [Q] Beenden
prompt-run-label = Befehl in Instanz
prompt-reset-label = Instanzstatus verwerfen? j/N
prompt-hint = [Enter] OK  [Esc] Abbrechen

# ── TUI: Ausgabezeilen ───────────────────────────────────────────────────
banner-line = xplat-lab — plattformübergreifende Testumgebungen
banner-help = Aktion links wählen; die Ausgabe läuft hier ein.
flash-cancel = Aktion läuft — [Esc] bricht ab, oder einfach warten
flash-busy = eine Aktion läuft bereits
done-exit = ── fertig (Exit { $code }) ──
spawn-failed = Start fehlgeschlagen: { $error }

# ── CLI: Hilfe ───────────────────────────────────────────────────────────
cli-help-title = xplat-lab — plattformübergreifende Test-VMs ({ $entry })
cli-help-commands =     node scripts/vm.mjs fetch [image…]          Images herunterladen + prüfen
    node scripts/vm.mjs images                 Image-Cache anzeigen
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <Befehl…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <Name>   { $instances }
    --backend  <Name>   { $backends }
cli-backends-list = qemu (Standard, Referenz) | docker (optional) | podman (optional)

# ── CLI: Fehler ──────────────────────────────────────────────────────────
cli-error = [xplat] FEHLER: { $error }

# ── Generelle Wörter ─────────────────────────────────────────────────────
generic-created = erstellt.

# ── Images: Laden und Prüfung ────────────────────────────────────────────
img-fetching-checksums = Prüfsummen werden geladen: { $url }
img-verifying = { $file } wird geprüft…
img-verified = { $name }: geprüft (sha256 { $hash }…)
img-mismatch-redownload = { $name }: lokale Datei stimmt nicht mit der veröffentlichten Prüfsumme überein — wird erneut geladen
img-downloading = { $url } wird heruntergeladen
img-checksum-mismatch = Prüfsumme für { $file } stimmt nicht: erwartet { $expected }, erhalten { $actual }
img-unknown = unbekanntes Image "{ $name }" — bekannt: { $known }
img-no-checksum-entry = kein Prüfsummen-Eintrag für { $file } in { $url }
img-cache-dir = Cache: { $dir }

# ── QEMU-Backend ─────────────────────────────────────────────────────────
qemu-need-qemu = QEMU nicht gefunden: { $path }
qemu-need-img = qemu-img nicht gefunden: { $path }
qemu-need-image = Basis-Image nicht gefunden: { $path } — ausführen: node scripts/vm.mjs fetch
qemu-generating-key = SSH-Schlüssel wird erzeugt (ed25519)…
qemu-seed-written = user-data + meta-data geschrieben
qemu-disk-exists = Disk-Overlay existiert bereits: { $path }
qemu-creating-disk = Disk-Overlay wird erstellt (Backing-Datei = unverändertes Image)…
qemu-created = erstellt.
qemu-no-disk = kein Disk-Overlay — zuerst create ausführen
qemu-already-state = Hinweis: Statusdatei existiert — läuft sie bereits? (status)
qemu-booting = { $name } wird gebootet ({ $ram } MB, { $cpus } vCPU)…
qemu-started = gestartet (qemu-PID { $qemuPid }, Seed-PID { $servePid })
qemu-exited-at-startup = qemu beim Start beendet — siehe { $log }
qemu-waiting-ssh = warte auf SSH auf 127.0.0.1:{ $port } (Timeout { $timeout }s)…
qemu-ssh-up = SSH ist bereit.
qemu-ssh-timeout = SSH kam nicht innerhalb von { $timeout }s — prüfe { $log }
qemu-not-started = nicht gestartet (keine vm-state.json)
qemu-status-started = gestartet { $time } (qemu-PID { $qemuPid }, Seed-PID { $servePid })
qemu-ssh-reachable = SSH: erreichbar
qemu-ssh-unreachable = SSH: nicht erreichbar (bootet noch oder tot — siehe boot.log)
qemu-stopping = Gast wird heruntergefahren…
qemu-not-running = läuft nicht
qemu-stopped = gestoppt.
qemu-reset = Disk-Overlay gelöscht — der nächste Start provisioniert neu aus dem unveränderten Image.
qemu-cwd-requires = --cwd benötigt ein Verzeichnis im Gast
qemu-usage-run = Aufruf: run [--cwd <Verz.>] <Linux-Befehl…>

# ── Docker-Backend ───────────────────────────────────────────────────────
docker-no-image = kein Container-Image für { $image } hinterlegt
docker-exists = Container existiert bereits: { $container }
docker-creating = Container { $container } wird aus { $image } erstellt…
docker-create-failed = docker create fehlgeschlagen
docker-already-running = Container läuft bereits: { $container }
docker-start-failed = docker start fehlgeschlagen
docker-started = gestartet { $container } ({ $ram } MB-Limit, { $cpus } CPUs)
docker-provisioning = Provisionierung (node + npm falls fehlend)…
docker-ready = Container ist bereit.
docker-never-ready = Container wurde nicht bereit — siehe: docker logs { $container }
docker-status = Container: { $container } ({ $state })
docker-not-running = läuft nicht
docker-stopped = gestoppt.
docker-reset = Container entfernt — der nächste create baut neu aus { $image }
docker-cwd-requires = --cwd benötigt ein Verzeichnis
docker-usage-run = Aufruf: run [--cwd <Verz.>] <Befehl…>
