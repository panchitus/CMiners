import express from 'express';
import cors from 'cors';
import path from 'path';
import adminRoutes from './routes/admin';
import gameRoutes from './routes/game';
import simulationRoutes from './routes/simulation';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Public health check
app.get('/api/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api/game', gameRoutes);
app.use('/api/simulate', simulationRoutes);

// Serve built frontend (static export from Next.js)
const frontendPath = path.resolve(__dirname, '../../app/out');
app.use(express.static(frontendPath));

// SPA fallback: all non-API routes serve index.html
app.all('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 CosmicMiners backend running on http://localhost:${PORT}`);
  console.log(`📦 Admin API: http://localhost:${PORT}/api/admin`);
  console.log(`🎮 Game API: http://localhost:${PORT}/api/game`);
});
