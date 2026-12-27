# 静态托管与手机端 PWA 安装指南

本项目为纯前端静态应用（`vite.config.ts` 已配置 `base: './'`，且内置 `manifest.webmanifest` 与离线缓存 `sw.js`），打包后的 `dist/` 目录可直接部署到任意免费静态托管平台，手机端访问后可一键安装为独立 App 并支持**断网离线刷题**。

---

## 一、本地构建静态文件

```powershell
npm.cmd run build
```

构建完成后，全部静态文件位于 `dist/` 目录（总大小约 350 KB，gzip 后约 130 KB）。

---

## 二、推荐静态托管部署方式（均免费）

### 方案 A：Cloudflare Pages（最推荐，国内访问稳定且免配命令）
1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧进入 **Workers & Pages** → **Create** → **Pages**。
2. 支持两种方式：
   - **直接拖拽上传（零 Git 门槛）**：选择 **Upload assets**，直接将本地 `dist/` 文件夹拖入上传，几秒即可获得 HTTPS 网址（`https://<项目名>.pages.dev`）。
   - **关联 Git 仓库自动部署**：推送代码到 GitHub 后绑定仓库，填写：
     - Build command: `npm run build`
     - Build output directory: `dist`

### 方案 B：Vercel（一键部署）
1. 将项目推送到 GitHub 后在 [Vercel](https://vercel.com/) 导入该仓库，Vercel 会自动识别 Vite 项目。
2. 构建命令 `npm run build`，输出目录 `dist`，点击 Deploy 即可。

### 方案 C：GitHub Pages（已内置自动工作流）
项目已包含 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)：
1. 将本项目推送到 GitHub 仓库的 `main` 分支。
2. 在 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。
3. 每次推送到 `main` 分支，GitHub Actions 会自动运行测试、构建并发布到 `https://<用户名>.github.io/<仓库名>/`。

---

## 三、在手机上安装为桌面 App（PWA）

部署到上述任意 HTTPS 静态网址后：

- **iPhone / iPad（Safari 浏览器）**：
  1. 用 Safari 打开部署后的网址。
  2. 点击底部工具栏的 **「分享」图标（↑）** → 向下滑动选择 **「添加到主屏幕」** → 点击「添加」。
  3. 回到桌面点击「麻将算点」图标即可全屏使用，且**支持断网离线刷题**。

- **Android（Chrome / Edge / 系统浏览器）**：
  1. 打开部署后的网址，顶部导航栏会出现 **「安装应用」** 按钮（或浏览器菜单 →「添加到主屏幕 / 安装应用」）。
  2. 点击确认后会在桌面生成独立 App 图标，全屏运行并支持离线使用。
