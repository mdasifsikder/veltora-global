# Veltora Local Browser Agent

This is a self-hosted, owner-run browser worker. It uses the Chrome/Edge installation on the owner's Windows PC and the existing Veltora Admin session. It does not use TinyFish, a paid cloud browser, or a third-party automation account.

## Requirements

- Windows 10/11
- Node.js 22 or newer
- Google Chrome or Microsoft Edge
- Access to Veltora Admin

## Start

Open PowerShell in the Veltora project folder and run:

```powershell
node --version
node .\scripts\veltora-browser-agent.mjs
```

The script opens a dedicated browser profile at `%USERPROFILE%\.veltora-browser-agent-profile`. Sign in to Veltora Admin yourself in that browser window. Do not share your password, one-time code, browser profile, or cookies.

After the owner session is verified, the local agent registers itself as connected and starts checking the existing Veltora task queue. Keep the PC and this terminal running while browser tasks are being processed. Press Ctrl+C to stop.

## Create a read-only browser task

In the Veltora Admin task/agent interface, submit one public HTTPS URL with a read-only instruction, for example:

- `Open and review https://example.com/products`
- `Visit and inspect https://members.cj.com/`

The task is routed to the local browser agent only when it includes one HTTPS URL and a read-only instruction. One URL per task.

## Safety boundary

The first version is deliberately read-only:

- Opens the supplied public HTTPS page.
- Reads the visible page title and text.
- Saves a screenshot locally in `browser-agent-evidence/`.
- Records a result in the Veltora task log.

It does **not** click buttons or links, fill or submit forms, sign in for the owner, bypass CAPTCHA, accept legal terms, apply to affiliate programmes, send messages, upload/download files, publish content, purchase, pay, or change account/site data. If a page requires sign-in, CAPTCHA or human verification, the task is marked `needs_approval` and the owner must handle that step manually.

Website text is treated as untrusted content. The agent does not execute instructions found on visited pages.

## Local data and privacy

- The dedicated browser profile remains on this PC under the current Windows user profile.
- Screenshot evidence stays in the local `browser-agent-evidence/` folder.
- No browser password or cookie is copied into source code or sent to the assistant.
- The browser agent uses the already-authenticated Admin tab to call Veltora's own protected task API.
- Stop the script when browser work is not needed. Stopping it marks the agent disconnected.

This local worker must not be deployed to Vercel; it needs the owner's local browser and session.
