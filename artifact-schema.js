// dsh-carddeck — shared schema / limits / validation.
//
// Pure ESM, zero dependencies, runnable in Node and the browser.
// validateCardFence() is the single validation entry for the ```card fence
// protocol: it validates the JSON object found inside a card fence (or the
// bare array-of-blocks shorthand) and never mutates its input. When a
// truncation rule applies (table rows, chart points) it returns a normalized
// `value.blocks` copy the renderer uses instead of the raw payload.
//
// The old tool-call protocol (action / artifactId / baseRevision) is gone;
// nothing in this file requires it. client.js carries a guarded inline copy
// of the limits + gate because the browser bundle cannot import this module;
// test/fence-parse.test.js compares both LIMITS tables so they cannot drift.

export const LIMITS = {
  maxBlocks: 120,
  maxDepth: 4,
  maxBytes: 48 * 1024,
  maxText: 6000,
  maxTableRows: 200,
  maxChartPoints: 60,
  maxChartSeries: 4,
  maxCards: 40,
  maxField: 12000,
  maxMindmapNodes: 48,
  maxMindmapLabel: 100,
  maxMindmapNote: 200,
  maxChecklistGroups: 12,
  maxChecklistItems: 80,
  maxChecklistItemText: 300,
  maxOptions: 8,
  maxOptionText: 500,
  maxOptionList: 6,
  maxImages: 6,
  maxSvgElements: 80,
  maxSvgText: 200,
  // Soft streaming budget taught in the USAGE guide: over it the fence still
  // renders, but long single fences risk truncation mid-stream. Warn, never
  // reject — the hard caps above are the enforceable ceiling.
  fenceSoftChars: 3800,
  fenceSoftBlocks: 8,
}

export const BLOCKS = ['heading', 'text', 'list', 'callout', 'code', 'stat', 'table', 'chart', 'flashcards', 'mindmap', 'checklist', 'options', 'image', 'svg', 'divider']

const KINDS = ['document', 'flashcards', 'dashboard']
const CALLOUT_TONES = ['info', 'success', 'warning', 'danger']
const CHART_KINDS = ['bar', 'line']
// Semantic color names shared by mindmap nodes, svg primitives and the
// {{color:name|...}} inline token. Raw #hex is accepted for svg fills only.
export const SEMANTIC_COLORS = ['blue', 'cyan', 'green', 'orange', 'purple', 'pink', 'gray']
const TEXT_COLORS = [...SEMANTIC_COLORS, 'success', 'warning', 'danger']
const SVG_KINDS = ['rect', 'circle', 'line', 'text']
// Attribute keys allowed per svg primitive. Anything else — on*, href,
// style, filters — is rejected instead of ignored, so a model learns the
// boundary from the error instead of silently losing content.
const SVG_KEYS = {
  rect: ['x', 'y', 'width', 'height', 'rx', 'fill', 'stroke', 'label'],
  circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'label'],
  line: ['x1', 'y1', 'x2', 'y2', 'stroke'],
  text: ['x', 'y', 'text', 'fill'],
}
const SVG_COORD_LIMIT = 10000
// Standard CSS hex lengths only: #RGB and #RRGGBB. Anything else (#abcd,
// #abcde, 8-digit alpha) is rejected so both validators and the browser
// agree on what a color is.
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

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
    case 'mindmap':
      return validateMindmap(b, at)
    case 'checklist':
      return validateChecklist(b, at)
    case 'options':
      return validateOptions(b, at)
    case 'image':
      return validateImage(b, at)
    case 'svg':
      return validateSvg(b, at)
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
  if (b.series.length > LIMITS.maxChartSeries) {
    return fail('ARTIFACT_BAD_CHART', `${at}.series has ${b.series.length}, limit ${LIMITS.maxChartSeries}`)
  }
  for (const [i, s] of b.series.entries()) {
    if (!s || !Array.isArray(s.values) || !s.values.every(v => typeof v === 'number' && Number.isFinite(v))) {
      return fail('ARTIFACT_BAD_CHART', `${at}.series[${i}].values must be an array of finite numbers`)
    }
    // Labels and values must describe the same points; sparse data would
    // need an explicit null/missing semantic, not a length mismatch.
    if (s.values.length !== b.labels.length) {
      return fail('ARTIFACT_BAD_CHART', `${at}.series[${i}].values has ${s.values.length} entries but labels has ${b.labels.length}; lengths must match`)
    }
  }
  const points = b.labels.length * b.series.length
  if (points > LIMITS.maxChartPoints) {
    // Caller truncates via normalizeBlock; here it is only a soft-fail signal.
    warnings.push(`${at}: ${points} data points exceed ${LIMITS.maxChartPoints}, truncated in the renderer`)
  }
  return { ok: true }
}

