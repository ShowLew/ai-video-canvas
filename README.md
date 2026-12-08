<div align="center">

# AI Video Canvas

**Turn a script into a shootable storyboard — shot fields, an asset library, a concurrent generation queue and a keyframe timeline, all on one page.**

A plugin for [DeepSeek Harness](https://deepseek.com).

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-0.2.x-6B5BFF.svg)](#requirements)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-339933.svg)](#requirements)

[English](README.md) · [简体中文](README.zh-CN.md)

</div>

---

## Why

Writers shuttle between three tools: words in a document, shots in a spreadsheet, generations queued one
by one in a generator. Every hop means describing the scene again — and **shot language** (size, angle,
movement, duration, transition) is the first thing lost on the way.

This plugin keeps the whole chain in one project document:

```
script  →  split into shots (size / angle / movement / duration / dialogue / sfx / transition)
        →  asset library  (characters, scenes, props — reference image + version chain, shared across shots)
        →  concurrent generation (model routing, multiple takes per shot, retry, progress, credits)
        →  keyframe timeline (place frames along the time axis, bind assets, drag to retime)
```

## Features

| | |
|---|---|
| **Script → shots** | Deterministic rule engine. Recognizes scene headers, dialogue lines, parenthesised action and free text. No model call, no credits burned. |
| **Shot fields** | Size, camera angle, movement, duration, dialogue, sfx, transition, prompt and negative prompt — per shot. |
| **Asset library** | Characters, scenes, props, voices, actions. Reference image + description are what keep a face consistent across shots; every change keeps a version. |
| **Concurrent queue** | Adjustable concurrency, per-shot multi-take cherry-picking, automatic retry with backoff, live progress. |
| **Keyframe timeline** | One track per shot; drag a frame to retime, bind it to an asset. |
| **Licensing** | Server-signed tokens verified locally against a built-in public key, with periodic re-check and a grace period. Feature flags are enforced **per route**, not just in the UI. |
| **Local preview backend** | Draws each frame from the shot fields and encodes a clip, so the whole queue → progress → artifact → pick-the-best chain runs for real without network access. |

## Requirements

- **Node** `^22.19.0 || >=24.0.0`
- **DSH** `>=0.2.0 <0.3.0`
- **ffmpeg** *(optional)* — when present the preview backend emits playable `.mp4`; otherwise it falls
  back to a still frame and says so on the page.

## Install

```bash
git clone https://github.com/ShowLew/ai-video-canvas.git
cd ai-video-canvas
pnpm install
pnpm build          # emits lib/index.js and lib/client.js
```

Then, in DSH, open **Plugins → Add plugin → Local directory** and pick this folder — or add
`dsh-ai-video-canvas` to `dsh.profile.bundles` in your profile's `package.json`.

Once loaded you get:

- an **AI Video Canvas** row on the left of the settings panel, and
- an entry in the sidebar button list that opens the same page.

> The Git checkout does not include `lib/`, so `pnpm build` is required before installing from source.

## Quick start

```bash
# 1. Run a local license server (demo / self-hosted)
node scripts/license-server.mjs --genkey   # prints a key pair; paste the public key into src/license.ts
node scripts/license-server.mjs            # serves on 127.0.0.1:8787

# 2. Issue a key
node scripts/issue-license.mjs --subject "Your Studio" --days 365 --plan pro
```

Paste the printed `AVC-XXXX-XXXX-XXXX` into the plugin's **License** page and hit **Save and verify**.

The server address can be set in the plugin config or directly on that page (the page value wins and is
persisted to `license.json`):

```yaml
- id: llm-ai-video-canvas
  config:
    licenseServerUrl: https://license.example.com
    licenseGraceDays: 7
    licenseCheckHours: 6
```

## Configuration

| Key | Default | Meaning |
|---|---|---|
| `licenseServerUrl` | `''` | License server base URL. Empty means *verify the local token only* — works offline, but cannot renew. |
| `licenseGraceDays` | `7` | Days after expiry during which features keep working and concurrency is capped at 1. |
| `licenseCheckHours` | `6` | Periodic re-check interval. |
| `defaultConcurrency` | `3` | Default generation concurrency. The license's `maxConcurrent` still caps it. |
| `models` | `[]` | Vendor models to expose. The built-in local preview is always available. |
| `vendors` | `[]` | Vendor channels: endpoint, auth, and the field paths to pull the task id / artifact URL from. |
| `ffmpegPath` | `''` | Explicit ffmpeg path. Empty means auto-detect from common locations. |

### Connecting a real vendor

No code changes — describe the channel in config:

```yaml
- id: llm-ai-video-canvas
  config:
    models:
      - { provider: kling, model: kling-v2, label: Kling v2, cost: 30 }
    vendors:
      - provider: kling
        endpoint: https://api.example.com/v1/videos
        statusUrl: https://api.example.com/v1/videos/{taskId}
        authHeader: Authorization
        authValue: Bearer sk-xxx
        taskIdPath: data.task_id
        urlPath: data.video_url
```

Three response shapes are accepted: a direct `url`, a `taskId` to poll, or an inline `data:` URI.

## Licensing model

The plugin never reads a local boolean switch. It only trusts a **token signed by your server**:

| Layer | Decided by | Checks |
|---|---|---|
| Token | Local signature check (built-in public key) | Expiry, feature flags, concurrency, shot cap, credits |
| Periodic re-check | License server | Renewal, plan change, revocation |
| Grace period | Local (`exp` in the token + configured days) | Features keep working for N days; concurrency capped at 1 |

Being offline is not a bypass: an unexpired token keeps working, and an expired one is detectable
locally. A dead server does not expire everyone at once. Feature flags are enforced **per route** on the
host side (`402 feature-locked`), so patching the front end does not unlock writes.

### Plans

`scripts/issue-license.mjs` ships three tiers; features can be overridden per key with
`--features storyboard,assets,…`:

| Plan | Storyboard | Assets | Generate | Timeline | Reverse parse | Model routing | Concurrency | Shot cap |
|---|---|---|---|---|---|---|---|---|
| trial | ✓ | ✓ | | | | | 1 | 20 |
| standard | ✓ | ✓ | ✓ | ✓ | | | 2 | 200 |
| pro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 4 | 2000 |

### Using your own license server

Any implementation works if it speaks three endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /v1/verify` | `{ key, product?, force? }` → `{ token, exp, plan, features }`; failures return `{ error, message }`, revocation/suspension use `401`/`403` |
| `GET /v1/health` | Liveness |
| `GET /v1/public-key` | Optional; only to check by hand that the server's private key matches the plugin's built-in public key |

Token format is fixed:

```
base64url(JSON payload) + "." + base64url(Ed25519 signature over the payload bytes)
```

Payload fields: `v / sub / plan / exp / iat / features / maxConcurrent / maxShots / credits / jti`.
**`exp` is a millisecond timestamp**, and base64url is **unpadded**.

To verify alignment, compare your server's `/v1/public-key` with `LICENSE_PUBLIC_KEY_PEM` in
`src/license.ts`. If they differ, the plugin reports "token signature verification failed" — that almost
always means the server generated a fresh key pair.

## HTTP API

All routes live under `/dsh-ai-video-canvas` (not `/plugins/`, which DSH reserves for client module
assets). Write routes require a trusted `Origin` and a license feature flag.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/status` | Version, license view, project summaries, queue snapshot, models |
| `GET`/`POST` | `/projects` | List / create |
| `GET`/`PATCH`/`DELETE` | `/projects/:id` | Read / update (incl. `script`) / delete |
| `POST` | `/projects/:id/split` | Split a script into shots (`{ script, apply }`) |
| `POST` | `/projects/:id/import` | Import a structured analysis document |
| `GET`/`POST` | `/projects/:id/assets` | List / create assets |
| `PATCH`/`DELETE` | `/projects/:id/assets/:assetId` | Update / delete |
| `POST` | `/projects/:id/assets/:assetId/versions` | Add a reference-image version |
| `POST` | `/projects/:id/shots` | Add a shot |
| `PATCH`/`DELETE` | `/projects/:id/shots/:shotId` | Update / delete a shot |
| `POST` | `/projects/:id/shots/:shotId/generate` | Enqueue takes (`{ model?, count?, seed? }`) |
| `POST` | `/projects/:id/shots/:shotId/select` | Pick the winning take |
| `DELETE` | `/projects/:id/shots/:shotId/takes/:takeId` | Delete a take |
| `POST`/`PATCH`/`DELETE` | `/projects/:id/shots/:shotId/keyframes[/:keyframeId]` | Manage keyframes |
| `GET`/`DELETE` | `/queue` | Queue snapshot / clear finished |
| `POST` | `/queue/control` | `pause` \| `resume` \| `concurrency` \| `cancel` |
| `GET` | `/providers` | Available models |
| `POST` | `/license` | `read` \| `set` \| `clear` \| `refresh` \| `server` |
| `GET` | `/artifacts/:name` | Serve generated artifacts (extension-checked, traversal-safe) |

Shot fields: size (`远景 全景 中景 近景 特写 大特写`), angle (`平视 俯拍 仰拍 过肩 主观 鸟瞰`),
movement (`固定 推 拉 摇 移 跟 升降 手持 环绕`), transition (`切 叠化 淡入淡出 划像 匹配剪辑`).
Asset kinds: `character`, `scene`, `prop`, `voice`, `action`.

## How script splitting works

A rule engine, not a model call. Three script styles are recognized:

```
场 1 内景 咖啡馆 日
林夏：（小声）你迟到了。
她把伞收起来，水珠落了一地。
顾言：路上堵。特写 他的手表。
```

- **Scene lines** update the scene number; they do not become shots.
- **Dialogue / narration lines** become one shot each (dialogue is a cut point), defaulting to a close-up.
- **Action lines** merge within a scene; a line that names a shot term (特写 / 推近 / 俯拍 / 叠化 …)
  becomes its own shot carrying that field.
- **Free text** is split on `。！？；`.

Duration is estimated from character count (~5 characters/second) and is editable per shot. Re-running
**Split** does not clobber edits: shots are merged by prompt, and existing ones are preserved.

## Data layout

Everything lives in `~/.dsh/.ai-video-canvas/` (`$DSH_HOME` takes precedence):

```
projects/<id>.json   one file per project (script, shots, assets, take records)
artifacts/           generated clips and stills
license.json         license key + last token (mode 0600)
```

Project writes are temp-file-plus-rename and serialized per project id, so queue progress updates and
page edits cannot overwrite each other.

## Development

```bash
pnpm typecheck          # host
pnpm typecheck:client   # browser
pnpm design             # design/app.css → src/client/design-css.ts (generated — do not edit)
pnpm build              # tsdown → lib/
```

**Appearance has exactly one source: `design/app.css`.** Components write structure (class names) only,
never layout styles. The generated `src/client/design-css.ts` must not be edited by hand.

```
src/
├── index.ts        host entry: config, wiring, route mounting
├── routes.ts       HTTP routes + the per-route license guard
├── license.ts      token verification, periodic re-check, grace period, snapshot
├── projects.ts     project repository, shot/asset mutations
├── split.ts        the script → shot rule engine
├── queue.ts        concurrent generation queue
├── backend.ts      local preview backend + vendor channels
├── artifact.ts     artifact storage and safe serving
├── protocol.ts     shared types, route paths, field enums
└── client/         React pages (Shell, Storyboard, ShotDetail, Timeline, Assets, Queue, License)
```

## Testing

```bash
pnpm typecheck && pnpm typecheck:client

node scripts/check-client.mjs                  # client bundle loads, slots register, zh/en keys align

node scripts/license-server.mjs --port 8787    # in another terminal
node scripts/issue-license.mjs --subject self-check --days 7 --plan pro
AVC_KEY=AVC-XXXX-XXXX-XXXX node e2e-check.mjs  # host end-to-end
```

`e2e-check.mjs` drives the real routes, the real filesystem and the real queue through a minimal
`webServer` stand-in — no DSH host required. Its stand-in **throws on a duplicate route registration**,
matching the real `WebServer.register`. That is not pedantry: one duplicate registration takes down
every route registered after it, and a stand-in that merely pushed would report all-green while the
real host serves 404s for half the API. This project shipped that exact bug once.

## Known limitations

- **Reverse parsing is not wired to a model.** The import endpoint
  (`POST /dsh-ai-video-canvas/projects/:id/import`) accepts a structured analysis document produced by
  an external tool or by hand. Script splitting itself is a deterministic rule engine and costs nothing.
- **Queue state is in memory.** Restarting DSH drops in-flight jobs; the external requests they were
  waiting on are no longer owned by anyone.
- **Asset images are stored inline** as data URIs inside the project JSON. Fine for reference images,
  wrong for hundreds of MB of footage.

## Contributing

Issues and pull requests are welcome. Please run the checks above before opening a PR.

## License

[MIT](LICENSE)
