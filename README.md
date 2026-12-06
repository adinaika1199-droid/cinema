# Green World

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `GEMINI_API_KEY` (recommended) or `OPENAI_API_KEY`. Do not use a `VITE_` prefix for server secrets.
3. Run `npm install`.
4. Run `npm run dev`. This starts the React/Vite app and the plant recognition API together.

The app is available at the URL printed by Vite. The API listens on port 8787 and Vite proxies `/api` requests to it. The server accepts PNG, JPEG, and WEBP images up to 10 MB. `AI_PROVIDER` selects `gemini` or `openai`; Gemini falls back to OpenAI and vice versa when the configured fallback key is available.

## Production deployment

Build the frontend with `npm run build`, then host the generated `dist` directory. Run `node server/index.js` as a separate Node service with `GEMINI_API_KEY` or `OPENAI_API_KEY` configured in the server environment, and route `/api/*` requests to that service. Keep API keys in the backend environment only.

The recognition and follow-up question endpoints are `/api/plant/identify` and `/api/plant/ask`.
