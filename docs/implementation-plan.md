# MemeHost Implementation Plan

Vertical slices tracked as checkboxes. Work top-to-bottom — each phase depends on the previous.

---

## Phase 1 — Infrastructure

Human setup tasks and core library modules.

- [ ] **Cloudflare R2 account and bucket setup** *(human task — see [setup-cloudflare.md](./setup-cloudflare.md))*
- [ ] Install project dependencies: `npm install @aws-sdk/client-s3 ulid`
- [ ] Create `src/lib/types.ts` — `ImageRecord` and `ImageRegistry` TypeScript interfaces
- [ ] Create `src/lib/r2.ts` — AWS SDK S3 client singleton pointed at Cloudflare R2 endpoint
- [ ] Create `src/lib/registry.ts` — read/write `_meta/index.json` from R2 (list, append, remove)
- [ ] Create `src/lib/auth.ts` — `validateToken(request: Request): boolean` helper

### Types reference (`src/lib/types.ts`)

```typescript
export interface ImageRecord {
  id: string;           // ULID
  filename: string;     // e.g. "01HXYZ....jpg"
  originalName: string; // original filename from upload
  uploadedBy: string;   // nickname from client
  uploadedAt: string;   // ISO 8601
  size: number;         // bytes
  mimeType: string;
  url: string;          // full R2 public URL
}

export interface ImageRegistry {
  images: ImageRecord[];
}
```

---

## Phase 2 — API Routes

All routes require Bearer token authentication via `validateToken()`.

- [ ] `GET /api/images` (`src/routes/api/images/+server.ts`) — return full registry as JSON
- [ ] `POST /api/upload` (`src/routes/api/upload/+server.ts`) — accept `multipart/form-data`, validate file type/size, generate ULID, store in R2 under `images/`, update registry, return `ImageRecord`
- [ ] `DELETE /api/images/[id]` (`src/routes/api/images/[id]/+server.ts`) — remove object from R2, remove from registry, return 204

### Upload constraints
- Accepted MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`
- Max file size: 10 MB

---

## Phase 3 — Gallery UI

Replace the SvelteKit welcome page with the MemeHost gallery.

- [ ] **Token prompt** — on load, check `sessionStorage` for token; if missing, show a centered input prompt
- [ ] **Image gallery grid** — responsive grid of cards; each card shows thumbnail, original filename, uploader nickname, relative upload date
- [ ] **Upload zone** — drag-and-drop area + file picker button; uploader nickname field (persisted to `localStorage`); progress indication during upload
- [ ] **Copy link action** — per-card button to copy the direct R2 URL to clipboard
- [ ] **Delete action** — per-card delete button with a confirmation dialog before calling `DELETE /api/images/[id]`

---

## Phase 4 — Deployment

- [ ] **Vercel project setup** *(human task — see [setup-vercel.md](./setup-vercel.md))*
- [ ] Add all environment variables in Vercel dashboard
- [ ] Deploy and smoke test: upload an image, view it in gallery, copy its URL, delete it

---

## Phase 5 — Slack Integration

- [ ] **Create Slack app** *(human task — see [setup-slack.md](./setup-slack.md))*
- [ ] Install `@slack/web-api` or use raw `fetch` for Slack API calls
- [ ] `POST /api/slack` (`src/routes/api/slack/+server.ts`) — validate Slack request signature, extract file URL from payload, download file using bot token, pipe through upload pipeline, reply with R2 URL
- [ ] Wire up slash command Request URL in Slack app config to `https://<production-url>/api/slack`
- [ ] End-to-end test: share an image in Slack, confirm it appears in the MemeHost gallery

---

## File Map

| File | Purpose |
|------|---------|
| `src/lib/types.ts` | `ImageRecord` and `ImageRegistry` interfaces |
| `src/lib/r2.ts` | AWS SDK S3 client configured for Cloudflare R2 |
| `src/lib/registry.ts` | Read/write `_meta/index.json` in R2 |
| `src/lib/auth.ts` | `validateToken(request)` helper |
| `src/routes/api/upload/+server.ts` | `POST /api/upload` |
| `src/routes/api/images/+server.ts` | `GET /api/images` |
| `src/routes/api/images/[id]/+server.ts` | `DELETE /api/images/[id]` |
| `src/routes/api/slack/+server.ts` | `POST /api/slack` (Phase 5) |
| `src/routes/+page.svelte` | Gallery UI (replaces welcome page) |

---

## Key Dependencies

| Package | Purpose |
|---------|---------|
| `@aws-sdk/client-s3` | S3-compatible client for Cloudflare R2 |
| `ulid` | Lexicographically sortable unique IDs for image filenames |
| `@slack/web-api` | *(Phase 5)* Slack API client for downloading files |
