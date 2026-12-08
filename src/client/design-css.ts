/**
 * 设计稿样式，原样接管。**这个文件是产物，不要手改。**
 *
 * 来源：design/app.css
 * 重新生成：node scripts/extract-design-css.mjs
 */
export const DESIGN_CSS = `/* ============================================================
   AI 视频画布 · 设计源文件
   ------------------------------------------------------------
   这是**唯一**的外观来源。组件只写结构（class 名），不写布局样式；
   改外观改这里，然后跑 \`node scripts/extract-design-css.mjs\`。

   方向：暗房 · 胶片 · 工具感
   三条硬规则
   1. 不用纯黑纯白：底色是带一点蓝的中性炭黑，文字是略暖的近白。
   2. 分层靠明度（四层表面），不靠边框；边框只是一道极细的亮边。
   3. 主色只出现在「正在发生」的地方：进度、选中、录制点。其余一律无彩色。
   4. 亮色不是反色，是一套独立取值（护眼、低对比的暖灰底）。

   根类为什么叫 .avc-app 而不叫 .app
     DSH 里同时装着几个插件是常态，每个插件都把自己那份 <style> 挂进同一个
     <head>。原来根类用通用的 .app，规则又写成 \`.app .rail\` / \`.app .btn\` 这种
     后代选择器（特异性 0,2,0），于是它会压过邻居插件自己的 \`.rail\` / \`.btn\`
     （0,1,0）—— 不管加载顺序如何。实测：和 dsh-xdpool 同页时，账号池的三列
     宽度、标题字号、按钮底色、表格行高全被这里改掉了。
     所以根类收成插件专属前缀 .avc-app：选择器只命中画布自己的 DOM。

   布局骨架（三列）
     .avc-app  →  nav.rail(208)  aside.list(288)  main.main(1fr)
   ============================================================ */

.avc-app {
  --bg: oklch(13% 0.008 265);
  --surface: oklch(17% 0.010 265);
  --surface-2: oklch(21% 0.011 265);
  --surface-3: oklch(25% 0.012 265);

  --text: oklch(95% 0.004 265);
  --text-dim: oklch(76% 0.008 265);
  --text-faint: oklch(60% 0.010 265);

  --line: oklch(30% 0.012 265 / 0.75);
  --line-soft: oklch(100% 0 0 / 0.07);

  --accent: oklch(72% 0.115 250);
  --accent-soft: oklch(72% 0.115 250 / 0.16);
  --warm: oklch(78% 0.120 70);
  --warm-soft: oklch(78% 0.120 70 / 0.16);
  --ok: oklch(74% 0.115 150);
  --ok-soft: oklch(74% 0.115 150 / 0.16);
  --danger: oklch(66% 0.160 25);
  --danger-soft: oklch(66% 0.160 25 / 0.18);

  --r-card: 14px;
  --r-panel: 10px;
  --r-chip: 8px;

  --rail-w: 208px;
  --list-w: 288px;

  position: relative;
  display: grid;
  grid-template-columns: var(--rail-w) var(--list-w) minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  font-size: 13px;
  line-height: 1.55;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
}

.avc-app *,
.avc-app *::before,
.avc-app *::after {
  box-sizing: border-box;
}

/* ------------------------------------------------------------ 侧栏 */

.avc-app .rail {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 16px 12px 12px;
  background: linear-gradient(180deg, oklch(15% 0.010 265), oklch(12.5% 0.008 265));
  border-right: 1px solid var(--line);
}

.avc-app .rail-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 6px 18px;
}

.avc-app .rail-mark {
  flex: none;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--accent);
}

.avc-app .rail-name {
  min-width: 0;
}

.avc-app .rail-name strong {
  display: block;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .rail-name span {
  display: block;
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.avc-app .rail-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.avc-app .rail-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text-dim);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.avc-app .rail-item:hover {
  background: var(--surface-2);
  color: var(--text);
}

.avc-app .rail-item[aria-current="page"] {
  background: var(--surface-2);
  color: var(--text);
  box-shadow: inset 0 0 0 1px var(--line-soft);
}

.avc-app .rail-item svg {
  flex: none;
  opacity: 0.9;
}

.avc-app .rail-count {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.avc-app .rail-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--line-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* ------------------------------------------------------------ 条目栏 */

.avc-app .list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--surface);
  border-right: 1px solid var(--line);
}

.avc-app .list-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 14px 10px;
  border-bottom: 1px solid var(--line-soft);
}

.avc-app .list-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.avc-app .list-tools {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.avc-app .list-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px;
}

.avc-app .list-group {
  padding: 10px 8px 6px;
  font-size: 11px;
  letter-spacing: 0.05em;
  color: var(--text-faint);
}

.avc-app .list-empty {
  padding: 22px 12px;
  color: var(--text-faint);
  font-size: 12px;
  text-align: center;
  line-height: 1.7;
}

/* 一个条目：项目 / 镜头 / 资产都复用 */
.avc-app .row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  margin-bottom: 2px;
  border: 1px solid transparent;
  border-radius: var(--r-panel);
  background: transparent;
  color: var(--text-dim);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}

.avc-app .row:hover {
  background: var(--surface-2);
}

.avc-app .row[aria-current="true"] {
  background: var(--surface-2);
  border-color: var(--line);
  color: var(--text);
}

.avc-app .row-num {
  flex: none;
  width: 26px;
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  padding-top: 1px;
}

.avc-app .row-body {
  min-width: 0;
  flex: 1;
}

.avc-app .row-title {
  display: block;
  font-size: 13px;
  color: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .row-sub {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .row-dot {
  flex: none;
  width: 6px;
  height: 6px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--text-faint);
}

.avc-app .row-dot[data-state="running"] { background: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.avc-app .row-dot[data-state="succeeded"] { background: var(--ok); }
.avc-app .row-dot[data-state="failed"] { background: var(--danger); }
.avc-app .row-dot[data-state="queued"] { background: var(--warm); }

/* ------------------------------------------------------------ 主列 */

.avc-app .main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg);
}

.avc-app .mhead {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 22px;
  border-bottom: 1px solid var(--line-soft);
  min-height: 58px;
}

.avc-app .mhead h1 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .mhead-sub {
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.avc-app .mhead-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.avc-app .mbody {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 18px 22px 40px;
}

.avc-app .mbody > * + * {
  margin-top: 16px;
}

/* ------------------------------------------------------------ 通用块 */

.avc-app .sec {
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  background: var(--surface);
  overflow: hidden;
}

.avc-app .sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line-soft);
  background: var(--surface-2);
}

.avc-app .sec-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.avc-app .sec-actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.avc-app .sec-body {
  padding: 14px;
}

.avc-app .sec-body > * + * {
  margin-top: 12px;
}

.avc-app .note {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--r-panel);
  background: var(--surface-2);
  color: var(--text-dim);
  font-size: 12px;
  line-height: 1.65;
}

.avc-app .note[data-tone="warm"] {
  background: var(--warm-soft);
  color: oklch(88% 0.06 70);
}

.avc-app .note[data-tone="danger"] {
  background: var(--danger-soft);
  color: oklch(88% 0.06 25);
}

.avc-app .note[data-tone="ok"] {
  background: var(--ok-soft);
  color: oklch(88% 0.06 150);
}

/* ------------------------------------------------------------ 指标格 */

.avc-app .kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
}

.avc-app .kpi {
  padding: 12px 14px;
  background: var(--surface);
}

.avc-app .kpi-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-faint);
}

.avc-app .kpi-value {
  margin-top: 4px;
  font-size: 19px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.avc-app .kpi-value small {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-faint);
  margin-left: 4px;
}

/* ------------------------------------------------------------ 按钮 */

.avc-app .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}

.avc-app .btn:hover:not(:disabled) {
  background: var(--surface-3);
  border-color: oklch(38% 0.014 265);
}

.avc-app .btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.avc-app .btn[data-tone="primary"] {
  background: var(--accent);
  border-color: transparent;
  color: oklch(16% 0.02 265);
  font-weight: 600;
}

.avc-app .btn[data-tone="primary"]:hover:not(:disabled) {
  background: oklch(78% 0.115 250);
}

.avc-app .btn[data-tone="ghost"] {
  background: transparent;
}

.avc-app .btn[data-tone="danger"] {
  color: var(--danger);
  border-color: var(--danger-soft);
  background: transparent;
}

.avc-app .btn[data-size="sm"] {
  height: 26px;
  padding: 0 9px;
  font-size: 11px;
}

/* ------------------------------------------------------------ 表单 */

.avc-app .field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.avc-app .field > label,
.avc-app .field-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-faint);
}

.avc-app .grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.avc-app .grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.avc-app .input,
.avc-app .select,
.avc-app .textarea {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  outline: none;
  transition: border-color 120ms ease, background 120ms ease;
}

.avc-app .input:focus,
.avc-app .select:focus,
.avc-app .textarea:focus {
  border-color: var(--accent);
  background: var(--surface-3);
}

.avc-app .textarea {
  min-height: 96px;
  resize: vertical;
  line-height: 1.7;
  font-family: inherit;
}

.avc-app .textarea[data-monospace="true"] {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 12px;
}

.avc-app .select {
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, var(--text-faint) 50%),
    linear-gradient(135deg, var(--text-faint) 50%, transparent 50%);
  background-position: calc(100% - 14px) 13px, calc(100% - 9px) 13px;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  padding-right: 26px;
}

/* ------------------------------------------------------------ 徽标 */

.avc-app .chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--surface-3);
  color: var(--text-dim);
  font-size: 11px;
  white-space: nowrap;
}

.avc-app .chip[data-tone="accent"] { background: var(--accent-soft); color: oklch(85% 0.08 250); }
.avc-app .chip[data-tone="ok"] { background: var(--ok-soft); color: oklch(85% 0.09 150); }
.avc-app .chip[data-tone="warm"] { background: var(--warm-soft); color: oklch(88% 0.07 70); }
.avc-app .chip[data-tone="danger"] { background: var(--danger-soft); color: oklch(86% 0.08 25); }

.avc-app .chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* ------------------------------------------------------------ 分镜卡 */

.avc-app .shots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.avc-app .shot {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  background: var(--surface);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 120ms ease, transform 120ms ease;
}

.avc-app .shot:hover {
  border-color: oklch(38% 0.014 265);
}

.avc-app .shot[aria-current="true"] {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.avc-app .shot-frame {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--surface-3);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.avc-app .shot-frame img,
.avc-app .shot-frame video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avc-app .shot-frame-empty {
  color: var(--text-faint);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.avc-app .shot-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  background: oklch(10% 0.01 265 / 0.78);
  color: oklch(92% 0.004 265);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(6px);
}

.avc-app .shot-badge[data-side="right"] {
  left: auto;
  right: 6px;
}

.avc-app .shot-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: oklch(0% 0 0 / 0.45);
}

.avc-app .shot-progress > i {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 400ms linear;
}

.avc-app .shot-meta {
  padding: 9px 10px 11px;
}

.avc-app .shot-title {
  font-size: 12px;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .shot-sub {
  margin-top: 3px;
  font-size: 11px;
  color: var(--text-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ------------------------------------------------------------ 产物 */

.avc-app .takes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}

.avc-app .take {
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  background: var(--surface-2);
  overflow: hidden;
}

.avc-app .take[data-selected="true"] {
  border-color: var(--accent);
}

.avc-app .take-media {
  position: relative;
  aspect-ratio: 16 / 9;
  background: oklch(10% 0.01 265);
  display: grid;
  place-items: center;
  color: var(--text-faint);
  font-size: 11px;
  overflow: hidden;
}

.avc-app .take-media img,
.avc-app .take-media video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avc-app .take-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 9px;
  font-size: 11px;
  color: var(--text-faint);
}

.avc-app .take-foot .btn {
  margin-left: auto;
}

/* ------------------------------------------------------------ 时间轴 */

.avc-app .timeline {
  padding: 6px 4px 2px;
}

.avc-app .tl-ruler {
  position: relative;
  height: 18px;
  margin: 0 0 4px;
  border-bottom: 1px solid var(--line-soft);
}

.avc-app .tl-tick {
  position: absolute;
  top: 0;
  height: 100%;
  border-left: 1px solid var(--line-soft);
  padding-left: 4px;
  font-size: 10px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.avc-app .tl-track {
  position: relative;
  height: 76px;
  border-radius: var(--r-panel);
  background:
    repeating-linear-gradient(90deg, transparent 0, transparent calc(10% - 1px), var(--line-soft) calc(10% - 1px), var(--line-soft) 10%),
    var(--surface-2);
  border: 1px solid var(--line-soft);
  overflow: hidden;
}

.avc-app .tl-thumb {
  position: absolute;
  top: 8px;
  bottom: 8px;
  width: 54px;
  margin-left: -27px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--surface-3);
  background-size: cover;
  background-position: center;
  display: grid;
  place-items: center;
  font-size: 10px;
  color: var(--text-faint);
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.avc-app .tl-thumb[data-selected="true"] {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.avc-app .tl-thumb:active {
  cursor: grabbing;
}

.avc-app .tl-playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--warm);
  pointer-events: none;
}

.avc-app .tl-playhead::before {
  content: "";
  position: absolute;
  top: 0;
  left: -3px;
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: var(--warm);
}

.avc-app .tl-hint {
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-faint);
}

/* ------------------------------------------------------------ 队列表 */

.avc-app .table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.avc-app .table th {
  padding: 8px 10px;
  text-align: left;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--text-faint);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

.avc-app .table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--line-soft);
  color: var(--text-dim);
  vertical-align: middle;
}

.avc-app .table tr:last-child td {
  border-bottom: 0;
}

.avc-app .table td strong {
  color: var(--text);
  font-weight: 500;
}

.avc-app .bar {
  position: relative;
  height: 4px;
  min-width: 72px;
  border-radius: 999px;
  background: var(--surface-3);
  overflow: hidden;
}

.avc-app .bar > i {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 400ms linear;
}

.avc-app .mono {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 11px;
}

/* ------------------------------------------------------------ 资产网格 */

.avc-app .assets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.avc-app .asset {
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  background: var(--surface);
  overflow: hidden;
}

.avc-app .asset-cover {
  aspect-ratio: 2 / 3;
  background: var(--surface-3);
  display: grid;
  place-items: center;
  color: var(--text-faint);
  font-size: 11px;
  overflow: hidden;
}

.avc-app .asset-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avc-app .asset-meta {
  padding: 8px 10px 10px;
}

.avc-app .asset-name {
  font-size: 12px;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .asset-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ------------------------------------------------------------ 空态 / 加载 */

.avc-app .empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 56px 20px;
  text-align: center;
  color: var(--text-faint);
}

.avc-app .empty strong {
  color: var(--text-dim);
  font-size: 13px;
  font-weight: 600;
}

.avc-app .empty p {
  margin: 0;
  max-width: 420px;
  font-size: 12px;
  line-height: 1.75;
}

.avc-app .banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--r-panel);
  font-size: 12px;
  border: 1px solid transparent;
}

.avc-app .banner[data-tone="warm"] {
  background: var(--warm-soft);
  border-color: oklch(78% 0.12 70 / 0.3);
  color: oklch(90% 0.06 70);
}

.avc-app .banner[data-tone="danger"] {
  background: var(--danger-soft);
  border-color: oklch(66% 0.16 25 / 0.35);
  color: oklch(90% 0.06 25);
}

.avc-app .banner[data-tone="ok"] {
  background: var(--ok-soft);
  border-color: oklch(80% 0.10 150 / 0.3);
  color: oklch(90% 0.06 150);
}

.avc-app .banner .btn {
  margin-left: auto;
}

/* 横幅浮在内容之上，但不占网格轨道：\`.avc-app\` 是三列网格，把它塞进某个轨道会挤歪别的列。 */
.avc-app .banner[data-overlay] {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  width: calc(100% - 48px);
  max-width: 560px;
  box-shadow: 0 10px 30px oklch(0% 0 0 / 0.35);
}

.avc-app .banner[data-overlay="top"] {
  top: 12px;
}

.avc-app .banner[data-overlay="bottom"] {
  bottom: 16px;
}

.avc-app .spin {
  width: 12px;
  height: 12px;
  border: 1.5px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: avc-spin 700ms linear infinite;
}

@keyframes avc-spin {
  to { transform: rotate(360deg); }
}

/* ------------------------------------------------------------ 授权页 */

.avc-app .license-card {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
}

.avc-app .license-cell {
  padding: 12px 14px;
  background: var(--surface);
}

.avc-app .license-cell span {
  display: block;
  font-size: 11px;
  color: var(--text-faint);
}

.avc-app .license-cell strong {
  display: block;
  margin-top: 4px;
  font-size: 14px;
  font-weight: 600;
}

.avc-app .feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}

.avc-app .feature {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  background: var(--surface-2);
  font-size: 12px;
  color: var(--text-dim);
}

.avc-app .feature[data-on="true"] {
  border-color: oklch(72% 0.115 250 / 0.45);
  color: var(--text);
}

.avc-app .feature i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-faint);
  flex: none;
}

.avc-app .feature[data-on="true"] i {
  background: var(--ok);
}

/* ------------------------------------------------------------ 窄屏 */

@media (max-width: 980px) {
  .avc-app {
    grid-template-columns: 60px var(--list-w) minmax(0, 1fr);
  }

  .avc-app .rail {
    padding: 12px 8px;
    align-items: center;
  }

  .avc-app .rail-name,
  .avc-app .rail-item span,
  .avc-app .rail-count {
    display: none;
  }

  .avc-app .rail-item {
    justify-content: center;
    padding: 9px 0;
  }

  .avc-app .kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .avc-app {
    grid-template-columns: 1fr;
    /* 三行：功能页栏 / 条目栏 / 内容。条目栏不能藏起来 —— 新建与切换项目只有这一个入口。 */
    grid-template-rows: auto auto minmax(0, 1fr);
  }

  .avc-app .rail {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    padding: 8px 10px;
    border-right: 0;
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
  }

  .avc-app .rail-brand {
    padding: 0 6px 0 0;
  }

  .avc-app .rail-nav {
    flex-direction: row;
  }

  .avc-app .rail-foot {
    display: none;
  }

  /*
    条目栏改成横向的一条：项目列表横向滚动，创建框在内。高度封顶 38vh，
    保证下面的内容区仍然拿得到大部分屏幕。
  */
  .avc-app .list {
    flex-direction: column;
    max-height: 38vh;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }

  .avc-app .list-head {
    padding: 8px 12px 6px;
  }

  .avc-app .list-scroll {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 6px 12px 10px;
  }

  .avc-app .list-scroll .row {
    flex: none;
    width: 200px;
  }

  .avc-app .list-empty {
    padding: 4px 0;
  }

  .avc-app .mbody {
    padding: 12px 12px 32px;
  }

  .avc-app .mhead {
    padding: 10px 12px;
  }

  .avc-app .grid-2,
  .avc-app .grid-3 {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* ------------------------------------------------------------ 亮色 */

.avc-app[data-theme="light"] {
  --bg: oklch(97% 0.004 90);
  --surface: oklch(100% 0 0);
  --surface-2: oklch(95.5% 0.005 90);
  --surface-3: oklch(92% 0.006 90);

  --text: oklch(24% 0.012 265);
  --text-dim: oklch(42% 0.014 265);
  --text-faint: oklch(56% 0.012 265);

  --line: oklch(88% 0.006 90);
  --line-soft: oklch(0% 0 0 / 0.07);

  --accent: oklch(52% 0.135 255);
  --accent-soft: oklch(52% 0.135 255 / 0.12);
  --warm: oklch(58% 0.125 60);
  --warm-soft: oklch(58% 0.125 60 / 0.12);
  --ok: oklch(52% 0.115 150);
  --ok-soft: oklch(52% 0.115 150 / 0.12);
  --danger: oklch(50% 0.170 25);
  --danger-soft: oklch(50% 0.170 25 / 0.12);
}

.avc-app[data-theme="light"] .rail {
  background: linear-gradient(180deg, oklch(98% 0.004 90), oklch(96% 0.004 90));
}

.avc-app[data-theme="light"] .note[data-tone="warm"] { color: oklch(40% 0.10 60); }
.avc-app[data-theme="light"] .note[data-tone="danger"] { color: oklch(40% 0.14 25); }
.avc-app[data-theme="light"] .note[data-tone="ok"] { color: oklch(38% 0.09 150); }
.avc-app[data-theme="light"] .chip[data-tone="accent"] { color: oklch(42% 0.13 255); }
.avc-app[data-theme="light"] .chip[data-tone="ok"] { color: oklch(40% 0.10 150); }
.avc-app[data-theme="light"] .chip[data-tone="warm"] { color: oklch(44% 0.11 60); }
.avc-app[data-theme="light"] .chip[data-tone="danger"] { color: oklch(42% 0.14 25); }
.avc-app[data-theme="light"] .banner[data-tone="warm"] { color: oklch(40% 0.10 60); }
.avc-app[data-theme="light"] .banner[data-tone="danger"] { color: oklch(40% 0.14 25); }
.avc-app[data-theme="light"] .banner[data-tone="ok"] { color: oklch(38% 0.09 150); }
.avc-app[data-theme="light"] .shot-badge {
  background: oklch(20% 0.01 265 / 0.7);
  color: oklch(98% 0 0);
}
`
