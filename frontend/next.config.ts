import type { NextConfig } from "next";

// Same-origin API proxy (optional).
//
// Set BACKEND_ORIGIN (server-side env var, NOT NEXT_PUBLIC_*) to the FastAPI
// backend origin, e.g. http://127.0.0.1:8000 for local development or
// https://<your-api-project>.vercel.app on Vercel. When set, /api/v1/* is
// proxied to the backend so the browser always talks to the frontend's own
// origin (no CORS configuration needed).
//
// Leave BACKEND_ORIGIN unset to disable the proxy; in that case set
// NEXT_PUBLIC_API_URL to the absolute backend URL and configure CORS_ORIGINS
// on the backend accordingly.
const backendOrigin = process.env.BACKEND_ORIGIN;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    if (!backendOrigin) {
      return [];
    }
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
