import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { defineConfig, Plugin } from 'vite';

function copyDataFoldersPlugin(): Plugin {
  const blockedFiles = new Set(['passcode.txt', 'secret.key', 'auth.txt']);
  return {
    name: 'copy-data-folders',
    closeBundle() {
      const folders = ['data', 'data1', 'data2'];
      folders.forEach((folder) => {
        const srcDir = path.resolve(__dirname, folder);
        const distDir = path.resolve(__dirname, 'dist', folder);
        if (fs.existsSync(srcDir)) {
          fs.mkdirSync(distDir, { recursive: true });
          fs.cpSync(srcDir, distDir, {
            recursive: true,
            filter: (srcPath) => !blockedFiles.has(path.basename(srcPath).toLowerCase()),
          });
        }
      });
      const leakedAttachmentDir = path.resolve(__dirname, 'dist', 'assets', 'aistudio');
      if (fs.existsSync(leakedAttachmentDir)) {
        fs.rmSync(leakedAttachmentDir, { recursive: true, force: true });
      }
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), copyDataFoldersPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
