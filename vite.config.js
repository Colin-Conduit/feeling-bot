import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const define = { __FEELING_BOT_VERSION__: JSON.stringify(version) };

// `vite build` makes the static demo in dist/ (deploy it anywhere).
// `vite build --mode lib` adds the ES module library in dist/lib/.
export default defineConfig(({ mode }) =>
  mode === 'lib'
    ? {
        define,
        build: {
          outDir: 'dist/lib',
          emptyOutDir: true,
          lib: { entry: 'src/index.js', formats: ['es'], fileName: () => 'feeling-bot.js' },
          rollupOptions: {
            external: ['three'],
            output: {
              banner: `/*! feeling-bot ${version} | MIT | https://github.com/Colin-Conduit/feeling-bot\n * Includes the Bagel Fat One font, SIL Open Font License 1.1 (see src/fonts/OFL.txt). */`,
            },
          },
        },
      }
    : {
        define,
        base: './',
        server: { port: 5178 },
        build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
      },
);
