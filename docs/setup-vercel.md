# Vercel Deployment Setup Guide

This guide walks through deploying MemeHost to Vercel and configuring the required environment variables.

> **Prerequisites:** Complete [`setup-cloudflare.md`](./setup-cloudflare.md) first and have all R2 credentials ready.

---

## Step 1: Create a Vercel Account

1. Go to [https://vercel.com/signup](https://vercel.com/signup).
2. Sign up with GitHub (recommended — makes importing the repo easier) or with email.
3. Complete any onboarding prompts. You don't need to install anything locally.

---

## Step 2: Push the Code to GitHub

If not already done:

```bash
git init   # if not already a git repo
git add .
git commit -m "Initial MemeHost scaffold"
gh repo create memeatron --private --push --source=.
```

Or create the repo manually on GitHub and push to it.

---

## Step 3: Import the Project into Vercel

1. From the Vercel dashboard, click **Add New... → Project**.
2. Under **Import Git Repository**, find and select your `memeatron` repo.
3. Click **Import**.

---

## Step 4: Configure the Project

Vercel should auto-detect SvelteKit. Verify these settings on the configuration screen:

| Setting | Value |
|---------|-------|
| Framework Preset | SvelteKit |
| Build Command | `npm run build` *(auto-detected)* |
| Output Directory | `.vercel/output` *(auto-detected)* |
| Install Command | `npm install` *(auto-detected)* |

Do **not** deploy yet — add environment variables first.

---

## Step 5: Add Environment Variables

Still on the configuration screen, expand **Environment Variables**.

Add each of the following:

| Name | Value |
|------|-------|
| `UPLOAD_TOKEN` | A long random secret (min 32 chars). Generate with: `openssl rand -base64 32` |
| `R2_ACCOUNT_ID` | From Cloudflare dashboard |
| `R2_ACCESS_KEY_ID` | From R2 API token creation |
| `R2_SECRET_ACCESS_KEY` | From R2 API token creation |
| `R2_BUCKET_NAME` | Your R2 bucket name |
| `R2_PUBLIC_BASE_URL` | `https://pub-<hash>.r2.dev` (no trailing slash) |

Set all variables for **Production**, **Preview**, and **Development** environments unless you want separate buckets per environment (optional).

> **Tip:** You can also manage env vars later under **Project Settings → Environment Variables** in the Vercel dashboard.

---

## Step 6: Deploy

1. Click **Deploy**.
2. Watch the build logs. A successful build ends with:
   ```
   ✓ Build completed
   ```
3. Once deployed, Vercel will show your production URL:
   ```
   https://memeatron-<hash>.vercel.app
   ```

Copy this URL — you'll need it when setting up the Slack integration (Phase 2).

---

## Step 7: Smoke Test

1. Open the production URL in a browser.
2. You should see the MemeHost gallery (or a login prompt if you haven't authenticated).
3. Test image upload and verify the image appears in the gallery and is accessible via its R2 public URL.

---

## Updating Environment Variables Later

If you need to rotate the `UPLOAD_TOKEN` or update any R2 credentials:

1. Go to **Vercel Dashboard → Project → Settings → Environment Variables**.
2. Edit the relevant variable.
3. **Redeploy** the project (env var changes do not take effect until the next deployment).

To trigger a redeploy without a code change: **Deployments → ... → Redeploy** on the latest deployment.

---

## Custom Domain (Optional)

To use your own domain instead of the `vercel.app` URL:

1. **Project Settings → Domains → Add**.
2. Follow Vercel's instructions to add a CNAME or A record at your DNS provider.
3. Vercel provisions a TLS certificate automatically.

---

## Next Steps

- If continuing to Phase 5: see [`setup-slack.md`](./setup-slack.md) for Slack integration.
- For the full environment variable reference, see [`env-vars.md`](./env-vars.md).
- For implementation progress, see [`implementation-plan.md`](./implementation-plan.md).
