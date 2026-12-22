---
title: 博客通过 Github Action 构建但页面部署在服务器
description: Astro 部署在 Github 使用 Action 构建 /dist，使用国内服务器拉取实现国内流畅访问pages。
pubDate: 2026-12-22
category: 随笔
tags:
  - 博客
cover: ''
coverAlt: ''
draft: false
toc: true
---

## 是如何实现的？

很简单，无非总结为一下：
- 使用 Github Action 创建构建的 /dist 路径为一个分支。
- 服务器定时脚本拉取。

## 具体操作
因为我服务器部署的 1Panel 面板，所以就先创建一个网站，将该网站的路径先复制下来就可以了，其余的是自己手动配置网站的，直接参考就行，都一样的。

### 拉取脚本
```shell
#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${REPO_URL:-你的Github仓库链接}"
BRANCH="${BRANCH:-dist}"
# 这里你修改为自己的网站目录
SITE_DIR="${SITE_DIR:-/opt/1panel/www/sites/blog.iiieta.cn/index}"
LOCK_FILE="${LOCK_FILE:-/tmp/blog-pull.lock}"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*"; }

command -v git >/dev/null 2>&1 || { log "错误：未安装 git（apt install -y git）"; exit 1; }

if command -v flock >/dev/null 2>&1; then
exec 9>"$LOCK_FILE"
flock -n 9 || { log "上一次拉取仍在进行，跳过"; exit 0; }
fi

git_site() { git -c safe.directory="$SITE_DIR" -C "$SITE_DIR" "$@"; }

if [ ! -d "$SITE_DIR/.git" ]; then
log "首次部署：克隆 $BRANCH 分支到 $SITE_DIR"
mkdir -p "$SITE_DIR"
git clone --branch "$BRANCH" --depth 1 --single-branch "$REPO_URL" "$SITE_DIR"
log "完成，当前提交：$(git_site rev-parse --short HEAD)"
exit 0
fi

remote_sha="$(git ls-remote "$REPO_URL" "refs/heads/$BRANCH" | awk 'NR==1 {print $1}')"
[ -n "$remote_sha" ] || { log "错误：无法读取 $REPO_URL 的 $BRANCH 分支"; exit 1; }

local_sha="$(git_site rev-parse HEAD)"
if [ "$remote_sha" = "$local_sha" ]; then
log "无更新（$BRANCH @ ${local_sha:0:7}）"
exit 0
fi

log "发现更新：${local_sha:0:7} -> ${remote_sha:0:7}，开始拉取"
git_site fetch --depth 1 "$REPO_URL" "$BRANCH"
git_site reset --hard FETCH_HEAD
git_site clean -fd
log "更新完成：$(git_site rev-parse --short HEAD)"
```
将以上代码 Copy 复制到服务器的 `pull-dist.sh` 文件，并且使用 `sudo chmod +755 pull-dist.sh` 提权，可以让我们运行脚本。

### 设置定时自动执行
我们使用 `systemd timer`

1. 新建 `.service` 文件
```bash
sudo vim /etc/systemd/system/blog-sync.service
```

2. 写入
```yaml
[Unit]
Description=Sync blog from GitHub
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/pull-dist.sh
```

3. 新建 `.timer` 文件
```bash
sudo vim /etc/systemd/system/blog-sync.timer
```

4. 写入
```yaml
[Unit]
Description=Run blog sync every 5 minutes

[Timer]
OnBootSec=1min
OnUnitActiveSec=5min
Persistent=true

[Install]
WantedBy=timers.target
```

5. 启动并启用
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now blog-sync.timer
```

6. 查看状态
```bash
sudo systemctl status blog-sync.timer
sudo systemctl list-timers
sudo journalctl -u blog-sync.service -f
```

7. 这样我们就已经实现了每5分钟自动拉取 /dist 分支，服务器可以自动拉取更新网站了。如果你要不满意5分钟你可以自定义修改 `blog-sync.timer` 文件设置时间。