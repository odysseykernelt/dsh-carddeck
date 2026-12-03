# 预览图流水线

`docs/preview.gif` 由这里的 harness 录制，README 首屏用它。

- `shell.html` —— 复刻的 DSH 深色会话外壳（侧栏、标签、消息流、输入框），自建 `--dsw-alias-*` token。
- `app.js` —— 用 fake `window.__ModuleLoader__` 装载仓库根目录真实的 `client.js`，拿到
  `card` 围栏组件后用 React 18 UMD 渲染；两张 demo 卡覆盖全部 15 种 block；同时播放固定的
  滚动/点击时间线（时间线写在这里，不写进插件）。
- `capture.mjs` —— 独立的 headless Edge + CDP，按固定节奏截帧；页面在时间线上设
  `window.__ASK__` 时，用 `Input.dispatchMouseEvent` 发真实鼠标点击（翻闪卡、勾清单、选方案），
  并在录制结束时断言三次点击都真实改变了 UI 状态、两张卡都挂载、页面无未捕获异常——
  任一失败进程以非零码退出。
- `build-gif.mjs` —— ffmpeg palettegen/paletteuse 合成 GIF（ffmpeg 需在 PATH 上，或用
  `FFMPEG_PATH` 指向二进制）。

## 运行

```bash
npm install --prefix tools/preview   # 只装预览 harness 的依赖（ws），不进插件
node tools/preview/capture.mjs --dsf 1 --interval 50 --total 8600
node tools/preview/build-gif.mjs 1280 224
```

- 截帧默认落在 `tools/preview/frames`，可用 `--out <dir>` 指定其它目录
  （`build-gif.mjs` 目前固定读取 `tools/preview/frames`，自定义输出目录时需自行调整）。
- `--poster 2200` 会在 `docs/preview-poster.png` 输出一张静态海报——取自同一个真实渲染
  harness（card A 已挂载的时刻），README 需要静态首帧时用它，不要手绘或伪造。
- `.edge-profile/`、`frames/`、预览 PNG 都已进 `.gitignore`。

## attach 模式

沙箱里 Chromium 起不来（`platform_channel.cc:187` 拒绝访问）时，先在宿主 shell 起：

```
msedge.exe --headless=new --remote-debugging-port=9334 --user-data-dir=<此目录>/.edge-profile shell.html
```

然后 `node tools/preview/capture.mjs --attach 1 --port 9334 ...`。
attach 只认 URL 匹配 `shell.html` 的页面；端口上没有预览外壳时直接失败退出，
不会误连同一浏览器里打开的其它标签页。

demo 数据里没有真实会话、账号或余额；只从真实宿主抄了版式与色阶，不截真实聊天窗口。
