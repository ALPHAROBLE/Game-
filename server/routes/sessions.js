const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const {
  createSession,
  getSessionByCode,
  upsertMonster,
  upsertPlayer,
  getMonster,
  getPlayers,
  getSessionById,
} = require('../db');

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function buildFullState(session) {
  const monster = getMonster.get(session.id);
  const players = getPlayers.all(session.id);

  if (monster) {
    monster.abilities = JSON.parse(monster.abilities || '[]');
    monster.resistances = JSON.parse(monster.resistances || '{}');
    monster.status_effects = JSON.parse(monster.status_effects || '{}');
  }

  players.forEach(p => {
    p.abilities = JSON.parse(p.abilities || '[]');
    p.traits = JSON.parse(p.traits || '[]');
  });

  return { session, monster, players };
}

// POST /api/sessions/create
router.post('/create', (req, res) => {
  const id = uuidv4();
  let code;
  let attempts = 0;
  do {
    code = generateCode();
    attempts++;
    if (attempts > 100) return res.status(500).json({ error: 'Could not generate unique code' });
  } while (getSessionByCode.get(code));

  createSession.run(id, code);

  upsertMonster.run(
    id, 'Unknown Monster', 100, 100, 10, 10, null,
    '[]',
    JSON.stringify({ fire: 0, ice: 0, lightning: 0, poison: 0, physical: 0 }),
    JSON.stringify({ poisoned: false, frozen: false, burning: false, stunned: false }),
    ''
  );

  const defaultNames = ['Warrior', 'Mage', 'Ranger'];
  for (let slot = 1; slot <= 3; slot++) {
    upsertPlayer.run(id, slot, defaultNames[slot - 1]);
  }

  const session = getSessionById.get(id);
  res.json(buildFullState(session));
});

// POST /api/sessions/join
router.post('/join', (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'Room code required' });

  const session = getSessionByCode.get(code.toUpperCase().trim());
  if (!session) return res.status(404).json({ error: 'Session not found' });

  res.json(buildFullState(session));
});

// GET /api/sessions/:id
router.get('/:id', (req, res) => {
  const session = getSessionById.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(buildFullState(session));
});

module.exports = router;