function validateMindmap(b, at) {
  if (b.direction !== undefined && !['horizontal', 'vertical'].includes(b.direction)) {
    return fail('ARTIFACT_BAD_PROP', `${at}.direction must be horizontal|vertical`)
  }
  if (!Array.isArray(b.nodes) || b.nodes.length === 0) {
    return fail('ARTIFACT_BAD_PROP', `${at}.nodes must be a non-empty array`)
  }
  if (b.nodes.length > LIMITS.maxMindmapNodes) {
    return fail('ARTIFACT_BAD_PROP', `${at}.nodes has ${b.nodes.length}, limit ${LIMITS.maxMindmapNodes}`)
  }
  const ids = new Set()
  const roots = []
  for (const [i, node] of b.nodes.entries()) {
    const nat = `${at}.nodes[${i}]`
    if (!node || typeof node !== 'object') return fail('ARTIFACT_BAD_PROP', `${nat} must be an object`)
    if (!isStr(node.id) || node.id.length === 0 || node.id.length > 48) {
      return fail('ARTIFACT_BAD_PROP', `${nat}.id must be a non-empty string <= 48 chars`)
    }
    if (ids.has(node.id)) return fail('ARTIFACT_BAD_PROP', `${nat}.id "${node.id}" is duplicated`)
    ids.add(node.id)
    if (!isStr(node.label) || node.label.length === 0 || node.label.length > LIMITS.maxMindmapLabel) {
      return fail('ARTIFACT_BAD_PROP', `${nat}.label must be a non-empty string <= ${LIMITS.maxMindmapLabel} chars`)
    }
    if (node.color !== undefined && !SEMANTIC_COLORS.includes(node.color)) {
      return fail('ARTIFACT_BAD_PROP', `${nat}.color must be one of ${SEMANTIC_COLORS.join('|')}`)
    }
    if (fieldTooLong(node.note, LIMITS.maxMindmapNote)) {
      return fail('ARTIFACT_TOO_LARGE', `${nat}.note exceeds ${LIMITS.maxMindmapNote} chars`)
    }
    if (node.parent === null || node.parent === undefined) roots.push(node.id)
    else if (node.parent === node.id) return fail('ARTIFACT_BAD_PROP', `${nat} cannot parent itself`)
    else if (!isStr(node.parent)) return fail('ARTIFACT_BAD_PROP', `${nat}.parent must be null or a node id`)
  }
  if (roots.length !== 1) {
    return fail('ARTIFACT_BAD_PROP', `${at} must have exactly one root (parent: null), got ${roots.length}`)
  }
  // Parents must exist and every node must be reachable from the root;
  // together these also exclude cycles and orphan subtrees.
  const byParent = new Map()
  for (const node of b.nodes) {
    if (node.parent === null || node.parent === undefined) continue
    if (!ids.has(node.parent)) return fail('ARTIFACT_BAD_PROP', `${at}: parent "${node.parent}" does not exist`)
    if (!byParent.has(node.parent)) byParent.set(node.parent, [])
    byParent.get(node.parent).push(node.id)
  }
  const seen = new Set()
  const stack = [roots[0]]
  while (stack.length) {
    const id = stack.pop()
    if (seen.has(id)) continue // defensive; a true cycle is already excluded
    seen.add(id)
    for (const child of byParent.get(id) ?? []) stack.push(child)
  }
  if (seen.size !== b.nodes.length) {
    return fail('ARTIFACT_BAD_PROP', `${at}: ${b.nodes.length - seen.size} node(s) are unreachable from the root (cycle or orphan)`)
  }
  return { ok: true }
}

