# MemeHost — Project Specification

**Stack:** SvelteKit · TypeScript · Vercel (Hobby) · Cloudflare R2  
**Goal:** A private image hosting service for a small friend group, with direct Slack embeds and a webhook-compatible upload API.

---

## 1. Overview

MemeHost is a lightweight, self-hosted Imgur alternative. Images are stored in Cloudflare R2 and served via its global CDN with permanent, publicly embeddable URLs. An admin UI (protected by shared secret) allows browsing, deleting, and copying links. Two upload surfaces are supported: a generic HTTP webhook and a Slack slash command.

---

## 2. Architecture

```
                        ┌──────────────────────┐
                        │   Cloudflare R2       │
                        │   (image storage +    │
                        │    public CDN URLs)   │
                        └────────┬─────────────┘
                                 │  presigned upload / public fetch
                        ┌────────▼─────────────┐
                        │   SvelteKit on Vercel │
                        │                       │
                        │  /api/upload          │
                        │  /api/slack           │
                        │  /api/images          │
                        │  /api/images/[id]     │
                        │                       │
                        │  / (gallery UI)       │
                        └──────────────────────┘
```

**Metadata store:** A single Cloudflare R2 object (`_meta/index.json`) acts as a lightweight image registry. For this scale (hundreds to low thousands of images), a JSON file is simpler than standing up a database and costs nothing. It is read on demand and written on upload/delete.

> **Future upgrade path:** If the registry gets unwieldy (>5,000 images, concurrent write conflicts), swap the JSON store for a Vercel Postgres or Supabase free-tier Postgres instance without changing any other architecture.

---

## 3. Storage: Cloudflare R2

### Bucket structure

```
bucket/
  images/
    {ulid}.{ext}          ← original image files
  _meta/
    index.json            ← image registry
```

Files are stored under a ULID (universally unique, lexicographically sortable) as the key. This keeps filenames unpredictable (light obscurity) while remaining sortable by upload time.

### Public access

The R2 bucket is configured with a **custom public domain** (e.g. `i.yourdomain.com`) via Cloudflare's "Public R2 bucket" feature. Images are served at:

```
https://i.yourdomain.com/images/{ulid}.{ext}
```

These URLs are permanent, freely embeddable, and served over Cloudflare's CDN with no egress charges.

### index.json schema

```json
{
  "images": [
    {
      "id": "01J3KXYZ...",
      "filename": "dril_horse.jpg",
      "ext": "jpg",
      "uploader": "paul",
      "uploadedAt": "2025-07-14T18:30:00Z",
      "size": 142308,
      "url": "https://i.yourdomain.com/images/01J3KXYZ....jpg"
    }
  ]
}
```

---

## 4. Authentication

**Mechanism:** Shared secret token, stored as an environment variable (`UPLOAD_TOKEN`). No user accounts.

**How it works:**
- All API routes and the management UI check for the token.
- API routes expect it as a Bearer token: `Authorization: Bearer <token>`
- The management UI prompts for the token on first load and stores it in `sessionStorage`. It is sent with every request.
- The Slack slash command sends it automatically (configured as part of the Slack app setup, stored as a Slack app env var).

**Token rotation:** Change `UPLOAD_TOKEN` in Vercel environment variables and redeploy. Share the new token with your friends. No database migration needed.

**What is NOT protected:** The image files themselves at `i.yourdomain.com`. Once uploaded, image URLs are public and embeddable by design — this is required for Slack previews. The token only gates uploads, management UI access, and the image listing API.

---

## 5. API Routes

### `POST /api/upload`

Generic webhook upload endpoint.

**Auth:** `Authorization: Bearer <token>`

**Request:** `multipart/form-data`
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `file` | File | ✓ | Image file to upload |
| `uploader` | string | | Nickname label (default: `"anonymous"`) |

**Accepted MIME types:** `image/jpeg`, `image/png`, `image/gif`, `image/webp`  
**Max file size:** 10MB

**Response `200`:**
```json
{
  "id": "01J3KXYZ...",
  "url": "https://i.yourdomain.com/images/01J3KXYZ....jpg",
  "markdownEmbed": "![dril_horse](https://i.yourdomain.com/images/01J3KXYZ....jpg)"
}
```

**Response `401`:** Invalid or missing token  
**Response `415`:** Unsupported file type  
**Response `413`:** File too large

---

### `POST /api/slack`

Slack slash command handler. Registered as the Request URL for a `/meme` slash command in the Slack app config.

**Slack command usage:**
```
/meme [uploader_name]
```
Attaches an image file. The `uploader_name` argument is optional; defaults to the Slack user's display name.

**Auth:** Validates Slack's `X-Slack-Signature` HMAC (using `SLACK_SIGNING_SECRET` env var). No Bearer token required — Slack's signature is the auth mechanism here.

**Flow:**
1. Receives the slash command payload from Slack
2. If a file is attached, downloads it from Slack's file API using `SLACK_BOT_TOKEN`
3. Uploads to R2, writes metadata
4. Responds to Slack with a message block containing the direct image URL (which Slack will auto-unfurl as an image preview)

**Response to Slack (ephemeral, visible only to uploader):**
```
✅ Uploaded! https://i.yourdomain.com/images/01J3KXYZ....jpg
```

