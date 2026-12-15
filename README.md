# Altraz — AI Misinformation Scanner

Altraz helps people examine forwarded messages, links and videos for potentially misleading claims. It provides an AI-assisted assessment and explains why a claim may need a closer look. Results are not a substitute for independent verification.

## Run locally

```bash
npm install
npm run dev
```

For local AI development, direct provider keys can be enabled explicitly in a local `.env.local` file:

```dotenv
VITE_DIRECT_GROQ=true
VITE_GROQ_KEYS=your_local_groq_key
VITE_DIRECT_CURRENTS=true
VITE_CURRENTS_KEY=your_local_currents_key
```

**Never put provider keys in a public deployment's `VITE_*` variables.** Vite embeds those values in browser JavaScript. Do not commit `.env.local`.

## Build

```bash
npm run build
```

## Automatic deployment from GitHub

The GitHub Actions workflow builds every push and deploys to Cloudflare after a successful push to `main`, provided both repository secrets are configured:

- `CLOUDFLARE_API_TOKEN`: Create an account API token in Cloudflare with **Edit Cloudflare Workers** permission, scoped to the account that owns the `altraz` Worker.
- `CLOUDFLARE_ACCOUNT_ID`: The Cloudflare account ID for that same account.

Add both under GitHub repository **Settings → Secrets and variables → Actions → New repository secret**. Do not commit either value to this repository. Then open **Actions → Build and deploy Altraz** and choose **Re-run all jobs** on the latest run, or push a new commit to `main`.

If either secret is missing, the build still passes but the deploy step is intentionally skipped. The workflow displays a warning explaining what to configure.

## Cloudflare Workers deployment (recommended)

The app uses a same-origin Worker proxy for Groq and Currents, so provider credentials stay on the server.

1. Install or run Wrangler:

   ```bash
   npx wrangler login
   ```

2. Add provider credentials as encrypted Worker secrets:

   ```bash
   npx wrangler secret put GROQ_API_KEY
   npx wrangler secret put CURRENTS_API_KEY
   ```

   `CURRENTS_API_KEY` is optional. Without it, AI analysis still works but the additional Currents news lookup is skipped.

Before deploying this proxy version, remove any old `VITE_GROQ_KEYS` and `VITE_CURRENTS_KEY` values from the Cloudflare build environment. Also leave `VITE_DIRECT_GROQ` and `VITE_DIRECT_CURRENTS` unset or false in production. Vite exposes `VITE_*` values to browser code, even when the app does not use the direct-provider path at runtime.

3. Build and deploy the app and Worker together:

   ```bash
   npm run build
   npx wrangler deploy
   ```

The Worker exposes only two same-origin endpoints: `POST /api/groq` and `GET /api/currents`. The Groq proxy allows only the model IDs used by the app, validates request shape and limits request size and output tokens. **Before sharing the deployment publicly, add a Cloudflare rate-limiting rule for `/api/groq`** so a public endpoint cannot exhaust your provider quota. The Worker validates and caps requests but does not yet enforce per-user quotas.

## Features

- Scan forwarded text, links and supported social-video URLs.
- Browser speech-to-text from a compact microphone panel on the home page and from the forward checker, where the browser supports the Web Speech API.
- Mobile-first bottom navigation, larger touch targets and safe-area spacing for phone layouts.
- Installable PWA app shell with offline loading for the cached interface and static assets. AI/news requests still require an internet connection.
- Phone-camera capture and image upload for screenshots, followed by on-device English or Hindi OCR using Tesseract.js.
- Extracted text is shown for review before the user submits it for AI analysis; the image itself is not sent to the AI provider.
- English and Hindi output selection for forwarded-message analysis.
- Copy or share a Trust Card summary.
- Local scan preferences and history stored in the visitor's browser.

## Privacy and limitations

- The app does not read private WhatsApp chats. Users submit content themselves.
- Speech recognition is provided by the browser and may rely on that browser's speech service.
- Image OCR runs in the browser using Tesseract.js loaded on demand from jsDelivr; the first OCR use requires an internet connection to load the OCR library and language data. Image pixels are processed locally, but the extracted text is sent to the configured AI provider only when the user submits it for analysis.
- AI assessments can be wrong. "Unverified" means there is not enough available evidence to make a reliable call.
- Video URL analysis does not itself prove that video or audio is synthetic. Factual verification and deepfake detection are different tasks.
- User preferences and scan data are stored locally in the browser in this version; clearing browser storage removes them.

## Other hosting

Netlify, Vercel or static hosting can still serve the front end, but the included `/api/*` endpoints require the Cloudflare Worker. For another host, configure equivalent server-side proxy functions and store provider keys as server-side secrets.