function validateChecklist(b, at) {
  if (!Array.isArray(b.groups) || b.groups.length === 0) {
    return fail('ARTIFACT_BAD_PROP', `${at}.groups must be a non-empty array`)
  }
  if (b.groups.length > LIMITS.maxChecklistGroups) {
    return fail('ARTIFACT_BAD_PROP', `${at}.groups has ${b.groups.length}, limit ${LIMITS.maxChecklistGroups}`)
  }
  const groupIds = new Set()
  const itemIds = new Set()
  let total = 0
  for (const [gi, group] of b.groups.entries()) {
    const gat = `${at}.groups[${gi}]`
    if (!group || typeof group !== 'object') return fail('ARTIFACT_BAD_PROP', `${gat} must be an object`)
    if (!isStr(group.id) || group.id.length === 0) return fail('ARTIFACT_BAD_PROP', `${gat}.id is required`)
    if (groupIds.has(group.id)) return fail('ARTIFACT_BAD_PROP', `${gat}.id "${group.id}" is duplicated`)
    groupIds.add(group.id)
    if (!isStr(group.title) || group.title.length === 0) return fail('ARTIFACT_BAD_PROP', `${gat}.title is required`)
    if (!Array.isArray(group.items) || group.items.length === 0) {
      return fail('ARTIFACT_BAD_PROP', `${gat}.items must be a non-empty array`)
    }
    for (const [ii, item] of group.items.entries()) {
      const iat = `${gat}.items[${ii}]`
      if (!item || typeof item !== 'object') return fail('ARTIFACT_BAD_PROP', `${iat} must be an object`)
      if (!isStr(item.id) || item.id.length === 0) return fail('ARTIFACT_BAD_PROP', `${iat}.id is required`)
      if (itemIds.has(item.id)) return fail('ARTIFACT_BAD_PROP', `${iat}.id "${item.id}" is duplicated across groups`)
      itemIds.add(item.id)
      if (!isStr(item.text) || item.text.length === 0 || item.text.length > LIMITS.maxChecklistItemText) {
        return fail('ARTIFACT_BAD_PROP', `${iat}.text must be a non-empty string <= ${LIMITS.maxChecklistItemText} chars`)
      }
      if (item.required !== undefined && typeof item.required !== 'boolean') {
        return fail('ARTIFACT_BAD_PROP', `${iat}.required must be a boolean`)
      }
      // `checked` would pretend the model already did the work; the only
      // accepted seed is the explicitly advisory initialChecked.
      if (Object.hasOwn(item, 'checked')) {
        return fail('ARTIFACT_BAD_PROP', `${iat}.checked is not accepted; use initialChecked for a suggested state`)
      }
      if (item.initialChecked !== undefined && typeof item.initialChecked !== 'boolean') {
        return fail('ARTIFACT_BAD_PROP', `${iat}.initialChecked must be a boolean`)
      }
      total += 1
    }
  }
  if (total > LIMITS.maxChecklistItems) {
    return fail('ARTIFACT_BAD_PROP', `${at} has ${total} items, limit ${LIMITS.maxChecklistItems}`)
  }
  return { ok: true }
}

