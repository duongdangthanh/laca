import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { atlasApiPlugin } from './server/vite-api';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), atlasApiPlugin({ MONGODB_URI: env.MONGODB_URI, MONGODB_DB: env.MONGODB_DB })],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  };
});
