// Build docs/preview.html from the real renderer CSS, then screenshot it with Edge.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = src.indexOf('const CSS = `')
const end = src.indexOf('`;', start)
if (start < 0 || end < 0) throw new Error('CSS literal not found')
const css = src.slice(start + 'const CSS = `'.length, end)

const bars = [
  ['文本', 9],
  ['表格', 8],
  ['图表', 8],
  ['闪卡', 9],
]
const W = 760
const H = 260
const padB = 34
const padT = 16
const bw = 46
const gap = (W - bars.length * bw) / (bars.length + 1)
const svgBars = bars.map(([label, value], i) => {
  const x = gap + i * (bw + gap)
  const h = ((value / 10) * (H - padT - padB)).toFixed(1)
  const y = (H - padB - h).toFixed(1)
  return `<rect x="${x.toFixed(1)}" y="${y}" width="${bw}" height="${h}" rx="4" fill="#5b7cfa"/>
<text x="${(x + bw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="12" fill="#9aa3b2">${label}</text>`
}).join('\n')

const axes = [0, 2.5, 5, 7.5, 10].map((v) => {
  const y = (H - padB - (v / 10) * (H - padT - padB)).toFixed(1)
  return `<line x1="36" y1="${y}" x2="${W - 8}" y2="${y}" stroke="rgba(255,255,255,.08)" stroke-dasharray="3 4"/>
<text x="0" y="${(Number(y) + 4).toFixed(1)}" font-size="11" fill="#7b8494">${v}</text>`
}).join('\n')

const html = `<!doctype html>
<html lang="zh"><head><meta charset="utf-8">
<style>
:root {
  --dsw-alias-label-primary: #e6e8ee;
  --dsw-alias-label-secondary: #9aa3b2;
  --dsw-alias-label-tertiary: #7b8494;
  --dsw-alias-border-l1: rgba(255,255,255,.1);
  --dsw-alias-bg-layer-1: #1a1e27;
  --dsw-alias-bg-layer-2: #232836;
  --dsw-alias-state-success-primary: #12b886;
  --dsw-alias-state-info-primary: #3b82f6;
  --dsw-alias-state-warning-primary: #b7791f;
  --dsw-alias-state-error-primary: #e5484d;
}
html, body { margin: 0; background: #12151c; }
body { padding: 28px; font-family: system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; color: var(--dsw-alias-label-primary); }
${css}
</style></head>
<body>
<div class="dsa-row" style="max-width:960px">
  <div class="dsa-head"><div class="dsa-title">dsh-carddeck 预览</div><div class="dsa-sub">document · 5 blocks</div></div>
  <h2 class="dsa-block" style="margin:10px 0 4px">一张卡片的样子</h2>
  <div class="dsa-block"><p>正文、<strong>粗体</strong>、<code>行内代码</code> 与卡片交织在同一条回复里；内容随 <code>tool/call</code> 参数落进 session 日志。</p></div>
  <div class="dsa-stats">
    <div class="dsa-stat"><div class="dsa-stat-label">块类型</div><div class="dsa-stat-value">10</div></div>
    <div class="dsa-stat"><div class="dsa-stat-label">网络请求</div><div class="dsa-stat-value">0</div></div>
    <div class="dsa-stat"><div class="dsa-stat-label">刷新后</div><div class="dsa-stat-value">还在</div></div>
  </div>
  <div class="dsa-chart">
    <div class="dsa-chart-title">能力自评</div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="柱状图">${axes}${svgBars}</svg>
    <div class="dsa-chart-note">示意数据，不是实测</div>
  </div>
  <div class="dsa-callout" data-tone="success"><div class="dsa-callout-title">本地交互</div><div class="dsa-callout-body">翻面、切换、标记掌握全部在前端状态里完成，不唤醒模型。</div></div>
</div>
</body></html>`

mkdirSync(new URL('../docs', import.meta.url), { recursive: true })
writeFileSync(new URL('../docs/preview.html', import.meta.url), html)
console.log('wrote docs/preview.html')
