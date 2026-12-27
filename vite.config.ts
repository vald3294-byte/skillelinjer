import { defineConfig } from 'vite';
// På GitHub Pages ligger siden på https://<bruger>.github.io/<repo>/ – base-stien skal derfor være /<repo>/.
// GitHub Actions sætter GITHUB_REPOSITORY ("bruger/repo") selv. Lokalt bruges bare "/".
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.BASE_PATH ?? (repo ? (repo.endsWith('.github.io') ? '/' : `/${repo}/`) : '/');
export default defineConfig({ base, worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 3000 } });
