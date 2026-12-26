// Builds the v10 interface into ui/v10, which the engine serves at /v10/ (files in public/ are copied as they are).
// npm run build once. While working: npm run dev with the engine on 7290, then open http://127.0.0.1:5173/v10/index.html;
// changes show at once, and everything outside /v10/ (the API, the classic page in the frame) comes from the engine.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const ENGINE = 'http://127.0.0.1:7290';          // the dev engine, never the user's own on 7283

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'serve' ? '/v10/' : './',   // relative paths when built: the page also reaches ../index.html, ../art, ../i18n
  build: { outDir: '../v10', emptyOutDir: true, target: 'es2022' },
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true,
    proxy: {
      // all but Vite's own paths go to the engine; its Origin check wants its own address
      '^/(?!v10/).*': { target: ENGINE, changeOrigin: true, headers: { origin: ENGINE } },
    },
  },
}));
