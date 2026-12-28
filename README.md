# KeebNERD Hub

面向 `tangbonze` 旗下 **nRF52840 / RP2040 ZMK 键盘仓库**（首期以 [`tangbonze/zmk-config-sofle`](https://github.com/tangbonze/zmk-config-sofle) 的 `zmk-vial`、`zmk-studio`、`DYA` 三分支为试点）的纯网页端刷机与统一改键工作台（视觉设计参考 Ergohaven Entropy 与 BastardKB Argos），可直接部署于 **GitHub Pages**。

## 目录结构

- `apps/web-portal/` — React + Vite + TypeScript 统一工作台前端（WebHID 识别、WebSerial nRF52 DFU、UF2 写入/拖拽、分体刷机向导、统一主题编辑区宿主）
- `firmware/zmk-control-hid/` — 跨 Zephyr 3.5 / 4.1 的 ZMK Raw HID 身份识别与软件进 DFU 模块（Usage Page `0xFF69`）
- `firmware/ci-templates/` — 为键盘仓库 CI 增加 `adafruit-nrfutil` `.zip` DFU 包生成与 Release 发布的模板
- `registry/` — 多键盘仓库索引配置 (`keyboards.config.json`) 与 `manifest.json` 聚合脚本
- `infra/` — Cloudflare Worker CORS 代理脚本（解决浏览器直拉 GitHub Releases 二进制时的 `objects.githubusercontent.com` CORS 限制）
- `editors/themes/` & `scripts/build-editors.sh` — 统一视觉主题注入与同域编辑器打包脚本

## 快速运行

```bash
npm --prefix apps/web-portal install
npm run test
npm run build
npm run dev
```

## 挂载到 GitHub Pages

1. 将本仓库推送至 GitHub（如 `tangbonze/keebforge-hub`），在仓库 **Settings -> Pages** 中将 Source 设为 **GitHub Actions**。
2. 在各键盘仓库（如 `tangbonze/zmk-config-sofle`）接入 `firmware/zmk-control-hid` 与 `firmware/ci-templates/sofle-release-patch.yml` 并发布 Release。
3. （推荐）使用 `cd infra && npx wrangler deploy` 部署 Cloudflare Worker 代理，并在仓库 Variables 中设置 `CORS_PROXY_URL`。
4. 触发 `.github/workflows/deploy-pages.yml` 自动拉取各仓库 Release 生成 `manifest.json`、构建统一主题子编辑器并上线至 GitHub Pages。
