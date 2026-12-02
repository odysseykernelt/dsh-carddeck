// dsh-artifact — host half.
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

export const name = 'dsh-artifact'
export const inject = ['tools', 'agents', 'systemPrompt']

const USAGE_ORDER = 820

const USAGE = `# 回复里的卡片（dsh-artifact）

你有一个工具 \`artifact\`，把一份可交互的卡片插进回复里——文档、对照表、图表或闪卡。卡片渲染在工具调用的位置，所以一回合可以写成「正文 → 卡片 → 正文」；同一张卡只出现一次。

什么时候用：
- 内容以后还要翻（报告、方案、对照表、步骤）→ kind=document
- 需要复习（术语、考点、要点）→ kind=flashcards
- 指标加图一起看（对比、趋势）→ kind=dashboard

怎么用：
- 先写一两句正文，再调用；卡片之后继续把话说完——别只丢一张卡。
- 第一次用 action=render；改同一张卡用 action=update + 同一个 artifactId + 完整的新 blocks，别只发改动部分。
- 正文只写判断和收尾，不重复卡片里的细节。
- 超限会被拒绝并返回错误码：${LIMITS.maxBlocks} 块 / ${Math.round(LIMITS.maxBytes / 1024)}KB / 单文本 ${LIMITS.maxText} 字 / 表格 ${LIMITS.maxTableRows} 行 / 图表 ${LIMITS.maxChartPoints} 点 / 闪卡 ${LIMITS.maxCards} 张；拆成两张比硬塞好。
- 不认识的 block 会降级成占位文字，不会报错；拿不准就用 text。

别用它的场景：
- 一段话能说完的判断，不包成卡片。
- 不当文件存储或长期数据库——它属于这一轮回复。

【artifact 卡片·完】（说明 2026-12-02 版）`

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
      `charts <=${LIMITS.maxChartPoints} data points, <=${LIMITS.maxCards} flashcards.`,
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
          name: 'dsh-artifact:usage',
          order: USAGE_ORDER,
          interpolate: false,
          text: USAGE,
        })
      })
      installs.set(agent, fiber)
    } catch (error) {
      ctx.logger?.warn?.(`dsh-artifact: 注入使用说明失败：${String(error)}`)
    }
  }
  const remove = (agent) => {
    const fiber = installs.get(agent)
    if (fiber === undefined) return
    installs.delete(agent)
    fiber.dispose?.()?.catch?.((error) => ctx.logger?.warn?.(`dsh-artifact: 卸载说明失败：${String(error)}`))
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

