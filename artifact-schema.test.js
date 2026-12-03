// node:test, zero dependencies:  node --test artifact-schema.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateArtifact, LIMITS } from './artifact-schema.js'

function base(over = {}) {
  return { action: 'render', kind: 'document', title: 'demo', blocks: [], ...over }
}

test('valid package passes', () => {
  const res = validateArtifact(base({
    blocks: [
      { type: 'heading', level: 1, text: '标题' },
      { type: 'text', text: '支持 **粗体** 和 `代码`' },
      { type: 'callout', tone: 'warning', title: '注意', text: '正文' },
      { type: 'divider' },
    ],
  }))
  assert.equal(res.ok, true)
  assert.equal(res.blocks.length, 4)
  assert.deepEqual(res.warnings, [])
})

test('oversized payload rejected with ARTIFACT_TOO_LARGE', () => {
  const res = validateArtifact(base({ blocks: [{ type: 'text', text: 'x'.repeat(LIMITS.maxText + 1) }] }))
  assert.equal(res.ok, false)
  assert.equal(res.code, 'ARTIFACT_TOO_LARGE')

  // whole-package 48KB gate: many code blocks totaling > 48KB
  const big = base({ blocks: Array.from({ length: 9 }, () => ({ type: 'code', code: 'y'.repeat(6000) })) })
  const res2 = validateArtifact(big)
  assert.equal(res2.ok, false)
  assert.equal(res2.code, 'ARTIFACT_TOO_LARGE')
  assert.match(res2.hint, /multiple artifact/)
})

test('too many blocks and too deep nesting rejected', () => {
  const many = base({ blocks: Array.from({ length: LIMITS.maxBlocks + 1 }, () => ({ type: 'divider' })) })
  const res = validateArtifact(many)
  assert.equal(res.ok, false)
  assert.equal(res.code, 'ARTIFACT_TOO_MANY_BLOCKS')

  const nest = (n) => n === 0 ? { type: 'text', text: 'leaf' } : { type: 'text', text: 'x', children: [nest(n - 1)] }
  const res2 = validateArtifact(base({ blocks: [nest(LIMITS.maxDepth)] }))
  assert.equal(res2.ok, false)
  assert.equal(res2.code, 'ARTIFACT_BAD_PROP')
  assert.match(res2.message, /depth/)
})

test('unknown block type degrades with warning, does not fail', () => {
  const res = validateArtifact(base({ blocks: [{ type: 'mystery', foo: 1 }, { type: 'text', text: 'ok' }] }))
  assert.equal(res.ok, true)
  assert.equal(res.warnings.length, 1)
  assert.match(res.warnings[0], /unknown type "mystery"/)
})

test('bad props rejected (chart values / callout tone / flashcards fields)', () => {
  const badChart = validateArtifact(base({ blocks: [{ type: 'chart', kind: 'bar', labels: ['a'], series: [{ name: 's', values: [1, NaN] }] }] }))
  assert.equal(badChart.ok, false)
  assert.equal(badChart.code, 'ARTIFACT_BAD_CHART')

  const badTone = validateArtifact(base({ blocks: [{ type: 'callout', tone: 'purple', text: 'x' }] }))
  assert.equal(badTone.ok, false)
  assert.equal(badTone.code, 'ARTIFACT_BAD_PROP')

  const badCard = validateArtifact(base({ kind: 'flashcards', blocks: [{ type: 'flashcards', cards: [{ question: 'q' }] }] }))
  assert.equal(badCard.ok, false)
  assert.equal(badCard.code, 'ARTIFACT_BAD_PROP')
})

test('boundary values: table rows truncate, chart points truncate, 41 cards reject', () => {
  const rows = Array.from({ length: LIMITS.maxTableRows + 50 }, (_, i) => [`r${i}`, i])
  const res = validateArtifact(base({ blocks: [{ type: 'table', columns: ['a', 'b'], rows }] }))
  assert.equal(res.ok, true)
  assert.equal(res.blocks[0].rows.length, LIMITS.maxTableRows)
  assert.ok(res.warnings.some(w => /truncated/.test(w)))

  const labels = Array.from({ length: 40 }, (_, i) => `d${i}`)
  const series = [{ name: 'a', values: labels.map((_, i) => i) }, { name: 'b', values: labels.map((_, i) => i) }]
  const res2 = validateArtifact(base({ blocks: [{ type: 'chart', kind: 'line', labels, series }] }))
  assert.equal(res2.ok, true)
  const perSeries = Math.floor(LIMITS.maxChartPoints / series.length)
  assert.equal(res2.blocks[0].labels.length, perSeries)
  assert.equal(res2.blocks[0].series[0].values.length, perSeries)

  const cards = Array.from({ length: LIMITS.maxCards + 1 }, (_, i) => ({ question: `q${i}`, answer: `a${i}` }))
  const res3 = validateArtifact(base({ kind: 'flashcards', blocks: [{ type: 'flashcards', cards }] }))
  assert.equal(res3.ok, false)
  assert.equal(res3.code, 'ARTIFACT_TOO_MANY_CARDS')
})

