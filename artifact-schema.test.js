// node:test, zero dependencies:  node --test artifact-schema.test.js
// (direct `node artifact-schema.test.js` also works and is what CI runs)
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateCardFence, LIMITS } from './artifact-schema.js'

function base(over = {}) {
  return { kind: 'document', title: 'demo', blocks: [], ...over }
}

test('valid fence passes', () => {
  const res = validateCardFence(base({
    blocks: [
      { type: 'heading', level: 1, text: '标题' },
      { type: 'text', text: '支持 **粗体** 和 `代码`' },
      { type: 'callout', tone: 'warning', title: '注意', text: '正文' },
      { type: 'divider' },
    ],
  }))
  assert.equal(res.ok, true)
  assert.equal(res.value.blocks.length, 4)
  assert.deepEqual(res.warnings, [])
})

test('oversized payload rejected with ARTIFACT_TOO_LARGE', () => {
  const res = validateCardFence(base({ blocks: [{ type: 'text', text: 'x'.repeat(LIMITS.maxText + 1) }] }))
  assert.equal(res.ok, false)
  assert.equal(res.code, 'ARTIFACT_TOO_LARGE')

  // whole-package 48KB gate: many code blocks totaling > 48KB
  const big = base({ blocks: Array.from({ length: 9 }, () => ({ type: 'code', code: 'y'.repeat(6000) })) })
  const res2 = validateCardFence(big)
  assert.equal(res2.ok, false)
  assert.equal(res2.code, 'ARTIFACT_TOO_LARGE')
  assert.match(res2.hint, /multiple card fence/)
})

test('too many blocks and too deep nesting rejected', () => {
  const many = base({ blocks: Array.from({ length: LIMITS.maxBlocks + 1 }, () => ({ type: 'divider' })) })
  const res = validateCardFence(many)
  assert.equal(res.ok, false)
  assert.equal(res.code, 'ARTIFACT_TOO_MANY_BLOCKS')

  const nest = (n) => n === 0 ? { type: 'text', text: 'leaf' } : { type: 'text', text: 'x', children: [nest(n - 1)] }
  const res2 = validateCardFence(base({ blocks: [nest(LIMITS.maxDepth)] }))
  assert.equal(res2.ok, false)
  assert.equal(res2.code, 'ARTIFACT_BAD_PROP')
  assert.match(res2.message, /depth/)
})

test('unknown block type degrades with warning, does not fail', () => {
  const res = validateCardFence(base({ blocks: [{ type: 'mystery', foo: 1 }, { type: 'text', text: 'ok' }] }))
  assert.equal(res.ok, true)
  assert.equal(res.warnings.length, 1)
  assert.match(res.warnings[0], /unknown type "mystery"/)
})

test('bad props rejected (chart values / callout tone / flashcards fields)', () => {
  const badChart = validateCardFence(base({ blocks: [{ type: 'chart', kind: 'bar', labels: ['a'], series: [{ name: 's', values: [1, NaN] }] }] }))
  assert.equal(badChart.ok, false)
  assert.equal(badChart.code, 'ARTIFACT_BAD_CHART')

  const badTone = validateCardFence(base({ blocks: [{ type: 'callout', tone: 'purple', text: 'x' }] }))
  assert.equal(badTone.ok, false)
  assert.equal(badTone.code, 'ARTIFACT_BAD_PROP')

  const badCard = validateCardFence(base({ kind: 'flashcards', blocks: [{ type: 'flashcards', cards: [{ question: 'q' }] }] }))
  assert.equal(badCard.ok, false)
  assert.equal(badCard.code, 'ARTIFACT_BAD_PROP')
})

