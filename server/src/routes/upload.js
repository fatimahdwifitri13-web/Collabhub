import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AVATARS_DIR = path.resolve(__dirname, '../../uploads/avatars');

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function ensureAvatarsDir() {
  if (!fs.existsSync(AVATARS_DIR)) {
    fs.mkdirSync(AVATARS_DIR, { recursive: true });
  }
}

function detectImageTypeFromBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function readRawRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > maxBytes) {
        aborted = true;
        reject(Object.assign(new Error('Ukuran foto maksimal 2MB.'), { status: 400 }));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });

    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function parseMultipartFile(rawBuffer, contentType) {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) return null;
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerEndBuf = Buffer.from('\r\n\r\n');

  let pos = rawBuffer.indexOf(boundaryBuf);
  while (pos !== -1) {
    const partStart = pos + boundaryBuf.length;
    if (rawBuffer[partStart] === 0x2d && rawBuffer[partStart + 1] === 0x2d) break;

    const nextBoundary = rawBuffer.indexOf(boundaryBuf, partStart);
    if (nextBoundary === -1) break;

    let contentStart = partStart;
    if (rawBuffer[contentStart] === 0x0d && rawBuffer[contentStart + 1] === 0x0a) {
      contentStart += 2;
    }

    const headerEnd = rawBuffer.indexOf(headerEndBuf, contentStart);
    if (headerEnd !== -1 && headerEnd < nextBoundary) {
      const headersStr = rawBuffer.subarray(contentStart, headerEnd).toString('utf8');
      if (/filename="[^"]*"/i.test(headersStr)) {
        const mimeMatch = headersStr.match(/content-type:\s*([^\r\n;]+)/i);
        const declaredMime = mimeMatch ? mimeMatch[1].trim().toLowerCase() : '';
        let fileEnd = nextBoundary;
        if (rawBuffer[fileEnd - 2] === 0x0d && rawBuffer[fileEnd - 1] === 0x0a) {
          fileEnd -= 2;
        }
        return { buffer: rawBuffer.subarray(headerEnd + 4, fileEnd), declaredMime };
      }
    }

    pos = nextBoundary;
  }

  return null;
}

router.post('/avatar', async (req, res) => {
  try {
    ensureAvatarsDir();
    const contentType = String(req.headers['content-type'] || '').toLowerCase();

    let fileBuffer = null;
    let declaredMime = '';

    if (contentType.includes('multipart/form-data')) {
      const rawBody = await readRawRequestBody(req, MAX_AVATAR_BYTES + 128 * 1024);
      const parsed = parseMultipartFile(rawBody, String(req.headers['content-type'] || ''));
      if (!parsed || !parsed.buffer || parsed.buffer.length === 0) {
        return res.status(400).json({ error: 'File foto tidak ditemukan. Pilih file JPG, PNG, atau WEBP.' });
      }
      fileBuffer = parsed.buffer;
      declaredMime = parsed.declaredMime;
    } else if (contentType.includes('application/json') && req.body?.dataUrl) {
      const match = String(req.body.dataUrl).match(/^data:([^;]+);base64,(.+)$/i);
      if (!match) {
        return res.status(400).json({ error: 'Format foto harus JPG, PNG, atau WEBP.' });
      }
      declaredMime = match[1].toLowerCase();
      fileBuffer = Buffer.from(match[2], 'base64');
    } else {
      return res.status(400).json({ error: 'Kirim file foto menggunakan multipart/form-data.' });
    }

    if (fileBuffer.length > MAX_AVATAR_BYTES) {
      return res.status(400).json({ error: 'Ukuran foto maksimal 2MB.' });
    }

    const detected = detectImageTypeFromBuffer(fileBuffer);
    if (!detected || (declaredMime && !ALLOWED_MIME_TO_EXT[declaredMime])) {
      return res.status(400).json({ error: 'Format foto harus JPG, PNG, atau WEBP.' });
    }

    const filename = `avatar-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
    fs.writeFileSync(path.join(AVATARS_DIR, filename), fileBuffer);

    return res.status(201).json({
      avatarUrl: `/uploads/avatars/${filename}`,
      message: 'Foto profil berhasil diunggah.',
    });
  } catch (err) {
    if (err?.status === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Upload avatar error:', err);
    return res.status(500).json({ error: 'Gagal mengunggah foto profil. Silakan coba lagi.' });
  }
});

export default router;
