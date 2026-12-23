import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export default defineConfig({
  plugins: [react(), { name:'diary-precache', apply:'build', generateBundle(_options,bundle) {
    const files=Object.keys(bundle).filter(f=>!f.endsWith('.map')).map(f=>'/'+f);
    this.emitFile({type:'asset',fileName:'precache.json',source:JSON.stringify(files)});
    const version=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,12);
    const worker=readFileSync(new URL('./public/sw.js',import.meta.url),'utf8').replace(/PREFIX\+'v\d+'/, `PREFIX+'${version}'`);
    this.emitFile({type:'asset',fileName:'sw.js',source:worker});
  }}],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: { exclude: ['lucide-react'] },
});
