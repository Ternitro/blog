---
title: Windows 开发但保持C盘干净
description: '因为有系统洁癖，所以我就这样做...'
pubDate: 2026-12-30 14:35
category: [技术, 环境]
tags: [环境, Windows]
cover: ''
coverAlt: ''
draft: false
toc: true
slug: windows-dev-clear
---

## 前言
此篇仅用于记录本人在 Windows 开发时，系统洁癖引发的，不喜欢在C盘塞各种文件。碍于日常需求不得不装了双系统，但是也有需求要在 Windows 下开发，能容忍往C盘塞轻量的配置文件，但不能容忍增量文件。

好在大部分开发环境是可以通过环境变量等方式迁移目录，也是能简单缓解我的系统洁癖。

我有一个习惯：

1. ==软件== 安装统一进：`D:\Program Files`
2. ==开发== 环境统一进：`D:\Environments`
3. ==项目== 文件统一进：`D:\Projects`

此形式的分类不仅会使我的D盘目录变的干净，且有一个良性的分类。

## PowerShell 允许运行脚本
首先就是要允许 `PowerShell` 允许运行脚本，不然做开发的很不爽，如：使用 powershell 没办法执行 npm/pnpm 等命令。
1. ==临时== 允许脚本运行（仅当前会话生效）：
```powershell
Set-ExecutionPolicy RemoteSigned -Scope Process
```
2. ==永久== 允许脚本运行：
```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser

# 针对所有用户（需管理员运行）
Set-ExecutionPolicy RemoteSigned -Scope LocalMachine
```
## Nodejs / npm / pnpm
Windows 下我的 `Nodejs` 是通过 zip 解压方式安装的。

1. 迁移 `npm`
```powershell
# 先迁移npm配置文件
Setx NPM_CONFIG_USERCONFIG D:\nodejs\.npmrc

# 该.npmrc文件也要手动复制过去，它不会主动创建此文件

# 随后迁移 npm 缓存等
npm config set cache "D:\nodejs\npm-cache"
npm config set prefix "D:\nodejs\npm-global"
```

2. 迁移 `pnpm`
```powershell
# 安装 pnpm
npm install -g pnpm --allow-scripts=pnpm

# 迁移 pnpm 缓存等
pnpm config set store-dir "D:\nodejs\pnpm-store"
pnpm config set cache-dir "D:\nodejs\pnpm-cache"
pnpm config set global-dir "D:\nodejs\pnpm-global"
pnpm config set global-bin-dir "D:\nodejs\pnpm-global-bin"
```

## WorkBuddy
`WorkdBuddy` 的默认缓存目录是不支持在软件的设置里进行修改的，但是可以通过设置环境变量：
```powershell
# 先将原缓存目录复制到新的缓存目录中
robocopy "C:\原缓存路径" "D:\" /E /COPYALL
# 设置环境变量
Setx /M WORKBUDDY_CONFIG_DIR "D:\"
```
:::info
进行操作前请务必完全退出 WorkBuddy。
此外 `.workbuddy` / `.sheetagent` / `.copilot` 文件夹是运行时固定写在用户目录，只能定期清理，不能迁移。
:::
