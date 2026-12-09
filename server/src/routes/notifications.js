import express from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

function enrichNotification(n) {
  const route = n.targetRoute || '/';
  const inviteMatch = route.match(/\/campaigns\/invite\/([^?&]+)/);
  const reqTalentMatch = route.match(/[?&]requestTalentId=(\d+)/);
  const campIdMatch = route.match(/\/(?:agency\/)?campaigns\/(\d+)/);

  return {
    ...n,
    link: route,
    actionUrl: route,
    meta: {
      inviteToken: inviteMatch ? inviteMatch[1] : null,
      requestTalentId: reqTalentMatch ? Number(reqTalentMatch[1]) : null,
      campaignId: campIdMatch ? Number(campIdMatch[1]) : null,
      isPrivateInviteLink: Boolean(inviteMatch),
    },
  };
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const rawNotifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    const notifications = rawNotifications.map(enrichNotification);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat notifikasi.' });
  }
});

router.put('/read-all', requireAuth, async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ message: 'Semua notifikasi ditandai sudah dibaca.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui notifikasi.' });
  }
});

router.put('/:id/read', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const notif = await prisma.notification.findFirst({ where: { id, userId: req.user.id } });
    if (!notif) return res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    res.json({ notification: updated });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui status notifikasi.' });
  }
});

export default router;
