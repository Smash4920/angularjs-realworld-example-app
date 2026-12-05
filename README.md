# Conduit

A React and TypeScript implementation of the [RealWorld](https://github.com/realworld-apps/realworld) frontend, built with Vite.

## Getting started

Use Node.js 20.19+ or 22.12+ (Node 22 LTS recommended).

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm run preview
```

The production build is in `dist/`. Configure your static host to serve `index.html` for application paths so URLs like `/article/example` and `/@reader/favorites` work when opened or refreshed directly. Old hash links such as `/#/article/example` and `/#!/article/example` are redirected to clean URLs.

## Browser tests

Run `npm ci`, `npx playwright install chromium`, and `npm run test:e2e`.
Playwright starts Vite on port 4000 and uses a fresh mocked API
for each test. No live Conduit account or backend is required.

## API configuration

The default is the legacy `https://conduit.productionready.io/api` URL. To use another [RealWorld-compatible backend](https://github.com/realworld-apps/realworld), set the API base URL in `.env.local` and then start Vite or rebuild:

```dotenv
VITE_API_URL=http://localhost:3000/api
```

If it is on a different origin, the backend must allow the frontend origin and the `Authorization` and `Content-Type` headers via CORS. `VITE_API_URL` is public build configuration, not a place for secrets.

## Styling

The original Conduit theme, fonts, and Ionicons are served locally so the app does not rely on the legacy styling CDN. See `public/third-party-notices.txt` for the stylesheet source and asset licenses.

<br />

[![Brought to you by Thinkster](https://raw.githubusercontent.com/gothinkster/realworld/master/media/end.png)](https://thinkster.io)
