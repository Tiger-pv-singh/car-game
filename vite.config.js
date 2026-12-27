import { defineConfig } from 'vite';

/**
 * Strips the GitHub-Pages raw-root redirect marker from built dist/index.html
 * so dist/ works identically at /car-game/dist/, /car-game/ (Actions), and Cloudflare Pages.
 */
function stripGhPagesRedirect() {
  return {
    name: 'strip-gh-pages-redirect',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(/<!-- GH_REDIRECT_START -->[\s\S]*?<!-- GH_REDIRECT_END -->\s*/g, '');
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [stripGhPagesRedirect()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    emptyOutDir: true
  },
  server: {
    port: 5173,
    open: false
  }
});
