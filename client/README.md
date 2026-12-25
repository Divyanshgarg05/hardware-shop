# Mangalam Hardware client

The client is a React single-page application built with Vite, React Router, Tailwind CSS v4, and Axios.

## Run locally

```sh
npm install
npm run dev
```

Vite serves the frontend on its local development URL and proxies `/api` requests to `http://localhost:5000`. Start the existing hardware-shop API on port 5000 for live catalogue, contact-detail, and admin functionality.

## Build and checks

```sh
npm run build
npm run lint
```

The production bundle is written to `dist/`. The public catalogue reads the server's `{ items, pagination }` response; admin item operations use the server's cookie-based session and its `image` multipart field.

Shop contact details and optional address/hours are maintained in `src/config/shop.js`.
