// Fence parsing / streaming tests: loads the REAL client.js in a vm sandbox
// (the same classic-script shape the host ModuleLoader evaluates), captures
// the registered markdown.fence component through a fake slots service, and
// renders it with a minimal React stub. No DOM, no timers, no network.
//
// run: node test/fence-parse.test.js  (also discovered by `node --test`)
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { validateCardFence } from '../artifact-schema.js'

const CLIENT_SRC = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

// --- minimal React stub -------------------------------------------------
// createElement returns a plain serializable tree; useState runs single-pass
// (enough for render assertions); useEffect runs once synchronously so the
// reveal animation's reduced-motion path executes; Component supports the
// CardBoundary class.
function makeReactStub({ reducedMotion = true } = {}) {
  const hookStates = []
  let hookCursor = 0
  let dirty = false
  const effectQueue = []
  const resetHooks = () => { hookStates.length = 0; hookCursor = 0 }
  const rewindHooks = () => { hookCursor = 0 } // keep values, re-read next pass
  return {
    resetHooks,
    rewindHooks,
    clearDirty: () => { dirty = false },
    isDirty: () => dirty,
    runEffects: () => {
      const q = effectQueue.splice(0)
      for (const fn of q) fn()
    },
    createElement(type, props, ...children) {
      const p = props == null ? {} : { ...props }
      if (children.length) p.children = children.length === 1 ? children[0] : children
      return { $$el: true, type, props: p }
    },
    useState(initial) {
      const slot = hookCursor++
      if (!(slot in hookStates)) {
        hookStates[slot] = typeof initial === 'function' ? initial() : initial
      }
      const set = (v) => {
        dirty = true
        hookStates[slot] = typeof v === 'function' ? v(hookStates[slot]) : v
      }
      return [hookStates[slot], set]
    },
    // Effects queue and run after the component function returns; a state
    // change during effects triggers one re-invocation (bounded), which is
    // how the reveal animation reaches the full-block state.
    useEffect(fn) {
      effectQueue.push(fn)
    },
    Component: class {
      constructor(props) { this.props = props; this.state = {} }
    },
    __reducedMotion: reducedMotion,
  }
}

function makeSandbox(react) {
  const captured = {}
  const sandbox = {
    console,
    URL,
    TextEncoder,
    setInterval: () => 0,
    clearInterval: () => {},
    window: {
      __ModuleLoader__: { load(entry) { captured.factory = entry.factory } },
      matchMedia: () => ({ matches: react.__reducedMotion }),
    },
  }
  return { sandbox, captured }
}

// Load the bundle, run its factory, execute apply() against fake services and
// return the registered fence components keyed by fence language. A test-only
// patch injects the gate export INSIDE the factory scope (fenceValidateCard is
// closured there, invisible at script top level); the shipping source file is
// untouched.
function loadPlugin() {
  const react = makeReactStub()
  const { sandbox, captured } = makeSandbox(react)
  const anchor = "    return {\n      inject: ['slots', 'locale'],";
  const patched = CLIENT_SRC.replace(anchor,
    "    window.__dsaGate = typeof fenceValidateCard === 'function' ? fenceValidateCard : null;\n" + anchor);
  assert.notEqual(patched, CLIENT_SRC, 'factory return anchor not found — update the gate export patch');
  const src = patched + '\n;void window.__dsaGate;';
  // eslint-disable-next-line no-new-func -- deliberate: evaluate as classic script
  new Function('window', 'document', 'console', 'URL', 'TextEncoder', 'setInterval', 'clearInterval', src)(
    sandbox.window, undefined, console, URL, TextEncoder, sandbox.setInterval, sandbox.clearInterval,
  )
  assert.equal(typeof captured.factory, 'function', 'client.js must register via window.__ModuleLoader__.load')
  const plugin = captured.factory((name) => {
    assert.equal(name, 'react', `unexpected require: ${name}`)
    return react
  })
  const injected = new Map()
  const ctx = {
    effect: () => () => {},
    locale: { register: () => () => {}, bind: () => (key) => key },
    slots: {
      inject: (_slot, register) => register(),
      register: (desc, comp) => { injected.set(desc.key, comp); return () => {} },
    },
  }
  plugin.apply(ctx)
  return {
    fence: injected.get('card'),
    fenceArtifact: injected.get('artifact'),
    react,
    gate: sandbox.window.__dsaGate,
  }
}

