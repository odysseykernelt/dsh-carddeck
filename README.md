# dsh-carddeck

[![CI](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml/badge.svg)](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/dsh-carddeck.svg)](https://www.npmjs.com/package/dsh-carddeck)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Artifact 行卡片：文档、表格、图表、闪卡、清单、方案选择、思维图、示意图与配图，作为对话里的可交互 artifact 渲染。

![dsh-carddeck 预览](https://github.com/odysseykernelt/dsh-carddeck/raw/main/docs/preview.png)

## 原理

- 卡片只有一条通道：助手回复正文里的 card 围栏（三个反引号 + card）。围栏内容（`kind` / `title` /
  `blocks`）就是消息文本的一部分，随 session 日志自然持久化——刷新、回放、fork 都在原位。
- 客户端半部把 `card` 语言注册进 `conversation.chat.markdown.fence`，在正文里原位渲染。
  没有工具调用，也就不存在「落在执行步骤里、回合结束被折叠收走」的卡片。
- 入场是弹簧式缩放淡入，内容按 block 渐进展开；`prefers-reduced-motion`
  下直接全量显示。本地 React 状态做闪卡与清单交互，**零网络请求**。
- 围栏 JSON 写坏时，渲染器显示原始代码块，不假装渲染成功。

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
| `artifact-schema.js` | 纯函数校验 + 限制常量，零依赖，作参考与测试用 |
| `artifact-schema.test.js` | node:test 单测（12 例），`node --test artifact-schema.test.js` |
| `client.js` | 客户端半部，手写 bundle（无构建），只用 createElement/useState/useEffect |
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

硬限制（渲染器参考上限；table / chart 超出会在前端截断，其余项不做宿主校验）：

单个围栏建议不超过 8 个 block、3800 字符；更大的内容拆成几张独立小卡，避免流式渲染时整张卡退化。

| 项 | 上限 | 超限行为 |
|---|---|---|
| 整包序列化 | 48 KB（UTF-8） | 拒绝，提示拆分 |
| blocks 节点数 | 120 | 拒绝 |
| 嵌套深度 | 4 | 拒绝 |
| 文本块 | 6000 字符 | 拒绝 |
| 单字符串字段 | 12000 字符 | 拒绝 |
| table 行数 | 200 | 截断 + 警告 |
| chart 数据点 | 60 | 截断 + 警告 |
| flashcards 张数 | 40 | 拒绝 |
| mindmap 节点 | 48（唯一根、无环、无孤儿） | 拒绝 |
| checklist 组 × 项 | 12 组 × 共 80 项 | 拒绝 |
| options 数量 | 2–8 | 拒绝 |
| image 张数 | 每块 1–6，仅 https + alt 必填 | 拒绝 |
| svg 图元 | 80（rect/circle/line/text，坐标 ±10000） | 拒绝 |

checklist 不接受模型预填的 `checked`（只能用 `initialChecked` 表达建议状态）；
options 不接受预填的 `selected`。图标来自原创手绘线性图标集
（`assets/ui-line-icons.svg`，MIT）。

