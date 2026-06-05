const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { updateSceneImage, updatePlayerPortrait, updateMonster, getMonster } = require('../db');

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Only jpg, png, webp allowed'));
  },
});

// POST /api/upload/scene/:sessionId
router.post('/scene/:sessionId', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const url = `/uploads/${req.file.filename}`;
  updateSceneImage.run(url, req.params.sessionId);
  res.json({ url });
});

// POST /api/upload/portrait/:sessionId/:slot
router.post('/portrait/:sessionId/:slot', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const url = `/uploads/${req.file.filename}`;
  updatePlayerPortrait.run(url, req.params.sessionId, parseInt(req.params.slot));
  res.json({ url });
});

// POST /api/upload/monster/:sessionId
router.post('/monster/:sessionId', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const url = `/uploads/${req.file.filename}`;
  const monster = getMonster.get(req.params.sessionId);
  if (monster) {
    updateMonster.run(
      monster.name, monster.hp, monster.max_hp, monster.ac, monster.damage_per_hit,
      url, monster.abilities, monster.resistances, monster.status_effects, monster.intent,
      req.params.sessionId
    );
  }
  res.json({ url });
});

router.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

module.exports = router;
