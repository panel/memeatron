# Slack Integration Setup Guide

> **Phase 2 — Not yet implemented.**
>
> This document is a placeholder. The Slack integration will be built in Phase 5 of the implementation plan. This file will be expanded with step-by-step instructions at that time.

---

## Overview

The Slack integration will allow any member of the friend group to upload images to MemeHost directly from Slack using a slash command (e.g., `/meme`). When a file is shared in a Slack channel with the command, the bot will:

1. Receive a webhook event from Slack with the file attachment.
2. Validate the request signature using `SLACK_SIGNING_SECRET`.
3. Download the file from Slack's servers using `SLACK_BOT_TOKEN`.
4. Upload it to Cloudflare R2 (same pipeline as the web upload).
5. Respond in Slack with the permanent R2 URL for embedding.

---

## What Will Be Needed

- A Slack workspace where you have permission to install apps.
- A Slack app with:
  - A **slash command** configured (e.g., `/meme`).
  - The **files:read** bot scope to download uploaded files.
  - A **Request URL** pointing to the deployed MemeHost `/api/slack` endpoint.
- The `SLACK_SIGNING_SECRET` and `SLACK_BOT_TOKEN` from the Slack app configuration.

---

## Environment Variables (Phase 2)

| Variable | Description |
|----------|-------------|
| `SLACK_SIGNING_SECRET` | Used to verify that webhook requests genuinely come from Slack. |
| `SLACK_BOT_TOKEN` | OAuth bot token (`xoxb-...`) used to download files from Slack. |

See [`env-vars.md`](./env-vars.md) for the full environment variable reference.

---

## Implementation Reference

The Phase 5 tasks in [`implementation-plan.md`](./implementation-plan.md) will track the implementation steps. The API route will live at `src/routes/api/slack/+server.ts`.
