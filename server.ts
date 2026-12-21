import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleSiegeAssessment } from './server/siegeAssessment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Calibrated Siege Commander Assessment powered by Gemini Decision 1 (ai.decisions.create)
  app.post('/api/siege-assessment', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await handleSiegeAssessment(req.body, clientIp);
    if (result.headers) {
      for (const [headerName, headerValue] of Object.entries(result.headers)) {
        res.setHeader(headerName, headerValue);
      }
    }
    return res.status(result.status).json(result.body);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Castle Destroyer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
