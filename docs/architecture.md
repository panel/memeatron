# Architecture Decision Records

## ADR-001: SvelteKit + Vercel

**Decision:** Use SvelteKit as the full-stack framework, deployed on Vercel.

**Rationale:**
- SvelteKit handles both the gallery UI and API routes in a single project — no separate backend service to manage.
- Vercel's free tier covers hobby projects with generous limits and zero ops overhead.
- Edge-ready: Vercel deploys SvelteKit server functions as serverless edge functions, giving low latency globally.
- The `@sveltejs/adapter-vercel` adapter requires no configuration for standard projects.

**Alternatives considered:**
- Cloudflare Pages + Workers: Would colocate with R2 but adds Workers complexity and tighter CPU limits.
- Netlify: Comparable to Vercel, but Vercel has better SvelteKit support out of the box.

---

## ADR-002: Cloudflare R2 for Image Storage

**Decision:** Store uploaded images in Cloudflare R2.

**Rationale:**
- **Zero egress fees:** R2 charges no egress bandwidth, unlike S3 (~$0.09/GB). Images will be served frequently to a small group; egress adds up.
- **S3-compatible API:** The AWS SDK (`@aws-sdk/client-s3`) works against R2 with only the endpoint URL changed. No proprietary SDK required.
- **Free CDN and permanent URLs:** Enabling public access on a bucket provides a stable `*.r2.dev` URL for each object. These URLs are suitable for Slack embeds (Phase 2).
- **Free tier is generous:** 10 GB storage, 1M Class A ops, 10M Class B ops per month — plenty for a small friend group.

**Alternatives considered:**
- AWS S3: Egress fees and more complex IAM setup without meaningful benefit here.
- Backblaze B2: Also S3-compatible and zero-egress via Cloudflare partnership, but R2 is simpler (no separate CDN setup).
- Uploadthing / Cloudinary: Third-party SaaS with higher-level APIs but less control and added cost.

---

## ADR-003: `_meta/index.json` as Metadata Store

**Decision:** Store all image metadata in a single JSON file (`_meta/index.json`) in the R2 bucket.

**Structure:**
```json
{
  "images": [
    {
      "id": "01HXYZ...",
      "filename": "01HXYZ....jpg",
      "originalName": "funny-cat.jpg",
      "uploadedBy": "alice",
      "uploadedAt": "2024-01-15T12:00:00Z",
      "size": 204800,
      "mimeType": "image/jpeg",
      "url": "https://<account>.r2.dev/<bucket>/images/01HXYZ....jpg"
    }
  ]
}
```

**Rationale:**
- **No database to manage:** Eliminates a service dependency entirely. The bucket is the source of truth.
- **Simplest possible persistence:** Read the file, parse JSON, mutate the array, write back. No schema migrations, no connection pooling.
- **Acceptable scale:** For a small friend group, this file will likely never exceed a few hundred KB.
- **Atomic enough:** Upload operations write the image first, then update the index. Worst case: a failed index update leaves an orphaned image (fixable with a reconcile script).

**Upgrade path:** If the group grows or concurrent writes become a problem, swap `registry.ts` internals for a Postgres/PlanetScale call without touching any API routes.

**Alternatives considered:**
- SQLite via Turso/LibSQL: More robust for concurrent writes, but introduces a remote connection for a tiny workload.
- PlanetScale / Neon: Production-grade but overkill. Free tiers have changed frequently.
- Upstash Redis: Faster reads but a third service to configure and pay for.

---

## ADR-004: ULID for Image IDs

**Decision:** Use ULIDs (Universally Unique Lexicographically Sortable Identifiers) as image filenames.

**Example:** `01HXYZ1234ABCDEFGHJK.jpg`

**Rationale:**
- **URL-safe:** No special characters. Works as an R2 object key and in URLs without encoding.
- **Lexicographically sortable:** Objects in R2 list in upload order naturally; `index.json` stays in insertion order.
- **Unpredictable:** Not sequential integers — a valid concern when sharing URLs with a friend group.
- **No collision risk:** 80 bits of randomness (more than UUID v4 for practical purposes).

**Alternatives considered:**
- UUID v4: Not sortable; hyphens require encoding in some contexts.
- nanoid: Similar randomness but not sortable by time.
- Sequential integers: Predictable and easy to enumerate.

---

## ADR-005: Shared-Secret Authentication

**Decision:** Protect all API routes (and the gallery UI) with a single shared `UPLOAD_TOKEN` compared via Bearer token.

**Rationale:**
- **No accounts needed:** The service is for a small, trusted friend group. Account management adds friction without meaningful security gain.
- **Easy to share:** One token distributed via a group chat is sufficient.
- **Easy to rotate:** Change the env var and redeploy. Old sessions (stored in `sessionStorage`) automatically fail and prompt re-entry.
- **No session state on the server:** Stateless Bearer token validation — no cookies, no sessions, no JWTs to sign.

**Alternatives considered:**
- GitHub OAuth: Would require all users to have GitHub accounts and adds OAuth callback complexity.
- Passkeys / WebAuthn: Strong security but significant implementation complexity for this use case.
- IP allowlist: Impractical for a group using mobile devices and different networks.

**Security note:** The token should be at least 32 random characters. Generate with: `openssl rand -base64 32`
