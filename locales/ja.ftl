## xplat-lab — 日本語。
## 未翻訳のキーは英語にメッセージ単位でフォールバックします。

# ── TUI: ペインとタイトル ────────────────────────────────────────────────
pane-actions = 操作
pane-details = 詳細と状態
pane-console = コンソール
title-brand = xplat-lab

# ── TUI: 操作（左ペイン） ─────────────────────────────────────────────────
action-fetch-label = イメージ取得
action-fetch-desc = ダウンロードと検証
action-create-label = 作成
action-create-desc = 鍵・seed・ディスク
action-start-label = 起動
action-start-desc = インスタンスをブート
action-wait-label = 待機
action-wait-desc = SSH 応答まで
action-status-label = 状態
action-status-desc = 稼働中か確認
action-stop-label = 停止
action-stop-desc = 正常終了
action-reset-label = リセット
action-reset-desc = 状態を破棄
action-run-label = コマンド実行…
action-run-desc = インスタンス内
action-shell-label = シェル
action-shell-desc = 対話セッション

# ── TUI: 詳細ペイン ──────────────────────────────────────────────────────
kv-instance = インスタンス
kv-backend = バックエンド
kv-state = 状態
kv-ssh = SSH
kv-image = イメージ
kv-output = 出力
status-running = 稼働中
status-stopped = 停止中
status-unknown = 不明
status-working = 実行中
ssh-reachable = 到達可能
ssh-unreachable = 到達不能
image-cached = キャッシュ済み
image-missing = なし
output-lines = { $count } 行

# ── TUI: キーヒントと入力 ────────────────────────────────────────────────
hints-nav = [↑/↓] 移動  [Enter/1-9] 実行  [Tab] インスタンス  [B] バックエンド  [PgUp/PgDn] スクロール  [R] 更新  [Q] 終了
prompt-run-label = インスタンス内で実行
prompt-reset-label = インスタンスの状態を破棄しますか？ y/N
prompt-hint = [Enter] OK  [Esc] キャンセル

# ── TUI: 出力行 ──────────────────────────────────────────────────────────
banner-line = xplat-lab — クロスプラットフォームテスト環境
banner-help = 左で操作を選ぶと、出力がここに流れます。
flash-cancel = 操作を実行中 — [Esc] で中止、または完了を待つ
flash-busy = すでに操作を実行中です
done-exit = ── 完了（終了コード { $code }） ──
spawn-failed = 起動に失敗しました: { $error }

# ── CLI: ヘルプ ──────────────────────────────────────────────────────────
cli-help-title = xplat-lab — クロスプラットフォームテスト VM（{ $entry }）
cli-help-commands =     node scripts/vm.mjs fetch [image…]          イメージの取得と検証
    node scripts/vm.mjs images                 イメージキャッシュを表示
    node scripts/vm.mjs create|start|wait|status|stop|reset
    node scripts/vm.mjs run [--cwd <dir>] <コマンド…>
    node scripts/vm.mjs ssh
cli-help-flags =     --instance <名前>   { $instances }
    --backend  <名前>   { $backends }
cli-backends-list = qemu（既定・基準） | docker（任意） | podman (optional)

# ── CLI: エラー ──────────────────────────────────────────────────────────
cli-error = [xplat] エラー: { $error }

# ── 汎用語 ───────────────────────────────────────────────────────────────
generic-created = 作成しました。

# ── イメージ: 取得と検証 ─────────────────────────────────────────────────
img-fetching-checksums = チェックサムを取得中: { $url }
img-verifying = { $file } を検証中…
img-verified = { $name }: 検証済み（sha256 { $hash }…）
img-mismatch-redownload = { $name }: ローカルファイルが公開チェックサムと一致しません — 再ダウンロードします
img-downloading = { $url } をダウンロード中
img-checksum-mismatch = { $file } のチェックサム不一致: 期待 { $expected }、実際 { $actual }
img-unknown = 不明なイメージ「{ $name }」 — 既知: { $known }
img-no-checksum-entry = { $url } に { $file } のチェックサムがありません
img-cache-dir = キャッシュ: { $dir }

# ── QEMU バックエンド ────────────────────────────────────────────────────
qemu-need-qemu = QEMU が見つかりません: { $path }
qemu-need-img = qemu-img が見つかりません: { $path }
qemu-need-image = ベースイメージが見つかりません: { $path } — 実行してください: node scripts/vm.mjs fetch
qemu-generating-key = SSH 鍵を生成中（ed25519）…
qemu-seed-written = user-data + meta-data を書き込みました
qemu-disk-exists = ディスクオーバーレイは既に存在します: { $path }
qemu-creating-disk = ディスクオーバーレイを作成中（ベースファイル = 原本イメージ）…
qemu-created = 作成しました。
qemu-no-disk = ディスクオーバーレイがありません — 先に create を実行してください
qemu-already-state = 注意: 状態ファイルが存在します — すでに起動中ですか？（status）
qemu-booting = { $name } をブート中（{ $ram } MB、{ $cpus } vCPU）…
qemu-started = 起動しました（qemu PID { $qemuPid }、seed PID { $servePid }）
qemu-exited-at-startup = qemu が起動時に終了しました — { $log } を参照
qemu-waiting-ssh = 127.0.0.1:{ $port } で SSH を待機中（タイムアウト { $timeout } 秒）…
qemu-ssh-up = SSH の準備ができました。
qemu-ssh-timeout = { $timeout } 秒以内に SSH が応答しませんでした — { $log } を確認してください
qemu-not-started = 未起動（vm-state.json なし）
qemu-status-started = { $time } に起動（qemu PID { $qemuPid }、seed PID { $servePid }）
qemu-ssh-reachable = SSH: 到達可能
qemu-ssh-unreachable = SSH: 到達不能（起動中か停止 — boot.log を参照）
qemu-stopping = ゲストをシャットダウン中…
qemu-not-running = 停止中
qemu-stopped = 停止しました。
qemu-reset = ディスクオーバーレイを削除 — 次回ブートで原本イメージから再プロビジョニングします。
qemu-cwd-requires = --cwd にはゲスト内のディレクトリが必要です
qemu-usage-run = 使い方: run [--cwd <dir>] <Linux コマンド…>

# ── Docker バックエンド ──────────────────────────────────────────────────
docker-no-image = { $image } に割り当てられたコンテナイメージがありません
docker-exists = コンテナは既に存在します: { $container }
docker-creating = { $image } からコンテナ { $container } を作成中…
docker-create-failed = docker create が失敗しました
docker-already-running = コンテナは既に稼働中です: { $container }
docker-start-failed = docker start が失敗しました
docker-started = { $container } を起動（上限 { $ram } MB、{ $cpus } CPU）
docker-provisioning = プロビジョニング中（未インストールなら node + npm）…
docker-ready = コンテナの準備ができました。
docker-never-ready = コンテナが準備できませんでした — 参照: docker logs { $container }
docker-status = コンテナ: { $container }（{ $state }）
docker-not-running = 停止中
docker-stopped = 停止しました。
docker-reset = コンテナを削除 — 次回 create で { $image } から再構築します。
docker-cwd-requires = --cwd にはディレクトリが必要です
docker-usage-run = 使い方: run [--cwd <dir>] <コマンド…>
