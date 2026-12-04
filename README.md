# CitMark 前端提交前验收

每次提交前端改动前，在仓库根目录启动本机预览，再从另一个终端跑门禁。

```sh
python3 -m http.server 8124 --bind 127.0.0.1
node scripts/verify-pages.mjs --static-preview
```

默认检查首页、`/pricing/` 和 `/diagnosis/`，每页覆盖 1440–360 px（每 10 px 一档）和 1280×670。通过返回 0，发现任何横向溢出、JS 异常、`console.error` 或文案问题返回 1，并列出页面和原因。提交前须确保返回 0。

脚本复用已装的 Playwright，优先用其 Chromium，否则用系统 Chrome。可设置 `PLAYWRIGHT_MODULE` 和 `CHROMIUM_EXECUTABLE` 指定本机路径。装有 ChatGPT 桌面版的 Mac 也可用其内置 Node 执行，脚本会查找同一安装里的 Playwright。

```sh
"/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node" scripts/verify-pages.mjs --static-preview
```

`--static-preview` 仅用于本机静态文件预览，给 `GET /auth/me` 提供未登录响应，并为默认图标请求提供空响应。若预览服务已接后端，用 `--base-url` 选定地址并省略该选项。
