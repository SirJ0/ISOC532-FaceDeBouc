// Configuration Vite.
// - `npm run build`        : build classique dans dist/ (GitHub Pages, itch.io)
// - `npm run build:unique` : tout le jeu dans un seul fichier HTML (dist-unique/)
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const unique = mode === 'unique';
  return {
    // Chemins relatifs : le jeu fonctionne dans n'importe quel sous-dossier
    // (https://<compte>.github.io/<depot>/ ou page itch.io).
    base: './',
    plugins: unique ? [viteSingleFile()] : [],
    build: {
      outDir: unique ? 'dist-unique' : 'dist',
      chunkSizeWarningLimit: 2000,
      assetsInlineLimit: unique ? 100_000_000 : 4096,
    },
  };
});
