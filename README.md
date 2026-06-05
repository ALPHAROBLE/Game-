# Arcane Table

A real-time virtual tabletop RPG system for 4 players (1 Dungeon Master + 3 Players).

## Tech Stack

- **Frontend**: React + Vite (port 5173)
- **Backend**: Node.js + Express + Socket.io (port 3001)
- **Database**: SQLite via better-sqlite3
- **Images**: Multer (stored in `server/uploads/`)

## Setup

```bash
# From the arcane-table directory:
npm install
cd client && npm install && cd ..

# Start both server and client:
npm run dev
```

Then open http://localhost:5173

## Roles

### Dungeon Master
1. Go to http://localhost:5173
2. Click **"I am the DM"** → **Create New Session**
3. Share the 6-character **Room Code** with your players
4. Use the dashboard to configure:
   - **Monster tab**: Set name, HP, AC, abilities, resistances, status effects, upload image
   - **Players tab**: Set stats, abilities, traits for each player slot (1-3)
   - **Scene & Combat tab**: Upload battle background, trigger monster attacks, adjust HP

### Players
1. Go to http://localhost:5173
2. Click **"I am a Player"**, select your slot (1, 2, or 3)
3. Enter the room code from the DM
4. Upload your character portrait
5. See the battle scene, monster stats, and use your ability cards

## Features

- Real-time sync via Socket.io (all state changes broadcast instantly)
- Scene images fill the entire player battlefield background
- Monster card with HP bar, resistances, status effects, and intent
- Player cards with HP/mana bars, armor class, and ability cards
- Combat log tracks all events (attacks, heals, ability uses)
- Shared chat between DM and all players
- Victory screen when monster HP reaches 0
- "Fallen" state for knocked-out players
- Session persists in SQLite — refreshing doesn't lose state

## File Structure

```
arcane-table/
├── server/
│   ├── index.js          Express + Socket.io server
│   ├── db.js             SQLite setup and queries
│   ├── arcane-table.db   Created automatically on first run
│   ├── routes/
│   │   ├── sessions.js   Create/join session
│   │   ├── upload.js     Multer image uploads
│   │   └── game.js       Get/update game state
│   └── uploads/          Stored images (auto-created)
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── views/
│   │   │   ├── LandingPage.jsx
│   │   │   ├── DMDashboard.jsx
│   │   │   └── PlayerView.jsx
│   │   ├── components/
│   │   │   ├── CharacterCard.jsx
│   │   │   ├── MonsterCard.jsx
│   │   │   ├── AbilityCard.jsx
│   │   │   ├── CombatLog.jsx
│   │   │   ├── HPBar.jsx
│   │   │   └── SceneBackground.jsx
│   │   └── socket.js
│   └── index.html
└── package.json
```

## Image Uploads

- Accepts: JPG, PNG, WebP
- Max size: 5MB
- Stored in `server/uploads/`
- Served as static files at `/uploads/<filename>`

## Socket Events

| Event | Direction | Description |
|---|---|---|
| `dm:updateScene` | DM → All | New background image |
| `dm:updateMonster` | DM → All | Monster state changed |
| `dm:updatePlayer` | DM → All | Player stat changed |
| `dm:triggerAttack` | DM → All | Monster attacks a player |
| `dm:adjustHP` | DM → Server | DM heals or damages |
| `player:useAbility` | Player → All | Player uses ability card |
| `player:uploadPortrait` | Player → All | New portrait uploaded |
| `chat:message` | Any → All | Chat broadcast |
| `log:update` | Server → All | Combat log refreshed |
