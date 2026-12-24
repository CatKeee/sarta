# Sarta

[English](README.md) | 简体中文

Sarta 是一个按需生成 TypeScript 项目的命令行工具。你可以从管理后台、官网、AI 应用或纯本地桌面应用开始，自由组合功能。生成时会移除未选模块及其依赖。

## 快速开始

先安装 Node.js 24 或更高版本、pnpm 和 Git。在你存放项目的目录中运行以下命令。

```sh
pnpm create sarta my-app
```

也可以用 `npx create-sarta@latest my-app` 启动生成器。按提示选择功能后，Sarta 会安装依赖并初始化 Git 仓库。

```sh
cd my-app
pnpm dev
```

打开终端打印的设置链接，创建第一个管理员账号。纯本地桌面应用使用 `pnpm dev:desktop` 启动。选择 Tauri 时，还需要安装 Rust 和对应平台的系统依赖。

## 预设

| 预设 | 初始功能 | 数据库 |
|---|---|---|
| `admin` | API 和管理后台 | SQLite |
| `site` | 管理后台、官网和博客 | SQLite |
| `ai` | 官网、管理后台、用户账号、工作台、AI 和文档 | PostgreSQL |
| `desktop` | 无需后端的本地 Tauri 应用 | 无 |

每个预设都能在问答中调整，也可以直接传参。例如，下面的命令为 AI 应用添加 Tauri 客户端，并把数据库换成本地 SQLite。

```sh
pnpm create sarta my-app --preset ai --db sqlite --desktop tauri --yes
```

用 `npx create-sarta@latest --help` 查看所有选项。加上 `--no-install` 可以只生成文件，稍后再安装依赖。加上 `--mirror` 可以为生成的项目配置国内依赖源和容器镜像源。

![Sarta 官网](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/website.png)

| 网站设置 | 个人外观 |
|---|---|
| ![网站设置](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/console-settings.png) | ![外观弹窗](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/console-appearance.png) |

## 可选功能

- **管理后台**提供人员管理、角色权限、网站设置、后台任务、操作日志、服务器监控和双因素认证。
- **文件上传**支持本地磁盘和 S3 兼容存储，检查类型和大小，可选浏览器直传存储桶。
- **官网**包含公开页面、博客、文档、用户账号和工作台。
- **AI** 通过统一接口支持对话、图片、语音、视频、向量和重排。在后台就能切换模型、密钥和备用模型。
- **桌面应用**可以选 Tauri 或 Electron。接入后端后支持版本管理、灰度发布和自动更新。
- **界面**提供 6 套色板，每套都有明暗两种模式，支持英文和简体中文。
- **部署文件**覆盖 Docker、systemd、PM2、Caddy 和 nginx。
- **AI 编程指南**包括 `AGENTS.md`、按任务拆分的文档和技能。运行 `pnpm verify` 即可检查生成的项目。

技术栈包括 Hono、oRPC、Drizzle、Better Auth、React、TanStack Router、Next.js、Tailwind CSS 和 shadcn/ui。生成器提示、代码注释和项目文档使用英文。

## 从源码运行

也可以直接从 GitHub 克隆仓库，运行其中的生成器。

```sh
git clone https://github.com/CatKeee/sarta.git
node sarta/cli/index.mjs my-app
```

### 从 SQLite 迁移到 PostgreSQL

先提交所有改动并备份数据库。在存放 Sarta 仓库的目录中运行以下命令。

```sh
node sarta/cli/to-postgres.mjs ./my-app 'postgres://user:password@host:5432/empty_database'
```

脚本会替换数据库相关文件，重新生成迁移，并把数据复制到空的 PostgreSQL 数据库。完成后用 `git diff` 检查改动。上传的文件保留在原位置。

## 测试与贡献

当前在 macOS 上开发和测试。尚未验证的部分包括 Windows 和 Linux 桌面端打包、带正式签名的桌面端发布、Electron 自动更新的最后安装步骤，以及使用真实密钥逐个调用所有 AI 厂商。

欢迎阅读[贡献指南](CONTRIBUTING.md)，也可以用中文提 Issue。

## 许可证

[MIT](LICENSE)
