<div align="center">

# AI 视频画布

**把剧本变成可直接开拍的分镜 —— 镜头字段、资产库、并发生成队列与关键帧时间轴，全在一页里。**

[DeepSeek Harness](https://deepseek.com) 插件。

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-0.2.x-6B5BFF.svg)](#环境要求)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-339933.svg)](#环境要求)

[English](README.md) · [简体中文](README.zh-CN.md)

</div>

---

## 为什么

写剧本的人在三个工具之间来回搬：文档里写词、表格里排镜头、生成器里一条条排队。中间每换一次
工具就要重新描述一遍，而**镜头语言**（景别、机位、运镜、时长、转场）在这条路上最先丢。

这个插件把整条链放在同一个项目文档里：

```
剧本  →  拆分镜（景别 / 机位 / 运镜 / 时长 / 台词 / 音效 / 转场）
      →  资产库（角色、场景、道具 —— 参考图 + 版本链，跨镜头共享）
      →  并发生成（多模型路由、每镜头多备选、失败重试、进度、积分）
      →  关键帧时间轴（沿时间轴摆帧、绑资产、拖动改时间）
```

## 功能

| | |
|---|---|
| **剧本 → 分镜** | 确定性规则引擎。识别场景行、台词行、括号动作与自由文本。不调用模型、不烧额度。 |
| **镜头字段** | 景别、机位、运镜、时长、台词、音效、转场、提示词与负向提示词，逐镜头可改。 |
| **资产库** | 角色、场景、道具、音色、动作。参考图 + 描述是跨镜头保持同一张脸的关键；每次改动都留版本。 |
| **并发队列** | 并发数可调、每镜头多备选挑最佳、失败自动重试退避、实时进度。 |
| **关键帧时间轴** | 一个镜头一条轨道；拖动改时间、可绑定资产。 |
| **授权** | 服务器签名的令牌，本地用内置公钥验签，带周期复核与宽限期。功能位在**宿主侧逐个路由**校验，不只是页面置灰。 |
| **本机预览后端** | 用镜头字段绘制画面并编码片段，让队列 → 进度 → 产物 → 挑最佳这条链在不联网的情况下真的跑通。 |

## 环境要求

- **Node** `^22.19.0 || >=24.0.0`
- **DSH** `>=0.2.0 <0.3.0`
- **ffmpeg**（可选）—— 有它时预览后端输出可播放的 `.mp4`，没有则退回首帧静帧并在页面上写明。

## 安装

```bash
git clone https://github.com/ShowLew/ai-video-canvas.git
cd ai-video-canvas
pnpm install
pnpm build          # 产出 lib/index.js 与 lib/client.js
```

然后在 DSH 里打开**插件 → 添加插件 → 本地目录**选这个目录，或把 `dsh-ai-video-canvas`
加进 profile `package.json` 的 `dsh.profile.bundles`。

装好后：

- 设置面板左侧多一行「AI 视频画布」
- 侧栏按钮列表也多一个入口，点进去是同一个页面

> 仓库里不含 `lib/`，所以从源码安装前必须先跑一次 `pnpm build`。

## 快速开始

```bash
# 1. 起一个本地授权服务（演示 / 自托管两用）
node scripts/license-server.mjs --genkey   # 打印密钥对；公钥贴进 src/license.ts
node scripts/license-server.mjs            # 监听 127.0.0.1:8787

# 2. 签发一枚授权码
node scripts/issue-license.mjs --subject "某某工作室" --days 365 --plan pro
```

把打印出的 `AVC-XXXX-XXXX-XXXX` 粘进插件「授权」页，点**保存并校验**。

授权服务器地址可以写在插件配置里，也可以直接在那页填（页面值优先，存在 `license.json`）：

```yaml
- id: llm-ai-video-canvas
  config:
    licenseServerUrl: https://license.example.com
    licenseGraceDays: 7
    licenseCheckHours: 6
```

## 配置项

| 键 | 默认 | 含义 |
|---|---|---|
| `licenseServerUrl` | `''` | 授权服务器地址。留空表示**只验本地令牌** —— 断网可用，但无法续期。 |
| `licenseGraceDays` | `7` | 到期后的宽限天数：这期间功能照常、并发压到 1。 |
| `licenseCheckHours` | `6` | 定时复核间隔。 |
| `defaultConcurrency` | `3` | 默认并发生成数。仍然受授权里的 `maxConcurrent` 限制。 |
| `models` | `[]` | 要暴露的厂商模型。内置的本机预览始终可用。 |
| `vendors` | `[]` | 厂商通道：提交地址、鉴权、以及取任务 id / 产物地址的字段路径。 |
| `ffmpegPath` | `''` | 显式指定 ffmpeg 路径。留空则从常见位置自动探测。 |

### 接真厂商

不用改代码，在配置里写清通道即可：

```yaml
- id: llm-ai-video-canvas
  config:
    models:
      - { provider: kling, model: kling-v2, label: 可灵 v2, cost: 30 }
    vendors:
      - provider: kling
        endpoint: https://api.example.com/v1/videos
        statusUrl: https://api.example.com/v1/videos/{taskId}
        authHeader: Authorization
        authValue: Bearer sk-xxx
        taskIdPath: data.task_id
        urlPath: data.video_url
```

三种返回形态都接受：直接回 `url`、回 `taskId` 后轮询、回内联 `data:` 地址。

## 授权模型

插件不读本地布尔开关，只认**服务器签名的令牌**：

| 层 | 谁来判 | 判什么 |
|---|---|---|
| 令牌 | 本地验签（内置公钥） | 到期时间、功能位、并发、镜头上限、积分 |
| 周期复核 | 授权服务器 | 续期、换套餐、撤销 |
| 宽限期 | 本地（令牌 `exp` + 配置天数） | 到期后 N 天功能照常、并发压到 1 |

断网不等于绕过：令牌没过期就照常可用，过期了本地也算得出来；服务器挂了也不会让所有人一起过期。
功能位在宿主侧**逐个路由**校验（`402 feature-locked`），所以改了前端也解锁不了写操作。

### 方案

`scripts/issue-license.mjs` 内置三档，功能位可逐项覆盖（`--features storyboard,assets,…`）：

| 方案 | 拆分镜 | 资产库 | 并发生成 | 时间轴 | 反解析 | 多模型路由 | 并发 | 镜头上限 |
|---|---|---|---|---|---|---|---|---|
| trial | ✓ | ✓ | | | | | 1 | 20 |
| standard | ✓ | ✓ | ✓ | ✓ | | | 2 | 200 |
| pro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 4 | 2000 |

### 换自己的授权服务器

只要实现这三个端点就能直接替换 `scripts/license-server.mjs`：

| 端点 | 用途 |
|---|---|
| `POST /v1/verify` | `{ key, product?, force? }` → `{ token, exp, plan, features }`；失败回 `{ error, message }`，撤销 / 停机用 `401` / `403` |
| `GET /v1/health` | 探活 |
| `GET /v1/public-key` | 可选；只用于人工核对服务器私钥与插件内置公钥是否一对 |

令牌格式固定为：

```
base64url(JSON payload) + "." + base64url(Ed25519 对 payload 字节的签名)
```

payload 字段：`v / sub / plan / exp / iat / features / maxConcurrent / maxShots / credits / jti`。
**`exp` 是毫秒时间戳**，base64url **不带填充 `=`**。

对齐方式：拿服务器的 `/v1/public-key` 和 `src/license.ts` 里的 `LICENSE_PUBLIC_KEY_PEM` 比。
不一致时插件会报「令牌验签失败」—— 这几乎总是因为服务器用了新生成的密钥对。

## HTTP 接口

全部挂在 `/dsh-ai-video-canvas` 下（不是 `/plugins/`，那个前缀 DSH 留给客户端模块资源）。
写操作要求可信 `Origin` 与授权功能位。

| 方法 | 路径 | 用途 |
|---|---|---|
| `GET` | `/status` | 版本、授权视图、项目摘要、队列快照、模型 |
| `GET`/`POST` | `/projects` | 列表 / 新建 |
| `GET`/`PATCH`/`DELETE` | `/projects/:id` | 读 / 改（含 `script`）/ 删 |
| `POST` | `/projects/:id/split` | 拆分镜（`{ script, apply }`） |
| `POST` | `/projects/:id/import` | 导入结构化分析文档 |
| `GET`/`POST` | `/projects/:id/assets` | 资产列表 / 新建 |
| `PATCH`/`DELETE` | `/projects/:id/assets/:assetId` | 改 / 删 |
| `POST` | `/projects/:id/assets/:assetId/versions` | 加一个参考图版本 |
| `POST` | `/projects/:id/shots` | 加镜头 |
| `PATCH`/`DELETE` | `/projects/:id/shots/:shotId` | 改 / 删镜头 |
| `POST` | `/projects/:id/shots/:shotId/generate` | 入队生成（`{ model?, count?, seed? }`） |
| `POST` | `/projects/:id/shots/:shotId/select` | 挑最佳产物 |
| `DELETE` | `/projects/:id/shots/:shotId/takes/:takeId` | 删一条产物 |
| `POST`/`PATCH`/`DELETE` | `/projects/:id/shots/:shotId/keyframes[/:keyframeId]` | 关键帧增删改 |
| `GET`/`DELETE` | `/queue` | 队列快照 / 清已完成 |
| `POST` | `/queue/control` | `pause` \| `resume` \| `concurrency` \| `cancel` |
| `GET` | `/providers` | 可用模型 |
| `POST` | `/license` | `read` \| `set` \| `clear` \| `refresh` \| `server` |
| `GET` | `/artifacts/:name` | 产物静态文件（按扩展名校验、防目录穿越） |

镜头字段取值：景别（`远景 全景 中景 近景 特写 大特写`）、机位（`平视 俯拍 仰拍 过肩 主观 鸟瞰`）、
运镜（`固定 推 拉 摇 移 跟 升降 手持 环绕`）、转场（`切 叠化 淡入淡出 划像 匹配剪辑`）。
资产类别：`character`、`scene`、`prop`、`voice`、`action`。

## 拆分镜怎么拆

规则引擎，不是模型调用。识别三种剧本写法：

```
场 1 内景 咖啡馆 日
林夏：（小声）你迟到了。
她把伞收起来，水珠落了一地。
顾言：路上堵。特写 他的手表。
```

- **场景行**更新场次，不进球
- **台词 / 旁白行**一句一个镜头（台词是剪辑点），默认近景
- **动作行**同场内连续合并；句子里点名了镜头术语（特写 / 推近 / 俯拍 / 叠化 …）就独立成镜头并采用该字段
- **自由文本**按 `。！？；` 切句

时长按字数估（中文约 5 字/秒），可逐镜头改。再点一次**拆分镜**不会冲掉已改的镜头：
按提示词对齐合并，已存在的保留。

## 数据位置

都在 `~/.dsh/.ai-video-canvas/`（`$DSH_HOME` 优先）：

```
projects/<id>.json   一个项目一个文件（剧本、分镜、资产、产物记录）
artifacts/           生成出来的片段与静帧
license.json         授权码与最近一次令牌（0600）
```

项目写盘是「临时文件 + rename」，同一项目上的写按 id 串行 —— 队列回写进度和页面改字段不会互相覆盖。

## 开发

```bash
pnpm typecheck          # 宿主端
pnpm typecheck:client   # 浏览器端
pnpm design             # design/app.css → src/client/design-css.ts（产物，别手改）
pnpm build              # tsdown → lib/
```

**界面外观只有一个来源：`design/app.css`。** 组件只写结构（class 名），不写布局样式；
生成的 `src/client/design-css.ts` 不可手改。

```
src/
├── index.ts        宿主入口：配置、组装、挂路由
├── routes.ts       HTTP 路由 + 逐路由的授权门禁
├── license.ts      令牌验签、周期复核、宽限期、快照
├── projects.ts     项目仓库、镜头/资产变更
├── split.ts        剧本 → 镜头的规则引擎
├── queue.ts        并发生成队列
├── backend.ts      本机预览后端 + 厂商通道
├── artifact.ts     产物存储与安全服务
├── protocol.ts     共享类型、路由路径、字段枚举
└── client/         React 页面（Shell、Storyboard、ShotDetail、Timeline、Assets、Queue、License）
```

## 自检

```bash
pnpm typecheck && pnpm typecheck:client

node scripts/check-client.mjs                  # 客户端 bundle 加载、插槽注册、中英文字典对齐

node scripts/license-server.mjs --port 8787    # 另开一个终端
node scripts/issue-license.mjs --subject 自检 --days 7 --plan pro
AVC_KEY=AVC-XXXX-XXXX-XXXX node e2e-check.mjs  # 宿主端端到端
```

`e2e-check.mjs` 用一个最小的 `webServer` 替身驱动**真的路由、真的落盘、真的队列**，不需要 DSH 宿主。
这个替身对**重复路由注册会抛错**，和真实 `WebServer.register` 一致。这不是洁癖：一次重复注册
会让它之后注册的所有路由都挂不上；替身若只是 `push`，自检照样全绿，真机上却是「一半接口 404」——
本项目就踩过这个坑。

## 已知限制

- **反解析没有接模型。** 导入接口（`POST /dsh-ai-video-canvas/projects/:id/import`）接受由外部
  工具或人产出的结构化分析结果。拆分镜本身是确定性规则引擎，不花额度。
- **队列状态在内存里。** 重启 DSH 会丢掉正在跑的任务 —— 那些外部请求已经没有归属。
- **资产图以内联 data URI 存在项目 JSON 里。** 适合参考图，不适合上百 MB 的素材。

## 参与贡献

欢迎提 issue 和 PR。开 PR 前请先跑上面那组自检。

## 许可

[MIT](LICENSE)
