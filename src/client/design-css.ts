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

   方向：暗房 · 极光 · 玻璃（参考即梦一类的生成式工具：深底、彩色光、玻璃面板）
   六条硬规则
   1. 不用纯黑：底色是带一点紫的近黑，越往下越深，像一个有纵深的暗房。
   2. 光只从两个方向来：左上偏靛蓝、右上偏品红。所有主色（按钮、进度、选中）
      都取这两束光的交汇色，页面上不会出现第三种光源。
   3. 主色是一段**渐变**，不是一种颜色。按钮、选中态、进度条用同一段
      紫 → 蓝 → 青，位置固定，这样同一屏里两块强调色看起来是同一块玻璃。
   4. 分层靠明度 + 一点点玻璃：四层表面，边框只是一道极细的亮边；
      浮层额外用 blur + 高光内描边，让它像浮在内容之上而不是另一块实心板。
   5. 亮色不是反色：不用霓虹描边和发光，改成白玻璃 + 一颗彩色光斑，保证护眼。
   6. 发光克制：只在「正在发生」和「主操作」上用光晕，其余地方用亮度差表达层级。

   根类为什么叫 .avc-app 而不叫 .app
     DSH 里同时装着几个插件是常态，每个插件都把自己那份 <style> 挂进同一个
     <head>。原来根类用通用的 .app，规则又写成 \`.app .rail\` / \`.app .btn\` 这种
     后代选择器（特异性 0,2,0），于是它会压过邻居插件自己的 \`.rail\` / \`.btn\`
     （0,1,0）—— 不管加载顺序如何。实测：和 dsh-xdpool 同页时，账号池的三列
     宽度、标题字号、按钮底色、表格行高全被这里改掉了。
     所以根类收成插件专属前缀 .avc-app：选择器只命中画布自己的 DOM。

   布局骨架（两段）
     .avc-app  →  header.topbar + main.main
     「分镜 / 资产 / 生成队列」是 topbar 里的一行 tab；授权是标题后面的下拉胶囊。
   ============================================================ */

.avc-app {
  /* —— 底色：越往下越深，只有一条很淡的竖向明度梯度 —— */
  --bg: oklch(12.5% 0.016 285);
  --bg-deep: oklch(10% 0.014 288);
  --surface: oklch(17.5% 0.020 285);
  --surface-2: oklch(21.5% 0.024 285);
  --surface-3: oklch(26% 0.028 285);

  --text: oklch(96% 0.005 285);
  --text-dim: oklch(78% 0.014 285);
  --text-faint: oklch(63% 0.018 285);

  --line: oklch(34% 0.034 288 / 0.55);
  --line-soft: oklch(100% 0 0 / 0.08);
  --line-lit: oklch(100% 0 0 / 0.16);

  /* —— 光：两束，靛蓝 + 品红；accent 是交汇色 —— */
  --aura-1: oklch(64% 0.230 292);
  --aura-2: oklch(70% 0.190 245);
  --accent: oklch(70% 0.180 282);
  --accent-soft: oklch(70% 0.180 282 / 0.18);
  --warm: oklch(80% 0.150 78);
  --warm-soft: oklch(80% 0.150 78 / 0.16);
  --ok: oklch(78% 0.150 165);
  --ok-soft: oklch(78% 0.150 165 / 0.16);
  --danger: oklch(68% 0.200 22);
  --danger-soft: oklch(68% 0.200 22 / 0.18);

  /* —— 同一块玻璃上的固定渐变：按钮、选中态、进度共用 —— */
  --grad-aura: linear-gradient(118deg, oklch(64% 0.230 292) 0%, oklch(66% 0.215 268) 48%, oklch(72% 0.170 238) 100%);
  --grad-aura-hot: linear-gradient(118deg, oklch(70% 0.230 296) 0%, oklch(72% 0.210 268) 48%, oklch(78% 0.170 236) 100%);
  --grad-text: linear-gradient(96deg, oklch(97% 0.010 300) 0%, oklch(88% 0.070 290) 52%, oklch(84% 0.090 250) 100%);
  --grad-line: linear-gradient(120deg, oklch(100% 0 0 / 0.22), oklch(100% 0 0 / 0.02) 42%, oklch(100% 0 0 / 0.13));
  /* 玻璃表面：一层极淡的顶光 + 一层底色。浮层与卡片共用。 */
  --glass: linear-gradient(168deg, oklch(100% 0 0 / 0.055), oklch(100% 0 0 / 0.012) 46%, oklch(100% 0 0 / 0.03));
  --glass-strong: linear-gradient(168deg, oklch(100% 0 0 / 0.085), oklch(100% 0 0 / 0.02) 52%, oklch(100% 0 0 / 0.045));

  --glow-accent: 0 0 0 1px oklch(70% 0.180 282 / 0.35), 0 6px 20px -6px oklch(64% 0.230 292 / 0.60);
  --glow-strong: 0 0 0 1px oklch(72% 0.190 288 / 0.55), 0 10px 30px -8px oklch(64% 0.230 292 / 0.75);
  --shadow-pop: 0 26px 60px -18px oklch(0% 0 0 / 0.85), 0 2px 10px -2px oklch(0% 0 0 / 0.5);
  --shadow-card: 0 1px 0 oklch(100% 0 0 / 0.03) inset, 0 12px 30px -20px oklch(0% 0 0 / 0.9);

  --r-card: 16px;
  --r-panel: 12px;
  --r-chip: 9px;
  /* 缓动：出场略快、收尾更慢，像 UI 里的「弹一下」而不是线性。 */
  --ease: cubic-bezier(0.22, 0.61, 0.36, 1);
  --dur: 160ms;

  position: relative;
  /* 自成层叠上下文：极光用 z-index:-1 压在内容下面，就必须让根节点先把它们关在里面，
     否则负层级会跑到 <html> 的层叠上下文里去、被自己的底色盖住。 */
  isolation: isolate;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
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

/*
  极光：两团很淡的彩色光，压在内容下面。

  用 ::before 而不是给根节点叠 background 多层渐变，是因为它要 \`position: fixed\`
  级别的覆盖、又不能参与滚动；伪元素被 \`overflow: hidden\` 裁掉正好，内容滚动时
  光的相对位置不动 —— 像暗房尽头的一盏灯，不是贴在卡片上的贴纸。
*/
.avc-app::before {
  content: "";
  position: absolute;
  inset: -20% -10% auto -10%;
  height: 78%;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(46% 60% at 16% 0%, oklch(58% 0.230 292 / 0.30) 0%, transparent 72%),
    radial-gradient(40% 54% at 88% 4%, oklch(62% 0.200 248 / 0.24) 0%, transparent 70%),
    radial-gradient(30% 40% at 52% 0%, oklch(70% 0.160 330 / 0.14) 0%, transparent 78%);
  filter: blur(6px);
}

/* 一层极细的网格：给暗底一点「画布」的质感，不抢内容。 */
.avc-app::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0.5;
  background-image:
    linear-gradient(oklch(100% 0 0 / 0.028) 1px, transparent 1px),
    linear-gradient(90deg, oklch(100% 0 0 / 0.028) 1px, transparent 1px);
  background-size: 48px 48px, 48px 48px;
  mask-image: radial-gradient(120% 70% at 50% 0%, oklch(0% 0 0) 0%, transparent 78%);
}

.avc-app *,
.avc-app *::before,
.avc-app *::after {
  box-sizing: border-box;
}

/* 键盘可达性：只在键盘聚焦时给一圈光，鼠标点击不闪。 */
.avc-app :focus-visible {
  outline: 2px solid oklch(72% 0.180 282 / 0.75);
  outline-offset: 2px;
}

/* ------------------------------------------------------------ 顶部工具条 */

.avc-app .topbar {
  position: relative;
  z-index: 20;
  flex: none;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 18px;
  min-height: 54px;
  background:
    linear-gradient(180deg, oklch(16% 0.020 287 / 0.86), oklch(12% 0.016 288 / 0.72));
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  border-bottom: 1px solid oklch(100% 0 0 / 0.07);
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.04) inset;
}

/* 左：品牌 + 授权胶囊 + 项目下拉 */
.avc-app .brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

/*
  品牌标：一块渐变玻璃。

  它是页面上唯一一个「方形满渐变」的元素 —— 即梦一类工具的 logo 就是这样：先让人
  看到一个彩色的小方块，后面才有耐心看字。反过来把渐变铺到标题上会让标题难读。
*/
.avc-app .brand-mark {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: var(--grad-aura);
  color: oklch(99% 0 0);
  box-shadow:
    0 0 0 1px oklch(100% 0 0 / 0.18) inset,
    0 6px 18px -6px oklch(64% 0.230 292 / 0.85);
}

.avc-app .brand-name {
  margin: 0;
  font-size: 13.5px;
  font-weight: 650;
  letter-spacing: 0.01em;
  white-space: nowrap;
  background: var(--grad-text);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.avc-app .topbar-sep {
  width: 1px;
  height: 18px;
  background: linear-gradient(180deg, transparent, oklch(100% 0 0 / 0.18), transparent);
}

/* 中：页签。左右各 auto 让它居中，页面再窄也先压两端。 */
.avc-app .tabs {
  display: flex;
  align-items: center;
  gap: 3px;
  margin: 0 auto;
  padding: 3px;
  border-radius: 12px;
  background: oklch(0% 0 0 / 0.28);
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.05) inset, 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.avc-app .tabs::-webkit-scrollbar {
  display: none;
}

/*
  页签：未选是透明的，选中是「一小块被点亮的长条」。

  选中态不用渐变铺满 —— 满渐变的胶囊会把「分镜 / 资产 / 队列」变成三个按钮，
  而它们其实是一个控件里的三段。所以用一层淡淡的渐变底 + 一条 2px 的彩色下划线，
  靠光而不是靠形状表达「当前这一格」。
*/
.avc-app .tab {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 13px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text-dim);
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}

.avc-app .tab::after {
  content: "";
  position: absolute;
  left: 13px;
  right: 13px;
  bottom: 1px;
  height: 2px;
  border-radius: 999px;
  background: var(--grad-aura-hot);
  opacity: 0;
  transform: scaleX(0.4);
  transition: opacity var(--dur) var(--ease), transform 220ms var(--ease);
}

.avc-app .tab:hover {
  background: oklch(100% 0 0 / 0.045);
  color: var(--text);
}

.avc-app .tab[aria-current="page"] {
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.10), oklch(100% 0 0 / 0.03));
  color: var(--text);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.10) inset, 0 6px 16px -12px oklch(64% 0.230 292 / 0.9);
}

.avc-app .tab[aria-current="page"]::after {
  opacity: 1;
  transform: scaleX(1);
}

.avc-app .tab[aria-current="page"] svg {
  color: oklch(78% 0.160 288);
  filter: drop-shadow(0 0 6px oklch(64% 0.230 292 / 0.55));
  opacity: 1;
}

.avc-app .tab svg {
  flex: none;
  opacity: 0.85;
  transition: color var(--dur) var(--ease);
}

/* 计数：选中时变成一颗小彩点，不抢标题的字宽。 */
.avc-app .tab-count {
  font-style: normal;
  font-size: 10.5px;
  line-height: 1;
  padding: 2px 5px;
  border-radius: 999px;
  color: var(--text-faint);
  background: oklch(100% 0 0 / 0.06);
  font-variant-numeric: tabular-nums;
}

.avc-app .tab[aria-current="page"] .tab-count {
  color: oklch(96% 0.02 290);
  background: oklch(70% 0.180 282 / 0.28);
}

/* 右：版本 + 配色 */
.avc-app .topbar-end {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.avc-app .brand-version {
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* ------------------------------------------------------------ 授权下拉 */

.avc-app .lic-menu,
.avc-app .proj-menu {
  position: relative;
  min-width: 0;
}

/*
  胶囊：玻璃 + 一颗状态点。

  状态点的颜色是整条工具条上唯一的「彩色小点」，所以它要发光 —— 一眼扫过去先看到
  绿/黄/红，再读字。字色只做轻微染，不做成纯彩字（难读，也容易和主色打架）。
*/
.avc-app .lic-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 190px;
  padding: 4px 10px 4px 8px;
  border: 1px solid oklch(100% 0 0 / 0.10);
  border-radius: 999px;
  background: var(--glass);
  color: var(--text-dim);
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color var(--dur) var(--ease), color var(--dur) var(--ease), background var(--dur) var(--ease);
}

.avc-app .lic-pill:hover {
  color: var(--text);
  border-color: oklch(100% 0 0 / 0.24);
  background: var(--glass-strong);
}

.avc-app .lic-pill > span {
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 状态用点表达：一排胶囊里只有这一个点在变色、在发光。 */
.avc-app .lic-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-faint);
}

.avc-app .lic-pill[data-tone="ok"] .lic-dot { background: var(--ok); box-shadow: 0 0 0 3px oklch(78% 0.150 165 / 0.16), 0 0 10px oklch(78% 0.150 165 / 0.75); }
.avc-app .lic-pill[data-tone="warm"] .lic-dot { background: var(--warm); box-shadow: 0 0 0 3px oklch(80% 0.150 78 / 0.16), 0 0 10px oklch(80% 0.150 78 / 0.75); }
.avc-app .lic-pill[data-tone="danger"] .lic-dot { background: var(--danger); box-shadow: 0 0 0 3px oklch(68% 0.200 22 / 0.18), 0 0 10px oklch(68% 0.200 22 / 0.8); }

.avc-app .lic-pill[data-tone="ok"] { color: oklch(90% 0.060 165); border-color: oklch(78% 0.150 165 / 0.28); }
.avc-app .lic-pill[data-tone="warm"] { color: oklch(92% 0.060 80); border-color: oklch(80% 0.150 78 / 0.28); }
.avc-app .lic-pill[data-tone="danger"] { color: oklch(90% 0.070 22); border-color: oklch(68% 0.200 22 / 0.35); }

.avc-app .lic-caret,
.avc-app .proj-caret {
  flex: none;
  opacity: 0.55;
  transition: transform var(--dur) var(--ease);
}

/* ------------------------------------------------------------ 浮动面板 */

/*
  浮层：玻璃 + 顶部一道渐变高光边。

  以前是纯色面板 + 一道暗投影，和卡片几乎同色，展开时像是「内容变多了」。加玻璃
  和 blur 之后，下面的内容还隐约可见，层级马上分开；那道渐变边是关键 —— 实心边框
  会把它压回卡片，光边才像被托起来。
*/
.avc-app .lic-pop,
.avc-app .proj-pop {
  position: absolute;
  top: calc(100% + 10px);
  z-index: 45;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px;
  border: 1px solid oklch(100% 0 0 / 0.10);
  border-radius: var(--r-card);
  background: linear-gradient(168deg, oklch(23% 0.028 287 / 0.975), oklch(15% 0.020 288 / 0.985));
  backdrop-filter: blur(24px) saturate(150%);
  -webkit-backdrop-filter: blur(24px) saturate(150%);
  box-shadow: var(--shadow-pop), 0 0 0 1px oklch(100% 0 0 / 0.04) inset;
  animation: avc-pop-in 180ms var(--ease);
}

.avc-app .lic-pop::before,
.avc-app .proj-pop::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 1px;
  border-radius: var(--r-card) var(--r-card) 0 0;
  background: var(--grad-line);
  pointer-events: none;
}

.avc-app .lic-pop {
  left: 0;
  width: 344px;
  /* 内容有 5 项事实 + 换码 + 6 个功能位 + 说明；矮窗口下不封顶会被根节点的 overflow:hidden
     裁掉，底部的「授权服务器」和「清除」就永远点不到。 */
  max-height: min(72vh, 560px);
  overflow-y: auto;
}

.avc-app .proj-pop {
  left: 0;
  width: 304px;
}

@keyframes avc-pop-in {
  from { opacity: 0; transform: translateY(-6px) scale(0.985); }
  to { opacity: 1; transform: none; }
}

.avc-app .lic-pop-head,
.avc-app .proj-pop-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.avc-app .lic-pop-head .btn {
  margin-left: auto;
}

.avc-app .lic-sub {
  font-size: 11px;
  color: var(--text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 授权事实：两列小格，比横排六格更省高度。 */
.avc-app .lic-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 10px;
  padding: 10px;
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.04);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
}

.avc-app .lic-facts > div {
  min-width: 0;
}

.avc-app .lic-facts span {
  display: block;
  font-size: 10.5px;
  color: var(--text-faint);
}

.avc-app .lic-facts strong {
  display: block;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .lic-facts strong small {
  margin-left: 5px;
  font-size: 10.5px;
  font-weight: 400;
  color: var(--text-faint);
}

.avc-app .lic-form {
  display: flex;
  align-items: center;
  gap: 6px;
}

.avc-app .lic-form .input {
  min-width: 0;
  flex: 1;
}

/* 换授权服务器：管理员动作，默认折成一行。 */
.avc-app .lic-server {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 9px;
  border-top: 1px solid oklch(100% 0 0 / 0.07);
}

.avc-app .lic-more {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-faint);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
  transition: color var(--dur) var(--ease);
}

.avc-app .lic-more:hover {
  color: oklch(82% 0.090 285);
}

.avc-app .lic-server-now {
  margin-left: auto;
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-faint);
}

/* 授权面板里的功能位：两列，逐项给开/关。 */
.avc-app .lic-pop .feature-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.avc-app .proj-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 200px;
  padding: 5px 9px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--text-dim);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease), color var(--dur) var(--ease);
}

.avc-app .proj-pill:hover {
  background: oklch(100% 0 0 / 0.05);
  border-color: oklch(100% 0 0 / 0.10);
  color: var(--text);
}

.avc-app .proj-name {
  max-width: 168px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avc-app .proj-name-empty {
  color: var(--text-faint);
}

/* 零项目时这个胶囊是唯一的建项目入口，得看起来像按钮，而不是一行状态字。 */
.avc-app .proj-pill[data-empty="true"] {
  border-color: var(--line);
  background: var(--surface-2);
  color: var(--text-dim);
}

.avc-app .proj-scroll {
  max-height: 300px;
  overflow: auto;
  margin: 0 -4px;
  padding: 0 4px;
}

.avc-app .proj-pop .row {
  margin-bottom: 2px;
}

.avc-app .proj-new {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid oklch(100% 0 0 / 0.07);
}

.avc-app .proj-new .input {
  min-width: 0;
  flex: 1;
}

/* ------------------------------------------------------------ 行（下拉里的列表项） */

.avc-app .row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 8px 9px;
  margin-bottom: 2px;
  border: 1px solid transparent;
  border-radius: var(--r-panel);
  background: transparent;
  color: var(--text-dim);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease), color var(--dur) var(--ease);
}

.avc-app .row:hover {
  background: oklch(100% 0 0 / 0.05);
}

/* 当前项目：左侧一道渐变竖条，比整行填色克制，也不和 hover 混。 */
.avc-app .row[aria-current="true"] {
  background: linear-gradient(90deg, oklch(70% 0.180 282 / 0.16), oklch(100% 0 0 / 0.03) 60%);
  border-color: oklch(70% 0.180 282 / 0.28);
  color: var(--text);
  box-shadow: 0 0 18px -10px oklch(64% 0.230 292 / 0.9) inset;
}

.avc-app .row-body {
  min-width: 0;
  flex: 1;
}

.avc-app .row-title {
  display: block;
  font-size: 12.5px;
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

/* 下拉里的分组标题与空态：原来属于条目栏，现在被两个下拉复用。 */
.avc-app .list-title {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.avc-app .list-tools {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.avc-app .list-empty {
  padding: 10px 6px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-faint);
}

/* ------------------------------------------------------------ 主列 */

.avc-app .main {
  /* 根网格现在是「工具条 / 内容」两行，主列吃第二行，且必须能收缩才能内部滚动。 */
  grid-row: 2;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  /* 主列透明：极光要透上来；渐变只给最外层，避免每块都自己发一层光。 */
  background: transparent;
}

.avc-app .mhead {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 15px 24px;
  border-bottom: 1px solid oklch(100% 0 0 / 0.06);
  min-height: 60px;
}

/* 页面标题：主色渐变字。整页只有这一处和品牌名用渐变字。 */
.avc-app .mhead h1 {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: 0.005em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: var(--grad-text);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.avc-app .mhead-sub {
  font-size: 11px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  padding: 20px 24px 44px;
  scrollbar-color: oklch(100% 0 0 / 0.16) transparent;
  scrollbar-width: thin;
}

.avc-app .mbody > * + * {
  margin-top: 16px;
}

/* 细滚动条：默认那条在近黑底上像一道白疤。 */
.avc-app .mbody::-webkit-scrollbar,
.avc-app .proj-scroll::-webkit-scrollbar,
.avc-app .logbox pre::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}

.avc-app .mbody::-webkit-scrollbar-thumb,
.avc-app .proj-scroll::-webkit-scrollbar-thumb,
.avc-app .logbox pre::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: oklch(100% 0 0 / 0.16);
  background-clip: padding-box;
}

.avc-app .mbody::-webkit-scrollbar-thumb:hover,
.avc-app .proj-scroll::-webkit-scrollbar-thumb:hover {
  background: oklch(70% 0.180 282 / 0.45);
  background-clip: padding-box;
}

/* ------------------------------------------------------------ 通用块 */

/* 分区：一块玻璃。 */
.avc-app .sec {
  position: relative;
  border: 1px solid oklch(100% 0 0 / 0.075);
  border-radius: var(--r-card);
  background: var(--glass);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.avc-app .sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 15px;
  border-bottom: 1px solid oklch(100% 0 0 / 0.06);
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.04), transparent);
}

/* 标题左侧一颗彩色小点：分区标题是扫描起点，给一点色，但不要做成面包屑。 */
.avc-app .sec-title {
  position: relative;
  padding-left: 11px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: oklch(86% 0.030 285);
}

.avc-app .sec-title::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  width: 5px;
  height: 5px;
  margin-top: -2.5px;
  border-radius: 50%;
  background: var(--grad-aura);
  box-shadow: 0 0 8px oklch(64% 0.230 292 / 0.85);
}

.avc-app .sec-actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.avc-app .sec-body {
  padding: 15px;
}

.avc-app .sec-body > * + * {
  margin-top: 12px;
}

.avc-app .note {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.038);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
  color: var(--text-dim);
  font-size: 12px;
  line-height: 1.65;
}

.avc-app .note[data-tone="warm"] {
  background: linear-gradient(100deg, oklch(80% 0.150 78 / 0.16), oklch(80% 0.150 78 / 0.05));
  color: oklch(90% 0.060 82);
  box-shadow: 0 0 0 1px oklch(80% 0.150 78 / 0.22) inset;
}

.avc-app .note[data-tone="danger"] {
  background: linear-gradient(100deg, oklch(68% 0.200 22 / 0.18), oklch(68% 0.200 22 / 0.05));
  color: oklch(90% 0.060 22);
  box-shadow: 0 0 0 1px oklch(68% 0.200 22 / 0.24) inset;
}

.avc-app .note[data-tone="ok"] {
  background: linear-gradient(100deg, oklch(78% 0.150 165 / 0.16), oklch(78% 0.150 165 / 0.05));
  color: oklch(90% 0.060 165);
  box-shadow: 0 0 0 1px oklch(78% 0.150 165 / 0.22) inset;
}

/* ------------------------------------------------------------ 指标格 */

/*
  指标条：一整块玻璃，中间用发丝线分隔。

  以前是 1px 的 gap 加底色当分隔线，读起来像表格。现在改成亮线 + 每个格子里一层
  很淡的顶光，四格仍然是一组，但每格有自己的「面板感」。
*/
.avc-app .kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  background: oklch(100% 0 0 / 0.075);
  border: 1px solid oklch(100% 0 0 / 0.075);
  border-radius: var(--r-card);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.avc-app .kpi {
  position: relative;
  padding: 13px 15px 14px;
  background: oklch(15.5% 0.020 287 / 0.92);
}

/* 左上角一颗微光：让数字看起来是「亮着的」，而不是印在灰板上。 */
.avc-app .kpi::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 1px;
  background: linear-gradient(90deg, oklch(70% 0.180 282 / 0.55), transparent 60%);
}

.avc-app .kpi-label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.avc-app .kpi-value {
  margin-top: 5px;
  font-size: 21px;
  font-weight: 680;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.015em;
  background: var(--grad-text);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

/* 分母不渐变：渐变小字在暗底上会花。 */
.avc-app .kpi-value small {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-faint);
  -webkit-text-fill-color: oklch(63% 0.018 285);
  margin-left: 5px;
}

/* ------------------------------------------------------------ 按钮 */

/*
  按钮分三档，差别在「有多少光」：

    .btn              一块暗玻璃 + 亮边。同等重量的动作，不抢眼。
    [data-tone=primary] 满渐变 + 外发光。一屏里只该有一个（提交 / 生成）。
    [data-tone=ghost]  无底，只有字。工具条、次要入口。
    [data-tone=danger] 透明的红字，hover 才亮。破坏性动作不该是最亮的那个。

  hover 一律「变亮 + 抬起 1px」，active 落回原位 —— 按下感只靠位移，不靠缩放，
  缩放会让一行按钮里的相邻按钮跟着抖。
*/
.avc-app .btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 31px;
  padding: 0 13px;
  border: 1px solid oklch(100% 0 0 / 0.11);
  border-radius: var(--r-chip);
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.075), oklch(100% 0 0 / 0.02));
  color: var(--text);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.07) inset, 0 6px 14px -12px oklch(0% 0 0 / 0.9);
  transition:
    background var(--dur) var(--ease),
    border-color var(--dur) var(--ease),
    box-shadow var(--dur) var(--ease),
    color var(--dur) var(--ease),
    transform 120ms var(--ease),
    opacity var(--dur) var(--ease);
}

.avc-app .btn:hover:not(:disabled) {
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.13), oklch(100% 0 0 / 0.04));
  border-color: oklch(100% 0 0 / 0.22);
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.12) inset, 0 10px 22px -14px oklch(64% 0.230 292 / 0.9);
  transform: translateY(-1px);
}

.avc-app .btn:active:not(:disabled) {
  transform: translateY(0);
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.05) inset;
}

/* 禁用：压到 45% 并且去掉所有光 —— 「不可用」不该看起来像「另一档颜色」。 */
.avc-app .btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}

/*
  主按钮：整块渐变玻璃。

  高光是**叠在渐变上的另一层**（左边一道白），不是把渐变调亮 —— 调亮会让品红端先
  跑到白色，颜色就脏了。叠一层低透明度白，两端同时提亮，色相不变。
*/
.avc-app .btn[data-tone="primary"] {
  border-color: oklch(100% 0 0 / 0.22);
  background:
    linear-gradient(180deg, oklch(100% 0 0 / 0.16), oklch(100% 0 0 / 0) 46%),
    var(--grad-aura);
  color: oklch(99% 0 0);
  font-weight: 600;
  text-shadow: 0 1px 2px oklch(30% 0.120 290 / 0.45);
  box-shadow:
    0 0 0 1px oklch(100% 0 0 / 0.12) inset,
    0 8px 22px -10px oklch(64% 0.230 292 / 0.85);
}

.avc-app .btn[data-tone="primary"]:hover:not(:disabled) {
  background:
    linear-gradient(180deg, oklch(100% 0 0 / 0.22), oklch(100% 0 0 / 0) 50%),
    var(--grad-aura-hot);
  border-color: oklch(100% 0 0 / 0.30);
  box-shadow:
    0 0 0 1px oklch(100% 0 0 / 0.16) inset,
    0 12px 30px -10px oklch(64% 0.230 292 / 1);
}

/* 主按钮上掠过一道扫光：只在鼠标悬停时跑一次，暗示「这里可以按」。 */
.avc-app .btn[data-tone="primary"]::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(105deg, transparent 30%, oklch(100% 0 0 / 0.28) 48%, transparent 62%);
  opacity: 0;
  pointer-events: none;
}

.avc-app .btn[data-tone="primary"]:hover:not(:disabled)::after {
  animation: avc-sheen 620ms var(--ease);
}

@keyframes avc-sheen {
  from { opacity: 0.9; transform: translateX(-60%); }
  to { opacity: 0; transform: translateX(60%); }
}

.avc-app .btn[data-tone="ghost"] {
  background: transparent;
  border-color: transparent;
  color: var(--text-dim);
  box-shadow: none;
}

.avc-app .btn[data-tone="ghost"]:hover:not(:disabled) {
  background: oklch(100% 0 0 / 0.07);
  border-color: oklch(100% 0 0 / 0.10);
  color: var(--text);
}

.avc-app .btn[data-tone="danger"] {
  color: oklch(80% 0.150 22);
  border-color: oklch(68% 0.200 22 / 0.30);
  background: linear-gradient(180deg, oklch(68% 0.200 22 / 0.10), oklch(68% 0.200 22 / 0.02));
  box-shadow: none;
}

.avc-app .btn[data-tone="danger"]:hover:not(:disabled) {
  color: oklch(94% 0.040 22);
  border-color: oklch(68% 0.200 22 / 0.60);
  background: linear-gradient(180deg, oklch(68% 0.200 22 / 0.26), oklch(68% 0.200 22 / 0.10));
  box-shadow: 0 8px 22px -14px oklch(68% 0.200 22 / 0.9);
}

.avc-app .btn[data-size="sm"] {
  height: 26px;
  padding: 0 9px;
  font-size: 11px;
  border-radius: 8px;
  gap: 5px;
}

/* ------------------------------------------------------------ 表单 */

.avc-app .field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.avc-app .field > label,
.avc-app .field-label {
  font-size: 10.5px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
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

/*
  输入框：比卡片更深一档，像在玻璃上挖了一个凹槽。

  聚焦时给一圈外光而不是只换边框色 —— 边框在深底上太细，一眼看不出焦点在哪；
  一圈 3px 的低透明度光既醒目又不刺眼。
*/
.avc-app .input,
.avc-app .select,
.avc-app .textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid oklch(100% 0 0 / 0.09);
  border-radius: var(--r-chip);
  background: oklch(0% 0 0 / 0.26);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  outline: none;
  box-shadow: 0 1px 2px oklch(0% 0 0 / 0.25) inset;
  transition: border-color var(--dur) var(--ease), background var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}

.avc-app .input::placeholder,
.avc-app .textarea::placeholder {
  color: oklch(52% 0.014 285);
}

.avc-app .input:hover,
.avc-app .select:hover,
.avc-app .textarea:hover {
  border-color: oklch(100% 0 0 / 0.16);
}

.avc-app .input:focus,
.avc-app .select:focus,
.avc-app .textarea:focus {
  border-color: oklch(70% 0.180 282 / 0.70);
  background: oklch(0% 0 0 / 0.34);
  box-shadow: 0 0 0 3px oklch(70% 0.180 282 / 0.16), 0 1px 2px oklch(0% 0 0 / 0.3) inset;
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
  background-image: linear-gradient(45deg, transparent 50%, oklch(70% 0.060 285) 50%),
    linear-gradient(135deg, oklch(70% 0.060 285) 50%, transparent 50%);
  background-position: calc(100% - 14px) 14px, calc(100% - 9px) 14px;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  padding-right: 26px;
  cursor: pointer;
}

/* 下拉框自己再声明一次底色与箭头，不依赖共用规则没被简写重置。 */
.avc-app .select {
  background-color: oklch(0% 0 0 / 0.26);
}

.avc-app .select option {
  background: oklch(18% 0.020 287);
  color: var(--text);
}

/* ------------------------------------------------------------ 徽标 */

.avc-app .chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 21px;
  padding: 0 8px;
  border-radius: 7px;
  background: oklch(100% 0 0 / 0.06);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.06) inset;
  color: var(--text-dim);
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.avc-app .chip[data-tone="accent"] { background: oklch(70% 0.180 282 / 0.20); color: oklch(90% 0.080 288); box-shadow: 0 0 0 1px oklch(70% 0.180 282 / 0.30) inset; }
.avc-app .chip[data-tone="ok"] { background: oklch(78% 0.150 165 / 0.16); color: oklch(90% 0.090 165); box-shadow: 0 0 0 1px oklch(78% 0.150 165 / 0.26) inset; }
.avc-app .chip[data-tone="warm"] { background: oklch(80% 0.150 78 / 0.16); color: oklch(93% 0.070 82); box-shadow: 0 0 0 1px oklch(80% 0.150 78 / 0.26) inset; }
.avc-app .chip[data-tone="danger"] { background: oklch(68% 0.200 22 / 0.18); color: oklch(90% 0.080 22); box-shadow: 0 0 0 1px oklch(68% 0.200 22 / 0.28) inset; }

.avc-app .chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* ------------------------------------------------------------ 分镜卡 */

.avc-app .shots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 13px;
}

/*
  分镜卡：挂在墙上的一张底片。

  hover 抬起 2px 并给一圈极淡的彩光；选中时整张卡多一道渐变描边（用 ::after 叠一圈
  1px 的渐变，比换 border-color 更有「被聚光」的感觉），并且标题变亮。
*/
.avc-app .shot {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-card);
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.05), oklch(100% 0 0 / 0.015));
  box-shadow: var(--shadow-card);
  overflow: hidden;
  cursor: pointer;
  transition: border-color var(--dur) var(--ease), transform 180ms var(--ease), box-shadow 180ms var(--ease);
}

.avc-app .shot:hover {
  transform: translateY(-2px);
  border-color: oklch(100% 0 0 / 0.18);
  box-shadow: 0 18px 36px -24px oklch(0% 0 0 / 1), 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
}

.avc-app .shot:hover .shot-frame img,
.avc-app .shot:hover .shot-frame video {
  transform: scale(1.035);
}

.avc-app .shot[aria-current="true"] {
  border-color: oklch(70% 0.180 282 / 0.60);
  box-shadow: 0 0 0 1px oklch(70% 0.180 282 / 0.45), 0 18px 40px -22px oklch(64% 0.230 292 / 0.9);
}

/* 选中态的一道渐变描边：用 mask 只留边，中间透明，不挡住画面。 */
.avc-app .shot[aria-current="true"]::after {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: calc(var(--r-card) + 1px);
  padding: 1px;
  background: var(--grad-aura-hot);
  -webkit-mask: linear-gradient(oklch(0% 0 0) 0 0) content-box, linear-gradient(oklch(0% 0 0) 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(oklch(0% 0 0) 0 0) content-box, linear-gradient(oklch(0% 0 0) 0 0);
  mask-composite: exclude;
  pointer-events: none;
}

.avc-app .shot-frame {
  position: relative;
  aspect-ratio: 16 / 9;
  background:
    radial-gradient(120% 120% at 50% 0%, oklch(26% 0.030 288), oklch(15% 0.018 287));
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
  transition: transform 420ms var(--ease);
}

.avc-app .shot-frame-empty {
  color: oklch(52% 0.016 285);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

/* 角标：深色玻璃胶囊，压在画面上仍然可读。 */
.avc-app .shot-badge {
  position: absolute;
  top: 7px;
  left: 7px;
  padding: 2px 7px;
  border-radius: 6px;
  background: oklch(8% 0.012 288 / 0.72);
  color: oklch(94% 0.006 285);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(8px) saturate(140%);
  -webkit-backdrop-filter: blur(8px) saturate(140%);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.14) inset;
}

.avc-app .shot-badge[data-side="right"] {
  left: auto;
  right: 7px;
}

/* 进度条：渐变 + 扫光，让它看起来在「流」。 */
.avc-app .shot-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: oklch(0% 0 0 / 0.55);
}

.avc-app .shot-progress > i {
  position: relative;
  display: block;
  height: 100%;
  background: var(--grad-aura-hot);
  box-shadow: 0 0 12px oklch(70% 0.180 282 / 0.9);
  transition: width 400ms linear;
}

.avc-app .shot-progress > i::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, oklch(100% 0 0 / 0.55), transparent);
  animation: avc-flow 1.5s linear infinite;
}

@keyframes avc-flow {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}

.avc-app .shot-meta {
  padding: 10px 11px 12px;
}

.avc-app .shot-title {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.avc-app .shot[aria-current="true"] .shot-title {
  color: oklch(95% 0.060 288);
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
  gap: 11px;
}

.avc-app .take {
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.03);
  overflow: hidden;
  transition: border-color var(--dur) var(--ease), transform 180ms var(--ease);
}

.avc-app .take:hover {
  transform: translateY(-1px);
  border-color: oklch(100% 0 0 / 0.16);
}

.avc-app .take[data-selected="true"] {
  border-color: oklch(70% 0.180 282 / 0.70);
  box-shadow: 0 0 0 1px oklch(70% 0.180 282 / 0.35), 0 14px 30px -20px oklch(64% 0.230 292 / 1);
}

.avc-app .take-media {
  position: relative;
  aspect-ratio: 16 / 9;
  background: oklch(10% 0.014 288);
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
  border-top: 1px solid oklch(100% 0 0 / 0.06);
}

.avc-app .take-foot .btn {
  margin-left: auto;
}

/* ------------------------------------------------------------ 时间轴 */

.avc-app .timeline {
  padding: 8px 4px 2px;
}

.avc-app .tl-ruler {
  position: relative;
  height: 18px;
  margin: 0 0 6px;
  border-bottom: 1px solid oklch(100% 0 0 / 0.07);
}

.avc-app .tl-tick {
  position: absolute;
  top: 0;
  height: 100%;
  border-left: 1px solid oklch(100% 0 0 / 0.09);
  padding-left: 5px;
  font-size: 10px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

/*
  轨道：一条凹下去的槽。

  底色是「中间比两头亮」的竖向渐变 —— 光从上方来，凹槽的中间受光最多。网格线保留，
  但压到 3%，它只是比例尺，不是内容。
*/
.avc-app .tl-track {
  position: relative;
  height: 78px;
  border-radius: var(--r-panel);
  background:
    repeating-linear-gradient(90deg, transparent 0, transparent calc(10% - 1px), oklch(100% 0 0 / 0.05) calc(10% - 1px), oklch(100% 0 0 / 0.05) 10%),
    linear-gradient(180deg, oklch(8% 0.012 288), oklch(15% 0.018 287) 55%, oklch(10% 0.014 288));
  border: 1px solid oklch(100% 0 0 / 0.07);
  box-shadow: 0 2px 6px oklch(0% 0 0 / 0.5) inset;
  overflow: hidden;
}

/* 拖动的帧：一块小玻璃 + 主色描边。 */
.avc-app .tl-thumb {
  position: absolute;
  top: 9px;
  bottom: 9px;
  width: 56px;
  margin-left: -28px;
  border-radius: 9px;
  border: 1px solid oklch(100% 0 0 / 0.22);
  background: var(--surface-3);
  background-size: cover;
  background-position: center;
  display: grid;
  place-items: center;
  font-size: 10px;
  color: oklch(92% 0.006 285);
  cursor: grab;
  user-select: none;
  touch-action: none;
  box-shadow: 0 8px 18px -10px oklch(0% 0 0 / 1), 0 0 0 1px oklch(100% 0 0 / 0.08) inset;
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}

.avc-app .tl-thumb:hover {
  border-color: oklch(70% 0.180 282 / 0.75);
}

.avc-app .tl-thumb[data-selected="true"] {
  border-color: oklch(72% 0.190 288);
  box-shadow: 0 0 0 1px oklch(72% 0.190 288 / 0.6), 0 10px 24px -10px oklch(64% 0.230 292 / 1);
}

.avc-app .tl-thumb:active {
  cursor: grabbing;
}

/* 播放头：亮线 + 顶端一颗菱形，像剪辑软件里的游标。 */
.avc-app .tl-playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: linear-gradient(180deg, oklch(96% 0.060 82), oklch(80% 0.150 78 / 0.25));
  box-shadow: 0 0 10px oklch(80% 0.150 78 / 0.8);
  pointer-events: none;
}

.avc-app .tl-playhead::before {
  content: "";
  position: absolute;
  top: 0;
  left: -4px;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  background: oklch(88% 0.130 82);
  box-shadow: 0 0 10px oklch(80% 0.150 78 / 0.9);
  transform: rotate(45deg);
}

.avc-app .tl-hint {
  margin-top: 9px;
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
  padding: 9px 11px;
  text-align: left;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-faint);
  border-bottom: 1px solid oklch(100% 0 0 / 0.09);
  white-space: nowrap;
}

.avc-app .table td {
  padding: 10px 11px;
  border-bottom: 1px solid oklch(100% 0 0 / 0.055);
  color: var(--text-dim);
  vertical-align: middle;
}

/* 行 hover：整行极淡地亮一下 —— 队列里点「取消」前要确认自己在哪一行。 */
.avc-app .table tbody tr {
  transition: background var(--dur) var(--ease);
}

.avc-app .table tbody tr:hover td {
  background: oklch(100% 0 0 / 0.035);
}

.avc-app .table tr:last-child td {
  border-bottom: 0;
}

.avc-app .table td strong {
  color: var(--text);
  font-weight: 550;
}

/* 进度条：和分镜卡的进度是同一段渐变。 */
.avc-app .bar {
  position: relative;
  height: 5px;
  min-width: 72px;
  border-radius: 999px;
  background: oklch(0% 0 0 / 0.40);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
  overflow: hidden;
}

.avc-app .bar > i {
  position: relative;
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--grad-aura-hot);
  box-shadow: 0 0 10px oklch(70% 0.180 282 / 0.85);
  transition: width 400ms linear;
  overflow: hidden;
}

.avc-app .bar > i::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, oklch(100% 0 0 / 0.5), transparent);
  animation: avc-flow 1.5s linear infinite;
}

.avc-app .mono {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 11px;
  color: oklch(76% 0.030 285);
}

/* 原生滑杆（并发数）：宿主没给样式，这里自己画一条渐变轨。 */
.avc-app input[type="range"] {
  appearance: none;
  height: 6px;
  border-radius: 999px;
  background: oklch(0% 0 0 / 0.38);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.06) inset;
  outline: none;
  cursor: pointer;
}

.avc-app input[type="range"]::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--grad-aura-hot);
  box-shadow: 0 0 0 2px oklch(100% 0 0 / 0.85), 0 0 16px oklch(70% 0.180 282 / 0.9);
  cursor: grab;
  transition: transform 120ms var(--ease);
}

.avc-app input[type="range"]::-webkit-slider-thumb:active {
  transform: scale(1.12);
  cursor: grabbing;
}

.avc-app input[type="range"]::-moz-range-thumb {
  width: 15px;
  height: 15px;
  border: 2px solid oklch(100% 0 0 / 0.85);
  border-radius: 50%;
  background: oklch(70% 0.180 282);
  cursor: grab;
}

/* ------------------------------------------------------------ 资产网格 */

.avc-app .assets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 13px;
}

.avc-app .asset {
  position: relative;
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.035);
  overflow: hidden;
  transition: border-color var(--dur) var(--ease), transform 180ms var(--ease), box-shadow 180ms var(--ease);
}

.avc-app .asset:hover {
  transform: translateY(-2px);
  border-color: oklch(100% 0 0 / 0.18);
  box-shadow: 0 18px 34px -24px oklch(0% 0 0 / 1);
}

/* 参考图：底部压一层渐变，让名字落在任何画面上都读得清。 */
.avc-app .asset-cover {
  position: relative;
  aspect-ratio: 2 / 3;
  background:
    radial-gradient(100% 80% at 50% 0%, oklch(30% 0.040 290), oklch(14% 0.016 287) 70%);
  display: grid;
  place-items: center;
  color: oklch(58% 0.020 285);
  font-size: 11px;
  letter-spacing: 0.10em;
  overflow: hidden;
}

.avc-app .asset-cover::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 42%;
  background: linear-gradient(180deg, transparent, oklch(8% 0.012 288 / 0.72));
  pointer-events: none;
}

.avc-app .asset-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 420ms var(--ease);
}

.avc-app .asset:hover .asset-cover img {
  transform: scale(1.04);
}

.avc-app .asset-meta {
  padding: 9px 10px 11px;
}

.avc-app .asset-name {
  font-size: 12.5px;
  font-weight: 550;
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

/*
  空态：一颗发光的圆环。

  空态是用户第一眼看到的画面，纯灰字会让人觉得「坏了」。给一个不带内容的轨道环，
  暗示「这里将来会转起来」，同时不画插画、不加按钮 —— 引导动作由页面自己给。
*/
.avc-app .empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 58px 20px;
  text-align: center;
  color: var(--text-faint);
}

.avc-app .empty::before {
  content: "";
  width: 42px;
  height: 42px;
  margin-bottom: 4px;
  border-radius: 50%;
  background:
    radial-gradient(circle at 50% 50%, oklch(18% 0.020 287) 56%, transparent 57%),
    conic-gradient(from 210deg, oklch(64% 0.230 292 / 0.9), oklch(70% 0.180 282 / 0.15) 45%, oklch(72% 0.170 238 / 0.75), oklch(64% 0.230 292 / 0.9));
  box-shadow: 0 0 26px -8px oklch(64% 0.230 292 / 0.9);
  animation: avc-orbit 9s linear infinite;
}

@keyframes avc-orbit {
  to { transform: rotate(360deg); }
}

.avc-app .empty strong {
  color: oklch(88% 0.030 288);
  font-size: 13.5px;
  font-weight: 600;
}

.avc-app .empty p {
  margin: 0;
  max-width: 430px;
  font-size: 12px;
  line-height: 1.8;
}

.avc-app .banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 13px;
  border-radius: var(--r-panel);
  font-size: 12px;
  border: 1px solid transparent;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.avc-app .banner[data-tone="warm"] {
  background: linear-gradient(100deg, oklch(80% 0.150 78 / 0.22), oklch(80% 0.150 78 / 0.08));
  border-color: oklch(80% 0.150 78 / 0.34);
  color: oklch(94% 0.050 84);
}

.avc-app .banner[data-tone="danger"] {
  background: linear-gradient(100deg, oklch(68% 0.200 22 / 0.26), oklch(68% 0.200 22 / 0.10));
  border-color: oklch(68% 0.200 22 / 0.42);
  color: oklch(94% 0.045 22);
}

.avc-app .banner[data-tone="ok"] {
  background: linear-gradient(100deg, oklch(78% 0.150 165 / 0.22), oklch(78% 0.150 165 / 0.08));
  border-color: oklch(78% 0.150 165 / 0.34);
  color: oklch(94% 0.050 165);
}

.avc-app .banner .btn {
  margin-left: auto;
}

/* 横幅浮在内容之上，但不占网格轨道：把它塞进某个轨道会挤歪别的内容。 */
.avc-app .banner[data-overlay] {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  /*
    高于浮层（\`.imp-overlay\` 是 70）：导入失败时页面的错误横幅必须能盖在浮层上面，
    否则写入被 402 拒了，用户只看到浮层没关，完全不知道发生了什么。
  */
  z-index: 90;
  width: calc(100% - 48px);
  max-width: 560px;
  box-shadow: var(--shadow-pop);
  animation: avc-pop-in 200ms var(--ease);
}

.avc-app .banner[data-overlay="top"] {
  top: 12px;
}

.avc-app .banner[data-overlay="bottom"] {
  bottom: 16px;
}

@keyframes avc-spin {
  to { transform: rotate(360deg); }
}

@keyframes avc-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.avc-app .feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}

/* 功能位：开着的那格有一圈很淡的主色光，关着的只有边框。 */
.avc-app .feature {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  /* 「视频反解析导入 已开启」在 2 列的窄格子里会从词中间折断，把开/关推到下一行。 */
  white-space: nowrap;
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-chip);
  background: oklch(100% 0 0 / 0.03);
  font-size: 12px;
  color: var(--text-faint);
  transition: border-color var(--dur) var(--ease), color var(--dur) var(--ease), background var(--dur) var(--ease);
}

.avc-app .feature[data-on="true"] {
  border-color: oklch(70% 0.180 282 / 0.42);
  background: linear-gradient(120deg, oklch(70% 0.180 282 / 0.14), oklch(100% 0 0 / 0.02));
  color: var(--text);
}

.avc-app .feature i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: oklch(100% 0 0 / 0.16);
  flex: none;
}

/* 开/关那一段靠右；文字本身不换行，格子够宽就不该折。 */
.avc-app .feature > span {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-faint);
  flex: none;
}

.avc-app .feature[data-on="true"] > span {
  color: oklch(88% 0.090 165);
}

.avc-app .feature[data-on="true"] i {
  background: var(--ok);
  box-shadow: 0 0 0 3px oklch(78% 0.150 165 / 0.14), 0 0 10px oklch(78% 0.150 165 / 0.8);
}

/* ------------------------------------------------------------ 视频反解析 */

/*
  拖放区：虚线边 + 一圈呼吸的光。

  它是这一页唯一的主入口，所以给足高度，并在静止时也让边框轻微明灭 —— 不动的话，
  虚线框在深底上几乎是看不见的。
*/
.avc-app .drop {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 168px;
  padding: 24px;
  border: 1px dashed oklch(70% 0.180 282 / 0.34);
  border-radius: var(--r-card);
  background:
    radial-gradient(90% 120% at 50% 0%, oklch(70% 0.180 282 / 0.10), transparent 70%),
    oklch(100% 0 0 / 0.02);
  color: var(--text-faint);
  cursor: pointer;
  text-align: center;
  transition: border-color 160ms var(--ease), background 160ms var(--ease), color 160ms var(--ease), box-shadow 160ms var(--ease);
}

.avc-app .drop:hover {
  border-color: oklch(70% 0.180 282 / 0.70);
  color: var(--text-dim);
  box-shadow: 0 0 40px -18px oklch(64% 0.230 292 / 0.9) inset;
}

.avc-app .drop[data-over="true"] {
  border-color: oklch(76% 0.190 288);
  border-style: solid;
  background:
    radial-gradient(90% 120% at 50% 0%, oklch(70% 0.180 282 / 0.24), transparent 70%),
    oklch(70% 0.180 282 / 0.06);
  color: var(--text);
  box-shadow: 0 0 0 1px oklch(76% 0.190 288 / 0.5), 0 0 60px -20px oklch(64% 0.230 292 / 1) inset;
}

.avc-app .drop[data-disabled="true"] {
  cursor: not-allowed;
  opacity: 0.45;
}

.avc-app .drop strong {
  font-size: 13.5px;
  font-weight: 560;
  color: oklch(92% 0.030 288);
}

.avc-app .drop span {
  font-size: 11.5px;
}

/* 开关：一行文字 + 原生 checkbox，但复选框重画成一个胶囊轨。 */
.avc-app .switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-dim);
  cursor: pointer;
  user-select: none;
}

.avc-app .switch input {
  appearance: none;
  position: relative;
  width: 32px;
  height: 18px;
  margin: 0;
  border-radius: 999px;
  background: oklch(0% 0 0 / 0.40);
  border: 1px solid oklch(100% 0 0 / 0.12);
  cursor: pointer;
  transition: background 160ms var(--ease), border-color 160ms var(--ease), box-shadow 160ms var(--ease);
  flex: none;
}

.avc-app .switch input::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: oklch(70% 0.020 285);
  box-shadow: 0 1px 3px oklch(0% 0 0 / 0.6);
  transition: transform 180ms var(--ease), background 180ms var(--ease);
}

.avc-app .switch input:checked {
  background: linear-gradient(120deg, oklch(64% 0.230 292 / 0.9), oklch(70% 0.180 282 / 0.9));
  border-color: oklch(76% 0.190 288 / 0.6);
  box-shadow: 0 0 14px -4px oklch(64% 0.230 292 / 0.9);
}

.avc-app .switch input:checked::after {
  transform: translateX(14px);
  background: oklch(99% 0 0);
}

.avc-app .switch[data-disabled="true"] {
  opacity: 0.45;
  cursor: not-allowed;
}

/* 日志 / 剧本预览：折叠块，展开后是等宽文本。 */
.avc-app .logbox {
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.025);
  overflow: hidden;
}

.avc-app .logbox > summary {
  padding: 9px 12px;
  font-size: 11px;
  color: var(--text-faint);
  cursor: pointer;
  list-style: none;
  letter-spacing: 0.05em;
  transition: color var(--dur) var(--ease), background var(--dur) var(--ease);
}

.avc-app .logbox > summary:hover {
  color: var(--text-dim);
  background: oklch(100% 0 0 / 0.035);
}

.avc-app .logbox > summary::-webkit-details-marker {
  display: none;
}

.avc-app .logbox > summary::before {
  content: "▸ ";
  color: oklch(70% 0.180 282 / 0.9);
}

.avc-app .logbox[open] > summary::before {
  content: "▾ ";
}

.avc-app .logbox pre {
  margin: 0;
  padding: 11px 13px;
  border-top: 1px solid oklch(100% 0 0 / 0.07);
  max-height: 240px;
  overflow: auto;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-dim);
  white-space: pre-wrap;
  word-break: break-word;
  scrollbar-color: oklch(100% 0 0 / 0.16) transparent;
  scrollbar-width: thin;
}

/* 草稿网格：比分镜卡宽一点，因为每张卡要放两帧 + 四个下拉。 */
.avc-app .drafts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 13px;
}

.avc-app .draft {
  display: flex;
  flex-direction: column;
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-card);
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.045), oklch(100% 0 0 / 0.015));
  overflow: hidden;
  transition: border-color var(--dur) var(--ease), opacity var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}

/* 没勾选的草稿压暗，但保持可读 —— 用户要能反悔。 */
.avc-app .draft[data-selected="false"] {
  opacity: 0.45;
}

/* 勾选的草稿：描边变主色 + 一层淡淡的光晕。
   属性必须写成 "false" 而不是缺省 —— 缺省时 [data-selected="false"] 匹配不到，
   整条规则形同虚设。 */
.avc-app .draft[data-selected="true"] {
  border-color: oklch(70% 0.180 282 / 0.55);
  box-shadow: 0 0 0 1px oklch(70% 0.180 282 / 0.25), 0 16px 34px -24px oklch(64% 0.230 292 / 1);
}

.avc-app .draft-media {
  position: relative;
  display: flex;
  aspect-ratio: 16 / 9;
  background: oklch(10% 0.014 288);
}

.avc-app .draft-frames {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;
  width: 100%;
  background: oklch(100% 0 0 / 0.10);
}

.avc-app .draft-frames img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* 首帧 / 尾帧各占一半：并排对比才能看出这一镜有没有动作。 */
.avc-app .draft-media .shot-frame-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.avc-app .draft-check {
  position: absolute;
  top: 7px;
  left: 7px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px 3px 4px;
  border-radius: 7px;
  background: oklch(8% 0.012 288 / 0.72);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: oklch(94% 0.006 285);
  cursor: pointer;
  backdrop-filter: blur(8px) saturate(140%);
  -webkit-backdrop-filter: blur(8px) saturate(140%);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.14) inset;
}

/* 勾选框本身也染成主色（原生复选框在暗底上是一条白边）。 */
.avc-app .draft-check input[type="checkbox"] {
  accent-color: oklch(70% 0.180 282);
  margin: 0;
}

.avc-app .draft-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px;
}

.avc-app .draft-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.avc-app .draft-row .select {
  padding: 5px 6px;
  font-size: 11px;
  background-position: calc(100% - 10px) 11px, calc(100% - 6px) 11px;
  padding-right: 18px;
}

.avc-app .draft-evidence {
  margin: 0;
  font-size: 10px;
  color: var(--text-faint);
  letter-spacing: 0.02em;
}

/* 资产候选：一行一个，带参考图缩略。 */
.avc-app .asset-drafts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 9px;
}

.avc-app .asset-draft {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px;
  border: 1px solid oklch(100% 0 0 / 0.08);
  border-radius: var(--r-panel);
  background: oklch(100% 0 0 / 0.03);
  cursor: pointer;
  transition: border-color var(--dur) var(--ease), opacity var(--dur) var(--ease), background var(--dur) var(--ease);
}

.avc-app .asset-draft:hover {
  border-color: oklch(100% 0 0 / 0.18);
  background: oklch(100% 0 0 / 0.05);
}

.avc-app .asset-draft[data-selected="false"] {
  opacity: 0.45;
}

.avc-app .asset-draft[data-selected="true"] {
  border-color: oklch(70% 0.180 282 / 0.45);
}

.avc-app .asset-draft-cover {
  flex: none;
  width: 46px;
  height: 46px;
  border-radius: 8px;
  object-fit: cover;
  background: oklch(100% 0 0 / 0.05);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: var(--text-faint);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.08) inset;
}

.avc-app .asset-draft-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.avc-app .asset-draft-name {
  font-size: 12px;
  color: var(--text);
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.avc-app .asset-draft-name em {
  font-style: normal;
  font-size: 10px;
  color: var(--text-faint);
  flex: none;
}

.avc-app .asset-draft-desc {
  font-size: 11px;
  color: var(--text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avc-app .sec-sub {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.10em;
  color: var(--text-faint);
  text-transform: uppercase;
  margin-top: 4px;
}

.avc-app .apply-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.avc-app .apply-row .note {
  margin: 0;
  flex: 1;
  min-width: 200px;
}

/* ------------------------------------------------------------ 导入已有分镜 */

/*
  浮层而不是新页签：导入是一次性动作，做完就回到分镜。做成页签会让人以为它是
  一个常驻工作区，而它连自己的数据都没有 —— 全是临时的。
*/
.avc-app .imp-overlay {
  position: fixed;
  inset: 0;
  /*
    盖在工具条与内容之上，但**低于**错误横幅（90）：失败提示必须能盖过浮层。
  */
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: oklch(0% 0 0 / 0.62);
  backdrop-filter: blur(6px) saturate(120%);
  -webkit-backdrop-filter: blur(6px) saturate(120%);
  animation: avc-fade-in 160ms var(--ease);
}

@keyframes avc-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/*
  为什么入场动画都不写 animation-fill-mode: both

  both = backwards + forwards。backwards 的意思是「延迟期间先套用 from 那一帧」。
  这类浮层没有 delay，所以平时看不出差别；但只要动画没有真正推进（离屏的页签、
  被系统降级、无头渲染、浏览器丢帧），计算样式就停在 from —— opacity: 0，
  于是「点开授权面板什么都没有」。基础规则里本来就写着终态，用默认的 none
  跑完自然落回终态，最坏情况也是「直接出现」，不会变成「永远不出现」。
*/

/* 面板：一块被托到最上层的玻璃，顶部一道渐变高光边。 */
.avc-app .imp-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(880px, 100%);
  max-height: min(88vh, 900px);
  border: 1px solid oklch(100% 0 0 / 0.12);
  border-radius: var(--r-card);
  background: linear-gradient(168deg, oklch(23% 0.028 287 / 0.99), oklch(14% 0.018 288 / 0.995));
  box-shadow: var(--shadow-pop);
  overflow: hidden;
  animation: avc-rise-in 220ms var(--ease);
}

.avc-app .imp-panel::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 1px;
  background: var(--grad-line);
  pointer-events: none;
}

@keyframes avc-rise-in {
  from { opacity: 0; transform: translateY(10px) scale(0.99); }
  to { opacity: 1; transform: none; }
}

.avc-app .imp-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 15px;
  border-bottom: 1px solid oklch(100% 0 0 / 0.07);
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.05), transparent);
}

.avc-app .imp-head-sub {
  font-size: 11.5px;
  color: var(--text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avc-app .imp-head .btn {
  margin-left: auto;
}

.avc-app .imp-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px;
  overflow-y: auto;
  scrollbar-color: oklch(100% 0 0 / 0.16) transparent;
  scrollbar-width: thin;
}

.avc-app .imp-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.avc-app .imp-toolbar .imp-tip {
  flex: 1;
  min-width: 220px;
  padding: 0;
  background: transparent;
  box-shadow: none;
  color: var(--text-faint);
  font-size: 11.5px;
}

.avc-app .imp-input {
  min-height: 150px;
}

/* 预览区：凹进面板一层，和「输入」区分开 —— 上面是草稿，下面是解出来的结果。 */
.avc-app .imp-preview {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid oklch(100% 0 0 / 0.07);
  border-radius: var(--r-panel);
  background: oklch(0% 0 0 / 0.22);
  box-shadow: 0 1px 3px oklch(0% 0 0 / 0.3) inset;
}

.avc-app .imp-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
}

.avc-app .note-inline {
  color: var(--text-faint);
  font-size: 11.5px;
}

.avc-app .imp-warnings {
  margin: 0;
  padding-left: 18px;
  color: oklch(94% 0.060 84);
  font-size: 11.5px;
  line-height: 1.7;
}

.avc-app .imp-empty {
  padding: 20px 14px;
}

/* 预览卡：一行两张起，字段和真实镜头卡一致，让人一眼看出「就是这么写进去的」。 */
.avc-app .imp-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 9px;
}

.avc-app .imp-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid oklch(100% 0 0 / 0.07);
  border-radius: var(--r-chip);
  background: oklch(100% 0 0 / 0.035);
  min-width: 0;
  transition: border-color var(--dur) var(--ease), background var(--dur) var(--ease);
}

.avc-app .imp-card:hover {
  border-color: oklch(100% 0 0 / 0.16);
  background: oklch(100% 0 0 / 0.055);
}

.avc-app .imp-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.avc-app .imp-card-head .shot-badge {
  position: static;
}

.avc-app .imp-card-title {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 字段小标签：和页面上的 chip 同一套，但更小一号。 */
.avc-app .imp-card-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 11px;
  color: var(--text-dim);
}

.avc-app .imp-card-fields > span {
  padding: 1px 7px;
  border-radius: 6px;
  background: oklch(100% 0 0 / 0.06);
  box-shadow: 0 0 0 1px oklch(100% 0 0 / 0.05) inset;
}

.avc-app .imp-card-prompt,
.avc-app .imp-card-line {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-dim);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.avc-app .imp-card-line {
  color: var(--text-faint);
  font-style: italic;
}

/* 页脚：两个写入姿势并排，右边是动作。追加/替换是**决策**，所以给足宽度。 */
.avc-app .imp-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 13px 15px;
  border-top: 1px solid oklch(100% 0 0 / 0.07);
  background: linear-gradient(0deg, oklch(100% 0 0 / 0.04), transparent);
}

/* 写入姿势：选中是「这一格被点亮」，危险姿势用红。 */
.avc-app .imp-mode {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 11px;
  border: 1px solid oklch(100% 0 0 / 0.09);
  border-radius: var(--r-chip);
  background: oklch(100% 0 0 / 0.025);
  cursor: pointer;
  min-width: 0;
  transition: border-color var(--dur) var(--ease), background var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}

.avc-app .imp-mode:hover {
  border-color: oklch(100% 0 0 / 0.18);
}

.avc-app .imp-mode[data-active="true"] {
  border-color: oklch(70% 0.180 282 / 0.60);
  background: linear-gradient(120deg, oklch(70% 0.180 282 / 0.18), oklch(100% 0 0 / 0.02));
  box-shadow: 0 0 0 1px oklch(70% 0.180 282 / 0.25) inset;
}

.avc-app .imp-mode[data-tone="danger"][data-active="true"] {
  border-color: oklch(68% 0.200 22 / 0.60);
  background: linear-gradient(120deg, oklch(68% 0.200 22 / 0.20), oklch(100% 0 0 / 0.02));
  box-shadow: 0 0 0 1px oklch(68% 0.200 22 / 0.25) inset;
}

.avc-app .imp-mode input {
  margin: 2px 0 0;
  accent-color: oklch(70% 0.180 282);
}

.avc-app .imp-mode span {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.avc-app .imp-mode strong {
  font-size: 12px;
  font-weight: 600;
}

.avc-app .imp-mode em {
  font-style: normal;
  font-size: 11px;
  color: var(--text-faint);
}

.avc-app .imp-foot-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 760px) {
  .avc-app .imp-overlay {
    padding: 10px;
    align-items: flex-end;
  }

  .avc-app .imp-panel {
    max-height: 92vh;
  }

  .avc-app .imp-foot {
    align-items: stretch;
  }

  .avc-app .imp-foot-actions {
    margin-left: 0;
    width: 100%;
  }

  .avc-app .imp-foot-actions .btn {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .avc-app .imp-overlay {
    backdrop-filter: none;
  }
}

@media (max-width: 980px) {
  .avc-app .topbar {
    gap: 10px;
    padding: 0 12px;
  }

  /* 工具条变紧时，先让出品牌名和版本号，页签和项目名留着 —— 那两个是操作入口。 */
  .avc-app .brand-name,
  .avc-app .brand-version {
    display: none;
  }

  .avc-app .kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  /*
    工具条允许折成两行：第一行品牌 + 授权 + 项目，第二行页签。硬挤成一行会把
    「分镜 / 资产 / 生成队列」压进横向滚动，那是主操作，不该藏在滚动里。
  */
  .avc-app .topbar {
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    min-height: 0;
  }

  /*
    brand 与 topbar-end 同行：brand 吃满剩余宽度、主题按钮贴行尾。否则 topbar-end 会被
    页签的 order:3 顶到中间那行，白白多出一条只放一个按钮的 40px 横条。
  */
  .avc-app .brand {
    flex: 1 1 auto;
    min-width: 0;
  }

  .avc-app .topbar-end {
    order: 2;
    flex: 0 0 auto;
    margin-left: 0;
  }

  .avc-app .tabs {
    order: 3;
    flex: 1 1 100%;
    margin: 0;
    overflow-x: auto;
    padding: 3px;
  }

  .avc-app .tab {
    padding: 6px 9px;
  }

  .avc-app .topbar-end {
    margin-left: auto;
  }

  .avc-app .proj-pill {
    max-width: 150px;
  }

  .avc-app .lic-pill {
    max-width: 132px;
  }

  /*
    项目胶囊在工具条右侧，所以它右对齐朝内长；授权胶囊紧跟品牌在最左侧，必须保持左对齐 ——
    让它 right:0 会从约 40px 处向左长，半个面板顶出视口被裁掉。
  */
  .avc-app .lic-pop {
    left: 0;
    right: auto;
    width: min(344px, calc(100vw - 24px));
  }

  .avc-app .proj-pop {
    left: auto;
    right: 0;
    width: min(304px, calc(100vw - 24px));
  }

  .avc-app .mbody {
    padding: 13px 12px 34px;
  }

  .avc-app .mhead {
    padding: 12px 12px;
  }

  .avc-app .grid-2,
  .avc-app .grid-3 {
    grid-template-columns: minmax(0, 1fr);
  }

  /* 窄屏上四列下拉会挤成一排小方块，改成两行两列。 */
  .avc-app .draft-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* ------------------------------------------------------------ 亮色 */

/*
  亮色不是把暗色反相：反相会把极光变成脏灰，把玻璃变成白雾。

  这里重新定义一整套：暖白底、白玻璃卡片、主色收敛一档（亮底上高饱和的紫太刺眼），
  并且关掉发光 —— 发光是「暗处才有意义」的东西，白底上只会显得糊。
*/
.avc-app[data-theme="light"] {
  --bg: oklch(97.5% 0.006 290);
  --bg-deep: oklch(96% 0.008 290);
  --surface: oklch(100% 0 0);
  --surface-2: oklch(96.5% 0.008 290);
  --surface-3: oklch(93% 0.012 290);

  --text: oklch(24% 0.020 288);
  --text-dim: oklch(42% 0.024 288);
  --text-faint: oklch(56% 0.022 288);

  --line: oklch(84% 0.014 290);
  --line-soft: oklch(0% 0 0 / 0.07);
  --line-lit: oklch(0% 0 0 / 0.10);

  --accent: oklch(56% 0.180 285);
  --accent-soft: oklch(56% 0.180 285 / 0.12);
  --warm: oklch(60% 0.150 66);
  --warm-soft: oklch(60% 0.150 66 / 0.12);
  --ok: oklch(52% 0.130 165);
  --ok-soft: oklch(52% 0.130 165 / 0.12);
  --danger: oklch(52% 0.190 24);
  --danger-soft: oklch(52% 0.190 24 / 0.12);

  --grad-aura: linear-gradient(118deg, oklch(56% 0.220 292) 0%, oklch(56% 0.200 272) 48%, oklch(60% 0.160 244) 100%);
  --grad-aura-hot: linear-gradient(118deg, oklch(60% 0.230 292) 0%, oklch(60% 0.210 272) 48%, oklch(64% 0.170 244) 100%);
  --grad-text: linear-gradient(96deg, oklch(30% 0.050 292) 0%, oklch(42% 0.160 288) 55%, oklch(46% 0.150 255) 100%);
  --grad-line: linear-gradient(120deg, oklch(0% 0 0 / 0.10), oklch(0% 0 0 / 0.02) 42%, oklch(0% 0 0 / 0.06));
  --glass: linear-gradient(168deg, oklch(100% 0 0 / 0.90), oklch(100% 0 0 / 0.62));
  --glass-strong: linear-gradient(168deg, oklch(100% 0 0 / 0.98), oklch(100% 0 0 / 0.78));

  --glow-accent: 0 0 0 1px oklch(56% 0.180 285 / 0.25), 0 6px 18px -8px oklch(56% 0.220 292 / 0.45);
  --glow-strong: 0 0 0 1px oklch(56% 0.180 285 / 0.35), 0 10px 26px -10px oklch(56% 0.220 292 / 0.55);
  --shadow-pop: 0 24px 50px -20px oklch(30% 0.080 290 / 0.32), 0 2px 8px -4px oklch(30% 0.080 290 / 0.16);
  --shadow-card: 0 1px 2px oklch(30% 0.060 290 / 0.06), 0 14px 30px -24px oklch(30% 0.080 290 / 0.30);
}

/* 亮色下的极光：不用霓虹，改成右上角一颗很淡的彩色光斑。 */
.avc-app[data-theme="light"]::before {
  /* 只留一条贴着工具条的光带：亮底上大面积彩雾会把白卡片染成脏粉。 */
  inset: -8% -10% auto -10%;
  height: 34%;
  background:
    radial-gradient(46% 100% at 78% 0%, oklch(70% 0.180 292 / 0.13) 0%, transparent 74%),
    radial-gradient(40% 90% at 14% 0%, oklch(72% 0.140 248 / 0.10) 0%, transparent 72%);
  filter: blur(18px);
}

.avc-app[data-theme="light"]::after {
  opacity: 0.55;
  background-image:
    linear-gradient(oklch(0% 0 0 / 0.035) 1px, transparent 1px),
    linear-gradient(90deg, oklch(0% 0 0 / 0.035) 1px, transparent 1px);
}

.avc-app[data-theme="light"] .topbar {
  background: linear-gradient(180deg, oklch(100% 0 0 / 0.86), oklch(98% 0.004 290 / 0.72));
  border-bottom-color: oklch(0% 0 0 / 0.07);
  box-shadow: 0 1px 0 oklch(100% 0 0 / 0.9) inset;
}

.avc-app[data-theme="light"] .tabs {
  background: oklch(0% 0 0 / 0.045);
  box-shadow: 0 0 0 1px oklch(0% 0 0 / 0.05) inset;
}

.avc-app[data-theme="light"] .tab[aria-current="page"] {
  background: oklch(100% 0 0);
  box-shadow: 0 1px 2px oklch(30% 0.060 290 / 0.10), 0 0 0 1px oklch(0% 0 0 / 0.05);
}

.avc-app[data-theme="light"] .tab[aria-current="page"] svg {
  color: var(--accent);
  filter: none;
}

.avc-app[data-theme="light"] .tab-count {
  background: oklch(0% 0 0 / 0.06);
}

.avc-app[data-theme="light"] .tab[aria-current="page"] .tab-count {
  background: oklch(56% 0.180 285 / 0.14);
  color: var(--accent);
}

/* 授权胶囊的文字色是深色主题下挑的浅色值，亮色底上要换成一套深色，否则白底浅字看不见。 */
.avc-app[data-theme="light"] .lic-pill {
  background: oklch(100% 0 0 / 0.7);
  border-color: oklch(0% 0 0 / 0.08);
}

.avc-app[data-theme="light"] .lic-pill[data-tone="ok"] { color: oklch(38% 0.110 165); border-color: oklch(52% 0.130 165 / 0.28); }
.avc-app[data-theme="light"] .lic-pill[data-tone="warm"] { color: oklch(42% 0.120 66); border-color: oklch(60% 0.150 66 / 0.30); }
.avc-app[data-theme="light"] .lic-pill[data-tone="danger"] { color: oklch(44% 0.150 24); border-color: oklch(52% 0.190 24 / 0.30); }

.avc-app[data-theme="light"] .lic-pill[data-tone="ok"] .lic-dot { box-shadow: 0 0 0 3px oklch(52% 0.130 165 / 0.12); }
.avc-app[data-theme="light"] .lic-pill[data-tone="warm"] .lic-dot { box-shadow: 0 0 0 3px oklch(60% 0.150 66 / 0.12); }
.avc-app[data-theme="light"] .lic-pill[data-tone="danger"] .lic-dot { box-shadow: 0 0 0 3px oklch(52% 0.190 24 / 0.12); }

.avc-app[data-theme="light"] .lic-pop,
.avc-app[data-theme="light"] .proj-pop {
  background: linear-gradient(168deg, oklch(100% 0 0 / 0.96), oklch(98% 0.006 290 / 0.96));
  border-color: oklch(0% 0 0 / 0.08);
}

.avc-app[data-theme="light"] .lic-facts,
.avc-app[data-theme="light"] .note {
  background: oklch(0% 0 0 / 0.035);
  box-shadow: 0 0 0 1px oklch(0% 0 0 / 0.04) inset;
}

.avc-app[data-theme="light"] .row[aria-current="true"] {
  background: linear-gradient(90deg, oklch(56% 0.180 285 / 0.12), oklch(0% 0 0 / 0.02) 60%);
  border-color: oklch(56% 0.180 285 / 0.24);
  box-shadow: none;
}

.avc-app[data-theme="light"] .kpi {
  background: oklch(100% 0 0);
}

.avc-app[data-theme="light"] .kpis,
.avc-app[data-theme="light"] .kpi::before {
  background: linear-gradient(90deg, oklch(56% 0.220 292 / 0.45), transparent 60%);
}

.avc-app[data-theme="light"] .kpi-value small {
  -webkit-text-fill-color: oklch(56% 0.022 288);
  color: oklch(56% 0.022 288);
}

/* 亮色按钮：不再发光，靠一层浅阴影 + 边框站起来。 */
.avc-app[data-theme="light"] .btn {
  background: linear-gradient(180deg, oklch(100% 0 0), oklch(97% 0.006 290));
  border-color: oklch(0% 0 0 / 0.10);
  box-shadow: 0 1px 2px oklch(30% 0.060 290 / 0.08);
}

.avc-app[data-theme="light"] .btn:hover:not(:disabled) {
  background: linear-gradient(180deg, oklch(100% 0 0), oklch(99% 0.004 290));
  border-color: oklch(0% 0 0 / 0.18);
  box-shadow: 0 6px 14px -8px oklch(30% 0.100 290 / 0.35);
}

.avc-app[data-theme="light"] .btn[data-tone="primary"] {
  text-shadow: 0 1px 1px oklch(30% 0.120 290 / 0.25);
  box-shadow: 0 6px 16px -8px oklch(56% 0.220 292 / 0.55), 0 0 0 1px oklch(0% 0 0 / 0.06);
}

.avc-app[data-theme="light"] .btn[data-tone="ghost"] {
  background: transparent;
  box-shadow: none;
}

.avc-app[data-theme="light"] .btn[data-tone="danger"] {
  color: oklch(48% 0.180 24);
  border-color: oklch(52% 0.190 24 / 0.26);
  background: oklch(52% 0.190 24 / 0.06);
  box-shadow: none;
}

.avc-app[data-theme="light"] .input,
.avc-app[data-theme="light"] .select,
.avc-app[data-theme="light"] .textarea {
  background: oklch(100% 0 0);
  border-color: oklch(0% 0 0 / 0.12);
  box-shadow: 0 1px 2px oklch(30% 0.060 290 / 0.06) inset;
}

.avc-app[data-theme="light"] .input:focus,
.avc-app[data-theme="light"] .select:focus,
.avc-app[data-theme="light"] .textarea:focus {
  border-color: oklch(56% 0.180 285 / 0.60);
  background: oklch(100% 0 0);
  box-shadow: 0 0 0 3px oklch(56% 0.180 285 / 0.12);
}

/*
  亮色下的下拉箭头。

  这里必须把 background-size / -position / -repeat 一起写回去：上面那条
  \`.avc-app[data-theme="light"] .input, .select, .textarea { background: oklch(100% 0 0) }\`
  用的是 background **简写**，它会把箭头那两层渐变的尺寸和位置一起重置成默认值
  （auto / 0 0）—— 于是 5px 的小三角被拉成铺满整个控件的巨三角。
*/
.avc-app[data-theme="light"] .select {
  background-image: linear-gradient(45deg, transparent 50%, oklch(46% 0.030 288) 50%),
    linear-gradient(135deg, oklch(46% 0.030 288) 50%, transparent 50%);
  background-position: calc(100% - 14px) 14px, calc(100% - 9px) 14px;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
}

.avc-app[data-theme="light"] .shot[aria-current="true"] .shot-title {
  color: oklch(30% 0.120 288);
}

.avc-app[data-theme="light"] .shot,
.avc-app[data-theme="light"] .draft,
.avc-app[data-theme="light"] .asset,
.avc-app[data-theme="light"] .sec,
.avc-app[data-theme="light"] .take,
.avc-app[data-theme="light"] .asset-draft,
.avc-app[data-theme="light"] .logbox,
.avc-app[data-theme="light"] .feature {
  background: oklch(100% 0 0);
  border-color: oklch(0% 0 0 / 0.08);
}

.avc-app[data-theme="light"] .sec-head {
  background: linear-gradient(180deg, oklch(0% 0 0 / 0.028), transparent);
  border-bottom-color: oklch(0% 0 0 / 0.07);
}

.avc-app[data-theme="light"] .sec-title {
  color: oklch(34% 0.030 288);
}

.avc-app[data-theme="light"] .shot-frame,
.avc-app[data-theme="light"] .asset-cover {
  background: radial-gradient(110% 100% at 50% 0%, oklch(95% 0.012 290), oklch(91% 0.010 290));
}

.avc-app[data-theme="light"] .tl-track {
  background:
    repeating-linear-gradient(90deg, transparent 0, transparent calc(10% - 1px), oklch(0% 0 0 / 0.05) calc(10% - 1px), oklch(0% 0 0 / 0.05) 10%),
    linear-gradient(180deg, oklch(95% 0.008 290), oklch(99% 0 0) 55%, oklch(96% 0.008 290));
  box-shadow: 0 2px 5px oklch(30% 0.060 290 / 0.08) inset;
}

.avc-app[data-theme="light"] .tl-thumb {
  color: oklch(30% 0.020 288);
  box-shadow: 0 6px 14px -8px oklch(30% 0.080 290 / 0.45);
}

.avc-app[data-theme="light"] .bar {
  background: oklch(0% 0 0 / 0.10);
  box-shadow: 0 0 0 1px oklch(0% 0 0 / 0.05) inset;
}

.avc-app[data-theme="light"] .bar > i {
  box-shadow: none;
}

.avc-app[data-theme="light"] .table th {
  border-bottom-color: oklch(0% 0 0 / 0.10);
}

.avc-app[data-theme="light"] .table td {
  border-bottom-color: oklch(0% 0 0 / 0.06);
}

.avc-app[data-theme="light"] .table tbody tr:hover td {
  background: oklch(56% 0.180 285 / 0.045);
}

.avc-app[data-theme="light"] .empty::before {
  background:
    radial-gradient(circle at 50% 50%, oklch(100% 0 0) 56%, transparent 57%),
    conic-gradient(from 210deg, oklch(56% 0.220 292 / 0.75), oklch(56% 0.180 285 / 0.10) 45%, oklch(62% 0.160 244 / 0.65), oklch(56% 0.220 292 / 0.75));
  box-shadow: 0 0 26px -14px oklch(56% 0.220 292 / 0.7);
}

.avc-app[data-theme="light"] .empty strong {
  color: oklch(30% 0.030 288);
}

.avc-app[data-theme="light"] .note[data-tone="warm"] { color: oklch(40% 0.120 66); }
.avc-app[data-theme="light"] .note[data-tone="danger"] { color: oklch(44% 0.160 24); }
.avc-app[data-theme="light"] .note[data-tone="ok"] { color: oklch(38% 0.110 165); }
.avc-app[data-theme="light"] .chip[data-tone="accent"] { color: oklch(42% 0.180 285); }
.avc-app[data-theme="light"] .chip[data-tone="ok"] { color: oklch(40% 0.120 165); }
.avc-app[data-theme="light"] .chip[data-tone="warm"] { color: oklch(44% 0.130 66); }
.avc-app[data-theme="light"] .chip[data-tone="danger"] { color: oklch(46% 0.170 24); }
.avc-app[data-theme="light"] .banner[data-tone="warm"] { color: oklch(40% 0.120 66); }
.avc-app[data-theme="light"] .banner[data-tone="danger"] { color: oklch(42% 0.160 24); }
.avc-app[data-theme="light"] .banner[data-tone="ok"] { color: oklch(38% 0.110 165); }

.avc-app[data-theme="light"] .switch input {
  background: oklch(0% 0 0 / 0.12);
  border-color: oklch(0% 0 0 / 0.10);
}

.avc-app[data-theme="light"] .switch input:checked {
  box-shadow: none;
}

.avc-app[data-theme="light"] .drop {
  border-color: oklch(56% 0.180 285 / 0.30);
  background:
    radial-gradient(90% 120% at 50% 0%, oklch(56% 0.180 285 / 0.07), transparent 70%),
    oklch(100% 0 0 / 0.5);
}

.avc-app[data-theme="light"] .drop:hover {
  border-color: oklch(56% 0.180 285 / 0.60);
  box-shadow: none;
}

.avc-app[data-theme="light"] .drop[data-over="true"] {
  background:
    radial-gradient(90% 120% at 50% 0%, oklch(56% 0.180 285 / 0.16), transparent 70%),
    oklch(56% 0.180 285 / 0.05);
  box-shadow: 0 0 0 1px oklch(56% 0.180 285 / 0.40);
}

.avc-app[data-theme="light"] .drop strong {
  color: oklch(32% 0.030 288);
}

.avc-app[data-theme="light"] .shot-badge,
.avc-app[data-theme="light"] .draft-check {
  background: oklch(20% 0.020 288 / 0.62);
  color: oklch(99% 0 0);
}

/* 反解析：亮色下草稿选中边要压深一档，否则在暖白底上看不出来。 */
.avc-app[data-theme="light"] .draft[data-selected="true"],
.avc-app[data-theme="light"] .asset-draft[data-selected="true"] {
  border-color: oklch(56% 0.180 285 / 0.60);
  box-shadow: 0 10px 24px -18px oklch(56% 0.220 292 / 0.8);
}

.avc-app[data-theme="light"] .draft-check input[type="checkbox"] {
  accent-color: oklch(56% 0.180 285);
}

.avc-app[data-theme="light"] .feature[data-on="true"] {
  background: linear-gradient(120deg, oklch(56% 0.180 285 / 0.08), oklch(100% 0 0 / 0.2));
}

.avc-app[data-theme="light"] .feature i {
  background: oklch(0% 0 0 / 0.16);
}

.avc-app[data-theme="light"] .feature[data-on="true"] i {
  box-shadow: 0 0 0 3px oklch(52% 0.130 165 / 0.12);
}

.avc-app[data-theme="light"] .mono {
  color: oklch(40% 0.030 288);
}

/* 亮色下的导入浮层：白玻璃 + 一层柔和的遮罩，不用纯黑蒙版（白底上会显得脏）。 */
.avc-app[data-theme="light"] .imp-overlay {
  background: oklch(30% 0.030 290 / 0.28);
}

.avc-app[data-theme="light"] .imp-panel {
  background: linear-gradient(168deg, oklch(100% 0 0 / 0.99), oklch(99% 0.004 290 / 0.99));
  border-color: oklch(0% 0 0 / 0.08);
}

.avc-app[data-theme="light"] .imp-head {
  background: linear-gradient(180deg, oklch(0% 0 0 / 0.03), transparent);
  border-bottom-color: oklch(0% 0 0 / 0.07);
}

.avc-app[data-theme="light"] .imp-foot {
  background: linear-gradient(0deg, oklch(0% 0 0 / 0.025), transparent);
  border-top-color: oklch(0% 0 0 / 0.07);
}

.avc-app[data-theme="light"] .imp-preview {
  background: oklch(0% 0 0 / 0.028);
  border-color: oklch(0% 0 0 / 0.06);
  box-shadow: none;
}

.avc-app[data-theme="light"] .imp-card {
  background: oklch(100% 0 0);
  border-color: oklch(0% 0 0 / 0.08);
}

.avc-app[data-theme="light"] .imp-card:hover {
  background: oklch(99% 0.004 290);
  border-color: oklch(0% 0 0 / 0.16);
}

.avc-app[data-theme="light"] .imp-card-fields > span {
  background: oklch(0% 0 0 / 0.05);
  box-shadow: none;
}

.avc-app[data-theme="light"] .imp-mode {
  background: oklch(100% 0 0);
  border-color: oklch(0% 0 0 / 0.10);
}

.avc-app[data-theme="light"] .imp-mode[data-active="true"] {
  background: linear-gradient(120deg, oklch(56% 0.180 285 / 0.10), oklch(100% 0 0 / 0.2));
  box-shadow: none;
}

.avc-app[data-theme="light"] .imp-mode[data-tone="danger"][data-active="true"] {
  background: linear-gradient(120deg, oklch(52% 0.190 24 / 0.10), oklch(100% 0 0 / 0.2));
  box-shadow: none;
}

.avc-app[data-theme="light"] .imp-warnings {
  color: oklch(44% 0.130 66);
}


/* 动效偏好：系统要求减少动态时，保留层级、去掉位移与循环动画。 */
@media (prefers-reduced-motion: reduce) {
  .avc-app *,
  .avc-app *::before,
  .avc-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }

  .avc-app .shot:hover,
  .avc-app .asset:hover,
  .avc-app .take:hover {
    transform: none;
  }
}
`
