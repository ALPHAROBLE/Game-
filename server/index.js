const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const {
  getSessionById,
  getMonster,
  getPlayers,
  getPlayer,
  getLog,
  updateMonsterHP,
  updatePlayerHP,
  updatePlayerMana,
  setPlayerConnected,
  addLogEntry,
} = require('./db');

const IS_PROD = process.env.NODE_ENV === 'production';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: IS_PROD ? '*' : CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: !IS_PROD,
  },
});

app.use(cors({
  origin: IS_PROD ? '*' : CLIENT_ORIGIN,
  credentials: !IS_PROD,
}));
app.use(express.json({ limit: '10mb' }));

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, 'uploads');
app.use('/uploads', express.static(UPLOADS_DIR));

// Health check para Railway
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Routes
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/game', require('./routes/game'));

// En producción, sirve el cliente compilado
if (IS_PROD) {
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(clientDist));
  // SPA fallback — todas las rutas no-API devuelven index.html
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Track room membership: roomCode -> Set of socket ids
const roomSockets = {};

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

io.on('connection', (socket) => {
  let currentSession = null;
  let currentSlot = null;
  let currentRole = null;

  // Join a session room
  socket.on('join:session', ({ sessionId, role, slot }) => {
    const session = getSessionById.get(sessionId);
    if (!session) {
      socket.emit('error', { message: 'Session not found' });
      return;
    }

    currentSession = session;
    currentSlot = slot;
    currentRole = role;

    socket.join(sessionId);

    if (role === 'player' && slot) {
      setPlayerConnected.run(1, sessionId, slot);
      io.to(sessionId).emit('player:connected', { slot, connected: true });
    }

    // Send full state to the joining client
    const monster = parseMonster(getMonster.get(sessionId));
    const players = getPlayers.all(sessionId).map(parsePlayer);
    const log = getLog.all(sessionId).reverse();
    socket.emit('state:full', { session, monster, players, log });
  });

  // DM updates scene image
  socket.on('dm:updateScene', ({ sessionId, sceneImage }) => {
    io.to(sessionId).emit('dm:updateScene', { sceneImage });
  });

  // DM updates monster
  socket.on('dm:updateMonster', ({ sessionId, monster }) => {
    io.to(sessionId).emit('dm:updateMonster', { monster });
  });

  // DM updates a specific player
  socket.on('dm:updatePlayer', ({ sessionId, player }) => {
    io.to(sessionId).emit('dm:updatePlayer', { player });
  });

  // DM triggers an attack on a player
  socket.on('dm:triggerAttack', ({ sessionId, targetSlot, abilityName, damage, monsterName }) => {
    const player = getPlayer.get(sessionId, targetSlot);
    if (!player) return;

    const newHp = Math.max(0, player.hp - damage);
    updatePlayerHP.run(newHp, sessionId, targetSlot);

    addLogEntry.run(
      sessionId,
      monsterName || 'Monster',
      `attacked with ${abilityName}`,
      player.name,
      damage,
      'attack'
    );

    const updatedPlayer = parsePlayer(getPlayer.get(sessionId, targetSlot));
    const log = getLog.all(sessionId).reverse();

    io.to(sessionId).emit('dm:triggerAttack', {
      targetSlot,
      damage,
      abilityName,
      monsterName,
      playerHp: newHp,
    });
    io.to(sessionId).emit('dm:updatePlayer', { player: updatedPlayer });
    io.to(sessionId).emit('log:update', { log });
  });

  // DM deals damage or heals
  socket.on('dm:adjustHP', ({ sessionId, target, slot, amount, isHeal }) => {
    if (target === 'monster') {
      const monster = getMonster.get(sessionId);
      if (!monster) return;
      const newHp = isHeal
        ? Math.min(monster.max_hp, monster.hp + amount)
        : Math.max(0, monster.hp - amount);
      updateMonsterHP.run(newHp, sessionId);
      const updated = parseMonster(getMonster.get(sessionId));
      addLogEntry.run(sessionId, 'DM', isHeal ? 'healed' : 'damaged', monster.name, amount, isHeal ? 'heal' : 'damage');
      const log = getLog.all(sessionId).reverse();
      io.to(sessionId).emit('dm:updateMonster', { monster: updated });
      io.to(sessionId).emit('log:update', { log });
    } else {
      const player = getPlayer.get(sessionId, slot);
      if (!player) return;
      const newHp = isHeal
        ? Math.min(player.max_hp, player.hp + amount)
        : Math.max(0, player.hp - amount);
      updatePlayerHP.run(newHp, sessionId, slot);
      const updated = parsePlayer(getPlayer.get(sessionId, slot));
      addLogEntry.run(sessionId, 'DM', isHeal ? 'healed' : 'damaged', player.name, amount, isHeal ? 'heal' : 'damage');
      const log = getLog.all(sessionId).reverse();
      io.to(sessionId).emit('dm:updatePlayer', { player: updated });
      io.to(sessionId).emit('log:update', { log });
    }
  });

  // Player uses an ability
  socket.on('player:useAbility', ({ sessionId, slot, ability }) => {
    const player = getPlayer.get(sessionId, slot);
    if (!player) return;

    const manaCost = ability.mana_cost || 0;
    const newMana = Math.max(0, player.mana - manaCost);
    updatePlayerMana.run(newMana, sessionId, slot);

    addLogEntry.run(
      sessionId,
      player.name,
      `used ability: ${ability.name}`,
      null,
      ability.damage || 0,
      'ability'
    );

    const updated = parsePlayer(getPlayer.get(sessionId, slot));
    const log = getLog.all(sessionId).reverse();
    io.to(sessionId).emit('dm:updatePlayer', { player: updated });
    io.to(sessionId).emit('player:useAbility', { slot, ability, playerName: player.name });
    io.to(sessionId).emit('log:update', { log });
  });

  // Player uploads portrait
  socket.on('player:uploadPortrait', ({ sessionId, slot, portraitUrl }) => {
    io.to(sessionId).emit('player:uploadPortrait', { slot, portraitUrl });
  });

  // Chat message
  socket.on('chat:message', ({ sessionId, sender, message, role }) => {
    const entry = { sender, message, role, timestamp: new Date().toISOString() };
    io.to(sessionId).emit('chat:message', entry);
  });

  // Disconnect
  socket.on('disconnect', () => {
    if (currentSession && currentRole === 'player' && currentSlot) {
      setPlayerConnected.run(0, currentSession.id, currentSlot);
      io.to(currentSession.id).emit('player:connected', {
        slot: currentSlot,
        connected: false,
      });
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Arcane Table server running on http://localhost:${PORT}`);
});
