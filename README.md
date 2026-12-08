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

1. **Get a license key from your administrator.** Keys look like `AVC-XXXX-XXXX-XXXX` and carry your
   plan: which features are enabled, how many generations may run at once, and how many shots a project
   can hold. There is nothing to deploy — your administrator runs the license service.
2. **Open the canvas** from the sidebar, or from **Settings → AI Video Canvas**.
3. **Paste the key** into the **License** page and press **Save and verify**. The page shows your plan,
   feature flags, concurrency and expiry as soon as it verifies.
4. **Create a project, paste a script, press Split.** You get shot cards with size, angle, movement and
   duration already filled in.

If verification fails, see [Troubleshooting](#troubleshooting).

## Configuration

| Key | Default | Meaning |
|---|---|---|
| `licenseServerUrl` | `''` | Where license keys are verified, configured by your administrator. Empty means *verify the local token only* — works offline, but cannot renew. |
| `licenseGraceDays` | `7` | Days after expiry during which features keep working and concurrency is capped at 1. |
| `licenseCheckHours` | `6` | How often the key is re-checked. |
| `defaultConcurrency` | `3` | Default generation concurrency. The license's `maxConcurrent` still caps it. |
| `models` | `[]` | Vendor models to expose. The built-in local preview is always available. |
| `vendors` | `[]` | Vendor channels: endpoint, auth, and the field paths to pull the task id / artifact URL from. |
| `ffmpegPath` | `''` | Explicit ffmpeg path. Empty means auto-detect from common locations. |

The license-related keys are for administrators running their own license service — see
[Maintaining](docs/MAINTAINING.md). Day-to-day users only need a key.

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

## Licensing

**You do not need to run anything to use this plugin.** Your administrator issues a key and runs the
license service; you install the plugin and paste the key in.

The plugin never reads a local boolean switch. It only trusts a **token signed by the license service**:

| Layer | Decided by | Checks |
|---|---|---|
| Token | Local signature check (built-in public key) | Expiry, feature flags, concurrency, shot cap, credits |
| Periodic re-check | License service | Renewal, plan change, revocation |
| Grace period | Local (`exp` in the token + configured days) | Features keep working for N days; concurrency capped at 1 |

Being offline is never a lockout: an unexpired token stays valid without a network, and an expired one is
detectable locally. So a dropped connection does not stop your work, and a license service outage does not
expire everyone at once. Feature flags are enforced **per route** on the host, not just greyed out in the
UI (`402 feature-locked`), so writes stay blocked even if someone patches the front end.

Keys are re-checked on a schedule. If you renew or change plans, paste the new key and press
**Save and verify**; your project data is untouched.

### Plans

| Plan | Storyboard | Assets | Generate | Timeline | Reverse parse | Model routing | Concurrency | Shot cap |
|---|---|---|---|---|---|---|---|---|
| trial | ✓ | ✓ | | | | | 1 | 20 |
| standard | ✓ | ✓ | ✓ | ✓ | | | 2 | 200 |
| pro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 4 | 2000 |

Without a key you can still open existing projects, read every field, and export. Creating, splitting,
editing and generating need a key whose plan includes the corresponding feature.

### Troubleshooting

| The page says | What it means |
|---|---|
| *No license key configured* | Paste the key from your administrator on the License page. |
| *License key is invalid or expired* | Unknown, revoked, or past expiry. Ask your administrator for a current key. |
| *Token signature verification failed* | The license service was re-keyed and this build still trusts the old public key. A different key will not help — you need an updated build. |
| *License service unreachable* | Networking only. An unexpired token keeps working, so carry on; it re-checks later. |
| *Expired, grace period has N days left* | Fully usable, but concurrency is capped at 1. Renew to lift it. |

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
node scripts/check-client.mjs   # client bundle loads, slots register, zh/en keys align
node e2e-check.mjs              # host end-to-end
```

`e2e-check.mjs` exercises the licensing path, so it needs a license service and a key. Contributors run
both locally — see [Maintaining the license service](docs/MAINTAINING.md#running-it). Users never need
to.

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
