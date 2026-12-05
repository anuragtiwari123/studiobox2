# StudioBox billing functions

The Razorpay Key ID is public and configured in `site-config.js` and `index.js`. When rotating the Key ID, update the matching Key Secret in Firebase Secret Manager and redeploy the Functions. Do not put the secret in browser code or commit it:

```powershell
firebase functions:secrets:set RAZORPAY_KEY_SECRET --project studiobox-ea9e8
firebase deploy --only functions,firestore:rules --project studiobox-ea9e8
```

Checkout requires a Firebase user session and Firestore enabled in the project. Functions create server-priced orders, verify Razorpay signatures and captured payments, and store Pro access for 30 or 365 days. These are one-time payments with manual renewal, not auto-renewing Razorpay subscriptions.

Firestore client access is denied by `firestore.rules`; the Admin SDK used by these functions accesses the billing records server-side.

The `functions/test` suite can be run with `npm test` from this directory.

## Cloudflare Workers Gemini endpoint

The Worker entry point at `src/index.js` serves `POST /api/gemini` using the shared handler in `src/gemini.js` and passes all other requests to the `ASSETS` binding. `wrangler.jsonc` configures the repository root as the static assets directory; `.assetsignore` excludes the Worker source, Firebase Functions, and deployment configuration from public assets. Change the Worker name in `wrangler.jsonc` if your existing Cloudflare Worker uses a different name.

Set the secret in the Cloudflare dashboard for the Worker, or from the repository root run:

```powershell
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

The endpoint accepts prompts and optional audio/video data, then forwards them to Gemini 2.5 Flash. The key must be stored as a Worker secret named exactly `GEMINI_API_KEY`; do not add it to browser code, `site-config.js`, or a committed file. Configure a Cloudflare rate-limiting rule for `/api/gemini` to protect the provider quota from excessive requests.
