// dsh-carddeck — shared schema / limits / validation.
//
// Pure ESM, zero dependencies, runnable in Node and the browser.
// validateArtifact() is a pure function: it never mutates `args`; when a
// truncation rule applies (table rows, chart points) it returns a normalized
// `blocks` copy the host uses instead of the raw payload.

export const LIMITS = {
  maxBlocks: 120,
  maxDepth: 4,
  maxBytes: 48 * 1024,
  maxText: 6000,
  maxTableRows: 200,
  maxChartPoints: 60,
  maxCards: 40,
  maxField: 12000,
}

export const BLOCKS = ['heading', 'text', 'list', 'callout', 'code', 'stat', 'table', 'chart', 'flashcards', 'divider']

const ACTIONS = ['render', 'update']
const KINDS = ['document', 'flashcards', 'dashboard']
const CALLOUT_TONES = ['info', 'success', 'warning', 'danger']
const CHART_KINDS = ['bar', 'line']

function fail(code, message, hint) {
  // Every field must be lossless JSON: an `undefined` value would make the
  // tool output non-serializable ("value is not lossless JSON"), which reads
  // as "the card tool is broken" instead of a retryable validation error.
  const out = { ok: false, code, message, warnings: [] }
  if (hint !== undefined) out.hint = hint
  return out
}

function utf8Length(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length
  return unescape(encodeURIComponent(text)).length
}

function isStr(v) {
  return typeof v === 'string'
}

function fieldTooLong(value, limit) {
  return isStr(value) && value.length > limit
}

// Depth counts nested `children` arrays (v1 ships no children-bearing blocks;
// the walker exists so a future grid/row layer fails closed at the same gate).
function blocksDepth(blocks, level = 1) {
  let max = level
  for (const b of blocks) {
    if (b && Array.isArray(b.children) && b.children.length > 0) {
      max = Math.max(max, blocksDepth(b.children, level + 1))
    }
  }
  return max
}