test('boundary values: table rows truncate, chart points truncate, 41 cards reject', () => {
  const rows = Array.from({ length: LIMITS.maxTableRows + 50 }, (_, i) => [`r${i}`, i])
  const res = validateCardFence(base({ blocks: [{ type: 'table', columns: ['a', 'b'], rows }] }))
  assert.equal(res.ok, true)
  assert.equal(res.value.blocks[0].rows.length, LIMITS.maxTableRows)
  assert.ok(res.warnings.some(w => /truncated/.test(w)))

  const labels = Array.from({ length: 40 }, (_, i) => `d${i}`)
  const series = [{ name: 'a', values: labels.map((_, i) => i) }, { name: 'b', values: labels.map((_, i) => i) }]
  const res2 = validateCardFence(base({ blocks: [{ type: 'chart', kind: 'line', labels, series }] }))
  assert.equal(res2.ok, true)
  const perSeries = Math.floor(LIMITS.maxChartPoints / series.length)
  assert.equal(res2.value.blocks[0].labels.length, perSeries)
  assert.equal(res2.value.blocks[0].series[0].values.length, perSeries)

  const cards = Array.from({ length: LIMITS.maxCards + 1 }, (_, i) => ({ question: `q${i}`, answer: `a${i}` }))
  const res3 = validateCardFence(base({ kind: 'flashcards', blocks: [{ type: 'flashcards', cards }] }))
  assert.equal(res3.ok, false)
  assert.equal(res3.code, 'ARTIFACT_TOO_MANY_CARDS')
})

test('fence top level: blocks required; kind/title optional; bad kind/title reject', () => {
  // bare-array shorthand the renderer tolerates
  assert.equal(validateCardFence([{ type: 'divider' }]).ok, true)
  // kind/title may be omitted entirely
  const minimal = validateCardFence({ blocks: [{ type: 'text', text: 'hi' }] })
  assert.equal(minimal.ok, true)
  assert.equal(minimal.value.kind, 'document')
  assert.equal(minimal.value.title, '')
  assert.equal(validateCardFence({ title: 'x' }).code, 'ARTIFACT_BAD_PROP') // no blocks
  assert.equal(validateCardFence({ kind: 'slides', blocks: [] }).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateCardFence({ kind: 'document', title: 42, blocks: [] }).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateCardFence(null).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateCardFence('text').code, 'ARTIFACT_BAD_PROP')
})

test('fence soft budget (USAGE guidance) warns but never rejects', () => {
  const nine = validateCardFence(base({ blocks: Array.from({ length: LIMITS.fenceSoftBlocks + 1 }, () => ({ type: 'divider' })) }))
  assert.equal(nine.ok, true)
  assert.ok(nine.warnings.some((w) => /block guidance/.test(w)))
  const long = validateCardFence(base({ blocks: [{ type: 'text', text: 'x'.repeat(LIMITS.fenceSoftChars) }] }))
  assert.equal(long.ok, true)
  assert.ok(long.warnings.some((w) => /streaming budget/.test(w)))
})

test('chart boundaries: series cap, label/value length match, 60/61 points, non-finite values', () => {
  const mk = (labels, series, kind = 'line') => base({ blocks: [{ type: 'chart', kind, labels, series }] })

  // 1 label + 100 values / 100 labels + 1 value: length mismatch rejects
  const res = validateCardFence(mk(['a'], [{ name: 's', values: Array.from({ length: 100 }, () => 1) }]))
  assert.equal(res.ok, false)
  assert.equal(res.code, 'ARTIFACT_BAD_CHART')
  assert.match(res.message, /lengths must match/)
  const res2 = validateCardFence(mk(Array.from({ length: 100 }, (_, i) => `l${i}`), [{ name: 's', values: [1] }]))
  assert.equal(res2.ok, false)
  assert.equal(res2.code, 'ARTIFACT_BAD_CHART')

  // over the series cap rejects; exactly at the cap passes
  const many = validateCardFence(mk(['a'], Array.from({ length: LIMITS.maxChartSeries + 1 }, (_, k) => ({ name: `s${k}`, values: [1] }))))
  assert.equal(many.ok, false)
  assert.match(many.message, /limit 4/)
  const atCap = validateCardFence(mk(['a', 'b'], Array.from({ length: LIMITS.maxChartSeries }, (_, k) => ({ name: `s${k}`, values: [1, 2] }))))
  assert.equal(atCap.ok, true)

  // 60 points exact: no truncation warning; 61 points: warning + normalized to 60
  const sixty = validateCardFence(mk(
    Array.from({ length: 15 }, (_, i) => `l${i}`),
    Array.from({ length: 4 }, (_, k) => ({ name: `s${k}`, values: Array.from({ length: 15 }, () => k) })),
  ))
  assert.equal(sixty.ok, true)
  assert.deepEqual(sixty.warnings, [])
  // exactly one point over the cap: 61 labels in a single series
  const sixtyOne = validateCardFence(mk(
    Array.from({ length: 61 }, (_, i) => `l${i}`),
    [{ name: 's', values: Array.from({ length: 61 }, () => 1) }],
  ))
  assert.equal(sixtyOne.ok, true)
  assert.ok(sixtyOne.warnings.some((w) => /exceed/.test(w)))
  assert.equal(sixtyOne.value.blocks[0].labels.length, 60)
  assert.equal(sixtyOne.value.blocks[0].series[0].values.length, 60)

  // NaN / Infinity / -Infinity in any series rejects (bar and line alike)
  for (const bad of [NaN, Infinity, -Infinity]) {
    for (const kind of ['bar', 'line']) {
      const r = validateCardFence(mk(['a', 'b'], [{ name: 's', values: [1, bad] }], kind))
      assert.equal(r.ok, false)
      assert.equal(r.code, 'ARTIFACT_BAD_CHART')
    }
  }
})

