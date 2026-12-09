import express from 'express';
import { seedDatabase } from '../../prisma/seed.js';

const router = express.Router();

// Protected Reset Demo Endpoint (triggered from Login screen)
router.post('/reset-demo', async (req, res) => {
  try {
    const confirm = req.body?.confirm;
    if (confirm !== 'RESET_COLLABHUB_DEMO') {
      return res.status(400).json({ error: 'Konfirmasi reset tidak valid.' });
    }
    await seedDatabase();
    res.json({ message: 'Data demo CollabHub berhasil direset ke kondisi awal!' });
  } catch (err) {
    console.error('Reset demo error:', err);
    res.status(500).json({ error: 'Gagal mereset data demo.' });
  }
});

export default router;