> **Note:** Slack slash commands with file uploads require a Slack app with `files:read` scope and a bot token. The slash command itself must be registered in the Slack app manifest.

---

### `GET /api/images`

Returns the image registry.

**Auth:** `Authorization: Bearer <token>`

**Response `200`:**
```json
{
  "images": [ ...image objects... ],
  "total": 42
}
```

---

### `DELETE /api/images/[id]`

Deletes an image from R2 and removes it from the registry.

**Auth:** `Authorization: Bearer <token>`

**Response `200`:** `{ "deleted": true }`  
**Response `404`:** Image not found

---

## 6. Management UI

A single-page SvelteKit route at `/`. Protected by token prompt on load.

### Gallery view

- Masonry or uniform grid layout of all uploaded images
- Each card shows: thumbnail, original filename, uploader nickname, upload date
- Sorted by upload date, newest first
- No pagination needed at this scale; virtual scroll if it ever becomes slow

### Per-image actions

- **Copy direct link** — copies `https://i.yourdomain.com/images/{id}.{ext}` to clipboard
- **Copy embed link** — copies the direct link (same URL; suitable for pasting into Slack, markdown, etc.)
- **Delete** — confirmation prompt, then calls `DELETE /api/images/[id]`

### Upload from UI

A drag-and-drop / file picker zone at the top of the page. Accepts the same file types as the API. Uploader nickname field (pre-filled from `localStorage` if previously entered).

---

## 7. Slack App Setup

A Slack app is required with the following configuration:

**OAuth scopes (Bot Token):**
- `commands` — to register the slash command
- `files:read` — to download attached files from slash commands

**Slash command:**
- Command: `/meme`
- Request URL: `https://your-vercel-domain.vercel.app/api/slack`
- Short description: `Upload a meme to MemeHost`
- Usage hint: `[your_name]`

**Environment variables needed:**
- `SLACK_SIGNING_SECRET` — from Slack app "Basic Information" page
- `SLACK_BOT_TOKEN` — `xoxb-...` token from "OAuth & Permissions"

---

## 8. Environment Variables

| Variable | Description |
|----------|-------------|
| `UPLOAD_TOKEN` | Shared secret for API and UI auth |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret |
| `R2_BUCKET_NAME` | R2 bucket name |
| `R2_PUBLIC_BASE_URL` | Public CDN base URL (e.g. `https://i.yourdomain.com`) |
| `SLACK_SIGNING_SECRET` | For validating Slack webhook payloads |
| `SLACK_BOT_TOKEN` | For downloading files from Slack |

---

## 9. Cost Model & Spend Protection

### Expected monthly costs at steady state

| Resource | Usage estimate | Cost |
|----------|---------------|------|
| Vercel Hobby | SvelteKit app + API routes | Free |
| R2 Storage | ~2GB (a few hundred memes) | Free (10GB included) |
| R2 Egress | Unlimited | Free |
| R2 Operations | Low volume | Free (1M Class A, 10M Class B included) |
| Cloudflare R2 plan | Required to enable R2 | Free |
| **Total** | | **$0/month** |

Break-even to $2/month would require storing well over 100GB of images, which would take years at meme-posting cadence.

### Spend alerts

- **Cloudflare:** Set a billing alert at $1 in the Cloudflare dashboard (Manage Account → Billing → Notifications).
- **Vercel:** Hobby plan hard-caps at free tier limits — no surprise charges possible. If you ever upgrade to Pro, set a spend limit of $5 in Vercel's Spend Management settings.

### Emergency lockdown

If costs ever spike unexpectedly:
1. Rotate `UPLOAD_TOKEN` to block new uploads immediately (one env var change + redeploy)
2. Set the R2 bucket to private in Cloudflare dashboard to stop all serving
3. Investigate the anomaly

---

## 10. Project Structure

```
memehost/
├── src/
│   ├── routes/
│   │   ├── +page.svelte          ← Gallery UI
│   │   └── api/
│   │       ├── upload/
│   │       │   └── +server.ts    ← Generic upload webhook
│   │       ├── slack/
│   │       │   └── +server.ts    ← Slack slash command handler
│   │       └── images/
│   │           ├── +server.ts    ← GET all images
│   │           └── [id]/
│   │               └── +server.ts ← DELETE image
│   ├── lib/
│   │   ├── r2.ts                 ← R2 client (AWS SDK v3 S3 client)
│   │   ├── registry.ts           ← Read/write index.json
│   │   ├── auth.ts               ← Token validation helper
│   │   └── types.ts              ← Shared TypeScript types
├── .env.local                    ← Local dev env vars (gitignored)
├── vercel.json
└── package.json
```

**Key dependencies:**
- `@aws-sdk/client-s3` — R2 is S3-compatible; use the AWS SDK
- `@aws-sdk/s3-request-presigner` — for presigned URLs if needed later
- `ulid` — for generating image IDs
- `@sveltejs/adapter-vercel` — Vercel deployment adapter

---

## 11. Out of Scope (for now)

- Image resizing / thumbnail generation
- View/embed counts
- Per-image expiry or TTL
- Multi-bucket or multi-region storage
- NSFW filtering
- Public-facing browsing (gallery is auth-gated)
