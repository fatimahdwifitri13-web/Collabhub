import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import agencyRoutes, { handleLeaveManagement } from './routes/agency.js';
import campaignRoutes from './routes/campaigns.js';
import collaborationRoutes from './routes/collaborations.js';
import payoutRoutes from './routes/payouts.js';
import notificationRoutes from './routes/notifications.js';
import uploadRoutes from './routes/upload.js';
import devRoutes from './routes/dev.js';
import { requireAuth, requireRole } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');
if (!fs.existsSync(path.join(uploadsDir, 'avatars'))) {
  fs.mkdirSync(path.join(uploadsDir, 'avatars'), { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 4000;

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'CollabHub API', timestamp: new Date().toISOString() });
});

app.use('/api/upload', uploadRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/agency', agencyRoutes);
app.post('/api/influencer/partnership/leave', requireAuth, requireRole('INFLUENCER'), handleLeaveManagement);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/collaborations', collaborationRoutes);
app.use('/api/payouts', payoutRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dev', devRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
});

app.listen(PORT, () => {
  console.log(`🚀 CollabHub API berjalan di http://localhost:${PORT}`);
});
