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