// --- tree helpers -------------------------------------------------------
function findAll(node, pred, out = []) {
  if (node == null) return out
  // children can nest (h(type, props, a, [b])) — descend arrays first
  if (Array.isArray(node)) {
    for (const k of node) findAll(k, pred, out)
    return out
  }
  if (typeof node !== 'object') return out
  if (node.$$el) {
    if (pred(node)) out.push(node)
    const kids = node.props.children
    if (Array.isArray(kids)) for (const k of kids) findAll(k, pred, out)
    else if (kids != null && typeof kids === 'object') findAll(kids, pred, out)
  }
  return out
}

function textOf(node) {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node.$$el) return textOf(node.props.children)
  return ''
}

function classOf(node) {
  return node && node.$$el ? String(node.props.className ?? '') : ''
}

// createElement does not invoke components; expand the tree the way React
// would: function components called with props, class components via their
// render(), host (string) types kept as-is. Hooks run single-pass through
// the stub above, reset per top-level render.
let activeReact = null
function renderDeep(node) {
  // children arrays can nest (h(type, props, a, [b])) — expand arrays first
  if (Array.isArray(node)) return node.map(renderDeep)
  if (node == null || typeof node !== 'object') return node
  if (!node.$$el) return node
  const props = { ...node.props, children: renderDeepChildren(node.props.children) }
  // class components must be detected before the function branch: ES classes
  // are also typeof 'function' but cannot be called without `new`
  if (node.type && node.type.prototype && typeof node.type.prototype.render === 'function') {
    const inst = new node.type(props)
    return renderDeep(inst.render())
  }
  if (typeof node.type === 'function') {
    // Multi-pass render: run queued effects after each pass; a state change
    // during effects (the reveal animation, checklist seeds) re-renders.
    let out
    for (let pass = 0; pass < 3; pass++) {
      activeReact.rewindHooks()
      activeReact.clearDirty()
      out = node.type(props)
      activeReact.runEffects()
      if (!activeReact.isDirty()) break
    }
    return renderDeep(out)
  }
  return { ...node, props }
}

function renderDeepChildren(kids) {
  if (kids == null) return kids
  if (Array.isArray(kids)) return kids.map(renderDeep)
  return renderDeep(kids)
}

function render(fenceComp, code, streaming = false) {
  activeReact.resetHooks()
  return renderDeep(fenceComp({ code, streaming }))
}

const { fence, fenceArtifact, react, gate } = loadPlugin()
activeReact = react

// --- registration (MD scenario 10 partial: only our languages exist) ----
test('registers card and artifact fence languages, nothing else', () => {
  assert.equal(typeof fence, 'function')
  assert.equal(typeof fenceArtifact, 'function')
})

// --- the happy path (scenarios 2, 3, 4) ---------------------------------
test('a complete valid fence renders a card with normalized args', () => {
  const code = JSON.stringify({
    kind: 'document', title: '示例卡片',
    blocks: [
      { type: 'heading', text: '标题' },
      { type: 'text', text: '正文' },
    ],
  })
  const tree = render(fence, code)
  const card = findAll(tree, (n) => typeof n.type === 'function' || typeof n.type === 'string')
  assert.ok(card.length > 0)
  const titles = findAll(tree, (n) => classOf(n).includes('dsa-title'))
  assert.ok(textOf(titles[0]).includes('示例卡片'))
})

