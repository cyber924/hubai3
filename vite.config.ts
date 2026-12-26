import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {name:'downshop-og-cover',closeBundle(){const source=path.resolve(__dirname,'src/assets/images/product_minimal_leather_1790918654979.jpg');const dest=path.resolve(__dirname,'dist/downshop-cover.jpg');if(fs.existsSync(source)&&fs.existsSync(path.dirname(dest)))fs.copyFileSync(source,dest);}}],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

