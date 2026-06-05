const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'arcane-table.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    scene_image TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS monsters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    name TEXT DEFAULT 'Unknown Monster',
    hp INTEGER DEFAULT 100,
    max_hp INTEGER DEFAULT 100,
    ac INTEGER DEFAULT 10,
    damage_per_hit INTEGER DEFAULT 10,
    image TEXT,
    abilities TEXT DEFAULT '[]',
    resistances TEXT DEFAULT '{"fire":0,"ice":0,"lightning":0,"poison":0,"physical":0}',
    status_effects TEXT DEFAULT '{"poisoned":false,"frozen":false,"burning":false,"stunned":false}',
    intent TEXT DEFAULT '',
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    slot INTEGER NOT NULL,
    name TEXT DEFAULT 'Player',
    hp INTEGER DEFAULT 100,
    max_hp INTEGER DEFAULT 100,
    mana INTEGER DEFAULT 100,
    max_mana INTEGER DEFAULT 100,
    ac INTEGER DEFAULT 10,
    attack_bonus INTEGER DEFAULT 0,
    portrait_image TEXT,
    abilities TEXT DEFAULT '[]',
    traits TEXT DEFAULT '[]',
    is_connected INTEGER DEFAULT 0,
    FOREIGN KEY (session_id) REFERENCES sessions(id),
    UNIQUE(session_id, slot)
  );

  CREATE TABLE IF NOT EXISTS combat_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT,
    value INTEGER,
    type TEXT DEFAULT 'info',
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );
`);

// Session queries
const createSession = db.prepare(`
  INSERT INTO sessions (id, code) VALUES (?, ?)
`);

const getSessionByCode = db.prepare(`
  SELECT * FROM sessions WHERE code = ?
`);

const getSessionById = db.prepare(`
  SELECT * FROM sessions WHERE id = ?
`);

const updateSceneImage = db.prepare(`
  UPDATE sessions SET scene_image = ? WHERE id = ?
`);

// Monster queries
const upsertMonster = db.prepare(`
  INSERT INTO monsters (session_id, name, hp, max_hp, ac, damage_per_hit, image, abilities, resistances, status_effects, intent)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT DO NOTHING
`);

const getMonster = db.prepare(`
  SELECT * FROM monsters WHERE session_id = ?
`);

const updateMonster = db.prepare(`
  UPDATE monsters SET
    name = ?, hp = ?, max_hp = ?, ac = ?, damage_per_hit = ?,
    image = ?, abilities = ?, resistances = ?, status_effects = ?, intent = ?
  WHERE session_id = ?
`);

const updateMonsterHP = db.prepare(`
  UPDATE monsters SET hp = ? WHERE session_id = ?
`);

// Player queries
const upsertPlayer = db.prepare(`
  INSERT INTO players (session_id, slot, name) VALUES (?, ?, ?)
  ON CONFLICT(session_id, slot) DO NOTHING
`);

const getPlayer = db.prepare(`
  SELECT * FROM players WHERE session_id = ? AND slot = ?
`);

const getPlayers = db.prepare(`
  SELECT * FROM players WHERE session_id = ? ORDER BY slot
`);

const updatePlayer = db.prepare(`
  UPDATE players SET
    name = ?, hp = ?, max_hp = ?, mana = ?, max_mana = ?,
    ac = ?, attack_bonus = ?, portrait_image = ?, abilities = ?, traits = ?
  WHERE session_id = ? AND slot = ?
`);

const updatePlayerPortrait = db.prepare(`
  UPDATE players SET portrait_image = ? WHERE session_id = ? AND slot = ?
`);

const updatePlayerHP = db.prepare(`
  UPDATE players SET hp = ? WHERE session_id = ? AND slot = ?
`);

const updatePlayerMana = db.prepare(`
  UPDATE players SET mana = ? WHERE session_id = ? AND slot = ?
`);

const setPlayerConnected = db.prepare(`
  UPDATE players SET is_connected = ? WHERE session_id = ? AND slot = ?
`);

// Combat log queries
const addLogEntry = db.prepare(`
  INSERT INTO combat_log (session_id, actor, action, target, value, type)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const getLog = db.prepare(`
  SELECT * FROM combat_log WHERE session_id = ? ORDER BY timestamp DESC LIMIT 100
`);

module.exports = {
  db,
  createSession,
  getSessionByCode,
  getSessionById,
  updateSceneImage,
  upsertMonster,
  getMonster,
  updateMonster,
  updateMonsterHP,
  upsertPlayer,
  getPlayer,
  getPlayers,
  updatePlayer,
  updatePlayerPortrait,
  updatePlayerHP,
  updatePlayerMana,
  setPlayerConnected,
  addLogEntry,
  getLog,
};
