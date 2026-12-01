import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` produit un seul fichier HTML (pratique pour partager / publier).
// base relative : le build marche aussi bien à la racine d'un domaine que dans un sous-dossier.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: './',
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    build: {
      // three.js à lui seul dépasse la limite par défaut
      chunkSizeWarningLimit: 800,
      // les bibliothèques changent rarement : à part, elles restent en cache d'une mise à jour à l'autre
      rolldownOptions: single ? {} : {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three', test: /node_modules[\\/]three[\\/]/ },
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/ },
            ],
          },
        },
      },
    },
  }
})
