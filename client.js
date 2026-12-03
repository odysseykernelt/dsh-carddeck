/**
 * dsh-carddeck — browser half.
 *
 * Turns a ```card fence inside the reply text into an interactive card. The
 * fence body is part of the assistant message, so the card lives in the
 * conversation area (prose above and below) and survives reload / replay /
 * fork — nothing sits in the execution steps to be folded away. Flashcard
 * state is local React state only: flip / prev / next / shuffle / mastered
 * send ZERO requests (verify in the network panel).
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
.dsa-card-error { border: 1px solid var(--dsw-alias-state-error-primary, #e5484d);
  border-radius: 10px; padding: 10px 12px; margin: 4px 0;
  background: var(--dsw-alias-state-error-soft, rgba(229,72,77,.06)); }
.dsa-card-error .dsa-title { color: var(--dsw-alias-state-error-primary, #e5484d); }
.dsa-card-error .dsa-sub { word-break: break-all; }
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
        fenceSchemaInvalid: '卡片数据不符合协议',
        warningsBadge: '%s 条警告',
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
        fenceSchemaInvalid: 'Card data does not match the protocol',
        warningsBadge: '%s warnings',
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

    // ------------------------------------------------------------------
    // INLINED COPY of artifact-schema.js (validateCardFence and every
    // validator it calls). The browser bundle is evaluated as a single
    // classic script by the host ModuleLoader, so it cannot import the
    // schema module — this copy is the enforceable gate on the render path.
    // DO NOT EDIT BY HAND: port changes from artifact-schema.js, and let
    // test/fence-parse.test.js fail when the two LIMITS tables drift apart.
    // ------------------------------------------------------------------
    const FENCE_LIMITS = {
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
      fenceSoftChars: 3800,
      fenceSoftBlocks: 8,
    };

    const FENCE_BLOCKS = ['heading', 'text', 'list', 'callout', 'code', 'stat', 'table', 'chart', 'flashcards', 'mindmap', 'checklist', 'options', 'image', 'svg', 'divider'];
    const FENCE_KINDS = ['document', 'flashcards', 'dashboard'];
    const FENCE_CALLOUT_TONES = ['info', 'success', 'warning', 'danger'];
    const FENCE_CHART_KINDS = ['bar', 'line'];
    const FENCE_SEMANTIC_COLORS = ['blue', 'cyan', 'green', 'orange', 'purple', 'pink', 'gray'];
    const FENCE_SVG_KINDS = ['rect', 'circle', 'line', 'text'];
    const FENCE_SVG_KEYS = {
      rect: ['x', 'y', 'width', 'height', 'rx', 'fill', 'stroke', 'label'],
      circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'label'],
      line: ['x1', 'y1', 'x2', 'y2', 'stroke'],
      text: ['x', 'y', 'text', 'fill'],
    };
    const FENCE_SVG_COORD_LIMIT = 10000;
    const FENCE_HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

    function fenceFail(code, message, hint) {
      const out = { ok: false, code, message, warnings: [] };
      if (hint !== undefined) out.hint = hint;
      return out;
    }

    function fenceUtf8Length(text) {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
      return unescape(encodeURIComponent(text)).length;
    }

    function fenceIsStr(v) {
      return typeof v === 'string';
    }

    function fenceFieldTooLong(value, limit) {
      return fenceIsStr(value) && value.length > limit;
    }

    function fenceBlocksDepth(blocks, level = 1) {
      let max = level;
      for (const b of blocks) {
        if (b && Array.isArray(b.children) && b.children.length > 0) {
          max = Math.max(max, fenceBlocksDepth(b.children, level + 1));
        }
      }
      return max;
    }

    function fenceValidateBlock(raw, index, warnings) {
      const b = raw && typeof raw === 'object' ? raw : null;
      if (!b) return fenceFail('ARTIFACT_BAD_PROP', `blocks[${index}] must be an object`);
      const at = `blocks[${index}]`;

      // Unknown type degrades to a placeholder; warn, do not fail.
      if (!FENCE_BLOCKS.includes(b.type)) {
        warnings.push(`${at}: unknown type "${String(b.type)}", rendered as placeholder`);
        return { ok: true };
      }

      switch (b.type) {
        case 'heading': {
          if (!fenceIsStr(b.text) || !b.text) return fenceFail('ARTIFACT_BAD_PROP', `${at}.text is required`);
          if (fenceFieldTooLong(b.text, FENCE_LIMITS.maxField)) return fenceFail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${FENCE_LIMITS.maxField} chars`);
          if (b.level !== undefined && (!Number.isInteger(b.level) || b.level < 1 || b.level > 6)) {
            return fenceFail('ARTIFACT_BAD_PROP', `${at}.level must be an integer 1..6`);
          }
          return { ok: true };
        }
        case 'text': {
          if (!fenceIsStr(b.text)) return fenceFail('ARTIFACT_BAD_PROP', `${at}.text is required`);
          if (b.text.length > FENCE_LIMITS.maxText) return fenceFail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${FENCE_LIMITS.maxText} chars`);
          return { ok: true };
        }
        case 'list': {
          if (!Array.isArray(b.items) || !b.items.every(fenceIsStr)) return fenceFail('ARTIFACT_BAD_PROP', `${at}.items must be an array of strings`);
          return { ok: true };
        }
        case 'callout': {
          if (b.tone !== undefined && !FENCE_CALLOUT_TONES.includes(b.tone)) {
            return fenceFail('ARTIFACT_BAD_PROP', `${at}.tone must be one of ${FENCE_CALLOUT_TONES.join('|')}`);
          }
          if (!fenceIsStr(b.text) || !b.text) return fenceFail('ARTIFACT_BAD_PROP', `${at}.text is required`);
          if (b.text.length > FENCE_LIMITS.maxText) return fenceFail('ARTIFACT_TOO_LARGE', `${at}.text exceeds ${FENCE_LIMITS.maxText} chars`);
          return { ok: true };
        }
        case 'code': {
          if (!fenceIsStr(b.code) || !b.code) return fenceFail('ARTIFACT_BAD_PROP', `${at}.code is required`);
          if (b.code.length > FENCE_LIMITS.maxField) return fenceFail('ARTIFACT_TOO_LARGE', `${at}.code exceeds ${FENCE_LIMITS.maxField} chars`);
          return { ok: true };
        }
        case 'stat': {
          if (!Array.isArray(b.items) || b.items.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${at}.items must be a non-empty array`);
          for (const [i, item] of b.items.entries()) {
            if (!item || !fenceIsStr(item.label) || !fenceIsStr(item.value)) {
              return fenceFail('ARTIFACT_BAD_PROP', `${at}.items[${i}] needs string label and value`);
            }
          }
          return { ok: true };
        }
        case 'table': {
          if (!Array.isArray(b.columns) || b.columns.length === 0 || !b.columns.every(fenceIsStr)) {
            return fenceFail('ARTIFACT_BAD_PROP', `${at}.columns must be a non-empty array of strings`);
          }
          if (b.rows !== undefined && (!Array.isArray(b.rows) || !b.rows.every(r => Array.isArray(r)))) {
            return fenceFail('ARTIFACT_BAD_PROP', `${at}.rows must be an array of arrays`);
          }
          return { ok: true };
        }
        case 'chart':
          return fenceValidateChart(b, at, warnings);
        case 'flashcards': {
          if (!Array.isArray(b.cards)) return fenceFail('ARTIFACT_BAD_PROP', `${at}.cards must be an array`);
          if (b.cards.length > FENCE_LIMITS.maxCards) {
            return fenceFail('ARTIFACT_TOO_MANY_CARDS', `${at}.cards has ${b.cards.length}, limit ${FENCE_LIMITS.maxCards}`, 'split into multiple flashcards blocks');
          }
          for (const [i, card] of b.cards.entries()) {
            if (!card || !fenceIsStr(card.question) || !fenceIsStr(card.answer)) {
              return fenceFail('ARTIFACT_BAD_PROP', `${at}.cards[${i}] needs string question and answer`);
            }
          }
          return { ok: true };
        }
        case 'mindmap':
          return fenceValidateMindmap(b, at);
        case 'checklist':
          return fenceValidateChecklist(b, at);
        case 'options':
          return fenceValidateOptions(b, at);
        case 'image':
          return fenceValidateImage(b, at);
        case 'svg':
          return fenceValidateSvg(b, at);
        case 'divider':
          return { ok: true };
        default:
          return { ok: true };
      }
    }

    function fenceValidateChart(b, at, warnings) {
      if (b.kind !== undefined && !FENCE_CHART_KINDS.includes(b.kind)) {
        return fenceFail('ARTIFACT_BAD_CHART', `${at}.kind must be one of ${FENCE_CHART_KINDS.join('|')}`);
      }
      if (!Array.isArray(b.labels) || b.labels.length === 0) return fenceFail('ARTIFACT_BAD_CHART', `${at}.labels must be a non-empty array`);
      if (!Array.isArray(b.series) || b.series.length === 0) return fenceFail('ARTIFACT_BAD_CHART', `${at}.series must be a non-empty array`);
      if (b.series.length > FENCE_LIMITS.maxChartSeries) {
        return fenceFail('ARTIFACT_BAD_CHART', `${at}.series has ${b.series.length}, limit ${FENCE_LIMITS.maxChartSeries}`);
      }
      for (const [i, s] of b.series.entries()) {
        if (!s || !Array.isArray(s.values) || !s.values.every(v => typeof v === 'number' && Number.isFinite(v))) {
          return fenceFail('ARTIFACT_BAD_CHART', `${at}.series[${i}].values must be an array of finite numbers`);
        }
        if (s.values.length !== b.labels.length) {
          return fenceFail('ARTIFACT_BAD_CHART', `${at}.series[${i}].values has ${s.values.length} entries but labels has ${b.labels.length}; lengths must match`);
        }
      }
      const points = b.labels.length * b.series.length;
      if (points > FENCE_LIMITS.maxChartPoints) {
        warnings.push(`${at}: ${points} data points exceed ${FENCE_LIMITS.maxChartPoints}, truncated in the renderer`);
      }
      return { ok: true };
    }

    function fenceValidateMindmap(b, at) {
      if (b.direction !== undefined && !['horizontal', 'vertical'].includes(b.direction)) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.direction must be horizontal|vertical`);
      }
      if (!Array.isArray(b.nodes) || b.nodes.length === 0) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.nodes must be a non-empty array`);
      }
      if (b.nodes.length > FENCE_LIMITS.maxMindmapNodes) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.nodes has ${b.nodes.length}, limit ${FENCE_LIMITS.maxMindmapNodes}`);
      }
      const ids = new Set();
      const roots = [];
      for (const [i, node] of b.nodes.entries()) {
        const nat = `${at}.nodes[${i}]`;
        if (!node || typeof node !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${nat} must be an object`);
        if (!fenceIsStr(node.id) || node.id.length === 0 || node.id.length > 48) {
          return fenceFail('ARTIFACT_BAD_PROP', `${nat}.id must be a non-empty string <= 48 chars`);
        }
        if (ids.has(node.id)) return fenceFail('ARTIFACT_BAD_PROP', `${nat}.id "${node.id}" is duplicated`);
        ids.add(node.id);
        if (!fenceIsStr(node.label) || node.label.length === 0 || node.label.length > FENCE_LIMITS.maxMindmapLabel) {
          return fenceFail('ARTIFACT_BAD_PROP', `${nat}.label must be a non-empty string <= ${FENCE_LIMITS.maxMindmapLabel} chars`);
        }
        if (node.color !== undefined && !FENCE_SEMANTIC_COLORS.includes(node.color)) {
          return fenceFail('ARTIFACT_BAD_PROP', `${nat}.color must be one of ${FENCE_SEMANTIC_COLORS.join('|')}`);
        }
        if (fenceFieldTooLong(node.note, FENCE_LIMITS.maxMindmapNote)) {
          return fenceFail('ARTIFACT_TOO_LARGE', `${nat}.note exceeds ${FENCE_LIMITS.maxMindmapNote} chars`);
        }
        if (node.parent === null || node.parent === undefined) roots.push(node.id);
        else if (node.parent === node.id) return fenceFail('ARTIFACT_BAD_PROP', `${nat} cannot parent itself`);
        else if (!fenceIsStr(node.parent)) return fenceFail('ARTIFACT_BAD_PROP', `${nat}.parent must be null or a node id`);
      }
      if (roots.length !== 1) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at} must have exactly one root (parent: null), got ${roots.length}`);
      }
      const byParent = new Map();
      for (const node of b.nodes) {
        if (node.parent === null || node.parent === undefined) continue;
        if (!ids.has(node.parent)) return fenceFail('ARTIFACT_BAD_PROP', `${at}: parent "${node.parent}" does not exist`);
        if (!byParent.has(node.parent)) byParent.set(node.parent, []);
        byParent.get(node.parent).push(node.id);
      }
      const seen = new Set();
      const stack = [roots[0]];
      while (stack.length) {
        const id = stack.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        for (const child of byParent.get(id) ?? []) stack.push(child);
      }
      if (seen.size !== b.nodes.length) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}: ${b.nodes.length - seen.size} node(s) are unreachable from the root (cycle or orphan)`);
      }
      return { ok: true };
    }

    function fenceValidateChecklist(b, at) {
      if (!Array.isArray(b.groups) || b.groups.length === 0) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.groups must be a non-empty array`);
      }
      if (b.groups.length > FENCE_LIMITS.maxChecklistGroups) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.groups has ${b.groups.length}, limit ${FENCE_LIMITS.maxChecklistGroups}`);
      }
      const groupIds = new Set();
      const itemIds = new Set();
      let total = 0;
      for (const [gi, group] of b.groups.entries()) {
        const gat = `${at}.groups[${gi}]`;
        if (!group || typeof group !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${gat} must be an object`);
        if (!fenceIsStr(group.id) || group.id.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${gat}.id is required`);
        if (groupIds.has(group.id)) return fenceFail('ARTIFACT_BAD_PROP', `${gat}.id "${group.id}" is duplicated`);
        groupIds.add(group.id);
        if (!fenceIsStr(group.title) || group.title.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${gat}.title is required`);
        if (!Array.isArray(group.items) || group.items.length === 0) {
          return fenceFail('ARTIFACT_BAD_PROP', `${gat}.items must be a non-empty array`);
        }
        for (const [ii, item] of group.items.entries()) {
          const iat = `${gat}.items[${ii}]`;
          if (!item || typeof item !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${iat} must be an object`);
          if (!fenceIsStr(item.id) || item.id.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${iat}.id is required`);
          if (itemIds.has(item.id)) return fenceFail('ARTIFACT_BAD_PROP', `${iat}.id "${item.id}" is duplicated across groups`);
          itemIds.add(item.id);
          if (!fenceIsStr(item.text) || item.text.length === 0 || item.text.length > FENCE_LIMITS.maxChecklistItemText) {
            return fenceFail('ARTIFACT_BAD_PROP', `${iat}.text must be a non-empty string <= ${FENCE_LIMITS.maxChecklistItemText} chars`);
          }
          if (item.required !== undefined && typeof item.required !== 'boolean') {
            return fenceFail('ARTIFACT_BAD_PROP', `${iat}.required must be a boolean`);
          }
          if (Object.hasOwn(item, 'checked')) {
            return fenceFail('ARTIFACT_BAD_PROP', `${iat}.checked is not accepted; use initialChecked for a suggested state`);
          }
          if (item.initialChecked !== undefined && typeof item.initialChecked !== 'boolean') {
            return fenceFail('ARTIFACT_BAD_PROP', `${iat}.initialChecked must be a boolean`);
          }
          total += 1;
        }
      }
      if (total > FENCE_LIMITS.maxChecklistItems) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at} has ${total} items, limit ${FENCE_LIMITS.maxChecklistItems}`);
      }
      return { ok: true };
    }

    function fenceValidateOptions(b, at) {
      if (b.mode !== undefined && !['single', 'multiple'].includes(b.mode)) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.mode must be single|multiple`);
      }
      if (!Array.isArray(b.options) || b.options.length < 2 || b.options.length > FENCE_LIMITS.maxOptions) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.options must have 2..${FENCE_LIMITS.maxOptions} entries`);
      }
      const ids = new Set();
      for (const [i, opt] of b.options.entries()) {
        const oat = `${at}.options[${i}]`;
        if (!opt || typeof opt !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${oat} must be an object`);
        if (!fenceIsStr(opt.id) || opt.id.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${oat}.id is required`);
        if (ids.has(opt.id)) return fenceFail('ARTIFACT_BAD_PROP', `${oat}.id "${opt.id}" is duplicated`);
        ids.add(opt.id);
        if (!fenceIsStr(opt.title) || opt.title.length === 0) return fenceFail('ARTIFACT_BAD_PROP', `${oat}.title is required`);
        if (fenceFieldTooLong(opt.description, FENCE_LIMITS.maxOptionText)) {
          return fenceFail('ARTIFACT_TOO_LARGE', `${oat}.description exceeds ${FENCE_LIMITS.maxOptionText} chars`);
        }
        for (const key of ['pros', 'cons']) {
          if (opt[key] === undefined) continue;
          if (!Array.isArray(opt[key]) || opt[key].length > FENCE_LIMITS.maxOptionList || !opt[key].every(x => fenceIsStr(x) && x.length <= 200)) {
            return fenceFail('ARTIFACT_BAD_PROP', `${oat}.${key} must be an array of <= ${FENCE_LIMITS.maxOptionList} strings <= 200 chars`);
          }
        }
        if (opt.recommended !== undefined && typeof opt.recommended !== 'boolean') {
          return fenceFail('ARTIFACT_BAD_PROP', `${oat}.recommended must be a boolean`);
        }
        if (Object.hasOwn(opt, 'selected')) {
          return fenceFail('ARTIFACT_BAD_PROP', `${oat}.selected is not accepted; selection is the user's local state`);
        }
      }
      if (fenceFieldTooLong(b.confirmLabel, 40)) {
        return fenceFail('ARTIFACT_TOO_LARGE', `${at}.confirmLabel exceeds 40 chars`);
      }
      return { ok: true };
    }

    function fenceCheckImageUrl(value) {
      if (!fenceIsStr(value) || value.length === 0) return 'must be a non-empty string';
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        return 'is not a valid URL';
      }
      if (parsed.protocol !== 'https:') return `must use https:, got "${parsed.protocol}"`;
      return null;
    }

    function fenceValidateImage(b, at) {
      if (b.layout !== undefined && !['grid', 'row'].includes(b.layout)) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.layout must be grid|row`);
      }
      if (!Array.isArray(b.images) || b.images.length === 0 || b.images.length > FENCE_LIMITS.maxImages) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.images must have 1..${FENCE_LIMITS.maxImages} entries`);
      }
      for (const [i, img] of b.images.entries()) {
        const iat = `${at}.images[${i}]`;
        if (!img || typeof img !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${iat} must be an object`);
        const badUrl = fenceCheckImageUrl(img.url);
        if (badUrl) return fenceFail('ARTIFACT_BAD_PROP', `${iat}.url ${badUrl}`);
        if (!fenceIsStr(img.alt) || img.alt.length === 0) {
          return fenceFail('ARTIFACT_BAD_PROP', `${iat}.alt is required (accessibility)`);
        }
        if (img.pageUrl !== undefined) {
          const badPage = fenceCheckImageUrl(img.pageUrl);
          if (badPage) return fenceFail('ARTIFACT_BAD_PROP', `${iat}.pageUrl ${badPage}`);
        }
        for (const key of ['caption', 'attribution', 'license']) {
          if (fenceFieldTooLong(img[key], 200)) return fenceFail('ARTIFACT_TOO_LARGE', `${iat}.${key} exceeds 200 chars`);
        }
      }
      return { ok: true };
    }

    function fenceValidateSvg(b, at) {
      if (!Array.isArray(b.viewBox) || b.viewBox.length !== 4 || !b.viewBox.every(v => typeof v === 'number' && Number.isFinite(v))) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.viewBox must be [x, y, width, height] of finite numbers`);
      }
      if (b.viewBox[2] <= 0 || b.viewBox[3] <= 0 || b.viewBox[2] > 4000 || b.viewBox[3] > 4000) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.viewBox width/height must be within 1..4000`);
      }
      if (!Array.isArray(b.elements) || b.elements.length === 0) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.elements must be a non-empty array`);
      }
      if (b.elements.length > FENCE_LIMITS.maxSvgElements) {
        return fenceFail('ARTIFACT_BAD_PROP', `${at}.elements has ${b.elements.length}, limit ${FENCE_LIMITS.maxSvgElements}`);
      }
      for (const [i, el] of b.elements.entries()) {
        const eat = `${at}.elements[${i}]`;
        if (!el || typeof el !== 'object') return fenceFail('ARTIFACT_BAD_PROP', `${eat} must be an object`);
        if (!FENCE_SVG_KINDS.includes(el.type)) {
          return fenceFail('ARTIFACT_BAD_PROP', `${eat}.type must be one of ${FENCE_SVG_KINDS.join('|')}`);
        }
        const allowed = FENCE_SVG_KEYS[el.type];
        for (const key of Object.keys(el)) {
          if (key === 'type') continue;
          if (!allowed.includes(key)) {
            return fenceFail('ARTIFACT_BAD_PROP', `${eat}.${key} is not allowed on ${el.type} (allowed: ${allowed.join(', ')})`);
          }
        }
        for (const key of allowed) {
          const v = el[key];
          if (v === undefined) continue;
          if (key === 'label' || key === 'text') {
            if (!fenceIsStr(v) || (key === 'text' && v.length === 0)) return fenceFail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a string`);
            if (v.length > FENCE_LIMITS.maxSvgText) return fenceFail('ARTIFACT_TOO_LARGE', `${eat}.${key} exceeds ${FENCE_LIMITS.maxSvgText} chars`);
            continue;
          }
          if (key === 'fill' || key === 'stroke') {
            if (!FENCE_SEMANTIC_COLORS.includes(v) && !FENCE_HEX_COLOR.test(v)) {
              return fenceFail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a semantic color (${FENCE_SEMANTIC_COLORS.join('|')}) or #hex`);
            }
            continue;
          }
          if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > FENCE_SVG_COORD_LIMIT) {
            return fenceFail('ARTIFACT_BAD_PROP', `${eat}.${key} must be a finite number within ±${FENCE_SVG_COORD_LIMIT}`);
          }
        }
        if (el.type === 'rect') {
          if ((el.width !== undefined && !(el.width > 0)) || (el.height !== undefined && !(el.height > 0))) {
            return fenceFail('ARTIFACT_BAD_PROP', `${eat} width/height must be > 0`);
          }
          if (el.rx !== undefined && el.rx < 0) return fenceFail('ARTIFACT_BAD_PROP', `${eat}.rx must be >= 0`);
        }
        if (el.type === 'circle' && el.r !== undefined && !(el.r > 0)) {
          return fenceFail('ARTIFACT_BAD_PROP', `${eat}.r must be > 0`);
        }
      }
      return { ok: true };
    }

    function fenceNormalizeBlock(b, warnings, index) {
      if (!b || typeof b !== 'object') return b;
      if (b.type === 'table' && Array.isArray(b.rows) && b.rows.length > FENCE_LIMITS.maxTableRows) {
        warnings.push(`blocks[${index}].rows truncated from ${b.rows.length} to ${FENCE_LIMITS.maxTableRows} in the renderer`);
        return { ...b, rows: b.rows.slice(0, FENCE_LIMITS.maxTableRows) };
      }
      if (b.type === 'chart' && Array.isArray(b.labels) && Array.isArray(b.series)) {
        // Same rule as artifact-schema.js normalizeBlock: slice labels and
        // every values array to floor(maxChartPoints / series.length).
        const perSeries = Math.max(1, Math.floor(FENCE_LIMITS.maxChartPoints / Math.max(1, b.series.length)));
        const over = b.labels.length > perSeries
          || b.series.some(s => Array.isArray(s.values) && s.values.length > perSeries);
        if (over) {
          return {
            ...b,
            labels: b.labels.slice(0, perSeries),
            series: b.series.map(s => ({ ...s, values: Array.isArray(s.values) ? s.values.slice(0, perSeries) : s.values })),
          };
        }
      }
      return b;
    }

    // Same contract as artifact-schema.js validateCardFence: ok + normalized
    // value + warnings, or ok:false with code/message (path inside message).
    function fenceValidateCard(input) {
      const warnings = [];
      const src = Array.isArray(input) ? { blocks: input } : input;
      if (!src || typeof src !== 'object' || Array.isArray(src)) {
        return fenceFail('ARTIFACT_BAD_PROP', 'card fence content must be a JSON object or an array of blocks');
      }
      // Same rule as artifact-schema.js: exactly three top-level fields,
      // unknown ones reject (unknown BLOCK types still degrade per block).
      for (const key of Object.keys(src)) {
        if (key !== 'kind' && key !== 'title' && key !== 'blocks') {
          return fenceFail('ARTIFACT_BAD_PROP', `unknown top-level field "${key}" (allowed: kind, title, blocks)`);
        }
      }
      let kind = 'document';
      if (src.kind !== undefined) {
        if (!FENCE_KINDS.includes(src.kind)) {
          return fenceFail('ARTIFACT_BAD_PROP', `kind must be one of ${FENCE_KINDS.join('|')}`, `got ${JSON.stringify(src.kind)}`);
        }
        kind = src.kind;
      }
      let title = '';
      if (src.title !== undefined) {
        if (!fenceIsStr(src.title)) return fenceFail('ARTIFACT_BAD_PROP', 'title must be a string');
        if (src.title.length > FENCE_LIMITS.maxField) return fenceFail('ARTIFACT_TOO_LARGE', `title exceeds ${FENCE_LIMITS.maxField} chars`);
        title = src.title;
      }
      if (!Array.isArray(src.blocks)) {
        return fenceFail('ARTIFACT_BAD_PROP', 'blocks must be an array');
      }
      // Same budget as artifact-schema.js: the WHOLE normalized card
      // (kind + title + blocks) counts against 48 KB.
      const bytes = fenceUtf8Length(JSON.stringify({ kind, title, blocks: src.blocks }));
      if (bytes > FENCE_LIMITS.maxBytes) {
        return fenceFail('ARTIFACT_TOO_LARGE', `card is ${bytes} bytes, limit ${FENCE_LIMITS.maxBytes}`, 'split the content into multiple card fences');
      }
      if (src.blocks.length > FENCE_LIMITS.maxBlocks) {
        return fenceFail('ARTIFACT_TOO_MANY_BLOCKS', `blocks=${src.blocks.length} exceeds ${FENCE_LIMITS.maxBlocks}`);
      }
      const depth = fenceBlocksDepth(src.blocks);
      if (depth > FENCE_LIMITS.maxDepth) {
        return fenceFail('ARTIFACT_BAD_PROP', `nesting depth ${depth} exceeds ${FENCE_LIMITS.maxDepth}`);
      }
      for (let i = 0; i < src.blocks.length; i++) {
        const res = fenceValidateBlock(src.blocks[i], i, warnings);
        if (!res.ok) return res;
      }
      const blocks = src.blocks.map((b, i) => fenceNormalizeBlock(b, warnings, i));
      const chars = JSON.stringify({ kind, title, blocks }).length;
      if (chars > FENCE_LIMITS.fenceSoftChars) {
        warnings.push(`fence body is ${chars} chars, over the ${FENCE_LIMITS.fenceSoftChars}-char streaming budget; consider splitting into multiple fences`);
      }
      if (blocks.length > FENCE_LIMITS.fenceSoftBlocks) {
        warnings.push(`fence has ${blocks.length} blocks, over the ${FENCE_LIMITS.fenceSoftBlocks}-block guidance; a shorter fence streams more reliably`);
      }
      return { ok: true, value: { kind, title, blocks }, warnings };
    }
    // -------------------- end of inlined schema copy --------------------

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
      // The gate already normalized this block; the same rule is applied
      // again here as defense in depth (persisted arguments are never
      // rewritten by the host), so both sides share one formula and one cap.
      const perSeries = Math.max(1, Math.floor(FENCE_LIMITS.maxChartPoints / Math.max(1, rawSeries.length)));
      const labels = rawLabels.slice(0, perSeries);
      const series = rawSeries.slice(0, FENCE_LIMITS.maxChartSeries)
        .map(s => ({ ...s, values: (s.values ?? []).slice(0, perSeries) }));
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
      const yMax = typeof b.yMax === 'number' && Number.isFinite(b.yMax) && b.yMax > 0 ? b.yMax : dataMax;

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
      if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) return value;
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
          const hgt = el.height ?? 10;
          return h('g', { key: j },
            h('rect', {
              x, y, width: w, height: hgt, rx: el.rx ?? 0,
              fill: svgColor(el.fill, 'rgba(128,128,128,.08)'), stroke,
            }),
            el.label ? h('text', {
              x: x + w / 2, y: y + hgt / 2, textAnchor: 'middle',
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
    // The URL is re-checked at render time: the gate is the protocol
    // enforcer, this is the last line of defense before the network.
    function safeImageUrl(value) {
      if (typeof value !== 'string' || value.length === 0) return null;
      try {
        const u = new URL(value);
        return u.protocol === 'https:' ? value : null;
      } catch {
        return null;
      }
    }

    function ImageItem({ img }) {
      const [failed, setFailed] = React.useState(false);
      const src = safeImageUrl(img?.url);
      const meta = [
        img?.attribution ? String(img.attribution) : null,
        String(img?.license ?? t('licenseUnknown')),
      ].filter(Boolean).join(' · ');
      return h('figure', { className: 'dsa-img' },
        h('div', { className: 'dsa-img-frame' },
          failed || !src
            ? h('div', { className: 'dsa-img-fallback' },
                h(Icon, { name: 'warning', size: 22 }),
                h('span', null, t('imageFailed')))
            : h('img', {
                src, alt: String(img.alt ?? ''),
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
    function ArtifactCard({ item, warnings }) {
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
      const warnList = Array.isArray(warnings) ? warnings : [];
      const head = [
        h('div', { className: 'dsa-title', key: 'title' }, String(args.title ?? t('untitled'))),
        h('div', { className: 'dsa-sub', key: 'sub' },
          `${String(args.kind ?? '')} · ${blocks.length} ${t('blocksUnit')}`),
        // Soft-budget and truncation warnings stay visible instead of being
        // swallowed: hover the badge to read what the validator noticed.
        warnList.length
          ? h('span', {
              className: 'dsa-badge', key: 'warn',
              title: warnList.join('\n'),
            }, t('warningsBadge', warnList.length))
          : null,
      ];

      return h('div', { className: 'dsa-row' },
        h('div', { className: 'dsa-head' }, head),
        blocks.slice(0, shown).map((b, i) => h('div', { key: i, className: 'dsa-reveal' },
          h(CardBoundary, { key: `b${i}` }, renderBlock(b, i, st)))));
    }

    // A bad block must never take the whole card down: React unmounts the
    // subtree and the host would fall back to the raw code block. This boundary
    // keeps the rest of the card and names the block that failed.
    class CardBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null };
      }
      static getDerivedStateFromError(error) {
        return { error: error && error.message ? error.message : String(error) };
      }
      render() {
        if (this.state.error) {
          return h('div', { className: 'dsa-sub' }, `块渲染失败：${this.state.error}`);
        }
        return this.props.children;
      }
    }

    // A ```card fence goes INSIDE the reply text: prose above and below, and it
    // is part of the message, so folding the execution steps can never take it
    // away. While the fence is still streaming a quiet note holds its place.
    // Once the JSON parses it MUST pass the inlined schema gate before any
    // block renderer sees it: there is no path from fence source to card that
    // skips validation.
    function CardFenceLayer(props) {
      const { code, streaming } = props;
      // An unclosed fence is never a card yet — the JSON may look complete
      // while the model is still writing. Only a closed fence (streaming
      // false) gets parsed, validated and rendered.
      if (streaming) {
        return h('div', { className: 'dsa-sub' }, t('fenceStreaming'));
      }
      const raw = typeof code === 'string' ? code : '';
      // Tolerate a fence that arrives with its markers still attached.
      const body = raw.trim().replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
      const parsed = parse(body);
      if (parsed === null) {
        // Keep the failure visible: how much text the renderer actually got
        // tells us whether the host handed over a truncated fence or the JSON
        // itself is malformed. Truncated to a short prefix — never the whole
        // payload, which could be a large block of model output.
        return h('div', { className: 'dsa-sub' },
          `${t('fenceInvalid')}（收到 ${raw.length} 字符；开头：${body.slice(0, 60)}）`);
      }
      const checked = fenceValidateCard(parsed);
      if (!checked.ok) {
        // Schema violations never render as a "best effort" card: the fence
        // is untrusted input and the failure must be legible, not cosmetic.
        return h('div', { className: 'dsa-card-error', role: 'alert' },
          h('div', { className: 'dsa-title' }, t('fenceSchemaInvalid')),
          h('div', { className: 'dsa-sub' }, `${checked.code}: ${checked.message}`));
      }
      return h(CardBoundary, null, h(ArtifactCard, {
        item: { callId: 'fence', args: checked.value },
        warnings: checked.warnings,
      }));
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

        // Fence route: markdown text carries the cards, so one reply can be
        // prose → card → prose → card without any tool step to fold away.
        for (const lang of ['card', 'artifact']) {
          try {
            ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register(
              { name: 'conversation.chat.markdown.fence', key: lang, id: `dsh-carddeck/fence/${lang}`, locale: NS },
              CardFenceLayer,
            ));
          } catch (error) {
            console.error(`[dsh-carddeck] markdown.fence(${lang}) unavailable:`, error);
          }
        }
      },
    };
  },
});
