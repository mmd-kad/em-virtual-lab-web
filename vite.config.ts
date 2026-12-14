import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Emit <link rel="preload"> for the two faces that carry most of the visible text.
 * The woff2 files are hashed under /assets (they are referenced from the CSS), so
 * the URLs only exist in the build bundle — this hook reads them and injects the
 * tags into <head>, which a runtime preload from main.tsx can never match
 * (B1 close-out, plan §3 item 2). Greek faces stay on-demand via unicode-range.
 */
function preloadStixFonts(): Plugin {
  const RE = /(^|\/)assets\/stix-two-text-latin-(normal|italic)-[\w-]+\.woff2$/;
  return {
    name: 'emlab:preload-stix-fonts',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle as Record<string, unknown> | undefined;
        if (!bundle) return html;
        const urls = Object.keys(bundle)
          .filter((f) => RE.test(f))
          .map((f) => (f.startsWith('/') ? f : `/${f}`));
        if (!urls.length) return html;
        const tags = urls
          .map((u) => `<link rel="preload" as="font" type="font/woff2" crossorigin="anonymous" href="${u}" />`)
          .join('\n    ');
        return html.replace('</head>', `    ${tags}\n  </head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [
    preact(),
    preloadStixFonts(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'EM Virtual Lab',
        short_name: 'EM Lab',
        description:
          'Plane-wave reflection and transmission at a planar interface: TE/TM, dielectric, lossy, magnetic and PEC media, computed entirely in your browser.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0f1420',
        theme_color: '#0f1420',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        // KaTeX ships ~60 font files in three formats; precaching them all
        // would add ~1 MB offline baggage for a rarely-opened tab. The JS/CSS
        // still precache; formulas fall back to serif offline (B6 audit).
        globIgnores: ['**/KaTeX_*.woff2', '**/KaTeX_*.woff', '**/KaTeX_*.ttf'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    // No manualChunks: KaTeX is a dynamic import (ResultsTab) and splits itself.
  },
});