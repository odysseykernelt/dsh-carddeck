# dsh-carddeck

[![CI](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml/badge.svg)](https://github.com/odysseykernelt/dsh-carddeck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/dsh-carddeck.svg)](https://www.npmjs.com/package/dsh-carddeck)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Artifact 行卡片：文档、表格、图表、闪卡，作为对话里的可交互 artifact 渲染。

![dsh-carddeck 预览](https://github.com/odysseykernelt/dsh-carddeck/raw/main/docs/preview.png)

## 原理

- 宿主半部注册一个工具 `artifact`，参数就是协议（blocks 数组）。`tool/call`
  事件把完整参数持久化进 session 日志，天然可 replay：刷新页面、新开会话、
  fork 之后卡片都还在。
- 客户端半部把卡片渲染在工具调用所在的位置（`tool.call.toolview`），所以正文和
  卡片可以交织：文字 → 卡片 → 文字。只在调用结果落地后渲染一次，不做过程占位
  或二次副本。
- 入场是弹簧式缩放淡入，内容按 block 渐进展开；`prefers-reduced-motion`
  下直接全量显示。本地 React 状态做闪卡交互，**零网络请求**。
- 工具 result 只回一句人类可读文本；blocks 不进 result。

## 上下文注入

工具描述只说明「能调什么」，使用说明由插件注入系统提示词：每个 agent 创建时，
在它自己的 ctx 里 `systemPrompt.section({ name: 'dsh-carddeck:usage', order: 820 })`
挂一段 markdown——和桌宠把身体说明放进人设的方式是同一个位置：模型每轮都看得见，
不需要工具轮询，也不需要用户手动粘贴。

这段说明写的是「什么时候用、怎么写正文 → 卡片 → 正文、update 要带完整 blocks、
别把卡片当文件存储」，以及从 `LIMITS` 直接插值出来的硬限制；文末带版本标记
`【artifact 卡片·完】（说明 2026-12-02 版）`，和身体说明的「完」行同一套习惯。
agent 释放时对应的 fiber 一并 dispose。

## 文件

| 文件 | 作用 |
|---|---|
| `index.js` | 宿主半部：注册 `artifact` 工具（execute 只校验、无状态）+ 每 agent 注入使用说明 |
| `artifact-schema.js` | 纯函数校验 + 限制常量，零依赖，Node/浏览器通用 |
| `artifact-schema.test.js` | node:test 单测（7 例），`node artifact-schema.test.js` |
| `client.js` | 客户端半部，手写 bundle（无构建），只用 createElement/useState/useEffect |
| `cordis.patch.yml` | bundle patch：`- insert: dsh-carddeck` 一行 |
| `locale/zh.json` `locale/en.json` | 插件页文案（slot 内文案在 client.js 的 DICTS） |
| `icon.svg` | 插件图标 |

## 工具协议（v1）

```
artifact({
  action: 'render' | 'update',     // update 必填 artifactId + baseRevision
  artifactId?: string,             // 省略 = callId
  kind: 'document' | 'flashcards' | 'dashboard',
  title: string,
  blocks: Block[],                 // 见下
  baseRevision?: number,
})
```

Block 集合（未知字段忽略，未知 `type` 降级为占位行）：

`heading` · `text`（markdown 子集：`**粗体**`、`*斜体*`、`` `代码` ``、`[文本](url)`→文本+URL、`- ` 列表）· `list` · `callout`（tone: info/success/warning/danger）· `code` · `stat` · `table` · `chart`（bar/line，内联 SVG，无第三方库）· `flashcards` · `divider`

硬限制（宿主校验，错误码 `ARTIFACT_*`，见 artifact-schema.js 的 `LIMITS`）：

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

## 安装（未在仓库内执行）

经 `plugin_manager install_bundle` 或 Plugins 面板「添加插件」指向本目录
（本地目录安装 = 链接 checkout）。安装会改 profile，执行前先确认；
回滚：面板禁用或删目录 + 移除 profile 行。

## 验收清单（安装后）

1. 渲染文本 + callout → 卡片而非裸 JSON
2. 刷新页面 → 卡片仍在（tool/call 重放）
3. 新开会话 → 卡片仍在
4. 明暗主题切换 → 颜色跟随 `--dsw-alias-*`
5. 未知 block → 占位行，不白屏
6. >48KB → `ARTIFACT_TOO_LARGE`，模型可见可重试
7. 闪卡翻面/上下张/随机/掌握 → 网络面板 0 请求
8. 中/英文切换 → 文案跟随

## 明确不做（v1）

任意 HTML / iframe / 脚本 block；新增 session 事件类型；修改第一方交付物
UI 包；「提交讨论」按钮（避免 UI 触发 LLM 的路径）。
