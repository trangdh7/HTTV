import express from 'express';
import multer from 'multer';
import { open, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve, join } from 'node:path';
import { admin, authentication } from './auth';
import { ApiError, Query } from './database';

function extension(head: Buffer) {
  if (head.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return '.png';
  if (head.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return '.jpg';
  if (head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  if (head.toString('ascii', 4, 8) === 'ftyp' && /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(head.toString('ascii', 8, 12))) return '.mp4';
}

export function uploads(db: Query) {
  const router = express.Router();
  const root = resolve(__dirname, '../uploads');
  const upload = multer({ dest: join(root, '.tmp'), limits: { files: 1, fields: 0, fileSize: 200 * 1024 ** 2 } });
  router.post('/uploads', authentication(db), admin, upload.single('file'), async (req, res) => {
    if (!req.file) throw new ApiError(400, 'Thiếu file');
    const path = req.file.path;
    try {
      const handle = await open(path, 'r');
      const head = Buffer.alloc(12);
      try { await handle.read(head, 0, head.length, 0); } finally { await handle.close(); }
      const ext = extension(head);
      if (!ext) throw new ApiError(415, 'Chỉ hỗ trợ PNG, JPEG, WebP, MP4');
      const filename = randomUUID() + ext;
      await rename(path, join(root, filename));
      res.status(201).json({ url: '/api/uploads/' + filename });
    } finally {
      await unlink(path).catch(() => {});
    }
  });
  router.use('/uploads', express.static(root, {
    index: false, dotfiles: 'deny',
    setHeaders: res => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  }));
  return router;
}