test('two fences render independently with no shared state (scenarios 3, 12)', () => {
  const a = render(fence, JSON.stringify({ title: '第一张', blocks: [{ type: 'text', text: 'A' }] }))
  const b = render(fence, JSON.stringify({ title: '第二张', blocks: [{ type: 'text', text: 'B' }] }))
  assert.ok(textOf(findAll(a, (n) => classOf(n).includes('dsa-title'))[0]).includes('第一张'))
  assert.ok(textOf(findAll(b, (n) => classOf(n).includes('dsa-title'))[0]).includes('第二张'))
  // Same input twice must produce the same tree: the renderer is a pure
  // function of its props, so message updates cannot duplicate a card.
  const a2 = render(fence, JSON.stringify({ title: '第一张', blocks: [{ type: 'text', text: 'A' }] }))
  assert.equal(findAll(a2, (n) => classOf(n).includes('dsa-title')).length, 1)
})

test('fence markers still attached are tolerated (scenario 11 variant)', () => {
  const body = JSON.stringify({ title: '带标记', blocks: [{ type: 'divider' }] })
  const tree = render(fence, '```card\n' + body + '\n```')
  assert.ok(textOf(findAll(tree, (n) => classOf(n).includes('dsa-title'))[0]).includes('带标记'))
})

test('unicode, newlines and backticks inside JSON strings survive (scenario 11)', () => {
  const code = JSON.stringify({
    title: 'Unicode 卡片 🎴',
    blocks: [
      { type: 'code', code: 'const s = `模板${串}`\n第二行' },
      { type: 'text', text: '中文 **粗体** 与 émoji 🚀 共存' },
    ],
  })
  const tree = render(fence, code)
  const codes = findAll(tree, (n) => classOf(n) === 'dsa-code')
  assert.ok(textOf(codes[0]).includes('模板'))
  assert.ok(textOf(codes[0]).includes('第二行'))
})

test('normalization reaches the card: oversized table rows truncated to the schema cap', () => {
  const rows = Array.from({ length: 250 }, (_, i) => [`r${i}`, i])
  const code = JSON.stringify({ title: 't', blocks: [{ type: 'table', columns: ['a', 'b'], rows }] })
  const tree = render(fence, code)
  const tds = findAll(tree, (n) => n.type === 'td')
  assert.equal(tds.length, 200 * 2) // rows truncated from 250 to the 200 cap
})

// --- streaming placeholders (scenarios 5, 6, 7) --------------------------
test('streaming fence — open only, half JSON, or complete-but-unclosed all hold a quiet note', () => {
  const complete = JSON.stringify({ title: 'x', blocks: [{ type: 'text', text: 'hi' }] })
  for (const partial of ['', '{"title":"x"', complete]) {
    const tree = render(fence, partial, true)
    assert.ok(
      findAll(tree, (n) => classOf(n) === 'dsa-sub').length > 0,
      'streaming placeholder expected',
    )
    assert.equal(findAll(tree, (n) => classOf(n).includes('dsa-row')).length, 0,
      'no card may render while the fence is unclosed')
  }
})

// --- failure degradation (scenario 9) ------------------------------------
test('malformed JSON after close shows visible diagnostics, not a crash', () => {
  const tree = render(fence, '{"title": "坏掉的", "blocks": [')
  const subs = findAll(tree, (n) => classOf(n) === 'dsa-sub')
  const text = textOf(subs[0] ?? tree)
  assert.match(text, /收到 \d+ 字符/)
})

test('schema violation renders a legible error card with code and path (no fake success)', () => {
  const tree = render(fence, JSON.stringify({ title: 'x', blocks: [{ type: 'chart', labels: ['a'], series: [{ values: [NaN] }] }] }))
  const err = findAll(tree, (n) => classOf(n).includes('dsa-card-error'))
  assert.equal(err.length, 1)
  assert.equal(err[0].props.role, 'alert')
  const text = textOf(err[0])
  assert.match(text, /ARTIFACT_BAD_CHART/)
  assert.match(text, /blocks\[0\]/)
})

test('a failed fence never affects the next fence (scenario 9)', () => {
  const bad = render(fence, '{"broken": true')
  assert.equal(findAll(bad, (n) => classOf(n).includes('dsa-card-error') || classOf(n) === 'dsa-sub').length, 1)
  const good = render(fence, JSON.stringify({ title: '好的', blocks: [{ type: 'divider' }] }))
  assert.ok(textOf(findAll(good, (n) => classOf(n).includes('dsa-title'))[0]).includes('好的'))
})