test('48KB budget covers the whole normalized card (kind + title + blocks), UTF-8 counted', () => {
  // helper: N text blocks of 5000 chars each (under the 6000 per-text cap)
  const texts = (n, ch) => Array.from({ length: n }, () => ({ type: 'text', text: ch.repeat(5000) }))

  // blocks alone under the cap, title pushes the card over
  const big = validateCardFence(base({
    title: 'T'.repeat(4000),
    blocks: texts(10, 'x'),
  }))
  assert.equal(big.ok, false)
  assert.equal(big.code, 'ARTIFACT_TOO_LARGE')
  assert.match(big.message, /^card is \d+ bytes/) // whole card, not just blocks

  // multibyte counting: 11000 emoji are 44000 UTF-8 bytes (JS length only
  // 11000), plus 10KB of ASCII text crosses the 48KB line
  const emoji = validateCardFence(base({
    title: '🎯'.repeat(11000),
    blocks: texts(2, 'y'),
  }))
  assert.equal(emoji.ok, false)
  assert.equal(emoji.code, 'ARTIFACT_TOO_LARGE')

  // same ASCII volume, short emoji title: back under the cap and accepted
  const okCard = validateCardFence(base({
    title: '🎯'.repeat(100),
    blocks: texts(2, 'y'),
  }))
  assert.equal(okCard.ok, true)

  // bare-array shorthand normalizes kind/title before the byte check
  const shorthand = validateCardFence(texts(10, 'z'))
  assert.equal(shorthand.ok, false)
  assert.equal(shorthand.code, 'ARTIFACT_TOO_LARGE')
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
  assert.equal(validateCardFence(base({ blocks: [MINDMAP_OK] })).ok, true)
  assert.equal(validateCardFence(base({ blocks: [{ ...MINDMAP_OK, nodes: [MINDMAP_OK.nodes[0], { ...MINDMAP_OK.nodes[1], id: 'root' }] }] })).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateCardFence(base({ blocks: [{ ...MINDMAP_OK, nodes: [{ id: 'a', label: 'x', parent: 'ghost' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const twoRoots = { ...MINDMAP_OK, nodes: [MINDMAP_OK.nodes[0], { id: 'b', label: 'b', parent: null }] }
  assert.match(validateCardFence(base({ blocks: [twoRoots] })).message, /exactly one root/)
  const cycle = { ...MINDMAP_OK, nodes: [
    { id: 'root', label: 'r', parent: null },
    { id: 'a', label: 'a', parent: 'b' },
    { id: 'b', label: 'b', parent: 'a' },
  ] }
  assert.match(validateCardFence(base({ blocks: [cycle] })).message, /unreachable/)
  const self = { ...MINDMAP_OK, nodes: [{ id: 'a', label: 'a', parent: 'a' }] }
  assert.equal(validateCardFence(base({ blocks: [self] })).code, 'ARTIFACT_BAD_PROP')
  const badColor = { ...MINDMAP_OK, nodes: [{ id: 'a', label: 'a', parent: null, color: 'rainbow' }] }
  assert.equal(validateCardFence(base({ blocks: [badColor] })).code, 'ARTIFACT_BAD_PROP')
  const tooMany = { ...MINDMAP_OK, nodes: Array.from({ length: LIMITS.maxMindmapNodes + 1 }, (_, k) => ({ id: `n${k}`, label: 'n', parent: k === 0 ? null : `n${k - 1}` })) }
  assert.equal(validateCardFence(base({ blocks: [tooMany] })).code, 'ARTIFACT_BAD_PROP')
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
  assert.equal(validateCardFence(base({ blocks: [CHECKLIST_OK] })).ok, true)
  const dupItem = JSON.parse(JSON.stringify(CHECKLIST_OK))
  dupItem.groups[1].items[0].id = 'tests'
  assert.match(validateCardFence(base({ blocks: [dupItem] })).message, /duplicated/)
  const overrun = { type: 'checklist', groups: [
    { id: 'g', title: 'g', items: Array.from({ length: LIMITS.maxChecklistItems + 1 }, (_, k) => ({ id: `i${k}`, text: 't' })) },
  ] }
  assert.equal(validateCardFence(base({ blocks: [overrun] })).code, 'ARTIFACT_BAD_PROP')
  const badRequired = JSON.parse(JSON.stringify(CHECKLIST_OK))
  badRequired.groups[0].items[0].required = 'yes'
  assert.equal(validateCardFence(base({ blocks: [badRequired] })).code, 'ARTIFACT_BAD_PROP')
  const prefilled = JSON.parse(JSON.stringify(CHECKLIST_OK))
  prefilled.groups[0].items[0].checked = true
  assert.match(validateCardFence(base({ blocks: [prefilled] })).message, /initialChecked/)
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
  assert.equal(validateCardFence(base({ blocks: [OPTIONS_OK] })).ok, true)
  assert.equal(validateCardFence(base({ blocks: [{ ...OPTIONS_OK, mode: 'multi' }] })).code, 'ARTIFACT_BAD_PROP')
  const dup = { ...OPTIONS_OK, options: [OPTIONS_OK.options[0], { ...OPTIONS_OK.options[1], id: 'local' }] }
  assert.equal(validateCardFence(base({ blocks: [dup] })).code, 'ARTIFACT_BAD_PROP')
  const one = { ...OPTIONS_OK, options: [OPTIONS_OK.options[0]] }
  assert.equal(validateCardFence(base({ blocks: [one] })).code, 'ARTIFACT_BAD_PROP')
  const nine = { ...OPTIONS_OK, options: Array.from({ length: 9 }, (_, k) => ({ id: `o${k}`, title: `o${k}` })) }
  assert.equal(validateCardFence(base({ blocks: [nine] })).code, 'ARTIFACT_BAD_PROP')
  const prefilled = { ...OPTIONS_OK, options: [{ ...OPTIONS_OK.options[0], selected: true }, OPTIONS_OK.options[1]] }
  assert.match(validateCardFence(base({ blocks: [prefilled] })).message, /selected is not accepted/)
  const multi = { ...OPTIONS_OK, mode: 'multiple' }
  assert.equal(validateCardFence(base({ blocks: [multi] })).ok, true)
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
  assert.equal(validateCardFence(base({ blocks: [ok] })).ok, true)
  assert.equal(validateCardFence(base({ blocks: [{ ...ok, elements: [{ type: 'ellipse' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const overrun = { ...ok, elements: Array.from({ length: LIMITS.maxSvgElements + 1 }, () => ({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 })) }
  assert.equal(validateCardFence(base({ blocks: [overrun] })).code, 'ARTIFACT_BAD_PROP')
  const badCoord = { ...ok, elements: [{ type: 'rect', x: 99999, y: 0, width: 10, height: 10 }] }
  assert.equal(validateCardFence(base({ blocks: [badCoord] })).code, 'ARTIFACT_BAD_PROP')
  const badColor = { ...ok, elements: [{ type: 'rect', x: 0, y: 0, width: 10, height: 10, fill: 'url(#evil)' }] }
  assert.match(validateCardFence(base({ blocks: [badColor] })).message, /semantic color/)
  const scriptish = { ...ok, elements: [{ type: 'rect', x: 0, y: 0, width: 10, height: 10, onClick: 'alert(1)' }] }
  assert.equal(validateCardFence(base({ blocks: [scriptish] })).code, 'ARTIFACT_BAD_PROP')
  const badViewBox = { ...ok, viewBox: [0, 0, -5, 240] }
  assert.equal(validateCardFence(base({ blocks: [badViewBox] })).code, 'ARTIFACT_BAD_PROP')
})

test('svg geometry and colors: negative dims / rx / non-standard hex reject', () => {
  const mk = (elements, viewBox) => base({ blocks: [{ type: 'svg', title: 'g', viewBox: viewBox ?? [0, 0, 480, 240], elements }] })

  // negative and zero extents reject (rect)
  for (const w of [0, -10]) {
    assert.match(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: w, height: 10 }])).message, /width\/height must be > 0/)
    assert.match(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 10, height: w }])).message, /width\/height must be > 0/)
  }
  // negative and zero radius rejects (circle)
  for (const r of [0, -5]) {
    assert.match(validateCardFence(mk([{ type: 'circle', cx: 10, cy: 10, r }])).message, /r must be > 0/)
  }
  // negative rx rejects; rx 0 is fine
  assert.match(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 10, height: 10, rx: -1 }])).message, /rx must be >= 0/)
  assert.equal(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 10, height: 10, rx: 0 }])).ok, true)

  // hex whitelist: #RGB and #RRGGBB pass; 1/2/4/5/7/8 digit forms reject
  assert.equal(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 5, height: 5, fill: '#f80' }])).ok, true)
  assert.equal(validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 5, height: 5, fill: '#ff8800' }])).ok, true)
  for (const bad of ['#f', '#ff', '#ff88', '#ff880', '#ff88000', '#ff8800ff']) {
    const r = validateCardFence(mk([{ type: 'rect', x: 0, y: 0, width: 5, height: 5, fill: bad }]))
    assert.equal(r.ok, false, `expected reject for ${bad}`)
    assert.match(r.message, /semantic color/)
  }
})

