/* Local preview harness: mounts the real dsh-carddeck fence renderer inside a
   replica of the DSH chat shell, then plays a fixed timeline for GIF capture.
   Nothing here ships in the plugin bundle (package.json "files" excludes tools/). */
(function () {
  const entry = window.__CC_ENTRY__;
  const React = window.React;
  const ReactDOM = window.ReactDOM;
  if (!entry || !React || !ReactDOM) throw new Error('harness: missing entry or React');

  const plugin = entry.factory(function require(name) {
    if (name === 'react') return React;
    throw new Error('harness: unexpected require(' + name + ')');
  });

  const injected = new Map();
  const ctx = {
    effect(fn) {
      const dispose = fn();
      return typeof dispose === 'function' ? dispose : function () {};
    },
    locale: {
      register() { return function () {}; },
      bind() { return function () { return undefined; }; },
    },
    slots: {
      inject(slot, register) { return register(); },
      register(desc, component) { injected.set(desc.key, component); return function () {}; },
    },
  };
  plugin.apply(ctx);

  const Fence = injected.get('card');
  if (!Fence) throw new Error('harness: card fence component was not registered');

  const cardA = {
    kind: 'document',
    title: '组件总览 · 结构与文本',
    blocks: [
      { type: 'text', text: '先给结论：**卡片只有一条通道**——回复正文里的 card 围栏，跟着消息一起保存，刷新、回放、fork 都还在原位。' },
      { type: 'heading', level: 3, text: '结构与文本' },
      { type: 'list', items: ['heading / text / list —— 标题、正文、列表', 'callout —— 四种语气的提示', 'code —— 带文件名的代码块'] },
      { type: 'callout', tone: 'info', title: '交互不出本地', text: '闪卡、清单、方案的勾选状态都只留在当前页面，点击不会发给模型，刷新即重置。' },
      { type: 'code', language: 'json', filename: 'card.json', code: '{\n  "kind": "document",\n  "title": "一句话标题",\n  "blocks": []\n}' },
      { type: 'stat', items: [{ label: 'block 类型', value: '15' }, { label: '整包上限', value: '48 KB' }, { label: '软预算', value: '8 块' }] },
      { type: 'table', columns: ['类型', '上限', '超限'], rows: [['table', '200 行', '截断 + 警告'], ['chart', '60 点', '截断 + 警告'], ['flashcards', '40 张', '拒绝']] },
      { type: 'divider' },
    ],
  };

  const cardB = {
    kind: 'document',
    title: '组件总览 · 交互与图示',
    blocks: [
      { type: 'chart', kind: 'line', title: '一周写入的卡片数', labels: ['一', '二', '三', '四', '五'], series: [{ name: '卡片', values: [3, 6, 4, 8, 11] }] },
      { type: 'flashcards', cards: [
        { question: '卡片存在哪里？', answer: '回复正文的围栏里，随消息一起保存。' },
        { question: '勾选状态会发给模型吗？', answer: '不会。闪卡与勾选只存在于当前页面。' },
      ] },
      { type: 'mindmap', direction: 'horizontal', nodes: [
        { id: 'root', label: 'card 围栏', color: 'blue' },
        { id: 'meta', label: 'kind / title', parent: 'root' },
        { id: 'blocks', label: 'blocks[]', parent: 'root' },
        { id: 'text', label: '文本与结构', parent: 'blocks' },
        { id: 'inter', label: '交互', parent: 'blocks' },
        { id: 'viz', label: '图示', parent: 'blocks' },
      ] },
      { type: 'checklist', groups: [{ id: 'pre', title: '发布前检查', items: [
        { id: 'a', text: '围栏已闭合', initialChecked: true },
        { id: 'b', text: 'JSON 能解析' },
        { id: 'c', text: '不超过软预算' },
      ] }] },
      { type: 'options', mode: 'single', options: [
        { id: 'one', title: '一张长卡', description: '内容集中，流式更慢', cons: ['超过 8 块会提示'] },
        { id: 'two', title: '拆成两张小卡', description: '阅读有停顿，渲染更稳', pros: ['每张都短'], recommended: true },
      ] },
      { type: 'image', images: [{
        url: 'https://github.com/odysseykernelt/dsh-carddeck/raw/main/docs/sample-image.svg',
        alt: '三张错落叠放卡片的示意图',
        caption: 'image 块：https 图像 + alt + 来源与许可',
        attribution: 'dsh-carddeck',
        license: 'MIT',
      }] },
      { type: 'svg', viewBox: [0, 0, 560, 110], elements: [
        { type: 'rect', x: 10, y: 20, width: 140, height: 44, rx: 10, fill: '#17171d', stroke: 'blue' },
        { type: 'text', x: 36, y: 47, text: '消息正文', fill: '#e9e9ee' },
        { type: 'line', x1: 150, y1: 42, x2: 196, y2: 42, stroke: 'gray' },
        { type: 'rect', x: 196, y: 20, width: 140, height: 44, rx: 10, fill: '#17171d', stroke: 'green' },
        { type: 'text', x: 228, y: 47, text: 'card 围栏', fill: '#e9e9ee' },
        { type: 'line', x1: 336, y1: 42, x2: 382, y2: 42, stroke: 'gray' },
        { type: 'rect', x: 382, y: 20, width: 150, height: 44, rx: 10, fill: '#17171d', stroke: 'orange' },
        { type: 'text', x: 424, y: 47, text: '卡片', fill: '#e9e9ee' },
        { type: 'text', x: 10, y: 94, text: '解析 → 校验 → 渲染，全部在本地完成', fill: '#8b8b95' },
      ] },
    ],
  };

  const slotA = document.getElementById('fence-a');
  const slotB = document.getElementById('fence-b');
  const stream = document.getElementById('stream');

  function mount(slot, card) {
    ReactDOM.createRoot(slot).render(
      React.createElement(Fence, { code: JSON.stringify(card), streaming: false })
    );
  }

  function scrollToTarget(target, duration) {
    const start = stream.scrollTop;
    const max = stream.scrollHeight - stream.clientHeight;
    const end = Math.max(0, Math.min(max, target));
    const t0 = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      stream.scrollTop = start + (end - start) * eased;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function offsetInStream(el) {
    const r = el.getBoundingClientRect();
    const s = stream.getBoundingClientRect();
    return stream.scrollTop + (r.top - s.top);
  }

  function offsetOf(selector) {
    const el = document.querySelector(selector);
    return el ? offsetInStream(el) : 0;
  }

  const T0 = 650;
  window.__PREVIEW_T0__ = Date.now();
  const at = (ms, fn) => setTimeout(fn, T0 + ms);
  at(0, function () {
    mount(slotA, cardA);
  });

  at(900, function () {
    mount(slotB, cardB);
  });

  // Walk the reply the way a reader would: card A, then card B top to
  // bottom. The three pointer interactions (flip the flashcard, tick the
  // checklist, pick an option) are requested here via window.__ASK__ and
  // executed as trusted mouse clicks by capture.mjs — which also asserts
  // that each click actually changed the UI state.
  at(1700, function () {
    scrollToTarget(260, 420);
  });
  at(2300, function () {
    scrollToTarget(offsetOf('.dsa-chart') - 16, 700);
  });
  at(3100, function () {
    scrollToTarget(offsetOf('.dsa-flash') - 140, 700);
  });
  at(3400, function () {
    window.__ASK__ = 'flash';
  });
  at(4400, function () {
    scrollToTarget(offsetOf('.dsa-check-group') - 140, 700);
  });
  at(4700, function () {
    window.__ASK__ = 'check';
  });
  at(5800, function () {
    scrollToTarget(offsetOf('.dsa-opt-grid') - 140, 700);
  });
  at(6100, function () {
    window.__ASK__ = 'option';
  });
  at(7000, function () {
    scrollToTarget(stream.scrollHeight, 760);
  });

  window.__PREVIEW_DONE_AT__ = T0 + 7800;
})();