test('image block with a non-https url is rejected by the gate before any render', () => {
  const tree = render(fence, JSON.stringify({
    title: 'x',
    blocks: [{ type: 'image', images: [{ url: 'http://evil.example/p.png', alt: 'a' }] }],
  }))
  const err = findAll(tree, (n) => classOf(n).includes('dsa-card-error'))
  assert.equal(err.length, 1)
  assert.match(textOf(err[0]), /must use https:/)
})

// --- svg rect height regression (MD P0-3 §4.2) ---------------------------
test('svg rect keeps its height through render (regression)', () => {
  const tree = render(fence, JSON.stringify({
    title: 'x',
    blocks: [{
      type: 'svg', viewBox: [0, 0, 480, 240],
      elements: [{ type: 'rect', x: 20, y: 70, width: 120, height: 56, rx: 10, fill: 'blue', label: '输入' }],
    }],
  }))
  const rects = findAll(tree, (n) => n.type === 'rect')
  assert.equal(rects.length, 1)
  assert.equal(rects[0].props.height, 56)
  assert.equal(rects[0].props.width, 120)
})

// --- drift guard: inline gate vs schema module ----------------------------
test('client.js FENCE_LIMITS stays in sync with artifact-schema.js LIMITS', () => {
  const schemaSrc = fs.readFileSync(new URL('../artifact-schema.js', import.meta.url), 'utf8')
  const extract = (src, name) => {
    const m = src.match(new RegExp(`(?:export )?const ${name} = \\{([\\s\\S]*?)\\n[ \\t]*\\};?`))
    assert.ok(m, `${name} not found`)
    const pairs = {}
    const body = m[1].split('\n').filter((line) => !/^[ \t]*\/\//.test(line)).join('\n')
    for (const km of body.matchAll(/(\w+):\s*([^,\n]+)/g)) pairs[km[1]] = km[2].trim()
    return pairs
  }
  const schemaLimits = extract(schemaSrc, 'LIMITS')
  const clientLimits = extract(CLIENT_SRC, 'FENCE_LIMITS')
  assert.deepEqual(clientLimits, schemaLimits,
    'client.js inlined gate drifted from artifact-schema.js — port the change to both')
})

// --- behavioral drift guard: shared fixtures through BOTH validators ------
const FIXTURES = JSON.parse(fs.readFileSync(new URL('./fixtures.json', import.meta.url), 'utf8')).cases

test('schema and client gate agree on every shared fixture (ok / code / warnings / value)', () => {
  assert.equal(typeof gate, 'function', 'client gate was not exposed by the harness')
  for (const fx of FIXTURES) {
    const input = structuredClone(fx.input)
    if (fx.expected.runtime === 'chart-nan') {
      input.blocks[0].series[0].values = [1, NaN]
    }
    if (fx.expected.runtime === 'table-slice') {
      // Fixture carries a small placeholder table; grow it past the cap so the
      // parity check exercises the renderer-facing truncation value too.
      input.blocks[0].rows = Array.from({ length: 250 }, (_, i) => [i, i])
    }
    const a = validateCardFence(input)
    const b = gate(input)
    assert.equal(a.ok, fx.expected.ok, `${fx.name}: schema ok mismatch`)
    assert.equal(b.ok, a.ok, `${fx.name}: client ok differs from schema`)
    if (!fx.expected.ok) {
      assert.equal(a.code, fx.expected.code, `${fx.name}: schema error code`)
      assert.equal(b.code, a.code, `${fx.name}: client error code differs from schema`)
    } else {
      if (fx.expected.warnings !== undefined) {
        assert.equal((a.warnings ?? []).length, fx.expected.warnings, `${fx.name}: schema warning count`)
      }
      assert.deepEqual(b.warnings ?? [], a.warnings ?? [], `${fx.name}: client warnings differ from schema`)
      assert.equal(JSON.stringify(b.value), JSON.stringify(a.value), `${fx.name}: normalized value differs from schema`)
    }
  }
})
