import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  fetchLiveVietnamNews,
  type MarketNewsItem,
} from './src/services/rssFetcher';

const DEV_CACHE_TTL_MS = 10 * 60 * 1000;

function localNewsApiPlugin(): Plugin {
  let cachedItems: MarketNewsItem[] | null = null;
  let cachedAt = 0;

  return {
    name: 'local-vietnam-news-api',
    configureServer(server) {
      server.middlewares.use('/api/news', async (req, res, next) => {
        if (req.method !== 'GET') {
          next();
          return;
        }

        try {
          const now = Date.now();
          const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
          const forceRefresh = parsedUrl.searchParams.get('refresh') === '1';

          if (forceRefresh || !cachedItems || now - cachedAt > DEV_CACHE_TTL_MS) {
            const fresh = await fetchLiveVietnamNews(15);
            if (fresh.length > 0) {
              cachedItems = fresh;
              cachedAt = now;
            }
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader(
            'Cache-Control',
            forceRefresh
              ? 'no-store'
              : 's-maxage=900, stale-while-revalidate=300',
          );
          res.end(
            JSON.stringify({
              items: cachedItems ?? [],
              fetchedAt: new Date(cachedAt || now).toISOString(),
            }),
          );
        } catch {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              items: [],
              fetchedAt: new Date().toISOString(),
            }),
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localNewsApiPlugin()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'icons';
          }
          if (normalized.includes('/node_modules/@supabase/')) {
            return 'supabase';
          }
          return undefined;
        },
      },
    },
  },
});
