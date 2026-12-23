---
title: 博客通过 GitHub Actions 构建，页面部署在自己的服务器
description: GitHub Actions 只负责构建，把 dist 产物推到独立分支，再由国内服务器定时拉取更新，兼顾自动构建与访问速度。
slug: github-actions-build-server-deploy
pubDate: 2026-12-22
category: [技术, 部署]
tags: [博客, Astro, GitHub Actions]
toc: true
---

博客用 Astro 构建，产物是一堆纯静态文件。GitHub Actions 很适合做自动构建，但 GitHub Pages 在国内的访问速度并不理想；全部放到自己的服务器上构建又比较占资源。于是我把两件事拆开了：**Actions 只负责构建，服务器只负责拉取和托管**。这样既能享受推送即构建，也能保证国内访问的流畅。

## 整体思路

整个流程可以概括为两条：

- 使用 GitHub Actions 构建站点，把 `/dist` 产物推送到一个独立分支（这里是 `dist`）。
- 服务器上的定时脚本检测到 `dist` 分支有新提交时，自动拉取到网站目录。

```mermaid
flowchart LR
  A[推送代码到 main] --> B[GitHub Actions 构建]
  B --> C[产物推送到 dist 分支]
  C --> D[服务器定时拉取]
  D --> E[站点目录对外提供访问]
```

## 准备站点目录

我服务器上用的是 1Panel 面板，所以先在 1Panel 里创建一个网站，然后复制该网站的目录路径，后面脚本里的 `SITE_DIR` 就填这个路径。其他环境或面板同理，本质上只需要一个会被 Web 服务器指向的目录。

```text
/opt/1panel/www/sites/blog.iiieta.cn/index
```

## 编写拉取脚本

脚本要做的事很简单：先比较远端分支与本地 `HEAD` 的提交，有更新才拉取，避免无意义的网络和磁盘开销。完整脚本如下：

```bash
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

脚本的行为由几个变量决定，可以按需修改脚本里的默认值：

| 变量        | 默认值                                       | 说明               |
| :---------- | :------------------------------------------- | :----------------- |
| `REPO_URL`  | 待填写                                       | GitHub 仓库地址    |
| `BRANCH`    | `dist`                                       | 存放构建产物的分支 |
| `SITE_DIR`  | `/opt/1panel/www/sites/blog.iiieta.cn/index` | 站点目录           |
| `LOCK_FILE` | `/tmp/blog-pull.lock`                        | `flock` 并发锁文件 |

把上面的代码保存为 `/usr/local/bin/pull-dist.sh`，改好 `REPO_URL` 和 `SITE_DIR`，然后赋予执行权限：

```bash
sudo chmod +x /usr/local/bin/pull-dist.sh
```

:::warning
首次运行会把 `dist` 分支浅克隆到 `SITE_DIR`，所以目标目录需要是空的，否则 `git clone` 会报错。如果脚本换了存放路径，记得同步修改下面 service 的 `ExecStart`。
:::

## 设置 systemd 定时任务

用 `systemd timer` 每 5 分钟检查并同步一次。

### 1. 创建 service

```bash
sudo vim /etc/systemd/system/blog-sync.service
```

写入以下内容：

```ini
[Unit]
Description=Sync blog from GitHub
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/pull-dist.sh
```

### 2. 创建 timer

```bash
sudo vim /etc/systemd/system/blog-sync.timer
```

写入以下内容：

```ini
[Unit]
Description=Run blog sync every 5 minutes

[Timer]
OnBootSec=1min
OnUnitActiveSec=5min
Persistent=true

[Install]
WantedBy=timers.target
```

开机 1 分钟后首次触发，之后每 5 分钟执行一次。想改频率，把 `OnUnitActiveSec=5min` 换成其他间隔即可。

### 3. 启用定时器

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now blog-sync.timer
```

## 验证与排查

```bash
# 查看定时器状态
sudo systemctl status blog-sync.timer

# 列出所有定时任务
sudo systemctl list-timers

# 实时查看同步日志
sudo journalctl -u blog-sync.service -f
```

也可以手动触发一次，方便确认脚本本身没有问题：

```bash
sudo systemctl start blog-sync.service
```

至此，每推送一次代码，GitHub Actions 构建完成后最多再等 5 分钟，服务器上的页面就会自动更新。
