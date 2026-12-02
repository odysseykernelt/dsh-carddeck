// dsh-artifact — host half.
//
// One tool, `artifact`. The FULL block payload lives in `tool/call.arguments`,
// which the session log persists verbatim — replay, fork and reload all keep
// the card without any state in this plugin. The tool result is only a
// human-readable one-liner for the model.
//
// The v1 protocol and limits are documented in README.md and implemented in
// artifact-schema.js.

import { defineTool } from '@deepseek-ai/dsh-tools'
import { LIMITS, BLOCKS, validateArtifact } from './artifact-schema.js'

export const name = 'dsh-artifact'
export const inject = ['tools']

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
}