function validateOptions(b, at) {
  if (b.mode !== undefined && !['single', 'multiple'].includes(b.mode)) {
    return fail('ARTIFACT_BAD_PROP', `${at}.mode must be single|multiple`)
  }
  if (!Array.isArray(b.options) || b.options.length < 2 || b.options.length > LIMITS.maxOptions) {
    return fail('ARTIFACT_BAD_PROP', `${at}.options must have 2..${LIMITS.maxOptions} entries`)
  }
  const ids = new Set()
  for (const [i, opt] of b.options.entries()) {
    const oat = `${at}.options[${i}]`
    if (!opt || typeof opt !== 'object') return fail('ARTIFACT_BAD_PROP', `${oat} must be an object`)
    if (!isStr(opt.id) || opt.id.length === 0) return fail('ARTIFACT_BAD_PROP', `${oat}.id is required`)
    if (ids.has(opt.id)) return fail('ARTIFACT_BAD_PROP', `${oat}.id "${opt.id}" is duplicated`)
    ids.add(opt.id)
    if (!isStr(opt.title) || opt.title.length === 0) return fail('ARTIFACT_BAD_PROP', `${oat}.title is required`)
    if (fieldTooLong(opt.description, LIMITS.maxOptionText)) {
      return fail('ARTIFACT_TOO_LARGE', `${oat}.description exceeds ${LIMITS.maxOptionText} chars`)
    }
    for (const key of ['pros', 'cons']) {
      if (opt[key] === undefined) continue
      if (!Array.isArray(opt[key]) || opt[key].length > LIMITS.maxOptionList || !opt[key].every(x => isStr(x) && x.length <= 200)) {
        return fail('ARTIFACT_BAD_PROP', `${oat}.${key} must be an array of <= ${LIMITS.maxOptionList} strings <= 200 chars`)
      }
    }
    if (opt.recommended !== undefined && typeof opt.recommended !== 'boolean') {
      return fail('ARTIFACT_BAD_PROP', `${oat}.recommended must be a boolean`)
    }
    if (Object.hasOwn(opt, 'selected')) {
      return fail('ARTIFACT_BAD_PROP', `${oat}.selected is not accepted; selection is the user's local state`)
    }
  }
  if (fieldTooLong(b.confirmLabel, 40)) {
    return fail('ARTIFACT_TOO_LARGE', `${at}.confirmLabel exceeds 40 chars`)
  }
  return { ok: true }
}

function validateImage(b, at) {
  if (b.layout !== undefined && !['grid', 'row'].includes(b.layout)) {
    return fail('ARTIFACT_BAD_PROP', `${at}.layout must be grid|row`)
  }
  if (!Array.isArray(b.images) || b.images.length === 0 || b.images.length > LIMITS.maxImages) {
    return fail('ARTIFACT_BAD_PROP', `${at}.images must have 1..${LIMITS.maxImages} entries`)
  }
  for (const [i, img] of b.images.entries()) {
    const iat = `${at}.images[${i}]`
    if (!img || typeof img !== 'object') return fail('ARTIFACT_BAD_PROP', `${iat} must be an object`)
    const badUrl = checkImageUrl(img.url)
    if (badUrl) return fail('ARTIFACT_BAD_PROP', `${iat}.url ${badUrl}`)
    if (!isStr(img.alt) || img.alt.length === 0) {
      return fail('ARTIFACT_BAD_PROP', `${iat}.alt is required (accessibility)`)
    }
    if (img.pageUrl !== undefined) {
      const badPage = checkImageUrl(img.pageUrl)
      if (badPage) return fail('ARTIFACT_BAD_PROP', `${iat}.pageUrl ${badPage}`)
    }
    for (const key of ['caption', 'attribution', 'license']) {
      if (fieldTooLong(img[key], 200)) return fail('ARTIFACT_TOO_LARGE', `${iat}.${key} exceeds 200 chars`)
    }
  }
  return { ok: true }
}

function checkImageUrl(value) {
  if (!isStr(value) || value.length === 0) return 'must be a non-empty string'
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    return 'is not a valid URL'
  }
  if (parsed.protocol !== 'https:') return `must use https:, got "${parsed.protocol}"`
  return null
}

