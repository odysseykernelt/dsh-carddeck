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
/* Colored inline text: semantic names only, state tokens with fallbacks. */
.dsa-color-blue { color: var(--dsw-alias-state-info-primary, #3b82f6); }
.dsa-color-cyan { color: #0ca6b8; }
.dsa-color-green { color: var(--dsw-alias-state-success-primary, #12b886); }
.dsa-color-orange { color: #d9480f; }
.dsa-color-purple { color: #9c36b5; }
.dsa-color-pink { color: #d6336c; }
.dsa-color-gray { color: var(--dsw-alias-label-secondary, #888); }
.dsa-color-success { color: var(--dsw-alias-state-success-primary, #12b886); }
.dsa-color-warning { color: var(--dsw-alias-state-warning-primary, #b7791f); }
.dsa-color-danger { color: var(--dsw-alias-state-error-primary, #e5484d); }
.dsa-icon { flex: none; }
/* checklist */
.dsa-check-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;
  margin: 8px 0 4px; }
.dsa-progress { height: 6px; border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, rgba(128,128,128,.15));
  overflow: hidden; margin: 4px 0 8px; }
.dsa-progress-bar { height: 100%; border-radius: 999px;
  background: var(--dsw-alias-state-success-primary, #12b886);
  transition: width .18s ease-out; }
.dsa-check-group { margin: 8px 0; }
.dsa-check-group-title { font-size: 12px; font-weight: 600;
  color: var(--dsw-alias-label-secondary, #888); margin: 6px 0 2px; }
.dsa-check-item { display: flex; align-items: center; gap: 8px; padding: 4px 0;
  cursor: pointer; font-size: 13px; }
.dsa-check-item input { accent-color: var(--dsw-alias-state-success-primary, #12b886);
  width: 15px; height: 15px; margin: 0; flex: none; }
.dsa-check-text { flex: 1; }
.dsa-check-text[data-done="true"] { text-decoration: line-through; opacity: .55; }
/* options */
.dsa-opt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px; margin: 8px 0; }
.dsa-opt-card { border: 1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.25));
  border-radius: 10px; padding: 10px 12px; cursor: pointer;
  background: var(--dsw-alias-bg-layer-1, transparent); }
.dsa-opt-card:hover { background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.06)); }
.dsa-opt-card:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, #4c8dff);
  outline-offset: 1px; }
.dsa-opt-card[data-selected="true"] { border-color: var(--dsw-alias-state-info-primary, #3b82f6);
  box-shadow: 0 0 0 1px var(--dsw-alias-state-info-primary, #3b82f6); }
.dsa-opt-title { display: flex; align-items: center; gap: 6px; font-weight: 600;
  font-size: 13px; }
.dsa-opt-check { margin-left: auto; color: var(--dsw-alias-state-success-primary, #12b886); }
.dsa-opt-badge { display: inline-flex; align-items: center; gap: 3px; font-size: 11px;
  font-weight: 500; color: var(--dsw-alias-state-warning-primary, #b7791f); }
.dsa-opt-desc { font-size: 12px; color: var(--dsw-alias-label-secondary, #888);
  margin-top: 4px; }
.dsa-opt-cols { display: flex; gap: 12px; margin-top: 6px; font-size: 12px; }
.dsa-opt-cols > div { flex: 1; min-width: 0; }
.dsa-opt-col-h { font-size: 11px; color: var(--dsw-alias-label-tertiary, #999);
  margin-bottom: 2px; }
.dsa-opt-cols ul { margin: 0; padding-left: 16px; }
/* image */
.dsa-images { display: grid; gap: 10px; margin: 8px 0; }
.dsa-images[data-layout="grid"] { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
.dsa-images[data-layout="row"] { display: flex; flex-wrap: wrap; }
.dsa-images[data-layout="row"] .dsa-img { width: 240px; }
.dsa-img { margin: 0; }
.dsa-img-frame { aspect-ratio: 4 / 3; border-radius: 8px; overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.2));
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,.06));
  display: flex; align-items: center; justify-content: center; }
.dsa-img-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
.dsa-img-fallback { display: flex; flex-direction: column; align-items: center; gap: 6px;
  color: var(--dsw-alias-label-tertiary, #999); font-size: 12px; }
.dsa-img-cap { margin-top: 4px; font-size: 12px; }
.dsa-img-title { color: var(--dsw-alias-label-primary, inherit); }
.dsa-img-link { margin-left: 6px; color: var(--dsw-alias-state-info-primary, #3b82f6); }
/* mindmap */
.dsa-mindmap { overflow-x: auto; margin: 8px 0; }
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
        required: '必做',
        checklistProgress: '%s/%s 完成',
        localStateNote: '勾选与选择仅保留在当前页面，刷新或重开后重置',
        chooseOne: '单选',
        chooseMany: '多选',
        recommended: '推荐',
        pros: '优点',
        cons: '缺点',
        confirm: '确认选择',
        optionsConfirmed: '已选择：%s（仅本地状态，不会发送）',
        openImage: '来源',
        imageFailed: '图片加载失败',
        licenseUnknown: '许可未确认',
        fenceStreaming: '卡片生成中…',
        fenceInvalid: '卡片 JSON 不合法，按原始代码显示',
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
        required: 'Required',
        checklistProgress: '%s/%s done',
        localStateNote: 'Checks and selections live on this page only and reset on reload',
        chooseOne: 'Single choice',
        chooseMany: 'Multiple choice',
        recommended: 'Recommended',
        pros: 'Pros',
        cons: 'Cons',
        confirm: 'Confirm',
        optionsConfirmed: 'Selected: %s (local only, nothing is sent)',
        openImage: 'Source',
        imageFailed: 'Image failed to load',
        licenseUnknown: 'License unconfirmed',
        fenceStreaming: 'Building card…',
        fenceInvalid: 'Card JSON is invalid; showing the raw fence',
      },
    };

    function fmt(template, ...vals) {
      let i = 0;
      return String(template).replace(/%s/g, () => (i < vals.length ? String(vals[i++]) : '%s'));
    }

    // Bound in apply() via ctx.locale.bind(NS); until then fall back to zh so
    // the component never crashes on a host without the locale service.
    let t = (key, ...args) => fmt(DICTS.zh[key] ?? key, ...args);

    // Hand-drawn line icons (original sheet in assets/ui-line-icons.svg).
    // Path data is inlined so the component stays a single self-contained
    // bundle; stroke follows currentColor and inherits the theme.
    const ICONS = {
      star: { paths: ['m40 8 9 21 23 2-18 15 6 23-20-13-20 13 6-23L8 31l23-2Z'] },
      check: { circle: { cx: 40, cy: 40, r: 31 }, paths: ['m23 40 11 12 24-27'] },
      warning: { paths: ['M40 8 72 66H8Z', 'M40 28v18M40 56h.5'] },
    };

    function Icon({ name, size = 14, className }) {
      const def = ICONS[name];
      if (!def) return null;
      return h('svg', {
        viewBox: '0 0 80 80', width: size, height: size,
        className: className ?? 'dsa-icon', 'aria-hidden': 'true',
        fill: 'none', stroke: 'currentColor', strokeWidth: 6,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
        def.circle ? h('circle', def.circle) : null,
        (def.paths ?? []).map((d, k) => h('path', { key: k, d })));
    }

    function parse(value) {
      try { return JSON.parse(value); } catch { return null; }
    }

    // Markdown subset: **bold**, *italic*, `code`, [text](url) → text + full
    // URL (no navigation in v1). Anything else passes through verbatim.
    const INLINE_RE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\n]+\))/g;

    // {{color:name|text}} — semantic color names only (mirrors TEXT_COLORS in
    // artifact-schema.js). Unknown colors and malformed tokens stay literal.
    const COLOR_TOKEN_RE = /\{\{color:([a-z]+)\|([^}]*)\}\}/g;
    const TEXT_COLORS = ['blue', 'cyan', 'green', 'orange', 'purple', 'pink', 'gray', 'success', 'warning', 'danger'];
    const CODE_SPAN_RE = /(`[^`\n]+`)/g;

    function renderInlineTokens(text, keyPrefix) {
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

    // renderInline = code-span protection + color tokens + inline markdown.
    // Priority: `code` wins over everything (a {{color:..}} inside a code
    // span is literal); color tokens then apply per remaining plain segment.
    function renderInline(text, keyPrefix) {
      const segments = [];
      let last = 0;
      let m;
      CODE_SPAN_RE.lastIndex = 0;
      while ((m = CODE_SPAN_RE.exec(text)) !== null) {
        if (m.index > last) segments.push({ code: false, text: text.slice(last, m.index) });
        segments.push({ code: true, text: m[0] });
        last = m.index + m[0].length;
      }
      if (last < text.length) segments.push({ code: false, text: text.slice(last) });

      const nodes = [];
      let k = 0;
      for (const seg of segments) {
        if (seg.code) {
          nodes.push(h('code', { key: keyPrefix + k++ }, seg.text.slice(1, -1)));
          continue;
        }
        let segLast = 0;
        COLOR_TOKEN_RE.lastIndex = 0;
        let cm;
        while ((cm = COLOR_TOKEN_RE.exec(seg.text)) !== null) {
          if (cm.index > segLast) {
            nodes.push(...renderInlineTokens(seg.text.slice(segLast, cm.index), `${keyPrefix}${k++}-`));
          }
          const [, name, body] = cm;
          if (TEXT_COLORS.includes(name) && body.length > 0) {
            nodes.push(h('span', { key: keyPrefix + k++, className: `dsa-color-${name}` },
              ...renderInlineTokens(body, `${keyPrefix}${k}-`)));
          } else {
            nodes.push(cm[0]); // unknown color / empty body: keep literal text
          }
          segLast = cm.index + cm[0].length;
        }
        if (segLast < seg.text.length) {
          nodes.push(...renderInlineTokens(seg.text.slice(segLast), `${keyPrefix}${k++}-`));
        }
      }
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

    // Checklist: grouped tasks, native checkboxes, local state only. The
    // progress bar derives from the check set; nothing is persisted or sent.
    function ChecklistBlock({ b, i }) {
      const groups = Array.isArray(b.groups) ? b.groups : [];
      const all = [];
      for (const g of groups) {
        for (const it of (Array.isArray(g?.items) ? g.items : [])) all.push(it);
      }
      const seed = all.filter(it => it && it.initialChecked === true).map(it => String(it.id));
      const [checked, setChecked] = React.useState(seed);
      const total = all.length;
      const done = all.filter(it => it && checked.includes(String(it.id))).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const toggle = (id) => {
        setChecked((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
      };

      return h('div', { className: 'dsa-block' },
        h('div', { className: 'dsa-check-head' },
          b.title ? h('span', { className: 'dsa-chart-title' }, String(b.title)) : null,
          h('span', { className: 'dsa-sub' }, t('checklistProgress', done, total))),
        h('div', {
          className: 'dsa-progress', role: 'progressbar',
          'aria-valuenow': done, 'aria-valuemin': 0, 'aria-valuemax': total,
          'aria-label': t('checklistProgress', done, total),
        }, h('div', { className: 'dsa-progress-bar', style: { width: `${pct}%` } })),
        groups.map((g, gi) => h('div', { key: (g && g.id) ?? gi, className: 'dsa-check-group' },
          h('div', { className: 'dsa-check-group-title' }, String(g?.title ?? '')),
          (Array.isArray(g?.items) ? g.items : []).map((it, ii) => {
            const id = String(it?.id ?? ii);
            const isDone = checked.includes(id);
            return h('label', { key: id || ii, className: 'dsa-check-item' },
              h('input', { type: 'checkbox', checked: isDone, onChange: () => toggle(id) }),
              h('span', { className: 'dsa-check-text', 'data-done': String(isDone) },
                String(it?.text ?? '')),
              it?.required ? h('span', { className: 'dsa-badge' }, t('required')) : null);
          }))),
        h('div', { className: 'dsa-sub' }, t('localStateNote')));
    }

    // Options: comparable choice cards. Selection is local state with radio
    // (single) / checkbox (multiple) semantics; confirm never sends anything.
    function OptionsBlock({ b, i }) {
      const mode = b.mode === 'multiple' ? 'multiple' : 'single';
      const options = (Array.isArray(b.options) ? b.options : []).slice(0, 8);
      const [selected, setSelected] = React.useState([]);
      const [confirmed, setConfirmed] = React.useState(false);
      const role = mode === 'single' ? 'radio' : 'checkbox';
      const isSel = (id) => selected.includes(id);
      const pick = (id) => {
        setConfirmed(false);
        if (mode === 'single') { setSelected([id]); return; }
        setSelected((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
      };
      const chosenNames = options
        .filter((o) => o && isSel(String(o.id)))
        .map((o) => String(o.title ?? o.id))
        .join(mode === 'single' ? '' : '、');

      return h('div', { className: 'dsa-block' },
        h('div', { className: 'dsa-check-head' },
          b.title ? h('span', { className: 'dsa-chart-title' }, String(b.title)) : null,
          h('span', { className: 'dsa-badge' }, mode === 'single' ? t('chooseOne') : t('chooseMany'))),
        h('div', { className: 'dsa-opt-grid' },
          options.map((opt, oi) => {
            const id = String(opt?.id ?? oi);
            const sel = isSel(id);
            return h('div', {
              key: id, className: 'dsa-opt-card', role, tabIndex: 0,
              'aria-checked': sel, 'data-selected': String(sel),
              onClick: () => pick(id),
              onKeyDown: (e) => {
                if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pick(id); }
              },
            },
              h('div', { className: 'dsa-opt-title' },
                h('span', null, String(opt?.title ?? '')),
                opt?.recommended === true
                  ? h('span', { className: 'dsa-opt-badge' },
                      h(Icon, { name: 'star', size: 11 }), t('recommended'))
                  : null,
                sel ? h(Icon, { name: 'check', size: 14, className: 'dsa-opt-check' }) : null),
              opt?.description
                ? h('div', { className: 'dsa-opt-desc' }, String(opt.description)) : null,
              (Array.isArray(opt?.pros) && opt.pros.length) || (Array.isArray(opt?.cons) && opt.cons.length)
                ? h('div', { className: 'dsa-opt-cols' },
                    Array.isArray(opt?.pros) && opt.pros.length
                      ? h('div', null,
                          h('div', { className: 'dsa-opt-col-h' }, t('pros')),
                          h('ul', null, opt.pros.map((p, pk) => h('li', { key: pk }, String(p))))) : null,
                    Array.isArray(opt?.cons) && opt.cons.length
                      ? h('div', null,
                          h('div', { className: 'dsa-opt-col-h' }, t('cons')),
                          h('ul', null, opt.cons.map((c, ck) => h('li', { key: ck }, String(c))))) : null)
                : null);
          })),
        h('div', { className: 'dsa-flash-bar' },
          h('button', {
            type: 'button', className: 'dsa-btn', 'data-primary': 'true',
            disabled: selected.length === 0,
            onClick: () => setConfirmed(true),
          }, String(b.confirmLabel ?? t('confirm'))),
          confirmed
            ? h('span', { className: 'dsa-sub' }, t('optionsConfirmed', chosenNames)) : null),
        h('div', { className: 'dsa-sub' }, t('localStateNote')));
    }

    const MIND_COLORS = {
      blue: '#4c6ef5', cyan: '#15aabf', green: '#12b886', orange: '#f76707',
      purple: '#ae3ec9', pink: '#e64980', gray: '#868e96',
    };

    // Mindmap: semantic tree data → automatic SVG layout. Edges draw first so
    // lines never cover nodes; horizontal = depth on x, vertical swaps axes.
    function MindmapBlock({ b, i }) {
      const nodes = (Array.isArray(b.nodes) ? b.nodes : [])
        .slice(0, 48)
        .filter((n) => n && typeof n === 'object' && typeof n.id === 'string');
      if (!nodes.length) return h('div', { className: 'dsa-sub' }, 'mindmap: no nodes');
      const byId = new Map(nodes.map((n) => [n.id, n]));
      const childrenOf = new Map();
      let rootId = null;
      for (const n of nodes) {
        const p = n.parent == null ? null : String(n.parent);
        if (p === null) { rootId = n.id; continue; }
        if (!byId.has(p)) continue; // defensive; schema rejects this
        if (!childrenOf.has(p)) childrenOf.set(p, []);
        childrenOf.get(p).push(n.id);
      }
      if (rootId === null) rootId = nodes[0].id;

      const depthOf = new Map();
      const leafSeq = [];
      const visit = (id, depth) => {
        if (depthOf.has(id)) return;
        depthOf.set(id, depth);
        const kids = (childrenOf.get(id) ?? []).filter((k) => !depthOf.has(k));
        if (!kids.length) { leafSeq.push(id); return; }
        for (const k of kids) visit(k, depth + 1);
      };
      visit(rootId, 0);
      // Unreachable nodes cannot pass the schema; place them as an extra
      // column anyway so a malformed payload never white-screens the card.
      for (const n of nodes) {
        if (!depthOf.has(n.id)) { depthOf.set(n.id, 0); leafSeq.push(n.id); }
      }

      const horizontal = b.direction !== 'vertical';
      const maxDepth = Math.max(0, ...depthOf.values());
      const nodeW = Math.min(220, Math.max(72, ...nodes.map((n) => String(n.label ?? '').length * 13 + 28)));
      const nodeH = 32;
      const levelGap = 60;
      const leafGap = 22;
      const pad = 20;
      const slot = nodeH + leafGap;
      const leafIndex = new Map();
      leafSeq.forEach((id, idx) => leafIndex.set(id, idx));
      const pos = new Map();
      const place = (id) => {
        if (pos.has(id)) return;
        const kids = (childrenOf.get(id) ?? []).filter((k) => depthOf.has(k));
        if (!kids.length) {
          pos.set(id, (leafIndex.get(id) ?? 0) * slot);
          return;
        }
        for (const k of kids) place(k);
        const ys = kids.map((k) => pos.get(k));
        pos.set(id, (Math.min(...ys) + Math.max(...ys)) / 2);
      };
      place(rootId);
      for (const n of nodes) if (!pos.has(n.id)) place(n.id);

      const levelStep = (horizontal ? nodeW : nodeH) + levelGap;
      const span = Math.max(1, leafSeq.length) * slot - leafGap;
      const W = horizontal ? pad * 2 + maxDepth * levelStep + nodeW : pad * 2 + span;
      const H = horizontal ? pad * 2 + span : pad * 2 + maxDepth * levelStep + nodeH;
      const xy = (id) => {
        const d = depthOf.get(id) ?? 0;
        const p = pos.get(id) ?? 0;
        const x = horizontal ? pad + d * levelStep : pad + p;
        const y = horizontal ? pad + p : pad + d * levelStep;
        return [x, y];
      };
      const center = (id) => {
        const [x, y] = xy(id);
        return horizontal ? [x + nodeW / 2, y + nodeH / 2] : [x + nodeW / 2, y + nodeH / 2];
      };

      const edgeStroke = 'var(--dsw-alias-border-l2, rgba(128,128,128,.45))';
      const edges = [];
      for (const [pid, kids] of childrenOf) {
        const [px, py] = center(pid);
        for (const k of kids) {
          const [cx, cy] = center(k);
          const [x1, y1] = horizontal ? [px + nodeW / 2, py] : [px, py + nodeH / 2];
          const [x2, y2] = horizontal ? [cx - nodeW / 2, cy] : [cx, cy - nodeH / 2];
          const d = horizontal
            ? `M ${x1} ${y1} C ${x1 + levelGap / 2} ${y1}, ${x2 - levelGap / 2} ${y2}, ${x2} ${y2}`
            : `M ${x1} ${y1} C ${x1} ${y1 + levelGap / 2}, ${x2} ${y2 - levelGap / 2}, ${x2} ${y2}`;
          edges.push(h('path', { key: `e${pid}-${k}`, d, fill: 'none', stroke: edgeStroke, strokeWidth: 1.5 }));
        }
      }

      const shapes = nodes.map((n) => {
        const [x, y] = xy(n.id);
        const color = MIND_COLORS[n.color] ?? MIND_COLORS.gray;
        const label = String(n.label ?? '');
        return h('g', { key: n.id },
          n.note ? h('title', null, String(n.note)) : null,
          h('rect', {
            x, y, width: nodeW, height: nodeH, rx: 8,
            fill: color, fillOpacity: 0.12, stroke: color, strokeWidth: 1.5,
          }),
          h('text', {
            x: x + nodeW / 2, y: y + nodeH / 2 + 1,
            textAnchor: 'middle', dominantBaseline: 'central',
            fontSize: 12, fill: 'var(--dsw-alias-label-primary, #333)',
          }, label.length > 16 ? `${label.slice(0, 15)}…` : label));
      });

      return h('div', { className: 'dsa-mindmap' },
        b.title ? h('div', { className: 'dsa-chart-title' }, String(b.title)) : null,
        h('svg', {
          viewBox: `0 0 ${Math.max(W, 120)} ${Math.max(H, 80)}`,
          width: '100%', height: 'auto', role: 'img',
          'aria-label': String(b.title ?? 'mind map'),
        }, ...edges, ...shapes));
    }

    // SvgBlock: structured primitives only — rect / circle / line / text.
    // Attributes are mapped from a whitelist (enforced again client-side
    // because persisted arguments are never rewritten by the host); colors
    // are semantic names or #hex, never url()/style/on* payloads.
    const SVG_COLOR_MAP = MIND_COLORS;

    function svgColor(value, fallback) {
      if (typeof value !== 'string') return fallback;
      if (SVG_COLOR_MAP[value]) return SVG_COLOR_MAP[value];
      if (/^#[0-9a-fA-F]{3,8}$/.test(value)) return value;
      return fallback;
    }

    function renderSvgPrimitive(el, j) {
      const stroke = svgColor(el.stroke, '#868e96');
      const labelFill = 'var(--dsw-alias-label-primary, #333)';
      switch (el.type) {
        case 'rect': {
          const x = el.x ?? 0;
          const y = el.y ?? 0;
          const w = el.width ?? 10;
          const h = el.height ?? 10;
          return h('g', { key: j },
            h('rect', {
              x, y, width: w, height: h, rx: el.rx ?? 0,
              fill: svgColor(el.fill, 'rgba(128,128,128,.08)'), stroke,
            }),
            el.label ? h('text', {
              x: x + w / 2, y: y + h / 2, textAnchor: 'middle',
              dominantBaseline: 'central', fontSize: 12, fill: labelFill,
            }, String(el.label)) : null);
        }
        case 'circle': {
          const cx = el.cx ?? 0;
          const cy = el.cy ?? 0;
          const r = el.r ?? 8;
          return h('g', { key: j },
            h('circle', {
              cx, cy, r,
              fill: svgColor(el.fill, 'rgba(128,128,128,.08)'), stroke,
            }),
            el.label ? h('text', {
              cx, cy, textAnchor: 'middle', dominantBaseline: 'central',
              fontSize: 12, fill: labelFill,
            }, String(el.label)) : null);
        }
        case 'line':
          return h('line', {
            key: j,
            x1: el.x1 ?? 0, y1: el.y1 ?? 0, x2: el.x2 ?? 0, y2: el.y2 ?? 0,
            stroke, strokeWidth: 2, strokeLinecap: 'round',
          });
        case 'text':
          return h('text', {
            key: j,
            x: el.x ?? 0, y: el.y ?? 0, fontSize: 12,
            fill: svgColor(el.fill, labelFill),
          }, String(el.text ?? ''));
        default:
          return null;
      }
    }

    function SvgBlock({ b, i }) {
      const vb = Array.isArray(b.viewBox) && b.viewBox.length === 4 ? b.viewBox : [0, 0, 480, 240];
      const els = (Array.isArray(b.elements) ? b.elements : []).slice(0, 80);
      return h('div', { className: 'dsa-chart' },
        b.title ? h('div', { className: 'dsa-chart-title' }, String(b.title)) : null,
        h('svg', {
          viewBox: vb.map((v) => (Number.isFinite(v) ? v : 0)).join(' '),
          width: '100%', height: 'auto', role: 'img',
          'aria-label': String(b.title ?? 'diagram'),
        }, els.map((el, j) => (el && typeof el === 'object' ? renderSvgPrimitive(el, j) : null))));
    }

    // Image block: display-only. https URLs, fixed aspect frame, lazy loading,
    // failure placeholder, and attribution/license/next-to-source caption.
    function ImageItem({ img }) {
      const [failed, setFailed] = React.useState(false);
      const meta = [
        img?.attribution ? String(img.attribution) : null,
        String(img?.license ?? t('licenseUnknown')),
      ].filter(Boolean).join(' · ');
      return h('figure', { className: 'dsa-img' },
        h('div', { className: 'dsa-img-frame' },
          failed || !img?.url
            ? h('div', { className: 'dsa-img-fallback' },
                h(Icon, { name: 'warning', size: 22 }),
                h('span', null, t('imageFailed')))
            : h('img', {
                src: String(img.url), alt: String(img.alt ?? ''),
                loading: 'lazy', referrerPolicy: 'no-referrer',
                onError: () => setFailed(true),
              })),
        h('figcaption', { className: 'dsa-img-cap' },
          img?.caption ? h('div', { className: 'dsa-img-title' }, String(img.caption)) : null,
          h('div', { className: 'dsa-sub' },
            h('span', null, meta),
            img?.pageUrl
              ? h('a', {
                  className: 'dsa-img-link', href: String(img.pageUrl),
                  target: '_blank', rel: 'noreferrer noopener',
                }, t('openImage'))
              : null)));
    }

    function ImageBlock({ b, i }) {
      const images = (Array.isArray(b.images) ? b.images : []).slice(0, LIMITS_SAFE.maxImages);
      if (!images.length) return null;
      const layout = b.layout === 'row' ? 'row' : 'grid';
      return h('div', { className: 'dsa-block' },
        b.title ? h('div', { className: 'dsa-chart-title' }, String(b.title)) : null,
        h('div', { className: 'dsa-images', 'data-layout': layout },
          images.map((img, j) => h(ImageItem, { key: j, img }))));
    }

    const LIMITS_SAFE = { maxImages: 6 };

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
        case 'mindmap':
          return h(MindmapBlock, { key: i, b, i });
        case 'checklist':
          return h(ChecklistBlock, { key: i, b, i });
        case 'options':
          return h(OptionsBlock, { key: i, b, i });
        case 'svg':
          return h(SvgBlock, { key: i, b, i });
        case 'image':
          return h(ImageBlock, { key: i, b, i });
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

    // Second way in: a ```card fence goes INSIDE the final reply text, so it
    // lands in the conversation area with prose above and below, and streams
    // as part of the answer instead of a step that collapses after the turn.
    // While the fence is still streaming a quiet note holds its place; once
    // the JSON parses, the same block renderer draws the card.
    function CardFenceLayer(props) {
      const { code, streaming, children } = props;
      const parsed = parse(code);
      const src = Array.isArray(parsed) ? { blocks: parsed } : parsed;
      const args = src && Array.isArray(src.blocks)
        ? {
            kind: typeof src.kind === 'string' ? src.kind : 'document',
            title: typeof src.title === 'string' ? src.title : '',
            blocks: src.blocks,
            baseRevision: typeof src.baseRevision === 'number' ? src.baseRevision : undefined,
          }
        : null;
      if (!args) {
        if (streaming) return h('div', { className: 'dsa-sub' }, t('fenceStreaming'));
        return children ?? h('div', { className: 'dsa-sub' }, t('fenceInvalid'));
      }
      return h(ArtifactCard, { item: { callId: 'fence', args } });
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

        // Fence route: markdown text can carry small cards inline, so one
        // reply can be prose → card → prose → card without any tool step.
        try {
          ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register(
            { name: 'conversation.chat.markdown.fence', key: 'card', id: 'dsh-carddeck/fence/card', locale: NS },
            CardFenceLayer,
          ));
        } catch (error) {
          console.error('[dsh-carddeck] markdown.fence unavailable:', error);
        }
      },
    };
  },
});
