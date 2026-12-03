# dsh-carddeck

[![CI](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml/badge.svg)](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/dsh-carddeck.svg)](https://www.npmjs.com/package/dsh-carddeck)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Artifact 行卡片：文档、表格、图表、闪卡、清单、方案选择、思维图、示意图与配图，作为对话里的可交互 artifact 渲染。

![dsh-carddeck 在 DSH 会话里渲染两张卡、15 种 block 的动图预览](https://github.com/odysseykernelt/dsh-carddeck/raw/main/docs/preview.gif)

## 原理

- 卡片只有一条通道：助手回复正文里的 card 围栏（三个反引号 + card）。围栏内容（`kind` / `title` /
  `blocks`）就是消息文本的一部分，随 session 日志自然持久化——刷新、回放、fork 都在原位。
- 客户端半部把 `card` 语言注册进 `conversation.chat.markdown.fence`，在正文里原位渲染。
  没有工具调用，也就不存在「落在执行步骤里、回合结束被折叠收走」的卡片。
- 入场是弹簧式缩放淡入，内容按 block 渐进展开；`prefers-reduced-motion`
  下直接全量显示。闪卡、清单与方案选择的交互状态完全在本地完成——点击控件不会向 Agent
  发起请求；Image Block 会按用户或模型提供的 HTTPS URL 加载图片（浏览器行为，非交互）。
- 围栏未闭合时只占一个安静的占位行；闭合后 JSON 写坏显示可读诊断（收到字符数 + 开头片段）；
  JSON 合法但不符合协议显示「卡片数据不符合协议」错误卡（错误码 + 字段路径）——不假装渲染成功，
  也不让一张坏卡带崩整条消息。

## 校验管线

```
card 围栏 → JSON parse → fenceValidateCard（内嵌闸门）
   ├─ 失败 → 可读错误卡（code + path），不渲染不可信字段
   └─ 通过 → 归一化后的卡片数据 → ArtifactCard → 各 block 渲染器
```

`artifact-schema.js` 的 `validateCardFence()` 是协议校验的唯一事实来源（纯函数、零依赖）；
`client.js` 内嵌同一份逻辑作渲染闸门（浏览器 bundle 无法 import 模块），
`test/fence-parse.test.js` 的 drift-guard 比对两份 LIMITS，漂移即测试失败。
未知 block 类型降级为占位行并记 warning（不破坏旧卡片）；软预算与截断产生 warning，
在卡片头部以「N 条警告」徽标呈现。

## 上下文注入

使用说明由插件注入系统提示词：每个 agent 创建时，
在它自己的 ctx 里 `systemPrompt.section({ name: 'dsh-carddeck:usage', order: 820 })`
挂一段 markdown——和桌宠把身体说明放进人设的方式是同一个位置：模型每轮都看得见，
不需要工具轮询，也不需要用户手动粘贴。

这段说明写的是「什么时候该写卡、介绍东西时怎么让卡片承担结构、正文和卡片怎么分工、
围栏 JSON 怎么写、别把卡片当文件存储」，还给了触发规则、kind 与 block 的选择、
视觉决策表、回复执行流程、交互边界、硬限制、反模式和最终行为准则；文末带版本标记
`【dsh-carddeck Agent 使用协议·完】`。agent 释放时对应的 fiber 一并 dispose。

## 文件

| 文件 | 作用 |
|---|---|
| `index.js` | 宿主半部：每 agent 注入使用说明（不注册工具） |
| `artifact-schema.js` | 协议校验唯一事实来源：`validateCardFence` 纯函数 + `LIMITS`，零依赖 |
| `artifact-schema.test.js` | 校验器正反例单测（13 例） |
| `test/fence-parse.test.js` | 围栏解析/流式测试（vm 加载真实 client.js，13 例）+ LIMITS drift-guard |
| `client.js` | 客户端半部，手写 bundle（无构建），含内嵌校验闸门 |
| `docs/smoke-test.md` | DSH 宿主手工集成清单（装载体积之外的生命周期验证） |
| `cordis.patch.yml` | bundle patch：`- insert: dsh-carddeck` 一行 |
| `locale/zh.json` `locale/en.json` | 插件页文案（slot 内文案在 client.js 的 DICTS） |
| `icon.svg` | 插件图标 |
| `assets/ui-line-icons.svg` | 手绘线性图标源文件（star/check/warning 已内联进 client.js） |

## 围栏协议（v1）

```card
{"kind":"document","title":"标题","blocks":[{"type":"text","text":"一句判断"}]}
```

- 围栏语言标记是 `card`（也兼容 `artifact`），内容是一个 JSON 对象。
- 顶层字段只有 `kind` / `title` / `blocks`；没有 `action` / `artifactId`，不能增量更新。
- 一张卡一个围栏；正文可以继续写，卡片就长在段落之间。

Block 集合（未知字段忽略，未知 `type` 降级为占位行）：

`heading` · `text`（markdown 子集：`**粗体**`、`*斜体*`、`` `代码` ``、`[文本](url)`→文本+URL、`- ` 列表、`{{color:blue|彩色}}` 语义色 token，颜色名限 blue/cyan/green/orange/purple/pink/gray/success/warning/danger，未知色退化为纯文本）· `list` · `callout`（tone: info/success/warning/danger）· `code` · `stat` · `table` · `chart`（bar/line，内联 SVG，无第三方库）· `flashcards` · `mindmap`（树状关系图，自动 SVG 布局，direction: horizontal|vertical，节点色名白名单）· `checklist`（分组任务清单，原生 checkbox，本地状态）· `options`（单选/多选方案卡，radio/checkbox 语义，本地状态）· `image`（1–6 张 https 配图，含来源/作者/许可展示与加载失败占位）· `svg`（rect/circle/line/text 结构化图元，属性白名单映射，禁 on*/href/style）· `divider`

交互边界：checklist 的勾选、options 的选择、闪卡的掌握**只存在当前页面**，刷新即重置，
不发任何请求；不存在「提交给模型」的按钮。image 只做展示：URL 必须 https，许可缺失时
标注「许可未确认」，不推断可商用。

硬限制（由渲染前的校验闸门执行；「拒绝」= 显示错误卡，「截断 + 警告」= 渲染并在卡片头部出警告徽标）：

单个围栏建议不超过 8 个 block、3800 字符（软预算，超出只警告不拒绝）；更大的内容拆成几张独立小卡，流式渲染更稳。

| 项 | 上限 | 超限行为 |
|---|---|---|
| 整包序列化 | 48 KB（UTF-8） | 拒绝，提示拆分 |
| blocks 节点数 | 120 | 拒绝 |
| 嵌套深度 | 4 | 拒绝 |
| 文本块 | 6000 字符 | 拒绝 |
| 单字符串字段 | 12000 字符 | 拒绝 |
| table 行数 | 200 | 截断 + 警告 |
| chart 数据点 | 60（labels × series，labels 与每条 values 长度必须一致） | 截断 + 警告 |
| chart series 数量 | 4 | 拒绝 |
| flashcards 张数 | 40 | 拒绝 |
| mindmap 节点 | 48（唯一根、无环、无孤儿） | 拒绝 |
| checklist 组 × 项 | 12 组 × 共 80 项 | 拒绝 |
| options 数量 | 2–8 | 拒绝 |
| image 张数 | 每块 1–6，仅 https + alt 必填 | 拒绝 |
| svg 图元 | 80（rect/circle/line/text，坐标 ±10000） | 拒绝 |

checklist 不接受模型预填的 `checked`（只能用 `initialChecked` 表达建议状态）；
options 不接受预填的 `selected`。图标来自原创手绘线性图标集
（`assets/ui-line-icons.svg`，MIT）。

## 安装

本地目录安装（链接 checkout）：DSH 插件管理 `install_bundle` 指向本目录，
或 Plugins 面板「添加插件」选目录。安装会改 profile。回滚：面板禁用或删目录 + 移除 profile 行。

## 测试

```bash
node artifact-schema.test.js        # 校验器正反例（13 例）
node test/fence-parse.test.js       # 围栏解析/流式 + drift-guard（13 例）
```

## 预览图

`docs/preview.gif` 由本地 harness 录制：装载真实的 `client.js` 围栏渲染器，套一层复刻的 DSH 会话外壳，
两张卡共 15 种 block，全部 demo 数据（不含任何真实会话内容）。

```bash
node tools/preview/capture.mjs --dsf 1 --interval 50 --total 7600
node tools/preview/build-gif.mjs 1280 224
```

需要 Edge/Chrome 与 `ffmpeg`。受限沙箱里 Chromium 起不来（命名管道被拒）：可先在宿主 shell
起一个带 `--remote-debugging-port=9334` 的 Edge，再用 `capture.mjs --attach 1 --port 9334` 连上去。

## 宿主兼容与已知限制

- 面向 DSH（DeepSeek Harness）插件机制：客户端经 `conversation.chat.markdown.fence` 注册
  （`card` / `artifact` 两种围栏语言），宿主需暴露 `window.__ModuleLoader__` 与
  `slots` / `locale` 服务；浏览器 React 只用到 createElement / useState / useEffect / Component。
- 图片检索不在本插件内：image 块只展示模型或用户提供的 https URL（见实施计划，
  搜索 provider 需单独立项）。
- 交互状态不持久化（见 `docs/smoke-test.md` 状态诚实表）。
- 未知 block 类型降级占位是特性不是漏洞：旧卡片在新版本里必须能看。

