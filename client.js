/**
 * dsh-carddeck — browser half.
 *
 * Renders one `artifact` tool call as an interactive card. The full block
 * payload is read from `tool/call.arguments` (persisted by the session log,
 * so reload / replay / fork all keep the card). Flashcard state is local
 * React state only: flip / prev / next / shuffle / mastered send ZERO
 * requests (verify in the network panel).
 *
 * Hook budget: the browser React surface exposes ONLY createElement, useState
 * and useEffect. useRef / useCallback / useMemo throw during render and the
 * host blanks the cell. No imports beyond `react`; no host component library.
 *
 * Style: `--dsw-alias-*` tokens with hard fallbacks, injected <style> removed
 * on unload (the same discipline the first-party composer chips use).
 */
window.__ModuleLoader__.load({
  id: 'dsh-carddeck',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'artifact';
    const SLOT = 'tool.call.toolview';

    const CSS = `
.dsa-row { border: 1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.2));
  border-radius: 12px; padding: 12px 14px; margin: 4px 0;
  background: var(--dsw-alias-bg-layer-1, transparent); }
.dsa-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.dsa-title { font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary, inherit); }
.dsa-sub { font-size: 12px; color: var(--dsw-alias-label-secondary, #888); }
.dsa-block { margin: 8px 0; font-size: 13px; line-height: 1.6;
  color: var(--dsw-alias-label-primary, inherit); }
.dsa-block p { margin: 6px 0; }
.dsa-row h1, .dsa-row h2, .dsa-row h3, .dsa-row h4, .dsa-row h5, .dsa-row h6 {
  color: var(--dsw-alias-label-primary, inherit); line-height: 1.35; }
.dsa-row h1 { font-size: 26px; font-weight: 650; }
.dsa-row h2 { font-size: 22px; font-weight: 650; }
.dsa-row h3 { font-size: 18px; font-weight: 600; }
.dsa-row h4 { font-size: 16px; font-weight: 600; }
.dsa-row h5 { font-size: 14px; font-weight: 600; }
.dsa-row h6 { font-size: 12px; font-weight: 600; letter-spacing: .02em;
  color: var(--dsw-alias-label-secondary, #888); }
.dsa-block ul, .dsa-block ol { margin: 4px 0; padding-left: 20px; }
.dsa-block code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px; background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12));
  border-radius: 4px; padding: 1px 4px; }
.dsa-callout { padding: 10px 12px; border-radius: 8px; border-left: 3px solid currentColor;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.06)); margin: 8px 0; font-size: 13px; }
.dsa-callout[data-tone="info"] { color: var(--dsw-alias-state-info-primary, #3b82f6); }
.dsa-callout[data-tone="success"] { color: var(--dsw-alias-state-success-primary, #12b886); }
.dsa-callout[data-tone="warning"] { color: var(--dsw-alias-state-warning-primary, #b7791f); }
.dsa-callout[data-tone="danger"] { color: var(--dsw-alias-state-error-primary, #e5484d); }
.dsa-callout-title { font-weight: 600; margin-bottom: 2px; }
.dsa-callout-body { color: var(--dsw-alias-label-primary, inherit); }
.dsa-code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.08));
  border: 1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.15));
  border-radius: 8px; padding: 10px 12px; overflow-x: auto; margin: 8px 0; white-space: pre; }
.dsa-code-name { font-size: 11px; color: var(--dsw-alias-label-tertiary, #999); margin-bottom: 4px; }
.dsa-stats { display: flex; gap: 16px; flex-wrap: wrap; margin: 8px 0; }
.dsa-stat { min-width: 90px; }
.dsa-stat-label { font-size: 12px; color: var(--dsw-alias-label-secondary, #888); }
.dsa-stat-value { font-size: 20px; font-weight: 700;
  color: var(--dsw-alias-label-primary, inherit); }
.dsa-stat-delta { font-size: 12px; color: var(--dsw-alias-state-success-primary, #12b886); }
.dsa-table-wrap { overflow-x: auto; margin: 8px 0; }
.dsa-table { border-collapse: collapse; width: 100%; font-size: 12px; }
.dsa-table td, .dsa-table th { border-bottom: 1px solid var(--dsw-alias-border-l1, #ddd);
  padding: 6px 8px; text-align: left; }
.dsa-table th { color: var(--dsw-alias-label-secondary, #888); font-weight: 600; }
.dsa-chart { margin: 8px 0; }
.dsa-chart-title { font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.dsa-chart-note { font-size: 11px; color: var(--dsw-alias-label-tertiary, #999); margin-top: 4px; }
.dsa-legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 11px;
  color: var(--dsw-alias-label-secondary, #888); margin-top: 4px; }
.dsa-legend-item { display: inline-flex; align-items: center; gap: 5px; }
.dsa-swatch { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
.dsa-flash { border: 1px solid var(--dsw-alias-border-l1, #ddd); border-radius: 10px;
  padding: 24px; text-align: center; cursor: pointer; margin: 8px 0;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.04)); }
.dsa-flash:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, #4c8dff); outline-offset: 1px; }
.dsa-flash-tag { font-size: 11px; color: var(--dsw-alias-label-tertiary, #999); margin-bottom: 8px; }
.dsa-flash-q { font-size: 15px; font-weight: 600; }
.dsa-flash-a { font-size: 14px; white-space: pre-wrap; text-align: left; }
.dsa-flash-hint { font-size: 11px; color: var(--dsw-alias-label-tertiary, #999); margin-top: 10px; }
.dsa-flash-bar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 8px 0; }
.dsa-btn { border: 1px solid var(--dsw-alias-border-l1, #ddd); background: transparent;
  border-radius: 8px; padding: 6px 12px; cursor: pointer; color: inherit; font: inherit;
  font-size: 12px; }
.dsa-btn:hover { background: var(--dsw-alias-bg-layer-3, rgba(128,128,128,.12)); }
.dsa-btn[data-primary="true"] { background: var(--dsw-alias-label-primary, #111);
  color: var(--dsw-alias-bg-layer-1, #fff); }
.dsa-btn[disabled] { opacity: .4; cursor: default; }
.dsa-divider { border: none; border-top: 1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.2));
  margin: 12px 0; }
.dsa-badge { font-size: 11px; border: 1px solid var(--dsw-alias-border-l1, #ddd);
  border-radius: 999px; padding: 1px 8px; color: var(--dsw-alias-label-secondary, #888); }
/* Entrance: a spring-ish scale/translate, then blocks reveal one by one so the
   artifact expands like a streamed reply instead of popping in whole. */
.dsa-row { animation: dsa-spring-in .28s cubic-bezier(.2, 1.15, .3, 1) both; }
@keyframes dsa-spring-in {
  from { opacity: 0; transform: scale(.965) translateY(6px); }
  to { opacity: 1; transform: none; }
}
.dsa-reveal { animation: dsa-reveal-in .22s ease-out both; }
@keyframes dsa-reveal-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .dsa-row, .dsa-reveal { animation: none; }
}
`;

    // Plain strings only — the locale service registers/copies these, function
    // values would not survive. Parameterized copies use %s placeholders.
    const DICTS = {
      zh: {
        untitled: '未命名 Artifact',
        blocksUnit: '个块',
        generating: '正在生成…',
        incomplete: '内容不完整或参数过大',
        needsUpgrade: '该 artifact 需要更新版本的 DSH',
        unsupported: '【%s 暂不支持】',
        prev: '上一张',
        next: '下一张',
        shuffle: '随机',
        markMastered: '标记已掌握',
        masteredBadge: '已掌握',
        masteredNote: '已掌握 %s/%s 张 · 仅在当前页面有效，重开后重置',
        flipHint: '点击或按空格翻面',
        updated: '更新自 revision %s',
      },
      en: {
        untitled: 'Untitled artifact',
        blocksUnit: 'blocks',
        generating: 'Generating…',
        incomplete: 'Content incomplete or arguments too large',
        needsUpgrade: 'This artifact needs a newer version of DSH',
        unsupported: '【%s not supported yet】',
        prev: 'Prev',
        next: 'Next',
        shuffle: 'Shuffle',
        markMastered: 'Mark mastered',
        masteredBadge: 'Mastered',
        masteredNote: '%s/%s mastered · only for this page, resets on reload',
        flipHint: 'Click or press Space to flip',
        updated: 'Updated from revision %s',
      },
    };

    function fmt(template, ...vals) {
      let i = 0;
      return String(template).replace(/%s/g, () => (i < vals.length ? String(vals[i++]) : '%s'));
    }

    // Bound in apply() via ctx.locale.bind(NS); until then fall back to zh so
    // the component never crashes on a host without the locale service.
    let t = (key, ...args) => fmt(DICTS.zh[key] ?? key, ...args);

    function parse(value) {
      try { return JSON.parse(value); } catch { return null; }
    }

    // Markdown subset: **bold**, *italic*, `code`, [text](url) → text + full
    // URL (no navigation in v1). Anything else passes through verbatim.
    const INLINE_RE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\n]+\))/g;

    function renderInline(text, keyPrefix) {
      const nodes = [];
      let last = 0;
      let m;
      let k = 0;
      INLINE_RE.lastIndex = 0;
      while ((m = INLINE_RE.exec(text)) !== null) {
        if (m.index > last) nodes.push(text.slice(last, m.index));
        const tok = m[0];
        const key = keyPrefix + k++;
        if (tok.startsWith('**')) nodes.push(h('strong', { key }, tok.slice(2, -2)));
        else if (tok.startsWith('`')) nodes.push(h('code', { key }, tok.slice(1, -1)));
        else if (tok.startsWith('*')) nodes.push(h('em', { key }, tok.slice(1, -1)));
        else {
          const lm = /\[([^\]]+)\]\(([^)]+)\)/.exec(tok);
          nodes.push(h('span', { key },
            lm ? lm[1] : tok,
            lm ? ' (' : '',
            lm ? h('span', { style: { opacity: 0.7 } }, lm[2]) : '',
            lm ? ')' : ''));
        }
        last = m.index + tok.length;
      }
      if (last < text.length) nodes.push(text.slice(last));
      return nodes;
    }

    // text block: blank-line paragraphs, lines starting with "- " become a ul.
    function TextBlock({ b, i }) {
      const lines = String(b.text ?? '').split('\n');
      const out = [];
      let list = [];
      const flush = () => {
        if (!list.length) return;
        const items = list;
        list = [];
        out.push(h('ul', { key: `ul${out.length}` },
          items.map((it, j) => h('li', { key: j }, ...renderInline(it, `l${i}-${out.length}-${j}`)))));
      };
      for (const line of lines) {
        const m = /^\s*-\s+(.*)$/.exec(line);
        if (m) { list.push(m[1]); continue; }
        flush();
        if (line.trim() === '') continue;
        out.push(h('p', { key: `p${out.length}` }, ...renderInline(line, `p${i}-${out.length}`)));
      }
      flush();
      return h('div', { className: 'dsa-block' }, out);
    }

    const CHART_COLORS = ['#4c6ef5', '#12b886', '#f76707', '#ae3ec9'];

    function ChartBlock({ b, i }) {
      const rawLabels = Array.isArray(b.labels) ? b.labels.map(String) : [];
      const rawSeries = Array.isArray(b.series) ? b.series : [];
      // Same cap as artifact-schema.js: total points <= 60, evaluated client
      // side because the persisted arguments are never rewritten by the host.
      const perSeries = Math.max(1, Math.floor(60 / Math.max(1, rawSeries.length)));
      const labels = rawLabels.slice(0, perSeries);
      const series = rawSeries.map(s => ({ ...s, values: (s.values ?? []).slice(0, perSeries) }));
      if (!labels.length || !series.length) {
        return h('div', { className: 'dsa-sub' }, 'chart: no data');
      }
      const W = 560;
      const H = 220;
      const PAD = { l: 36, r: 12, t: 14, b: 30 };
      const iw = W - PAD.l - PAD.r;
      const ih = H - PAD.t - PAD.b;
      const n = labels.length;
      const finite = series.map(s => (s.values ?? []).map(v => (typeof v === 'number' && Number.isFinite(v) ? v : 0)));
      const dataMax = Math.max(1, ...finite.flat());
      const yMax = typeof b.yMax === 'number' && b.yMax > 0 ? b.yMax : dataMax;

      const shapes = [];
      if (b.kind === 'line') {
        finite.forEach((vals, si) => {
          const color = CHART_COLORS[si % CHART_COLORS.length];
          const pts = vals.map((v, xi) => {
            const x = PAD.l + (n === 1 ? iw / 2 : (xi / (n - 1)) * iw);
            const y = PAD.t + ih - Math.max(0, Math.min(1, v / yMax)) * ih;
            return [x, y];
          });
          shapes.push(h('polyline', {
            key: `pl${si}`,
            points: pts.map(p => p.join(',')).join(' '),
            fill: 'none',
            stroke: color,
            strokeWidth: 2,
          }));
          pts.forEach((p, xi) => shapes.push(h('circle', {
            key: `d${si}-${xi}`, cx: p[0], cy: p[1], r: 3, fill: color,
          })));
        });
      } else {
        const groupW = iw / n;
        const bw = Math.max(2, Math.min(18, (groupW - 8) / Math.max(1, series.length)));
        finite.forEach((vals, si) => {
          const color = CHART_COLORS[si % CHART_COLORS.length];
          vals.forEach((v, xi) => {
            const hh = Math.max(0, Math.min(1, v / yMax)) * ih;
            shapes.push(h('rect', {
              key: `r${si}-${xi}`,
              x: PAD.l + xi * groupW + groupW / 2 - (bw * series.length) / 2 + si * bw,
              y: PAD.t + ih - hh,
              width: Math.max(1, bw - 2),
              height: hh,
              rx: 2,
              fill: color,
            }));
          });
        });
      }

      const every = Math.max(1, Math.ceil(n / 8));
      const axis = [
        h('line', { key: 'ax', x1: PAD.l, y1: PAD.t + ih, x2: PAD.l + iw, y2: PAD.t + ih,
          stroke: 'var(--dsw-alias-border-l1, rgba(128,128,128,.3))' }),
        h('line', { key: 'ay', x1: PAD.l, y1: PAD.t, x2: PAD.l, y2: PAD.t + ih,
          stroke: 'var(--dsw-alias-border-l1, rgba(128,128,128,.3))' }),
        h('text', { key: 'ymax', x: 4, y: PAD.t + 8, fontSize: 10,
          fill: 'var(--dsw-alias-label-tertiary, #999)' }, String(yMax)),
      ];
      labels.forEach((label, xi) => {
        if (xi % every !== 0) return;
        const x = PAD.l + (n === 1 ? iw / 2 : (xi / (n - 1)) * iw);
        axis.push(h('text', { key: `xl${xi}`, x, y: PAD.t + ih + 16, fontSize: 10,
          textAnchor: 'middle', fill: 'var(--dsw-alias-label-tertiary, #999)' }, label));
      });

      return h('div', { className: 'dsa-chart' },
        b.title ? h('div', { className: 'dsa-chart-title' }, String(b.title)) : null,
        h('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', height: 'auto', role: 'img' },
          ...axis, ...shapes),
        series.length > 1 || series[0]?.name
          ? h('div', { className: 'dsa-legend' },
              series.map((s, si) => h('span', { key: si, className: 'dsa-legend-item' },
                h('span', { className: 'dsa-swatch', style: { background: CHART_COLORS[si % CHART_COLORS.length] } }),
                String(s.name ?? `series ${si + 1}`))))
          : null,
        b.note ? h('div', { className: 'dsa-chart-note' }, String(b.note)) : null);
    }

    // All flashcard interaction is local state: zero network requests.
    function FlashcardsBlock({ b, i, st }) {
      const cards = Array.isArray(b.cards) ? b.cards : [];
      if (!cards.length) return null;
      const n = cards.length;
      const idx = Math.min(st.index, n - 1);
      const card = cards[idx] ?? {};
      const isMastered = st.mastered.includes(idx);

      const go = (delta) => {
        st.setIndex((v) => (((Math.min(v, n - 1)) + delta + n) % n));
        st.setFlipped(false);
      };
      const shuffle = () => {
        st.setIndex(Math.floor(Math.random() * n));
        st.setFlipped(false);
      };
      const toggleMastered = () => {
        st.setMastered((m) => (m.includes(idx) ? m.filter((x) => x !== idx) : [...m, idx]));
      };
      const flip = () => st.setFlipped((v) => !v);

      return h('div', null,
        h('div', {
          className: 'dsa-flash',
          role: 'button',
          tabIndex: 0,
          'aria-pressed': st.flipped,
          onClick: flip,
          onKeyDown: (e) => {
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
          },
        },
          card.tag ? h('div', { className: 'dsa-flash-tag' }, String(card.tag)) : null,
          h('div', { className: st.flipped ? 'dsa-flash-a' : 'dsa-flash-q' },
            String(st.flipped ? (card.answer ?? '') : (card.question ?? ''))),
          h('div', { className: 'dsa-flash-hint' },
            st.flipped ? '' : t('flipHint'))),
        h('div', { className: 'dsa-flash-bar' },
          h('button', { type: 'button', className: 'dsa-btn', onClick: () => go(-1) }, t('prev')),
          h('button', { type: 'button', className: 'dsa-btn', onClick: () => go(1) }, t('next')),
          h('button', { type: 'button', className: 'dsa-btn', onClick: shuffle }, t('shuffle')),
          h('button', {
            type: 'button',
            className: 'dsa-btn',
            'data-primary': String(!isMastered),
            onClick: toggleMastered,
          }, isMastered ? `✓ ${t('masteredBadge')}` : t('markMastered')),
          h('span', { className: 'dsa-sub' }, `${idx + 1} / ${n}`),
          isMastered ? h('span', { className: 'dsa-badge' }, t('masteredBadge')) : null),
        h('div', { className: 'dsa-sub' }, t('masteredNote', st.mastered.length, n)));
    }

    function renderBlock(b, i, st) {
      if (!b || typeof b !== 'object') {
        return h('div', { key: i, className: 'dsa-sub' }, t('unsupported', typeof b));
      }
      switch (b.type) {
        case 'heading': {
          const level = Number.isInteger(b.level) && b.level >= 1 && b.level <= 6 ? b.level : 1;
          return h(`h${level}`, { key: i, className: 'dsa-block', style: { margin: '10px 0 4px' } },
            String(b.text ?? ''));
        }
        case 'text':
          return h(TextBlock, { key: i, b, i });
        case 'list': {
          const items = Array.isArray(b.items) ? b.items : [];
          const children = items.map((it, j) => h('li', { key: j }, ...renderInline(String(it ?? ''), `li${i}-${j}`)));
          return h('div', { key: i, className: 'dsa-block' },
            b.ordered ? h('ol', null, children) : h('ul', null, children));
        }
        case 'callout':
          return h('div', { key: i, className: 'dsa-callout', 'data-tone': b.tone ?? 'info' },
            b.title ? h('div', { className: 'dsa-callout-title' }, String(b.title)) : null,
            h('div', { className: 'dsa-callout-body' }, ...renderInline(String(b.text ?? ''), `c${i}`)));
        case 'code':
          return h('div', { key: i },
            b.filename ? h('div', { className: 'dsa-code-name' }, String(b.filename)) : null,
            h('pre', { className: 'dsa-code' }, h('code', null, String(b.code ?? ''))));
        case 'stat': {
          const items = Array.isArray(b.items) ? b.items : [];
          return h('div', { key: i, className: 'dsa-stats' },
            items.map((item, j) => h('div', { key: j, className: 'dsa-stat' },
              h('div', { className: 'dsa-stat-label' }, String(item?.label ?? '')),
              h('div', { className: 'dsa-stat-value' }, String(item?.value ?? '')),
              item?.delta ? h('div', { className: 'dsa-stat-delta' }, String(item.delta)) : null)));
        }
        case 'table': {
          const columns = Array.isArray(b.columns) ? b.columns : [];
          // The host cannot rewrite tool arguments, so the truncation promised
          // by the schema warning is enforced here, with the same limit.
          const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 200);
          return h('div', { key: i, className: 'dsa-table-wrap' },
            h('table', { className: 'dsa-table' },
              h('thead', null, h('tr', null,
                columns.map((c, j) => h('th', { key: j }, String(c))))),
              h('tbody', null,
                rows.map((r, ri) => h('tr', { key: ri },
                  (Array.isArray(r) ? r : []).map((cell, ci) => h('td', { key: ci }, String(cell ?? ''))))))));
        }
        case 'chart':
          return h(ChartBlock, { key: i, b, i });
        case 'flashcards':
          return h(FlashcardsBlock, { key: i, b, i, st });
        case 'divider':
          return h('hr', { key: i, className: 'dsa-divider' });
        default:
          return h('div', { key: i, className: 'dsa-sub' }, t('unsupported', String(b.type)));
      }
    }

    // One card owns its own flashcard state and its own progressive reveal, so
    // multiple artifacts in one reply never share an index or a "mastered" set.
    function ArtifactCard({ item }) {
      const args = item.args;
      const blocks = Array.isArray(args.blocks) ? args.blocks : [];
      const [index, setIndex] = React.useState(0);
      const [flipped, setFlipped] = React.useState(false);
      const [mastered, setMastered] = React.useState([]);
      const [shown, setShown] = React.useState(0);

      React.useEffect(() => {
        setIndex(0);
        setFlipped(false);
        setMastered([]);
        setShown(0);
        const reduce = typeof window !== 'undefined'
          && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
          setShown(blocks.length);
          return undefined;
        }
        let count = 0;
        // 31 blocks should finish in ~1.2s, not 1.4s+; long documents speed the
        // cadence up instead of turning the reveal into a slideshow.
        const step = Math.max(18, Math.min(45, Math.floor(1200 / Math.max(1, blocks.length))));
        const timer = setInterval(() => {
          count += 1;
          setShown(count);
          if (count >= blocks.length) clearInterval(timer);
        }, step);
        return () => clearInterval(timer);
      }, [item.callId, blocks.length]);

      const st = { index, setIndex, flipped, setFlipped, mastered, setMastered };
      const head = [
        h('div', { className: 'dsa-title', key: 'title' }, String(args.title ?? t('untitled'))),
        h('div', { className: 'dsa-sub', key: 'sub' },
          `${String(args.kind ?? '')} · ${blocks.length} ${t('blocksUnit')}`),
        typeof args.baseRevision === 'number' && args.baseRevision > 0
          ? h('span', { className: 'dsa-badge', key: 'rev' }, t('updated', args.baseRevision))
          : null,
      ];

      return h('div', { className: 'dsa-row' },
        h('div', { className: 'dsa-head' }, head),
        blocks.slice(0, shown).map((b, i) => h('div', { key: i, className: 'dsa-reveal' },
          renderBlock(b, i, st))));
    }

    // The tool row is the artifact's natural place in the reply: prose, card,
    // prose again. It renders once (no turn-tail copy), and the card itself
    // animates in and reveals block by block so it reads as part of the answer.
    function ArtifactRow(props) {
      const { phase, block } = props;
      // Wait for the settled call: a card that pops in from a half-streamed
      // argument string would flicker, and the reply is still being written.
      if (phase !== 'result') return null;
      const raw = block && block.call && block.call.argsRaw;
      const args = parse(raw);
      const callId = String((block && block.callId) || (block && block.call && block.call.callId) || 'artifact');
      if (!args) return null;
      return h(ArtifactCard, { item: { callId, args } });
    }

    function insertStyles(css) {
      const node = document.createElement('style');
      node.textContent = css;
      node.setAttribute('data-dsh-carddeck', '');
      document.head.appendChild(node);
      return () => { node.remove(); };
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => insertStyles(CSS));
        ctx.effect(() => ctx.locale.register(NS, DICTS));
        try {
          const bound = ctx.locale.bind(NS);
          if (typeof bound === 'function') {
            t = (key, ...args) => fmt(bound(key) ?? DICTS.zh[key] ?? key, ...args);
          }
        } catch {
          // keep the zh fallback
        }

        // The artifact sits where the call sits in the reply, so prose and
        // cards interleave (text → card → text). It renders once: there is no
        // turn-tail copy to appear a second time.
        try {
          ctx.slots.inject(SLOT, () => ctx.slots.register(
            { name: SLOT, key: 'artifact', locale: NS },
            ArtifactRow,
          ));
        } catch (error) {
          console.error('[dsh-carddeck] tool.call.toolview unavailable:', error);
        }
      },
    };
  },
});
