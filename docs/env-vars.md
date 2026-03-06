# Environment Variable Reference

All environment variables used by MemeHost. Set these in your `.env` file locally and in Vercel's environment variable settings for production.

> **Never commit `.env` to version control.** The `.gitignore` should exclude it.

---

## Core Variables

| Variable | Required | Description | Where to Find It | Format / Example |
|----------|----------|-------------|-----------------|-----------------|
| `UPLOAD_TOKEN` | Required | Shared secret used to authenticate all API requests and gallery access. Anyone with this token can upload and delete images. | Generate it yourself | Min 32 chars. Run: `openssl rand -base64 32` |

---

## Cloudflare R2

| Variable | Required | Description | Where to Find It | Format / Example |
|----------|----------|-------------|-----------------|-----------------|
| `R2_ACCOUNT_ID` | Required | Your Cloudflare account ID. Used to construct the R2 API endpoint URL. | Cloudflare dashboard URL or Account Home sidebar | 32-char hex string, e.g. `a1b2c3d4e5f6...` |
| `R2_ACCESS_KEY_ID` | Required | The access key ID from an R2 API token with Object Read & Write permissions. | Shown once when creating the R2 API token | e.g. `abc123def456...` |
| `R2_SECRET_ACCESS_KEY` | Required | The secret access key paired with `R2_ACCESS_KEY_ID`. | Shown once when creating the R2 API token (copy immediately) | Long random string |
| `R2_BUCKET_NAME` | Required | The name of the R2 bucket where images are stored. | The bucket name you chose in Cloudflare | e.g. `memeatron` |
| `R2_PUBLIC_BASE_URL` | Required | The public base URL for your R2 bucket, used to construct direct image URLs. No trailing slash. | Cloudflare → R2 → Bucket → Settings → Public Access | `https://pub-<hash>.r2.dev` |

---

## Slack Integration (Phase 2)

These variables are not needed until Phase 5 implementation.

| Variable | Required | Description | Where to Find It | Format / Example |
|----------|----------|-------------|-----------------|-----------------|
| `SLACK_SIGNING_SECRET` | Phase 2 | Used to verify that incoming webhook requests are genuinely from Slack (HMAC-SHA256 signature validation). | Slack app dashboard → Basic Information → App Credentials | e.g. `a1b2c3d4e5f6...` |
| `SLACK_BOT_TOKEN` | Phase 2 | OAuth bot token used to download files that users share via the Slack slash command. | Slack app dashboard → OAuth & Permissions → Bot User OAuth Token | Starts with `xoxb-` |

---

## Local Development

Create a `.env` file in the project root (this file is gitignored):

```env
UPLOAD_TOKEN=your-secret-token-here

R2_ACCOUNT_ID=your-cloudflare-account-id
R2_ACCESS_KEY_ID=your-r2-access-key-id
R2_SECRET_ACCESS_KEY=your-r2-secret-access-key
R2_BUCKET_NAME=your-bucket-name
R2_PUBLIC_BASE_URL=https://pub-xxxxxxxxxxxx.r2.dev

# Phase 2 — leave blank until needed
# SLACK_SIGNING_SECRET=
# SLACK_BOT_TOKEN=
```

SvelteKit loads `.env` automatically in development. In production, set these in Vercel → Project → Settings → Environment Variables.

---

## Generating a Secure `UPLOAD_TOKEN`

```bash
openssl rand -base64 32
```

This produces a 44-character URL-safe string. Share it with your friend group via a secure channel (e.g., a DM, not a public channel).

---

## Rotating the Token

1. Generate a new token with the command above.
2. Update `UPLOAD_TOKEN` in Vercel environment variables.
3. Redeploy (env var changes require a new deployment to take effect).
4. Share the new token with your friend group.
5. All existing sessions (stored in `sessionStorage`) will immediately fail and prompt re-entry of the new token.
