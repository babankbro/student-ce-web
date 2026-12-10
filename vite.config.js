import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In `npm run dev`, serve the answer-sheet PDFs copied by `npm run sync` (exam-files/) at the same
// URL nginx uses in production (/data/exams/files/). They are not in public/, so a build never bundles them.
const examFiles = () => ({
  name: 'exam-files',
  configureServer(server) {
    const root = path.resolve(server.config.root, 'exam-files');
    server.middlewares.use('/data/exams/files', (req, res, next) => {
      const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
      res.setHeader('Content-Type', 'application/pdf');
      fs.createReadStream(file).pipe(res);
    });
  },
});

export default defineConfig({
  plugins: [react(), examFiles()],
});
