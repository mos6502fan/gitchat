import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins:[react()],
  base:process.env.GITHUB_ACTIONS==='true'?'/gitchat/':'/',
  build:{rollupOptions:{input:{main:resolve(__dirname,'index.html'),app:resolve(__dirname,'app/index.html')}}}
});