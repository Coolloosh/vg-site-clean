import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local verification builds can skip copying public/ (several GB of media) into the output:
//   VG_NO_PUBLIC=1 npx vite build --outDir /some/scratch/dir --emptyOutDir
// Production (Vercel) never sets VG_NO_PUBLIC, so public/ is copied as normal.
const copyPublicDir = process.env.VG_NO_PUBLIC !== '1';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    copyPublicDir,
    // Same browsers as Vite's default "modules" target, stated explicitly.
    target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    rollupOptions: {
      output: {
        // React + router change rarely; a separate chunk stays cached across site deploys.
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
