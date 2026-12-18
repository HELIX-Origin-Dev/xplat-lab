## xplat-lab — Русский.
## Отсутствующие ключи подставляются из английского построчно.

# ── TUI: панели и заголовок ──────────────────────────────────────────────
pane-actions = ДЕЙСТВИЯ
pane-details = ПОДРОБНОСТИ И СОСТОЯНИЕ
pane-console = КОНСОЛЬ
title-brand = xplat-lab

# ── TUI: действия (левая панель) ─────────────────────────────────────────
action-fetch-label = Загрузить образы
action-fetch-desc = скачать + проверить
action-create-label = Создать
action-create-desc = ключи, seed, диск
action-start-label = Запустить
action-start-desc = загрузить инстанс
action-wait-label = Ждать
action-wait-desc = пока ответит SSH
action-status-label = Состояние
action-status-desc = работает ли?
action-stop-label = Остановить
action-stop-desc = штатное завершение
action-reset-label = Сбросить
action-reset-desc = удалить состояние
action-run-label = Выполнить команду…
action-run-desc = внутри инстанса
action-shell-label = Оболочка
action-shell-desc = интерактивный сеанс

# ── TUI: панель подробностей ─────────────────────────────────────────────
kv-instance = Инстанс
kv-backend = Бэкенд
kv-state = Состояние
kv-ssh = SSH
kv-image = Образ
kv-output = Вывод
status-running = работает
status-stopped = остановлен
status-unknown = неизвестно
status-working = выполняется
ssh-reachable = доступен
ssh-unreachable = недоступен
image-cached = в кеше
image-missing = отсутствует
output-lines = { $count ->
    [one] { $count } строка
    [few] { $count } строки
    [many] { $count } строк
   *[other] { $count } строки
}

# ── TUI: подсказки и ввод ────────────────────────────────────────────────
hints-nav = [Up/Dn] Навигация  [Enter/1-9] Пуск  [Tab] Инстанс  [B] Бэкенд  [PgUp/PgDn] Прокрутка  [R] Обновить  [Q] Выход
prompt-run-label = Команда в инстансе
prompt-reset-label = Удалить состояние инстанса? д/Н
prompt-hint = [Enter] ОК  [Esc] Отмена

# ── TUI: строки вывода ───────────────────────────────────────────────────
banner-line = xplat-lab — кросс-платформенные тестовые среды
banner-help = Выберите действие слева; вывод появится здесь.
flash-cancel = действие выполняется — [Esc] отменит, или дождитесь конца
flash-busy = действие уже выполняется
done-exit = ── готово (код { $code }) ──
spawn-failed = не удалось запустить: { $error }

# ── CLI: справка ─────────────────────────────────────────────────────────
cli-help-title = xplat-lab — кросс-платформенные тестовые ВМ ({ $entry })
cli-help-commands =     node scripts/vm.mjs fetch [образ…]          скачать + проверить образы
    node scripts/vm.mjs images                 показать кеш образов
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <каталог>] <команда…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <имя>   { $instances }
    --backend  <имя>   { $backends }
cli-backends-list = qemu (по умолчанию, эталон) | docker (опционально) | podman (optional)

# ── CLI: ошибка ──────────────────────────────────────────────────────────
cli-error = [xplat] ОШИБКА: { $error }

# ── Общие слова ──────────────────────────────────────────────────────────
generic-created = создано.

# ── Образы: загрузка и проверка ──────────────────────────────────────────
img-fetching-checksums = загрузка контрольных сумм: { $url }
img-verifying = проверка { $file }…
img-verified = { $name }: проверен (sha256 { $hash }…)
img-mismatch-redownload = { $name }: локальный файл не совпадает с опубликованной контрольной суммой — повторная загрузка
img-downloading = загрузка { $url }
img-checksum-mismatch = контрольная сумма { $file } не совпала: ожидалась { $expected }, получена { $actual }
img-unknown = неизвестный образ "{ $name }" — известные: { $known }
img-no-checksum-entry = нет контрольной суммы для { $file } в { $url }
img-cache-dir = кеш: { $dir }

# ── Бэкенд QEMU ──────────────────────────────────────────────────────────
qemu-need-qemu = QEMU не найден: { $path }
qemu-need-img = qemu-img не найден: { $path }
qemu-need-image = базовый образ не найден: { $path } — выполните: node scripts/vm.mjs fetch
qemu-generating-key = генерация SSH-ключа (ed25519)…
qemu-seed-written = user-data + meta-data записаны
qemu-disk-exists = дисковый оверлей уже существует: { $path }
qemu-creating-disk = создание дискового оверлея (базовый файл = нетронутый образ)…
qemu-created = создано.
qemu-no-disk = нет дискового оверлея — сначала выполните create
qemu-already-state = внимание: файл состояния существует — может, уже запущено? (status)
qemu-booting = загрузка { $name } ({ $ram } МБ, { $cpus } vCPU)…
qemu-started = запущено (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-exited-at-startup = qemu завершился при запуске — см. { $log }
qemu-waiting-ssh = ожидание SSH на 127.0.0.1:{ $port } (таймаут { $timeout } с)…
qemu-ssh-up = SSH готов.
qemu-ssh-timeout = SSH не ответил за { $timeout } с — проверьте { $log }
qemu-not-started = не запущено (нет vm-state.json)
qemu-status-started = запущено { $time } (PID qemu { $qemuPid }, PID seed { $servePid })
qemu-ssh-reachable = SSH: доступен
qemu-ssh-unreachable = SSH: недоступен (ещё загружается или мёртв — см. boot.log)
qemu-stopping = завершение гостя…
qemu-not-running = не работает
qemu-stopped = остановлено.
qemu-reset = дисковый оверлей удалён — следующая загрузка восстановит его из нетронутого образа.
qemu-cwd-requires = --cwd требует каталог в госте
qemu-usage-run = использование: run [--cwd <каталог>] <команда linux…>

# ── Бэкенд Docker ────────────────────────────────────────────────────────
docker-no-image = образ контейнера не задан для { $image }
docker-exists = контейнер уже существует: { $container }
docker-creating = создание контейнера { $container } из { $image }…
docker-create-failed = сбой docker create
docker-already-running = контейнер уже работает: { $container }
docker-start-failed = сбой docker start
docker-started = запущен { $container } (лимит { $ram } МБ, { $cpus } ЦП)
docker-provisioning = настройка (node + npm при необходимости)…
docker-ready = контейнер готов.
docker-never-ready = контейнер так и не стал готов — см.: docker logs { $container }
docker-status = контейнер: { $container } ({ $state })
docker-not-running = не работает
docker-stopped = остановлен.
docker-reset = контейнер удалён — следующий create соберёт его заново из { $image }
docker-cwd-requires = --cwd требует каталог
docker-usage-run = использование: run [--cwd <каталог>] <команда…>