test('action/kind/artifactId gates', () => {
  assert.equal(validateArtifact(base({ action: 'delete' })).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateArtifact(base({ kind: 'slides' })).code, 'ARTIFACT_BAD_PROP')
  const upd = validateArtifact(base({ action: 'update', artifactId: undefined }))
  assert.equal(upd.ok, false)
  assert.equal(validateArtifact(base({ action: 'update', artifactId: 'a_1' })).ok, true)
})

const MINDMAP_OK = {
  type: 'mindmap', title: '流程', direction: 'horizontal',
  nodes: [
    { id: 'root', label: '训练', parent: null, color: 'blue' },
    { id: 'fwd', label: '前向', parent: 'root', color: 'cyan' },
    { id: 'loss', label: '损失', parent: 'fwd', color: 'orange' },
  ],
}

test('mindmap: valid tree passes; duplicates/missing parent/multi-root/cycle/orphan reject', () => {
  assert.equal(validateArtifact(base({ blocks: [MINDMAP_OK] })).ok, true)
  assert.equal(validateArtifact(base({ blocks: [{ ...MINDMAP_OK, nodes: [MINDMAP_OK.nodes[0], { ...MINDMAP_OK.nodes[1], id: 'root' }] }] })).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateArtifact(base({ blocks: [{ ...MINDMAP_OK, nodes: [{ id: 'a', label: 'x', parent: 'ghost' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const twoRoots = { ...MINDMAP_OK, nodes: [MINDMAP_OK.nodes[0], { id: 'b', label: 'b', parent: null }] }
  assert.match(validateArtifact(base({ blocks: [twoRoots] })).message, /exactly one root/)
  const cycle = { ...MINDMAP_OK, nodes: [
    { id: 'root', label: 'r', parent: null },
    { id: 'a', label: 'a', parent: 'b' },
    { id: 'b', label: 'b', parent: 'a' },
  ] }
  assert.match(validateArtifact(base({ blocks: [cycle] })).message, /unreachable/)
  const self = { ...MINDMAP_OK, nodes: [{ id: 'a', label: 'a', parent: 'a' }] }
  assert.equal(validateArtifact(base({ blocks: [self] })).code, 'ARTIFACT_BAD_PROP')
  const badColor = { ...MINDMAP_OK, nodes: [{ id: 'a', label: 'a', parent: null, color: 'rainbow' }] }
  assert.equal(validateArtifact(base({ blocks: [badColor] })).code, 'ARTIFACT_BAD_PROP')
  const tooMany = { ...MINDMAP_OK, nodes: Array.from({ length: LIMITS.maxMindmapNodes + 1 }, (_, k) => ({ id: `n${k}`, label: 'n', parent: k === 0 ? null : `n${k - 1}` })) }
  assert.equal(validateArtifact(base({ blocks: [tooMany] })).code, 'ARTIFACT_BAD_PROP')
})

const CHECKLIST_OK = {
  type: 'checklist', title: '发布',
  groups: [
    { id: 'dev', title: '开发', items: [
      { id: 'tests', text: '完成测试', required: true },
      { id: 'docs', text: '更新文档', initialChecked: true },
    ] },
    { id: 'rel', title: '发布', items: [{ id: 'tag', text: '打标签' }] },
  ],
}

test('checklist: valid groups pass; dup ids / overrun / bad required / checked reject', () => {
  assert.equal(validateArtifact(base({ blocks: [CHECKLIST_OK] })).ok, true)
  const dupItem = JSON.parse(JSON.stringify(CHECKLIST_OK))
  dupItem.groups[1].items[0].id = 'tests'
  assert.match(validateArtifact(base({ blocks: [dupItem] })).message, /duplicated/)
  const overrun = { type: 'checklist', groups: [
    { id: 'g', title: 'g', items: Array.from({ length: LIMITS.maxChecklistItems + 1 }, (_, k) => ({ id: `i${k}`, text: 't' })) },
  ] }
  assert.equal(validateArtifact(base({ blocks: [overrun] })).code, 'ARTIFACT_BAD_PROP')
  const badRequired = JSON.parse(JSON.stringify(CHECKLIST_OK))
  badRequired.groups[0].items[0].required = 'yes'
  assert.equal(validateArtifact(base({ blocks: [badRequired] })).code, 'ARTIFACT_BAD_PROP')
  const prefilled = JSON.parse(JSON.stringify(CHECKLIST_OK))
  prefilled.groups[0].items[0].checked = true
  assert.match(validateArtifact(base({ blocks: [prefilled] })).message, /initialChecked/)
})

const OPTIONS_OK = {
  type: 'options', title: '部署', mode: 'single',
  options: [
    { id: 'local', title: '本地', pros: ['自主'], cons: ['算力'], recommended: true },
    { id: 'cloud', title: '云端', description: '远程算力' },
  ],
  confirmLabel: '确认',
}

test('options: single/multiple pass; bad mode / dup id / count / selected reject', () => {
  assert.equal(validateArtifact(base({ blocks: [OPTIONS_OK] })).ok, true)
  assert.equal(validateArtifact(base({ blocks: [{ ...OPTIONS_OK, mode: 'multi' }] })).code, 'ARTIFACT_BAD_PROP')
  const dup = { ...OPTIONS_OK, options: [OPTIONS_OK.options[0], { ...OPTIONS_OK.options[1], id: 'local' }] }
  assert.equal(validateArtifact(base({ blocks: [dup] })).code, 'ARTIFACT_BAD_PROP')
  const one = { ...OPTIONS_OK, options: [OPTIONS_OK.options[0]] }
  assert.equal(validateArtifact(base({ blocks: [one] })).code, 'ARTIFACT_BAD_PROP')
  const nine = { ...OPTIONS_OK, options: Array.from({ length: 9 }, (_, k) => ({ id: `o${k}`, title: `o${k}` })) }
  assert.equal(validateArtifact(base({ blocks: [nine] })).code, 'ARTIFACT_BAD_PROP')
  const prefilled = { ...OPTIONS_OK, options: [{ ...OPTIONS_OK.options[0], selected: true }, OPTIONS_OK.options[1]] }
  assert.match(validateArtifact(base({ blocks: [prefilled] })).message, /selected is not accepted/)
  const multi = { ...OPTIONS_OK, mode: 'multiple' }
  assert.equal(validateArtifact(base({ blocks: [multi] })).ok, true)
})

test('svg: primitives pass; unknown kind / overrun coords / bad color / script-ish keys reject', () => {
  const ok = {
    type: 'svg', title: '示意', viewBox: [0, 0, 480, 240],
    elements: [
      { type: 'rect', x: 20, y: 70, width: 120, height: 56, rx: 10, fill: 'blue', label: '输入' },
      { type: 'line', x1: 140, y1: 98, x2: 210, y2: 98, stroke: 'gray' },
      { type: 'circle', cx: 250, cy: 98, r: 30, fill: '#ff8800', label: '处理' },
      { type: 'text', x: 300, y: 100, text: '输出' },
    ],
  }
  assert.equal(validateArtifact(base({ blocks: [ok] })).ok, true)
  assert.equal(validateArtifact(base({ blocks: [{ ...ok, elements: [{ type: 'ellipse' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const overrun = { ...ok, elements: Array.from({ length: LIMITS.maxSvgElements + 1 }, () => ({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 })) }
  assert.equal(validateArtifact(base({ blocks: [overrun] })).code, 'ARTIFACT_BAD_PROP')
  const badCoord = { ...ok, elements: [{ type: 'rect', x: 99999, y: 0, width: 10, height: 10 }] }
  assert.equal(validateArtifact(base({ blocks: [badCoord] })).code, 'ARTIFACT_BAD_PROP')
  const badColor = { ...ok, elements: [{ type: 'rect', x: 0, y: 0, width: 10, height: 10, fill: 'url(#evil)' }] }
  assert.match(validateArtifact(base({ blocks: [badColor] })).message, /semantic color/)
  const scriptish = { ...ok, elements: [{ type: 'rect', x: 0, y: 0, width: 10, height: 10, onClick: 'alert(1)' }] }
  assert.equal(validateArtifact(base({ blocks: [scriptish] })).code, 'ARTIFACT_BAD_PROP')
  const badViewBox = { ...ok, viewBox: [0, 0, -5, 240] }
  assert.equal(validateArtifact(base({ blocks: [badViewBox] })).code, 'ARTIFACT_BAD_PROP')
})

test('image: https + alt pass; http/data urls / missing alt / count / long attribution reject', () => {
  const ok = {
    type: 'image', title: '参考', layout: 'grid',
    images: [{ url: 'https://images.example.org/p.png', alt: '示意图', caption: 'c', attribution: 'a', license: 'CC BY 4.0', pageUrl: 'https://example.org/a' }],
  }
  assert.equal(validateArtifact(base({ blocks: [ok] })).ok, true)
  assert.equal(validateArtifact(base({ blocks: [{ ...ok, images: [{ ...ok.images[0], url: 'http://images.example.org/p.png' }] }] })).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateArtifact(base({ blocks: [{ ...ok, images: [{ ...ok.images[0], url: 'data:image/png;base64,AAAA' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const noAlt = { ...ok, images: [{ url: 'https://x.example.org/p.png' }] }
  assert.equal(validateArtifact(base({ blocks: [noAlt] })).code, 'ARTIFACT_BAD_PROP')
  const seven = { ...ok, images: Array.from({ length: 7 }, (_, k) => ({ url: `https://x.example.org/${k}.png`, alt: `a${k}` })) }
  assert.equal(validateArtifact(base({ blocks: [seven] })).code, 'ARTIFACT_BAD_PROP')
  const longAttr = { ...ok, images: [{ ...ok.images[0], attribution: 'x'.repeat(201) }] }
  assert.equal(validateArtifact(base({ blocks: [longAttr] })).code, 'ARTIFACT_TOO_LARGE')
})
