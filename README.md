# Green World

## Run locally

Green World is the application inside this `cinema` folder. The outer `C:\Users\user\Desktop\cinema` directory is the workspace folder, not a separate application.

### From the GREEN WORLD folder

1. Copy `.env.example` to `.env`.
2. Set `GEMINI_API_KEY` (recommended) or `OPENAI_API_KEY`. Do not use a `VITE_` prefix for server secrets.
3. Run `npm install`.
4. Run `npm run dev`. This starts the React/Vite app and the plant recognition API together.

The app is available at the URL printed by Vite. The API listens on port 8787 and Vite proxies `/api` requests to it. The server accepts PNG, JPEG, and WEBP images up to 10 MB. `AI_PROVIDER` selects `gemini` or `openai`; Gemini falls back to OpenAI and vice versa when the configured fallback key is available.

### From the workspace folder

Run:

- `npm run dev` — start GREEN WORLD from the workspace root
- `npm run dev:green-world` — explicit GREEN WORLD start
- `npm run dev:web` — start only Vite on port 5173
- `npm run dev:api` — start only the API on port 8787
- `npm run build` — build GREEN WORLD

## Production deployment

Build the frontend with `npm run build`, then host the generated `dist` directory. Run `node server/index.js` as a separate Node service with `GEMINI_API_KEY` or `OPENAI_API_KEY` configured in the server environment, and route `/api/*` requests to that service. Keep API keys in the backend environment only.

The recognition and follow-up question endpoints are `/api/plant/identify` and `/api/plant/ask`.

## Shared tree totals

Tree entries are stored privately under each signed-in user's Firestore account. A Cloud Function maintains the public aggregate used by the home and profile statistics. To activate it in a Firebase project:

1. Enable billing for the Firebase project (the Blaze plan is required for Cloud Functions).
2. Install and authenticate the Firebase CLI.
3. From this directory, deploy with `firebase deploy --only functions,firestore:rules --project green-world-1e951`.

Existing browser-only tree entries are copied to the signed-in user's account the next time they open the tree page. The total counts user-entered records; it does not independently verify that a tree was planted.
