# Maintaining the license service

> **Audience: whoever issues license keys.** If you just want to use the plugin, you only need a key
> from your administrator — see the main [README](../README.md#quick-start). You do not deploy anything.

This document covers issuing keys, the wire contract, re-keying, and the failure modes to watch.

## What ships

`scripts/license-server.mjs` is a small, self-contained reference implementation: it holds issued keys on
disk and signs tokens with an Ed25519 private key. It is enough for a studio issuing its own keys, and it
is the executable form of the contract below — read it before writing another one.

`scripts/issue-license.mjs` issues keys against it.

## Running it

```bash
# 1. Generate a key pair. The private key stays on the server; the public key is compiled into the plugin.
node scripts/license-server.mjs --genkey

# 2. Serve. Defaults to 127.0.0.1:8787; pass --port to change it.
node scripts/license-server.mjs

# 3. Issue a key.
node scripts/issue-license.mjs --subject "Your Studio" --days 365 --plan pro
```

Deploy it behind TLS in production — the plugin talks to it over plain HTTP otherwise, and an on-path
attacker could read a key in transit. The key is the only secret it carries; tokens are public.

Point the plugin at it through `licenseServerUrl` (or the field on the plugin's License page). Most
distributions ship this value pre-set, so users never configure it.

## The contract

Any implementation works if it speaks these three endpoints. The plugin is the client; nothing here is
internal API that can drift.

| Endpoint | Purpose |
|---|---|
| `POST /v1/verify` | `{ key, product?, force? }` → `{ token, exp, plan, features }`. Failures return `{ error, message }`; revocation and suspension use `401`/`403`. |
| `GET /v1/health` | Liveness. |
| `GET /v1/public-key` | Optional. Serves the public key PEM so a deployer can confirm it matches the plugin's built-in key. |

### Errors the plugin distinguishes

The status code is load-bearing, not decoration:

| Status | Plugin behavior |
|---|---|
| `200` with a valid token | Accept it, persist it, enable the features it names. |
| `401` / `403` | **Discard the stored token** and lock features immediately, showing the server's `message`. This is how revocation takes effect on the next re-check. |
| `404` | Treat as an old server without the endpoint; keep the local token and note it. |
| other non-2xx | Record the message, keep the previous token. A transient failure must not lock anyone out. |

Return a rejected token on `401`/`403` only for genuine invalidity (unknown, revoked, suspended,
expired). Returning one for a timeout or a bad request will wipe a working token.

### Token format

```
base64url(JSON payload) + "." + base64url(Ed25519 signature over the payload bytes)
```

Payload fields:

| Field | Meaning |
|---|---|
| `v` | Payload version. `1`. |
| `sub` | Buyer name, display only. |
| `plan` | Plan id, display only. |
| `exp` | **Expiry in milliseconds** (`Date.now()` scale), not seconds. |
| `iat` | Issued-at, milliseconds. |
| `features` | `storyboard`, `assets`, `generate`, `timeline`, `reverseParse`, `routing` — each boolean. A missing key means `false`. |
| `maxConcurrent` | Concurrency cap. |
| `maxShots` | Shots per project. |
| `credits` | Display only. |
| `jti` | Token id, for revocation bookkeeping. |

Two details that silently break everything if wrong:

- **`exp` is milliseconds.** Seconds makes the plugin read the token as expired in 1970, with no error.
- **base64url is unpadded** — no `=`. Node's `Buffer.toString('base64url')` does this; many libraries do not.

The signature covers the base64url body **as a string**, not the decoded JSON bytes.

## Plans

| Plan | Storyboard | Assets | Generate | Timeline | Reverse parse | Model routing | Concurrency | Shot cap |
|---|---|---|---|---|---|---|---|---|
| trial | ✓ | ✓ | | | | | 1 | 20 |
| standard | ✓ | ✓ | ✓ | ✓ | | | 2 | 200 |
| pro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 4 | 2000 |

Set these when issuing a key; `scripts/issue-license.mjs` takes `--plan` and can override individual
features with `--features storyboard,assets,…`.

## Re-keying is a plugin release

The public key is compiled into `src/license.ts` as `LICENSE_PUBLIC_KEY_PEM`. Generating a new server key
pair therefore **invalidates every installed copy**: they verify against the old public key and report
*token signature verification failed*, which no new key can fix.

To rotate:

1. Ship a build of the plugin containing the new public key.
2. Get users onto that build.
3. Only then switch the server's signing key.

Serving both keys during the overlap is not supported — one build trusts one key. Plan the window
accordingly, or keep a stable key pair and rotate only the keys you hand out.

A fast sanity check that server and plugin agree, without involving a user:

```bash
curl -s http://your-server/v1/public-key
# compare with LICENSE_PUBLIC_KEY_PEM in src/license.ts
```

## Grace period and outages

An expired token does not lock the plugin out immediately. For `licenseGraceDays` (default 7) after
`exp`, features keep working and concurrency drops to 1, and the page says how long is left. After that,
read operations still work — projects open and export — while every write returns
`402 feature-locked`.

Because tokens are verified locally, a license service outage never expires anyone whose token is still
valid. That is deliberate: an outage should not stop a studio mid-shoot. The corollary is that a revoked
key keeps working until the token expires or the next successful re-check lands, so set `exp` to a
horizon you are comfortable with rather than issuing multi-year tokens to customers you may need to cut
off.

## Rotating an issued key

Reissue rather than revoke-and-hope: issue a new key, hand it out, and let the old one run to expiry or
revoke it. Revocation reaches a running plugin at its next re-check (`licenseCheckHours`, default 6), not
instantly — tell the customer to press **Save and verify** with the new key if it must be immediate.
