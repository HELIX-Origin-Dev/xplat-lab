## xplat-lab — Español.
## Las claves faltantes caen a inglés mensaje por mensaje.

# ── TUI: paneles y título ────────────────────────────────────────────────
pane-actions = ACCIONES
pane-details = DETALLES Y ESTADO
pane-console = CONSOLA
title-brand = xplat-lab

# ── TUI: acciones (panel izquierdo) ───────────────────────────────────────
action-fetch-label = Obtener imágenes
action-fetch-desc = descargar + verificar
action-create-label = Crear
action-create-desc = claves, seed, disco
action-start-label = Iniciar
action-start-desc = arrancar la instancia
action-wait-label = Esperar
action-wait-desc = hasta que SSH responda
action-status-label = Estado
action-status-desc = ¿está activa?
action-stop-label = Detener
action-stop-desc = apagado limpio
action-reset-label = Reiniciar
action-reset-desc = descartar el estado
action-run-label = Ejecutar comando…
action-run-desc = dentro de la instancia
action-shell-label = Shell
action-shell-desc = sesión interactiva

# ── TUI: panel de detalles ───────────────────────────────────────────────
kv-instance = Instancia
kv-backend = Backend
kv-state = Estado
kv-ssh = SSH
kv-image = Imagen
kv-output = Salida
status-running = activa
status-stopped = detenida
status-unknown = desconocido
status-working = trabajando
ssh-reachable = accesible
ssh-unreachable = inaccesible
image-cached = en caché
image-missing = ausente
output-lines = { $count ->
    [one] { $count } línea
   *[other] { $count } líneas
}

# ── TUI: atajos y entradas ───────────────────────────────────────────────
hints-nav = [Arriba/Abajo] Mover  [Enter/1-9] Ejecutar  [Tab] Instancia  [B] Backend  [RePág/AvPág] Desplazar  [R] Actualizar  [Q] Salir
prompt-run-label = Comando en la instancia
prompt-reset-label = ¿Descartar el estado de la instancia? s/N
prompt-hint = [Enter] Aceptar  [Esc] Cancelar

# ── TUI: líneas de salida ────────────────────────────────────────────────
banner-line = xplat-lab — entornos de prueba multiplataforma
banner-help = Elige una acción a la izquierda; la salida aparece aquí.
flash-cancel = acción en marcha — [Esc] la cancela, o déjala terminar
flash-busy = ya hay una acción en marcha
done-exit = ── terminado (código { $code }) ──
spawn-failed = error al lanzar: { $error }

# ── CLI: ayuda ───────────────────────────────────────────────────────────
cli-help-title = xplat-lab — máquinas de prueba multiplataforma ({ $entry })
cli-help-commands =     node scripts/vm.mjs fetch [imagen…]          descargar + verificar imágenes
    node scripts/vm.mjs images                 mostrar la caché de imágenes
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <comando…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <nombre>   { $instances }
    --backend  <nombre>   { $backends }
cli-backends-list = qemu (por defecto, referencia) | docker (opcional) | podman (optional)

# ── CLI: error ───────────────────────────────────────────────────────────
cli-error = [xplat] ERROR: { $error }

# ── Palabras genéricas ───────────────────────────────────────────────────
generic-created = creado.

# ── Imágenes: descarga y verificación ────────────────────────────────────
img-fetching-checksums = obteniendo sumas de verificación: { $url }
img-verifying = verificando { $file }…
img-verified = { $name }: verificada (sha256 { $hash }…)
img-mismatch-redownload = { $name }: el archivo local no coincide con la suma publicada — descargando de nuevo
img-downloading = descargando { $url }
img-checksum-mismatch = suma de verificación incorrecta para { $file }: esperada { $expected }, obtenida { $actual }
img-unknown = imagen desconocida "{ $name }" — conocidas: { $known }
img-no-checksum-entry = no hay suma de verificación para { $file } en { $url }
img-cache-dir = caché: { $dir }

# ── Backend QEMU ─────────────────────────────────────────────────────────
qemu-need-qemu = QEMU no encontrado: { $path }
qemu-need-img = qemu-img no encontrado: { $path }
qemu-need-image = imagen base no encontrada: { $path } — ejecuta: node scripts/vm.mjs fetch
qemu-generating-key = generando clave SSH (ed25519)…
qemu-seed-written = user-data + meta-data escritos
qemu-disk-exists = el disco superpuesto ya existe: { $path }
qemu-creating-disk = creando disco superpuesto (archivo base = imagen intacta)…
qemu-created = creado.
qemu-no-disk = no hay disco superpuesto — ejecuta primero create
qemu-already-state = aviso: existe el archivo de estado — ¿ya está en marcha? (status)
qemu-booting = arrancando { $name } ({ $ram } MB, { $cpus } vCPU)…
qemu-started = iniciada (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-exited-at-startup = qemu terminó al arrancar — ver { $log }
qemu-waiting-ssh = esperando SSH en 127.0.0.1:{ $port } (tiempo límite { $timeout }s)…
qemu-ssh-up = SSH está listo.
qemu-ssh-timeout = SSH no respondió en { $timeout }s — revisa { $log }
qemu-not-started = no iniciada (no hay vm-state.json)
qemu-status-started = iniciada { $time } (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-ssh-reachable = SSH: accesible
qemu-ssh-unreachable = SSH: inaccesible (aún arrancando o muerta — ver boot.log)
qemu-stopping = apagando el invitado…
qemu-not-running = no está en marcha
qemu-stopped = detenida.
qemu-reset = disco superpuesto eliminado — el próximo arranque reaprovisiona desde la imagen intacta.
qemu-cwd-requires = --cwd requiere un directorio del invitado
qemu-usage-run = uso: run [--cwd <dir>] <comando linux…>

# ── Backend Docker ───────────────────────────────────────────────────────
docker-no-image = no hay imagen de contenedor asignada a { $image }
docker-exists = el contenedor ya existe: { $container }
docker-creating = creando contenedor { $container } desde { $image }…
docker-create-failed = falló docker create
docker-already-running = el contenedor ya está en marcha: { $container }
docker-start-failed = falló docker start
docker-started = iniciado { $container } (límite { $ram } MB, { $cpus } CPUs)
docker-provisioning = aprovisionando (node + npm si faltan)…
docker-ready = el contenedor está listo.
docker-never-ready = el contenedor nunca estuvo listo — ver: docker logs { $container }
docker-status = contenedor: { $container } ({ $state })
docker-not-running = no está en marcha
docker-stopped = detenido.
docker-reset = contenedor eliminado — el próximo create lo reconstruirá desde { $image }
docker-cwd-requires = --cwd requiere un directorio
docker-usage-run = uso: run [--cwd <dir>] <comando…>
