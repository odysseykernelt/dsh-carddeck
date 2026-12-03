// dsh-carddeck — host half.
//
// One tool, `artifact`. The FULL block payload lives in `tool/call.arguments`,
// which the session log persists verbatim — replay, fork and reload all keep
// the card without any state in this plugin. The tool result is only a
// human-readable one-liner for the model.
//
// The tool alone tells the model *what* it can call; the section injected below
// tells it *when and how* to use the card inside a reply (prose → card → prose),
// the same way the pet's body guide rides along in the persona prompt.
//
// The v1 protocol and limits are documented in README.md and implemented in
// artifact-schema.js.

import { defineTool } from '@deepseek-ai/dsh-tools'
import { LIMITS, BLOCKS, validateArtifact } from './artifact-schema.js'

export const name = 'dsh-carddeck'
export const inject = ['tools', 'agents', 'systemPrompt']

const USAGE_ORDER = 820

const USAGE = `# 回复里的卡片（dsh-carddeck）

你有一个工具 \`artifact\`：把一份可交互、可回看的卡片插进回复里。卡片渲染在工具调用的位置，所以一回合可以是「正文 → 卡片 → 正文」；同一张卡只出现一次，正文别在后面再抄一遍。

## 什么时候自然用

- 你在介绍一样东西——插件、工具、方案、项目、概念，尤其当它有结构：是什么 / 解决什么 / 怎么用 / 注意什么。
- 你在给对照：几个方案、几个选项、改前改后、优缺点。
- 你在给一串步骤或清单，读者会照着做。
- 你在给数字：几个指标、趋势、构成、耗时。
- 你在帮人记忆：术语、考点、要点，之后要复习。
- 一回合里同类信息成堆（好几段引用、好几组对比），卡片比长文更好扫。

判断标准：这段话如果对方以后会回头查，或者需要「一眼扫完结构」，就上卡；如果只是一句判断、一个回答、一段闲聊，不上卡。介绍东西时优先让卡片承担结构，正文承担语气和判断——不是把正文搬进卡里。

## 三种 kind 怎么选

- document：要留着翻的正文——报告、方案、说明、清单、对照表、复盘。有先后和层级。
- dashboard：一眼看数——指标 + 图表 + 简短结论。图和数为主，正文为辅。
- flashcards：要复习——术语、考点、问答对。一卡一问一答。

## 一回合怎么写

1. 先写一两句正文：这张卡是什么、为什么值得看。别让卡片当开场白。
2. 调用 artifact。blocks 按「结论 → 结构 → 细节 → 提醒」排。
3. 卡片之后继续把话说完：结论、取舍、下一步。正文不重复卡里的数字和条目，只写判断和收尾。
4. 默认一张卡。确实分属两件事（比如一张对照、一张清单）才放第二张，中间用一句正文隔开。

## 卡里怎么写

- 第一块通常是 heading，标题用读者的问题或结论，不用「概述」「详情」。
- 紧跟一段 text：一句话说清这张卡在回答什么，或最重要的判断。
- 主体用最省字的块：并列用 list，对照用 table，步骤用有序 list，数字用 stat，趋势用 chart，提醒/边界用 callout（info / success / warning / danger）。
- 每块只放一件事；一块超过五六行就该拆。
- 卡片是给人扫的，不是给人读的：短句、名词、数字；不写「首先/其次/综上所述」。
- 代码放 code 块；长代码别贴进卡，指明文件就行。
- 结尾可以放一条 callout 说边界/前提，或一条 text 给下一步。

## 介绍一个东西的常用骨架

1. heading：它是什么（一句话）
2. text：解决什么问题，为什么值得看
3. list 或 table：核心能力 / 结构 / 和替代方案的差别
4. code 或 list：怎么用（最小示例）
5. callout warning：限制、前提、坑
6. text：一句话收尾（谁适合用、下一步）

## 结构化视觉块怎么选

- 有树状层级、递进步骤、因果依赖时用 mindmap；不要把普通项目符号列表强行画成图。
- 用户要照着执行一串任务时用 checklist；纯说明步骤仍用 list。
- 用户需要从多个方案里挑选时用 options；只做客观对比仍用 table。
- 有可靠图片来源（用户提供或检索结果）时用 image；没有真实来源时不要编造图片 URL。
- 需要简单示意图时用 svg（rect/circle/line/text 图元）；图形复杂或关系数据优先用 mindmap / chart。
- text 里的彩色强调用 {{color:blue|重点}} 这类 token，颜色名限 blue/cyan/green/orange/purple/pink/gray/success/warning/danger；只点几个词，不要整段彩虹色。
- 混合多种块时按「结论 → 图示 → 任务/选择 → 注意事项」排序。

## 更新

- 第一次 action=render；改同一张卡用 action=update + 同一个 artifactId + 完整的新 blocks（不是 diff）。
- baseRevision 传上次返回的 revision，卡片会显示「已更新」。
- 措辞微调也可以 update；换主题就 render 新卡。

## 硬限制与降级

- 上限：${LIMITS.maxBlocks} 块 / ${Math.round(LIMITS.maxBytes / 1024)}KB / 单文本 ${LIMITS.maxText} 字 / 表格 ${LIMITS.maxTableRows} 行 / 图表 ${LIMITS.maxChartPoints} 点 / 闪卡 ${LIMITS.maxCards} 张 / mindmap ${LIMITS.maxMindmapNodes} 节点 / checklist ${LIMITS.maxChecklistItems} 项 / options 2..${LIMITS.maxOptions} 个 / image 每块 1..${LIMITS.maxImages} 张（仅 https）/ svg ${LIMITS.maxSvgElements} 图元。超了会被拒绝并给错误码，拆两张比硬塞好。
- checklist 的勾、options 的选择、闪卡的掌握都只存在页面上，刷新即重置——别在文里暗示它们被记住了。
- 不认识的 block 降级成占位文字，不报错；拿不准就用 text。
- 表格超过 ${LIMITS.maxTableRows} 行、图表超过 ${LIMITS.maxChartPoints} 点会在渲染时截断，别指望它当数据库。

## 不要这样用

- 一句话能答完的事，包成卡片。
- 把整段聊天、整篇文档原样塞进卡里——卡片是摘要层，不是搬运层。
- 卡片里写「以下是……」「希望对你有帮助」这类客套。
- 用卡片逃避回答：正文必须有判断，卡片只是把结构摆出来。
- 把卡片当文件系统或长期数据库：它属于这一轮回复，跨会话不会自动出现。

【artifact 卡片·完】（说明 2026-12-03 版）`

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'artifact',
    description:
      'Render a durable, interactive artifact (document / flashcards / dashboard) in the chat. ' +
      'The full blocks payload is persisted in the session log and replayed on reload, so always ' +
      'pass the COMPLETE artifact on every update (action=update reuses artifactId). ' +
      'Blocks: ' + BLOCKS.join(', ') + '. ' +
      `Hard limits: <=${LIMITS.maxBlocks} blocks, <=${Math.round(LIMITS.maxBytes / 1024)}KB serialized, ` +
      `text blocks <=${LIMITS.maxText} chars, tables <=${LIMITS.maxTableRows} rows, ` +
      `charts <=${LIMITS.maxChartPoints} data points, <=${LIMITS.maxCards} flashcards, ` +
      `mindmaps <=${LIMITS.maxMindmapNodes} nodes, checklists <=${LIMITS.maxChecklistItems} items, ` +
      `options 2..${LIMITS.maxOptions}, images 1..${LIMITS.maxImages} per block (https only), ` +
      `svg <=${LIMITS.maxSvgElements} primitives.`,
    parameters: {
      action: { type: 'string', required: true, description: 'render | update' },
      artifactId: { type: 'string', description: 'reuse to update an existing artifact' },
      kind: { type: 'string', required: true, description: 'document | flashcards | dashboard' },
      title: { type: 'string', required: true },
      blocks: { type: 'array', required: true, items: { type: 'json' } },
      baseRevision: { type: 'number', description: 'current revision; bump-check happens client-side (v1 only renders it)' },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: value.message }],
    },
    async execute(args) {
      const checked = validateArtifact(args)
      if (!checked.ok) return checked // structured error, the model can retry

      const warnings = (checked.warnings ?? []).length
        ? ` Warnings: ${checked.warnings.join('; ')}`
        : ''
      return {
        ok: true,
        artifactId: args.artifactId ?? `a_${Date.now().toString(36)}`,
        revision: (args.baseRevision ?? 0) + 1,
        kind: args.kind,
        blocks: checked.blocks.length,
        message: `Artifact rendered: ${args.title} (${checked.blocks.length} blocks).${warnings}`,
      }
    },
  }))

  // Usage guidance rides in the system prompt, per agent — one section, no tool
  // polling. Subagents get it too; the section is cheap and the tool is global.
  const installs = new Map()
  const install = (agent) => {
    if (!agent || installs.has(agent)) return
    try {
      const fiber = agent.ctx.inject(['systemPrompt'], (c) => {
        c.systemPrompt.section({
          name: 'dsh-carddeck:usage',
          order: USAGE_ORDER,
          interpolate: false,
          text: USAGE,
        })
      })
      installs.set(agent, fiber)
    } catch (error) {
      ctx.logger?.warn?.(`dsh-carddeck: 注入使用说明失败：${String(error)}`)
    }
  }
  const remove = (agent) => {
    const fiber = installs.get(agent)
    if (fiber === undefined) return
    installs.delete(agent)
    fiber.dispose?.()?.catch?.((error) => ctx.logger?.warn?.(`dsh-carddeck: 卸载说明失败：${String(error)}`))
  }

  ctx.effect(() => {
    for (const agent of ctx.agents.list()) install(agent)
    return () => {
      for (const fiber of installs.values()) fiber.dispose?.()?.catch?.(() => {})
      installs.clear()
    }
  })
  ctx.on('agent/created', ({ agent }) => { install(agent) })
  ctx.on('agent/disposed', ({ agent }) => { remove(agent) })
}

