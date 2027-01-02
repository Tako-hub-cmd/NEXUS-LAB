import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import pkg from '../package.json' with { type: 'json' };

const at = (p: string): string => fileURLToPath(new URL(p, import.meta.url)), out = at('../dist-internal');

/** Puts script, styles and fonts into one HTML file that opens without a server, and lists the sources used. */
const singleFile: Plugin = {
  name: 'single-file', enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.values(bundle), html = files.find((f) => f.fileName.endsWith('.html')), js = files.filter((f) => f.type === 'chunk');
    if (html?.type !== 'asset' || js.length !== 1) throw new Error('Expected one page and one script');
    const css = files.filter((f) => f.type === 'asset' && f.fileName.endsWith('.css')).map((f) => f.type === 'asset' ? String(f.source) : '').join('\n');
    const page = String(html.source).replace(/\s*<script[^>]*src=[^>]*><\/script>/g, '').replace(/\s*<link rel="stylesheet"[^>]*>/g, '');
    html.source = page.replace('</head>', () => `<style>${css}</style>\n</head>`).replace('</body>', () => `<script type="module">${js[0]!.code.replaceAll('</script', '<\\/script')}</script>\n</body>`);
    html.fileName = 'NEXUS-Internal.html';
    const root = at('../'), used = Object.keys(js[0]!.modules).map((m) => m.split('?')[0]!).filter((m) => m.startsWith(root) && !m.includes('node_modules')).map((m) => m.slice(root.length));
    mkdirSync(out, { recursive: true }); writeFileSync(`${out}/sources.json`, JSON.stringify(used.sort()));
    for (const k of Object.keys(bundle)) if (bundle[k] !== html) delete bundle[k];
  },
};

export default defineConfig({
  root: at('.'), base: './', publicDir: false,
  plugins: [react(), tailwindcss(), singleFile],
  resolve: { alias: { '@': at('../src') } },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 4000, rollupOptions: { output: { codeSplitting: false } } },
});
