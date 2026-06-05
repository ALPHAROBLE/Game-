const express = require('express');
const router = express.Router();
const {
  getMonster,
  getPlayers,
  getPlayer,
  updateMonster,
  updatePlayer,
  updateMonsterHP,
  updatePlayerHP,
  updatePlayerMana,
  getLog,
  addLogEntry,
} = require('../db');

function parseMonster(m) {
  if (!m) return null;
  return {
    ...m,
    abilities: JSON.parse(m.abilities || '[]'),
    resistances: JSON.parse(m.resistances || '{}'),
    status_effects: JSON.parse(m.status_effects || '{}'),
  };
}

function parsePlayer(p) {
  if (!p) return null;
  return {
    ...p,
    abilities: JSON.parse(p.abilities || '[]'),
    traits: JSON.parse(p.traits || '[]'),
  };
}

// GET /api/game/:sessionId/state
router.get('/:sessionId/state', (req, res) => {
  const { sessionId } = req.params;
  const monster = parseMonster(getMonster.get(sessionId));
  const players = getPlayers.all(sessionId).map(parsePlayer);
  const log = getLog.all(sessionId).reverse();
  res.json({ monster, players, log });
});

// PUT /api/game/:sessionId/monster
router.put('/:sessionId/monster', (req, res) => {
  const { sessionId } = req.params;
  const {
    name, hp, max_hp, ac, damage_per_hit,
    image, abilities, resistances, status_effects, intent
  } = req.body;

  updateMonster.run(
    name, hp, max_hp, ac, damage_per_hit,
    image || null,
    JSON.stringify(abilities || []),
    JSON.stringify(resistances || { fire: 0, ice: 0, lightning: 0, poison: 0, physical: 0 }),
    JSON.stringify(status_effects || { poisoned: false, frozen: false, burning: false, stunned: false }),
    intent || '',
    sessionId
  );

  const monster = parseMonster(getMonster.get(sessionId));
  res.json(monster);
});

// PUT /api/game/:sessionId/player/:slot
router.put('/:sessionId/player/:slot', (req, res) => {
  const { sessionId, slot } = req.params;
  const {
    name, hp, max_hp, mana, max_mana,
    ac, attack_bonus, portrait_image, abilities, traits
  } = req.body;

  updatePlayer.run(
    name, hp, max_hp, mana, max_mana,
    ac, attack_bonus,
    portrait_image || null,
    JSON.stringify(abilities || []),
    JSON.stringify(traits || []),
    sessionId,
    parseInt(slot)
  );

  const player = parsePlayer(getPlayer.get(sessionId, parseInt(slot)));
  res.json(player);
});

// POST /api/game/:sessionId/damage
router.post('/:sessionId/damage', (req, res) => {
  const { sessionId } = req.params;
  const { target, slot, amount, type } = req.body;

  if (target === 'monster') {
    const monster = getMonster.get(sessionId);
    if (!monster) return res.status(404).json({ error: 'Monster not found' });
    const newHp = Math.max(0, monster.hp - amount);
    updateMonsterHP.run(newHp, sessionId);
    addLogEntry.run(sessionId, 'DM', `dealt ${amount} damage to`, monster.name, amount, 'damage');
    res.json({ hp: newHp });
  } else {
    const player = getPlayer.get(sessionId, parseInt(slot));
    if (!player) return res.status(404).json({ error: 'Player not found' });
    const newHp = Math.max(0, player.hp - amount);
    updatePlayerHP.run(newHp, sessionId, parseInt(slot));
    addLogEntry.run(sessionId, 'DM', `dealt ${amount} damage to`, player.name, amount, 'damage');
    res.json({ hp: newHp });
  }
});

// POST /api/game/:sessionId/heal
router.post('/:sessionId/heal', (req, res) => {
  const { sessionId } = req.params;
  const { target, slot, amount } = req.body;

  if (target === 'monster') {
    const monster = getMonster.get(sessionId);
    if (!monster) return res.status(404).json({ error: 'Monster not found' });
    const newHp = Math.min(monster.max_hp, monster.hp + amount);
    updateMonsterHP.run(newHp, sessionId);
    addLogEntry.run(sessionId, 'DM', `healed`, monster.name, amount, 'heal');
    res.json({ hp: newHp });
  } else {
    const player = getPlayer.get(sessionId, parseInt(slot));
    if (!player) return res.status(404).json({ error: 'Player not found' });
    const newHp = Math.min(player.max_hp, player.hp + amount);
    updatePlayerHP.run(newHp, sessionId, parseInt(slot));
    addLogEntry.run(sessionId, 'DM', `healed`, player.name, amount, 'heal');
    res.json({ hp: newHp });
  }
});

// GET /api/game/:sessionId/log
router.get('/:sessionId/log', (req, res) => {
  const log = getLog.all(req.params.sessionId).reverse();
  res.json(log);
});

// POST /api/game/:sessionId/log
router.post('/:sessionId/log', (req, res) => {
  const { actor, action, target, value, type } = req.body;
  addLogEntry.run(req.params.sessionId, actor, action, target || null, value || null, type || 'info');
  res.json({ ok: true });
});

module.exports = router;
