# Cloudflare R2 Setup Guide

This guide walks through creating a Cloudflare account, setting up an R2 bucket, and collecting the credentials needed for MemeHost.

> **Note:** Cloudflare R2 requires a credit card on file even if you stay within the free tier. The free tier includes 10 GB storage, 1M write operations, and 10M read operations per month — more than enough for this project.

---

## Step 1: Create a Cloudflare Account

1. Go to [https://dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up).
2. Enter your email and a strong password, then click **Create Account**.
3. Verify your email address via the confirmation email.
4. You'll land on the Cloudflare dashboard. You do **not** need to add a domain.

---

## Step 2: Add a Payment Method

Cloudflare requires a credit card to activate R2, even for free-tier usage.

1. In the sidebar, click **Billing**.
2. Click **Payment Info** → **Add Payment Method**.
3. Enter your card details and save.

> You will not be charged unless you exceed the free tier limits.

---

## Step 3: Create an R2 Bucket

1. In the left sidebar, click **R2 Object Storage**.
2. If prompted, accept the R2 terms of service.
3. Click **Create bucket**.
4. Enter a bucket name (e.g., `memeatron` or `memehost`). Choose something unique — bucket names are global within your account.
5. Leave **Location** as **Automatic** unless you have a preference.
6. Click **Create bucket**.

You'll land on the bucket's overview page.

---

## Step 4: Enable Public Access

MemeHost serves images directly from R2 public URLs. You need to enable public access on the bucket.

1. On your bucket page, click the **Settings** tab.
2. Scroll to **Public access**.
3. Under **R2.dev subdomain**, click **Allow Access**.
4. Confirm the warning — this makes all objects in the bucket publicly readable via their URL.
5. Copy the **Public bucket URL** — it looks like:
   ```
   https://pub-<hash>.r2.dev
   ```
   This is your `R2_PUBLIC_BASE_URL`.

> **Security note:** Only image data is public. Upload/delete operations still require the `UPLOAD_TOKEN` via the MemeHost API. Anyone with a direct object URL can view that image, which is the intended behavior for sharing.

---

## Step 5: Note Your Account ID

1. In the Cloudflare dashboard, look at the URL in your browser:
   ```
   https://dash.cloudflare.com/<account-id>/...
   ```
   Or click on any page and look in the right sidebar for **Account ID**.
2. Copy this value — it is your `R2_ACCOUNT_ID`.

---

## Step 6: Create an R2 API Token

1. In the left sidebar, click **R2 Object Storage**.
2. Click **Manage R2 API Tokens** (top right of the R2 page).
3. Click **Create API Token**.
4. Give it a descriptive name (e.g., `memehost-server`).
5. Set **Permissions** to **Object Read & Write**.
6. Under **Specify bucket(s)**, select the bucket you created (rather than **All buckets**).
7. Leave TTL blank for a non-expiring token (or set an expiry if you prefer).
8. Click **Create API Token**.
9. **Important:** Copy both values immediately — they are only shown once:
   - **Access Key ID** → `R2_ACCESS_KEY_ID`
   - **Secret Access Key** → `R2_SECRET_ACCESS_KEY`

---

## Summary: Values to Record

| Environment Variable | Where to Find It |
|----------------------|-----------------|
| `R2_ACCOUNT_ID` | Cloudflare dashboard URL or Account Home sidebar |
| `R2_ACCESS_KEY_ID` | Shown after creating the API token |
| `R2_SECRET_ACCESS_KEY` | Shown after creating the API token (copy immediately) |
| `R2_BUCKET_NAME` | The name you chose in Step 3 |
| `R2_PUBLIC_BASE_URL` | The `https://pub-<hash>.r2.dev` URL from Step 4 |

See [`env-vars.md`](./env-vars.md) for the full environment variable reference.

---

## Next Steps

Once you have these values, proceed to [`setup-vercel.md`](./setup-vercel.md) to deploy the app and configure the environment variables.