function validateBlock(raw, index, warnings) {
  const b = raw && typeof raw === 'object' ? raw : null
  if (!b) return fail('ARTIFACT_BAD_PROP', `blocks[${index}] must be an object`)
  const at = `blocks[${index}]`

  // Unknown type degrades to a placeholder client-side; warn, do not fail.
  if (!BLOCKS.includes(b.type)) {
    warnings.push(`${at}: unknown type "${String(b.type)}", rendered as placeholder`)
    return { ok: true }
  }

  switch (b.type) {
    case 'heading': {
      if (!isStr(b.text) || !b.text) return fail('ARTIFACT_BAD_PROP', `${at}.text is required`)
      if (fieldTooLong(b.text, LIMITS.maxField)) return fail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${LIMITS.maxField} chars`)
      if (b.level !== undefined && (!Number.isInteger(b.level) || b.level < 1 || b.level > 6)) {
        return fail('ARTIFACT_BAD_PROP', `${at}.level must be an integer 1..6`)
      }
      return { ok: true }
    }
    case 'text': {
      if (!isStr(b.text)) return fail('ARTIFACT_BAD_PROP', `${at}.text is required`)
      if (b.text.length > LIMITS.maxText) return fail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${LIMITS.maxText} chars`)
      return { ok: true }
    }
    case 'list': {
      if (!Array.isArray(b.items) || !b.items.every(isStr)) return fail('ARTIFACT_BAD_PROP', `${at}.items must be an array of strings`)
      return { ok: true }
    }
    case 'callout': {
      if (b.tone !== undefined && !CALLOUT_TONES.includes(b.tone)) {
        return fail('ARTIFACT_BAD_PROP', `${at}.tone must be one of ${CALLOUT_TONES.join('|')}`)
      }
      if (!isStr(b.text) || !b.text) return fail('ARTIFACT_BAD_PROP', `${at}.text is required`)
      if (b.text.length > LIMITS.maxText) return fail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${LIMITS.maxText} chars`)
      return { ok: true }
    }
    case 'code': {
      if (!isStr(b.code) || !b.code) return fail('ARTIFACT_BAD_PROP', `${at}.code is required`)
      if (b.code.length > LIMITS.maxField) return fail('ARTIFACT_TOO_LARGE', `${at}.code exceeds ${LIMITS.maxField} chars`)
      return { ok: true }
    }
    case 'stat': {
      if (!Array.isArray(b.items) || b.items.length === 0) return fail('ARTIFACT_BAD_PROP', `${at}.items must be a non-empty array`)
      for (const [i, item] of b.items.entries()) {
        if (!item || !isStr(item.label) || !isStr(item.value)) {
          return fail('ARTIFACT_BAD_PROP', `${at}.items[${i}] needs string label and value`)
        }
      }
      return { ok: true }
    }
    case 'table': {
      if (!Array.isArray(b.columns) || b.columns.length === 0 || !b.columns.every(isStr)) {
        return fail('ARTIFACT_BAD_PROP', `${at}.columns must be a non-empty array of strings`)
      }
      if (b.rows !== undefined && (!Array.isArray(b.rows) || !b.rows.every(r => Array.isArray(r)))) {
        return fail('ARTIFACT_BAD_PROP', `${at}.rows must be an array of arrays`)
      }
      return { ok: true }
    }
    case 'chart': {
      return validateChart(b, at, warnings)
    }
    case 'flashcards': {
      if (!Array.isArray(b.cards)) return fail('ARTIFACT_BAD_PROP', `${at}.cards must be an array`)
      if (b.cards.length > LIMITS.maxCards) {
        return fail('ARTIFACT_TOO_MANY_CARDS', `${at}.cards has ${b.cards.length}, limit ${LIMITS.maxCards}`, 'split into multiple flashcards blocks')
      }
      for (const [i, card] of b.cards.entries()) {
        if (!card || !isStr(card.question) || !isStr(card.answer)) {
          return fail('ARTIFACT_BAD_PROP', `${at}.cards[${i}] needs string question and answer`)
        }
      }
      return { ok: true }
    }
    case 'divider':
      return { ok: true }
    default:
      return { ok: true }
  }
}

function validateChart(b, at, warnings) {
  if (b.kind !== undefined && !CHART_KINDS.includes(b.kind)) {
    return fail('ARTIFACT_BAD_CHART', `${at}.kind must be one of ${CHART_KINDS.join('|')}`)
  }
  if (!Array.isArray(b.labels) || b.labels.length === 0) return fail('ARTIFACT_BAD_CHART', `${at}.labels must be a non-empty array`)
  if (!Array.isArray(b.series) || b.series.length === 0) return fail('ARTIFACT_BAD_CHART', `${at}.series must be a non-empty array`)
  for (const [i, s] of b.series.entries()) {
    if (!s || !Array.isArray(s.values) || !s.values.every(v => typeof v === 'number' && Number.isFinite(v))) {
      return fail('ARTIFACT_BAD_CHART', `${at}.series[${i}].values must be an array of finite numbers`)
    }
  }
  const points = b.labels.length * b.series.length
  if (points > LIMITS.maxChartPoints) {
    // Caller truncates via normalizeBlock; here it is only a soft-fail signal.
    warnings.push(`${at}: ${points} data points exceed ${LIMITS.maxChartPoints}, truncated in the renderer`)
  }
  return { ok: true }
}

// Returns a copy of the block with truncation rules applied (table rows,
// chart points). Only called after the block validated as ok.
function normalizeBlock(b, warnings, index) {
  if (!b || typeof b !== 'object') return b
  if (b.type === 'table' && Array.isArray(b.rows) && b.rows.length > LIMITS.maxTableRows) {
    warnings.push(`blocks[${index}].rows truncated from ${b.rows.length} to ${LIMITS.maxTableRows} in the renderer`)
    return { ...b, rows: b.rows.slice(0, LIMITS.maxTableRows) }
  }
  if (b.type === 'chart' && Array.isArray(b.labels) && Array.isArray(b.series)) {
    const perSeries = Math.max(1, Math.floor(LIMITS.maxChartPoints / b.series.length))
    if (b.labels.length > perSeries) {
      return {
        ...b,
        labels: b.labels.slice(0, perSeries),
        series: b.series.map(s => ({ ...s, values: s.values.slice(0, perSeries) })),
      }
    }
  }
  return b
}

export function validateArtifact(args) {
  const warnings = []
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return fail('ARTIFACT_BAD_PROP', 'artifact arguments must be an object')
  }

  // 1. action / kind whitelist
  if (!ACTIONS.includes(args.action)) {
    return fail('ARTIFACT_BAD_PROP', `action must be one of ${ACTIONS.join('|')}`, `got ${JSON.stringify(args.action)}`)
  }
  if (!KINDS.includes(args.kind)) {
    return fail('ARTIFACT_BAD_PROP', `kind must be one of ${KINDS.join('|')}`, `got ${JSON.stringify(args.kind)}`)
  }
  if (args.action === 'update' && !isStr(args.artifactId)) {
    return fail('ARTIFACT_BAD_PROP', 'artifactId is required for action=update')
  }
  if (!isStr(args.title) || args.title.length === 0) {
    return fail('ARTIFACT_BAD_PROP', 'title is required')
  }
  if (args.title.length > LIMITS.maxField) {
    return fail('ARTIFACT_TOO_LARGE', `title exceeds ${LIMITS.maxField} chars`)
  }
  if (args.v !== undefined && args.v !== 1) {
    // Client degrades the whole card; host accepts and notes it.
    warnings.push(`unknown artifact version v=${String(args.v)}, client will degrade`)
  }
  if (!Array.isArray(args.blocks)) {
    return fail('ARTIFACT_BAD_PROP', 'blocks must be an array')
  }

  // 2. serialized size (UTF-8, after JSON.stringify)
  const bytes = utf8Length(JSON.stringify(args))
  if (bytes > LIMITS.maxBytes) {
    return fail('ARTIFACT_TOO_LARGE', `artifact is ${bytes} bytes, limit ${LIMITS.maxBytes}`, 'split the content into multiple artifact calls')
  }

  // 3. block count and nesting depth
  if (args.blocks.length > LIMITS.maxBlocks) {
    return fail('ARTIFACT_TOO_MANY_BLOCKS', `blocks=${args.blocks.length} exceeds ${LIMITS.maxBlocks}`)
  }
  const depth = blocksDepth(args.blocks)
  if (depth > LIMITS.maxDepth) {
    return fail('ARTIFACT_BAD_PROP', `nesting depth ${depth} exceeds ${LIMITS.maxDepth}`)
  }

  // 4. per-block props, then normalize truncations
  for (let i = 0; i < args.blocks.length; i++) {
    const res = validateBlock(args.blocks[i], i, warnings)
    if (!res.ok) return res
  }
  const blocks = args.blocks.map((b, i) => normalizeBlock(b, warnings, i))

  return { ok: true, blocks, warnings }
}
