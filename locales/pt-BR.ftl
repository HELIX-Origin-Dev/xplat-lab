## xplat-lab — Português (Brasil).
## Chaves ausentes caem para o inglês mensagem por mensagem.

# ── TUI: painéis e título ────────────────────────────────────────────────
pane-actions = AÇÕES
pane-details = DETALHES E ESTADO
pane-console = CONSOLE
title-brand = xplat-lab

# ── TUI: ações (painel esquerdo) ─────────────────────────────────────────
action-fetch-label = Baixar imagens
action-fetch-desc = baixar + verificar
action-create-label = Criar
action-create-desc = chaves, seed, disco
action-start-label = Iniciar
action-start-desc = dar boot na instância
action-wait-label = Aguardar
action-wait-desc = até o SSH responder
action-status-label = Estado
action-status-desc = está ativa?
action-stop-label = Parar
action-stop-desc = desligamento limpo
action-reset-label = Redefinir
action-reset-desc = descartar o estado
action-run-label = Executar comando…
action-run-desc = dentro da instância
action-shell-label = Shell
action-shell-desc = sessão interativa

# ── TUI: painel de detalhes ──────────────────────────────────────────────
kv-instance = Instância
kv-backend = Backend
kv-state = Estado
kv-ssh = SSH
kv-image = Imagem
kv-output = Saída
status-running = ativa
status-stopped = parada
status-unknown = desconhecido
status-working = trabalhando
ssh-reachable = acessível
ssh-unreachable = inacessível
image-cached = em cache
image-missing = ausente
output-lines = { $count ->
    [one] { $count } linha
   *[other] { $count } linhas
}

# ── TUI: atalhos e entradas ──────────────────────────────────────────────
hints-nav = [Cima/Baixo] Mover  [Enter/1-9] Executar  [Tab] Instância  [B] Backend  [PgUp/PgDn] Rolar  [R] Atualizar  [Q] Sair
prompt-run-label = Comando na instância
prompt-reset-label = Descartar o estado da instância? s/N
prompt-hint = [Enter] OK  [Esc] Cancelar

# ── TUI: linhas de saída ─────────────────────────────────────────────────
banner-line = xplat-lab — ambientes de teste multiplataforma
banner-help = Escolha uma ação à esquerda; a saída aparece aqui.
flash-cancel = ação em andamento — [Esc] cancela, ou deixe terminar
flash-busy = já existe uma ação em andamento
done-exit = ── concluído (código { $code }) ──
spawn-failed = falha ao iniciar: { $error }

# ── CLI: ajuda ───────────────────────────────────────────────────────────
cli-help-title = xplat-lab — máquinas de teste multiplataforma ({ $entry })
cli-help-commands =     node scripts/vm.mjs fetch [imagem…]          baixar + verificar imagens
    node scripts/vm.mjs images                 mostrar o cache de imagens
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <comando…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <nome>   { $instances }
    --backend  <nome>   { $backends }
cli-backends-list = qemu (padrão, referência) | docker (opcional) | podman (optional)

# ── CLI: erro ────────────────────────────────────────────────────────────
cli-error = [xplat] ERRO: { $error }

# ── Palavras genéricas ───────────────────────────────────────────────────
generic-created = criado.

# ── Imagens: download e verificação ──────────────────────────────────────
img-fetching-checksums = buscando somas de verificação: { $url }
img-verifying = verificando { $file }…
img-verified = { $name }: verificada (sha256 { $hash }…)
img-mismatch-redownload = { $name }: o arquivo local não corresponde à soma publicada — baixando novamente
img-downloading = baixando { $url }
img-checksum-mismatch = soma de verificação incorreta para { $file }: esperada { $expected }, obtida { $actual }
img-unknown = imagem desconhecida "{ $name }" — conhecidas: { $known }
img-no-checksum-entry = nenhuma soma de verificação para { $file } em { $url }
img-cache-dir = cache: { $dir }

# ── Backend QEMU ─────────────────────────────────────────────────────────
qemu-need-qemu = QEMU não encontrado: { $path }
qemu-need-img = qemu-img não encontrado: { $path }
qemu-need-image = imagem base não encontrada: { $path } — execute: node scripts/vm.mjs fetch
qemu-generating-key = gerando chave SSH (ed25519)…
qemu-seed-written = user-data + meta-data gravados
qemu-disk-exists = o disco sobreposto já existe: { $path }
qemu-creating-disk = criando disco sobreposto (arquivo base = imagem intacta)…
qemu-created = criado.
qemu-no-disk = sem disco sobreposto — execute create primeiro
qemu-already-state = aviso: o arquivo de estado existe — já está rodando? (status)
qemu-booting = dando boot em { $name } ({ $ram } MB, { $cpus } vCPU)…
qemu-started = iniciada (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-exited-at-startup = qemu saiu ao iniciar — veja { $log }
qemu-waiting-ssh = aguardando SSH em 127.0.0.1:{ $port } (limite { $timeout }s)…
qemu-ssh-up = SSH está pronto.
qemu-ssh-timeout = SSH não respondeu em { $timeout }s — verifique { $log }
qemu-not-started = não iniciada (sem vm-state.json)
qemu-status-started = iniciada { $time } (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-ssh-reachable = SSH: acessível
qemu-ssh-unreachable = SSH: inacessível (ainda bootando ou morta — veja boot.log)
qemu-stopping = desligando o convidado…
qemu-not-running = não está rodando
qemu-stopped = parada.
qemu-reset = disco sobreposto removido — o próximo boot reaprovisiona da imagem intacta.
qemu-cwd-requires = --cwd exige um diretório do convidado
qemu-usage-run = uso: run [--cwd <dir>] <comando linux…>

# ── Backend Docker ───────────────────────────────────────────────────────
docker-no-image = nenhuma imagem de contêiner mapeada para { $image }
docker-exists = o contêiner já existe: { $container }
docker-creating = criando contêiner { $container } a partir de { $image }…
docker-create-failed = falha no docker create
docker-already-running = o contêiner já está rodando: { $container }
docker-start-failed = falha no docker start
docker-started = iniciado { $container } (limite { $ram } MB, { $cpus } CPUs)
docker-provisioning = provisionando (node + npm se faltarem)…
docker-ready = o contêiner está pronto.
docker-never-ready = o contêiner nunca ficou pronto — veja: docker logs { $container }
docker-status = contêiner: { $container } ({ $state })
docker-not-running = não está rodando
docker-stopped = parado.
docker-reset = contêiner removido — o próximo create o reconstrói a partir de { $image }
docker-cwd-requires = --cwd exige um diretório
docker-usage-run = uso: run [--cwd <dir>] <comando…>
