## xplat-lab — Français.
## Les clés manquantes retombent message par message sur l'anglais.

# ── TUI : panneaux et titre ──────────────────────────────────────────────
pane-actions = ACTIONS
pane-details = DÉTAILS & ÉTAT
pane-console = CONSOLE
title-brand = xplat-lab

# ── TUI : actions (panneau gauche) ────────────────────────────────────────
action-fetch-label = Récupérer les images
action-fetch-desc = télécharger + vérifier
action-create-label = Créer
action-create-desc = clés, seed, disque
action-start-label = Démarrer
action-start-desc = amorcer l'instance
action-wait-label = Attendre
action-wait-desc = jusqu'à ce que SSH réponde
action-status-label = État
action-status-desc = est-elle active ?
action-stop-label = Arrêter
action-stop-desc = arrêt propre
action-reset-label = Réinitialiser
action-reset-desc = supprimer l'état
action-run-label = Exécuter une commande…
action-run-desc = dans l'instance
action-shell-label = Shell
action-shell-desc = session interactive

# ── TUI : panneau de détails ─────────────────────────────────────────────
kv-instance = Instance
kv-backend = Backend
kv-state = État
kv-ssh = SSH
kv-image = Image
kv-output = Sortie
status-running = active
status-stopped = arrêtée
status-unknown = inconnu
status-working = en cours
ssh-reachable = accessible
ssh-unreachable = inaccessible
image-cached = en cache
image-missing = absente
output-lines = { $count ->
    [one] { $count } ligne
   *[other] { $count } lignes
}

# ── TUI : raccourcis et saisies ──────────────────────────────────────────
hints-nav = [Haut/Bas] Déplacer  [Entrée/1-9] Lancer  [Tab] Instance  [B] Backend  [PgPrec/PgSuiv] Défiler  [R] Actualiser  [Q] Quitter
prompt-run-label = Commande dans l'instance
prompt-reset-label = Supprimer l'état de l'instance ? o/N
prompt-hint = [Entrée] OK  [Échap] Annuler

# ── TUI : lignes de sortie ───────────────────────────────────────────────
banner-line = xplat-lab — environnements de test multiplateformes
banner-help = Choisissez une action à gauche ; la sortie s'affiche ici.
flash-cancel = action en cours — [Échap] l'annule, ou laissez-la finir
flash-busy = une action est déjà en cours
done-exit = ── terminé (code { $code }) ──
spawn-failed = échec du lancement : { $error }

# ── CLI : aide ───────────────────────────────────────────────────────────
cli-help-title = xplat-lab — machines de test multiplateformes ({ $entry })
cli-help-commands =     node scripts/vm.mjs fetch [image…]          télécharger + vérifier les images
    node scripts/vm.mjs images                 afficher le cache d'images
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <rép>] <commande…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <nom>   { $instances }
    --backend  <nom>   { $backends }
cli-backends-list = qemu (par défaut, référence) | docker (optionnel) | podman (optional)

# ── CLI : erreur ─────────────────────────────────────────────────────────
cli-error = [xplat] ERREUR : { $error }

# ── Mots génériques ──────────────────────────────────────────────────────
generic-created = créé.

# ── Images : récupération et vérification ────────────────────────────────
img-fetching-checksums = récupération des sommes de contrôle : { $url }
img-verifying = vérification de { $file }…
img-verified = { $name } : vérifiée (sha256 { $hash }…)
img-mismatch-redownload = { $name } : le fichier local ne correspond pas à la somme de contrôle publiée — nouveau téléchargement
img-downloading = téléchargement de { $url }
img-checksum-mismatch = somme de contrôle incorrecte pour { $file } : attendue { $expected }, obtenue { $actual }
img-unknown = image inconnue « { $name } » — connues : { $known }
img-no-checksum-entry = aucune somme de contrôle pour { $file } dans { $url }
img-cache-dir = cache : { $dir }

# ── Backend QEMU ─────────────────────────────────────────────────────────
qemu-need-qemu = QEMU introuvable : { $path }
qemu-need-img = qemu-img introuvable : { $path }
qemu-need-image = image de base introuvable : { $path } — exécutez : node scripts/vm.mjs fetch
qemu-generating-key = génération de la clé SSH (ed25519)…
qemu-seed-written = user-data + meta-data écrits
qemu-disk-exists = le disque en surcouche existe déjà : { $path }
qemu-creating-disk = création du disque en surcouche (fichier de base = image intacte)…
qemu-created = créé.
qemu-no-disk = pas de disque en surcouche — exécutez d'abord create
qemu-already-state = remarque : un fichier d'état existe — tourne-t-elle déjà ? (status)
qemu-booting = amorçage de { $name } ({ $ram } Mo, { $cpus } vCPU)…
qemu-started = démarrée (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-exited-at-startup = qemu s'est arrêté au démarrage — voir { $log }
qemu-waiting-ssh = attente de SSH sur 127.0.0.1:{ $port } (délai { $timeout }s)…
qemu-ssh-up = SSH est prêt.
qemu-ssh-timeout = SSH n'a pas répondu en { $timeout }s — consultez { $log }
qemu-not-started = non démarrée (pas de vm-state.json)
qemu-status-started = démarrée { $time } (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-ssh-reachable = SSH : accessible
qemu-ssh-unreachable = SSH : inaccessible (amorçage en cours ou mort — voir boot.log)
qemu-stopping = arrêt de l'invité…
qemu-not-running = ne tourne pas
qemu-stopped = arrêtée.
qemu-reset = disque en surcouche supprimé — le prochain démarrage reprovise depuis l'image intacte.
qemu-cwd-requires = --cwd exige un répertoire dans l'invité
qemu-usage-run = utilisation : run [--cwd <rép>] <commande linux…>

# ── Backend Docker ───────────────────────────────────────────────────────
docker-no-image = aucune image de conteneur définie pour { $image }
docker-exists = le conteneur existe déjà : { $container }
docker-creating = création du conteneur { $container } depuis { $image }…
docker-create-failed = échec de docker create
docker-already-running = le conteneur tourne déjà : { $container }
docker-start-failed = échec de docker start
docker-started = démarré { $container } (limite { $ram } Mo, { $cpus } CPUs)
docker-provisioning = approvisionnement (node + npm si absent)…
docker-ready = le conteneur est prêt.
docker-never-ready = le conteneur n'est jamais devenu prêt — voir : docker logs { $container }
docker-status = conteneur : { $container } ({ $state })
docker-not-running = ne tourne pas
docker-stopped = arrêté.
docker-reset = conteneur supprimé — le prochain create le reconstruira depuis { $image }
docker-cwd-requires = --cwd exige un répertoire
docker-usage-run = utilisation : run [--cwd <rép>] <commande…>
