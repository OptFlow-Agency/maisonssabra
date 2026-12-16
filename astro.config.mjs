// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), 'PUBLIC_');
const mediaDomains = [...new Set([env.PUBLIC_CRM_URL, env.PUBLIC_CMS_URL, env.PUBLIC_MEDIA_URL]
  .filter(Boolean).map(url => new URL(url).hostname))];

// Static by default; storefront catalogue pages opt into per-request rendering with `export const prerender = false`.
export default defineConfig({
  site: 'https://maisonsabra.ma',
  adapter: vercel({
    imageService: true,
    imagesConfig: {
      sizes: [480, 800, 1200],
      domains: mediaDomains,
      remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
      formats: ['image/webp'],
      minimumCacheTTL: 3600,
    },
  }),
  // Instant-feeling navigation: a link's page is fetched on hover/focus (touchstart on phones) before the click lands.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: {
    plugins: [tailwindcss()],
    // Dev server only: allow ngrok tunnels (any subdomain) for previewing on real phones.
    server: { allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev'] },
  },
});
