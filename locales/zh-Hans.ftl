## xplat-lab — 简体中文。
## 未翻译的按键按消息回退到英文。

# ── TUI：面板与标题 ───────────────────────────────────────────────────────
pane-actions = 操作
pane-details = 详情与状态
pane-console = 控制台
title-brand = xplat-lab

# ── TUI：操作（左面板） ───────────────────────────────────────────────────
action-fetch-label = 获取镜像
action-fetch-desc = 下载并校验
action-create-label = 创建
action-create-desc = 密钥、seed、磁盘
action-start-label = 启动
action-start-desc = 引导实例
action-wait-label = 等待
action-wait-desc = 直到 SSH 就绪
action-status-label = 状态
action-status-desc = 是否在运行？
action-stop-label = 停止
action-stop-desc = 正常关机
action-reset-label = 重置
action-reset-desc = 丢弃状态
action-run-label = 运行命令…
action-run-desc = 在实例内部
action-shell-label = Shell
action-shell-desc = 交互式会话

# ── TUI：详情面板 ─────────────────────────────────────────────────────────
kv-instance = 实例
kv-backend = 后端
kv-state = 状态
kv-ssh = SSH
kv-image = 镜像
kv-output = 输出
status-running = 运行中
status-stopped = 已停止
status-unknown = 未知
status-working = 进行中
ssh-reachable = 可达
ssh-unreachable = 不可达
image-cached = 已缓存
image-missing = 缺失
output-lines = { $count } 行

# ── TUI：按键提示与输入 ───────────────────────────────────────────────────
hints-nav = [Up/Dn] 移动  [Enter/1-9] 运行  [Tab] 实例  [B] 后端  [PgUp/PgDn] 滚动  [R] 刷新  [Q] 退出
prompt-run-label = 在实例中运行
prompt-reset-label = 丢弃实例状态？ y/N
prompt-hint = [Enter] 确定  [Esc] 取消

# ── TUI：输出行 ───────────────────────────────────────────────────────────
banner-line = xplat-lab — 跨平台测试环境
banner-help = 在左侧选择操作；输出将显示在这里。
flash-cancel = 操作进行中 — [Esc] 取消，或等待完成
flash-busy = 已有操作在运行
done-exit = ── 完成（退出码 { $code }） ──
spawn-failed = 启动失败：{ $error }

# ── CLI：帮助 ─────────────────────────────────────────────────────────────
cli-help-title = xplat-lab — 跨平台测试虚拟机（{ $entry }）
cli-help-commands =     node scripts/vm.mjs fetch [image…]          下载并校验镜像
    node scripts/vm.mjs images                 显示镜像缓存
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <命令…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <名称>   { $instances }
    --backend  <名称>   { $backends }
cli-backends-list = qemu（默认、基准） | docker（可选） | podman (optional)

# ── CLI：错误 ─────────────────────────────────────────────────────────────
cli-error = [xplat] 错误：{ $error }

# ── 通用词 ───────────────────────────────────────────────────────────────
generic-created = 已创建。

# ── 镜像：下载与校验 ─────────────────────────────────────────────────────
img-fetching-checksums = 正在获取校验和：{ $url }
img-verifying = 正在校验 { $file }…
img-verified = { $name }：已校验（sha256 { $hash }…）
img-mismatch-redownload = { $name }：本地文件与发布的校验和不符 — 重新下载
img-downloading = 正在下载 { $url }
img-checksum-mismatch = { $file } 校验和不匹配：预期 { $expected }，实际 { $actual }
img-unknown = 未知镜像“{ $name }” — 已知：{ $known }
img-no-checksum-entry = { $url } 中没有 { $file } 的校验和条目
img-cache-dir = 缓存：{ $dir }

# ── QEMU 后端 ────────────────────────────────────────────────────────────
qemu-need-qemu = 未找到 QEMU：{ $path }
qemu-need-img = 未找到 qemu-img：{ $path }
qemu-need-image = 未找到基础镜像：{ $path } — 请运行：node scripts/vm.mjs fetch
qemu-generating-key = 正在生成 SSH 密钥（ed25519）…
qemu-seed-written = 已写入 user-data + meta-data
qemu-disk-exists = 磁盘覆盖层已存在：{ $path }
qemu-creating-disk = 正在创建磁盘覆盖层（基础文件 = 原始镜像）…
qemu-created = 已创建。
qemu-no-disk = 没有磁盘覆盖层 — 请先运行 create
qemu-already-state = 注意：状态文件存在 — 是否已在运行？（status）
qemu-booting = 正在引导 { $name }（{ $ram } MB、{ $cpus } vCPU）…
qemu-started = 已启动（qemu PID { $qemuPid }、seed PID { $servePid }）
qemu-exited-at-startup = qemu 启动时退出 — 见 { $log }
qemu-waiting-ssh = 正在等待 127.0.0.1:{ $port } 上的 SSH（超时 { $timeout } 秒）…
qemu-ssh-up = SSH 已就绪。
qemu-ssh-timeout = SSH 在 { $timeout } 秒内未响应 — 请检查 { $log }
qemu-not-started = 未启动（没有 vm-state.json）
qemu-status-started = { $time } 启动（qemu PID { $qemuPid }、seed PID { $servePid }）
qemu-ssh-reachable = SSH：可达
qemu-ssh-unreachable = SSH：不可达（引导中或已死 — 见 boot.log）
qemu-stopping = 正在关闭客户机…
qemu-not-running = 未运行
qemu-stopped = 已停止。
qemu-reset = 磁盘覆盖层已删除 — 下次引导将从原始镜像重新配置。
qemu-cwd-requires = --cwd 需要客户机内的目录
qemu-usage-run = 用法：run [--cwd <dir>] <linux 命令…>

# ── Docker 后端 ──────────────────────────────────────────────────────────
docker-no-image = 没有为 { $image } 映射容器镜像
docker-exists = 容器已存在：{ $container }
docker-creating = 正在从 { $image } 创建容器 { $container }…
docker-create-failed = docker create 失败
docker-already-running = 容器已在运行：{ $container }
docker-start-failed = docker start 失败
docker-started = 已启动 { $container }（上限 { $ram } MB、{ $cpus } CPU）
docker-provisioning = 正在配置（缺少时安装 node + npm）…
docker-ready = 容器已就绪。
docker-never-ready = 容器始终未就绪 — 见：docker logs { $container }
docker-status = 容器：{ $container }（{ $state }）
docker-not-running = 未运行
docker-stopped = 已停止。
docker-reset = 容器已删除 — 下次 create 将从 { $image } 重建。
docker-cwd-requires = --cwd 需要目录
docker-usage-run = 用法：run [--cwd <dir>] <命令…>