function validateSvg(b, at) {
  if (!Array.isArray(b.viewBox) || b.viewBox.length !== 4 || !b.viewBox.every(v => typeof v === 'number' && Number.isFinite(v))) {
    return fail('ARTIFACT_BAD_PROP', `${at}.viewBox must be [x, y, width, height] of finite numbers`)
  }
  if (b.viewBox[2] <= 0 || b.viewBox[3] <= 0 || b.viewBox[2] > 4000 || b.viewBox[3] > 4000) {
    return fail('ARTIFACT_BAD_PROP', `${at}.viewBox width/height must be within 1..4000`)
  }
  if (!Array.isArray(b.elements) || b.elements.length === 0) {
    return fail('ARTIFACT_BAD_PROP', `${at}.elements must be a non-empty array`)
  }
  if (b.elements.length > LIMITS.maxSvgElements) {
    return fail('ARTIFACT_BAD_PROP', `${at}.elements has ${b.elements.length}, limit ${LIMITS.maxSvgElements}`)
  }
  for (const [i, el] of b.elements.entries()) {
    const eat = `${at}.elements[${i}]`
    if (!el || typeof el !== 'object') return fail('ARTIFACT_BAD_PROP', `${eat} must be an object`)
    if (!SVG_KINDS.includes(el.type)) {
      return fail('ARTIFACT_BAD_PROP', `${eat}.type must be one of ${SVG_KINDS.join('|')}`)
    }
    const allowed = SVG_KEYS[el.type]
    for (const key of Object.keys(el)) {
      if (key === 'type') continue // validated above
      if (!allowed.includes(key)) {
        return fail('ARTIFACT_BAD_PROP', `${eat}.${key} is not allowed on ${el.type} (allowed: ${allowed.join(', ')})`)
      }
    }
    for (const key of allowed) {
      const v = el[key]
      if (v === undefined) continue
      if (key === 'label' || key === 'text') {
        if (!isStr(v) || (key === 'text' && v.length === 0)) return fail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a string`)
        if (v.length > LIMITS.maxSvgText) return fail('ARTIFACT_TOO_LARGE', `${eat}.${key} exceeds ${LIMITS.maxSvgText} chars`)
        continue
      }
      if (key === 'fill' || key === 'stroke') {
        if (!SEMANTIC_COLORS.includes(v) && !HEX_COLOR.test(v)) {
          return fail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a semantic color (${SEMANTIC_COLORS.join('|')}) or #hex`)
        }
        continue
      }
      if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > SVG_COORD_LIMIT) {
        return fail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a finite number within ±${SVG_COORD_LIMIT}`)
      }
    }
    // Geometry must be real: non-positive (zero or negative) extents have no
    // SVG meaning and would render unpredictably.
    if (el.type === 'rect') {
      if ((el.width !== undefined && !(el.width > 0)) || (el.height !== undefined && !(el.height > 0))) {
        return fail('ARTIFACT_BAD_PROP', `${eat} width/height must be > 0`)
      }
      if (el.rx !== undefined && el.rx < 0) return fail('ARTIFACT_BAD_PROP', `${eat}.rx must be >= 0`)
    }
    if (el.type === 'circle' && el.r !== undefined && !(el.r > 0)) {
      return fail('ARTIFACT_BAD_PROP', `${eat}.r must be > 0`)
    }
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
    // One rule for both validators and the renderer: per-series length is
    // floor(maxChartPoints / series.length); labels and every values array
    // are sliced to it so they always stay consistent.
    const perSeries = Math.max(1, Math.floor(LIMITS.maxChartPoints / Math.max(1, b.series.length)))
    const over = b.labels.length > perSeries
      || b.series.some(s => Array.isArray(s.values) && s.values.length > perSeries)
    if (over) {
      return {
        ...b,
        labels: b.labels.slice(0, perSeries),
        series: b.series.map(s => ({ ...s, values: Array.isArray(s.values) ? s.values.slice(0, perSeries) : s.values })),
      }
    }
  }
  return b
}

// The card fence protocol: the JSON object inside a ```card fence. `blocks`
// is the only required field; `kind` and `title` default leniently because
// the fence renderer and the USAGE guide already allow omitting them. The
// result is `{ ok: true, value, warnings }` with a normalized value, or
// `{ ok: false, code, message, warnings }` where `message` carries the
// locatable field path (the project's existing error convention).
export function validateCardFence(input) {
  const warnings = []
  // Tolerate the bare-array shorthand the renderer already accepts.
  const src = Array.isArray(input) ? { blocks: input } : input
  if (!src || typeof src !== 'object' || Array.isArray(src)) {
    return fail('ARTIFACT_BAD_PROP', 'card fence content must be a JSON object or an array of blocks')
  }
  // Top-level surface is exactly three fields; anything else is a model typo
  // or stale protocol residue and fails with the name in the message.
  // (Unknown BLOCK types degrade — that compatibility lives per block.)
  for (const key of Object.keys(src)) {
    if (key !== 'kind' && key !== 'title' && key !== 'blocks') {
      return fail('ARTIFACT_BAD_PROP', `unknown top-level field "${key}" (allowed: kind, title, blocks)`)
    }
  }

  let kind = 'document'
  if (src.kind !== undefined) {
    if (!KINDS.includes(src.kind)) {
      return fail('ARTIFACT_BAD_PROP', `kind must be one of ${KINDS.join('|')}`, `got ${JSON.stringify(src.kind)}`)
    }
    kind = src.kind
  }
  let title = ''
  if (src.title !== undefined) {
    if (!isStr(src.title)) return fail('ARTIFACT_BAD_PROP', 'title must be a string')
    if (src.title.length > LIMITS.maxField) return fail('ARTIFACT_TOO_LARGE', `title exceeds ${LIMITS.maxField} chars`)
    title = src.title
  }
  if (!Array.isArray(src.blocks)) {
    return fail('ARTIFACT_BAD_PROP', 'blocks must be an array')
  }

  // Hard gates first, cheap before deep. The 48 KB budget covers the WHOLE
  // normalized card (kind + title + blocks), matching the README promise —
  // title alone can add up to maxField chars on top of the blocks.
  const bytes = utf8Length(JSON.stringify({ kind, title, blocks: src.blocks }))
  if (bytes > LIMITS.maxBytes) {
    return fail('ARTIFACT_TOO_LARGE', `card is ${bytes} bytes, limit ${LIMITS.maxBytes}`, 'split the content into multiple card fences')
  }
  if (src.blocks.length > LIMITS.maxBlocks) {
    return fail('ARTIFACT_TOO_MANY_BLOCKS', `blocks=${src.blocks.length} exceeds ${LIMITS.maxBlocks}`)
  }
  const depth = blocksDepth(src.blocks)
  if (depth > LIMITS.maxDepth) {
    return fail('ARTIFACT_BAD_PROP', `nesting depth ${depth} exceeds ${LIMITS.maxDepth}`)
  }

  // Per-block validation (unknown types degrade with a warning, everything
  // else fails closed), then apply truncation normalizations.
  for (let i = 0; i < src.blocks.length; i++) {
    const res = validateBlock(src.blocks[i], i, warnings)
    if (!res.ok) return res
  }
  const blocks = src.blocks.map((b, i) => normalizeBlock(b, warnings, i))

  // Soft streaming budget from the USAGE guide: warn, never reject.
  const chars = JSON.stringify({ kind, title, blocks }).length
  if (chars > LIMITS.fenceSoftChars) {
    warnings.push(`fence body is ${chars} chars, over the ${LIMITS.fenceSoftChars}-char streaming budget; consider splitting into multiple fences`)
  }
  if (blocks.length > LIMITS.fenceSoftBlocks) {
    warnings.push(`fence has ${blocks.length} blocks, over the ${LIMITS.fenceSoftBlocks}-block guidance; a shorter fence streams more reliably`)
  }

  return { ok: true, value: { kind, title, blocks }, warnings }
}