test('image: https + alt pass; http/data urls / missing alt / count / long attribution reject', () => {
  const ok = {
    type: 'image', title: '参考', layout: 'grid',
    images: [{ url: 'https://images.example.org/p.png', alt: '示意图', caption: 'c', attribution: 'a', license: 'CC BY 4.0', pageUrl: 'https://example.org/a' }],
  }
  assert.equal(validateCardFence(base({ blocks: [ok] })).ok, true)
  assert.equal(validateCardFence(base({ blocks: [{ ...ok, images: [{ ...ok.images[0], url: 'http://images.example.org/p.png' }] }] })).code, 'ARTIFACT_BAD_PROP')
  assert.equal(validateCardFence(base({ blocks: [{ ...ok, images: [{ ...ok.images[0], url: 'data:image/png;base64,AAAA' }] }] })).code, 'ARTIFACT_BAD_PROP')
  const noAlt = { ...ok, images: [{ url: 'https://x.example.org/p.png' }] }
  assert.equal(validateCardFence(base({ blocks: [noAlt] })).code, 'ARTIFACT_BAD_PROP')
  const seven = { ...ok, images: Array.from({ length: 7 }, (_, k) => ({ url: `https://x.example.org/${k}.png`, alt: `a${k}` })) }
  assert.equal(validateCardFence(base({ blocks: [seven] })).code, 'ARTIFACT_BAD_PROP')
  const longAttr = { ...ok, images: [{ ...ok.images[0], attribution: 'x'.repeat(201) }] }
  assert.equal(validateCardFence(base({ blocks: [longAttr] })).code, 'ARTIFACT_TOO_LARGE')
})
