import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import socket from '../socket.js';
import CombatLog from '../components/CombatLog.jsx';
import HPBar from '../components/HPBar.jsx';
import AbilityCard from '../components/AbilityCard.jsx';

const STATUS_LIST = ['poisoned', 'frozen', 'burning', 'stunned'];
const DMG_TYPES = ['fire', 'ice', 'lightning', 'poison', 'physical'];

const DEFAULT_MONSTER = {
  name: 'Unknown Monster', hp: 100, max_hp: 100, ac: 10, damage_per_hit: 10,
  image: null, abilities: [], intent: '',
  resistances: { fire: 0, ice: 0, lightning: 0, poison: 0, physical: 0 },
  status_effects: { poisoned: false, frozen: false, burning: false, stunned: false },
};

const DEFAULT_PLAYER = {
  name: 'Player', hp: 100, max_hp: 100, mana: 100, max_mana: 100,
  ac: 10, attack_bonus: 0, portrait_image: null, abilities: [], traits: [],
};

function useSession() {
  const navigate = useNavigate();
  const sessionId = sessionStorage.getItem('sessionId');
  const sessionCode = sessionStorage.getItem('sessionCode');
  if (!sessionId) { navigate('/'); return {}; }
  return { sessionId, sessionCode };
}

export default function DMDashboard() {
  const navigate = useNavigate();
  const { sessionId, sessionCode } = useSession();
  const [activeTab, setActiveTab] = useState('monster'); // 'monster' | 'players' | 'scene'
  const [activePlayerSlot, setActivePlayerSlot] = useState(1);

  const [monster, setMonster] = useState(DEFAULT_MONSTER);
  const [players, setPlayers] = useState([null, null, null]);
  const [log, setLog] = useState([]);
  const [scene, setScene] = useState(null);
  const [connected, setConnected] = useState(false);

  const [dmgAmount, setDmgAmount] = useState(10);
  const [attackTarget, setAttackTarget] = useState(1);
  const [attackAbilityIdx, setAttackAbilityIdx] = useState(0);

  const [chat, setChat] = useState([]);
  const [chatMsg, setChatMsg] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploadingScene, setUploadingScene] = useState(false);
  const [uploadingMonster, setUploadingMonster] = useState(false);
  const [uploadingPortrait, setUploadingPortrait] = useState({});

  const [victoryVisible, setVictoryVisible] = useState(false);

  const sceneInputRef = useRef();
  const monsterImgRef = useRef();
  const portraitRefs = useRef({});

  // Socket setup
  useEffect(() => {
    if (!sessionId) return;
    socket.connect();
    socket.emit('join:session', { sessionId, role: 'dm' });

    socket.on('state:full', ({ session, monster: m, players: ps, log: l }) => {
      if (m) setMonster(m);
      if (ps) setPlayers([null, ...ps]); // index 1-3
      if (l) setLog(l);
      if (session?.scene_image) setScene(session.scene_image);
      setConnected(true);
    });

    socket.on('dm:updateMonster', ({ monster: m }) => setMonster(m));
    socket.on('dm:updatePlayer', ({ player: p }) => {
      setPlayers(prev => {
        const next = [...prev];
        next[p.slot] = p;
        return next;
      });
    });
    socket.on('log:update', ({ log: l }) => setLog(l));
    socket.on('chat:message', msg => setChat(c => [...c, msg]));

    return () => {
      socket.off('state:full');
      socket.off('dm:updateMonster');
      socket.off('dm:updatePlayer');
      socket.off('log:update');
      socket.off('chat:message');
      socket.disconnect();
    };
  }, [sessionId]);

  // Check for victory
  useEffect(() => {
    if (monster && monster.hp === 0 && monster.max_hp > 0) {
      setVictoryVisible(true);
    }
  }, [monster?.hp]);

  function emitAndSaveMonster(updated) {
    setMonster(updated);
    socket.emit('dm:updateMonster', { sessionId, monster: updated });
  }

  function emitAndSavePlayer(slot, updated) {
    setPlayers(prev => { const n = [...prev]; n[slot] = updated; return n; });
    socket.emit('dm:updatePlayer', { sessionId, player: updated });
  }

  async function saveMonster() {
    setSaving(true);
    try {
      await fetch(`/api/game/${sessionId}/monster`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(monster),
      });
      socket.emit('dm:updateMonster', { sessionId, monster });
    } finally { setSaving(false); }
  }

  async function savePlayer(slot) {
    const p = players[slot];
    if (!p) return;
    setSaving(true);
    try {
      await fetch(`/api/game/${sessionId}/player/${slot}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      });
      socket.emit('dm:updatePlayer', { sessionId, player: { ...p, slot } });
    } finally { setSaving(false); }
  }

  async function uploadScene(file) {
    setUploadingScene(true);
    const fd = new FormData(); fd.append('image', file);
    try {
      const res = await fetch(`/api/upload/scene/${sessionId}`, { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) {
        setScene(data.url);
        socket.emit('dm:updateScene', { sessionId, sceneImage: data.url });
      }
    } finally { setUploadingScene(false); }
  }

  async function uploadMonsterImage(file) {
    setUploadingMonster(true);
    const fd = new FormData(); fd.append('image', file);
    try {
      const res = await fetch(`/api/upload/monster/${sessionId}`, { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) {
        const updated = { ...monster, image: data.url };
        emitAndSaveMonster(updated);
      }
    } finally { setUploadingMonster(false); }
  }

  async function uploadPlayerPortrait(slot, file) {
    setUploadingPortrait(p => ({ ...p, [slot]: true }));
    const fd = new FormData(); fd.append('image', file);
    try {
      const res = await fetch(`/api/upload/portrait/${sessionId}/${slot}`, { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) {
        const updated = { ...players[slot], portrait_image: data.url };
        emitAndSavePlayer(slot, updated);
        socket.emit('player:uploadPortrait', { sessionId, slot, portraitUrl: data.url });
      }
    } finally { setUploadingPortrait(p => ({ ...p, [slot]: false })); }
  }

  function triggerAttack() {
    const ab = monster.abilities[attackAbilityIdx];
    if (!ab) return;
    socket.emit('dm:triggerAttack', {
      sessionId,
      targetSlot: attackTarget,
      abilityName: ab.name,
      damage: ab.damage || monster.damage_per_hit,
      monsterName: monster.name,
    });
  }

  function adjustHP(target, slot, amount, isHeal) {
    socket.emit('dm:adjustHP', { sessionId, target, slot, amount, isHeal });
  }

  function sendChat() {
    if (!chatMsg.trim()) return;
    socket.emit('chat:message', { sessionId, sender: 'DM', message: chatMsg, role: 'dm' });
    setChatMsg('');
  }

  if (!sessionId) return null;

  const p = players[activePlayerSlot] || { ...DEFAULT_PLAYER, slot: activePlayerSlot };

  return (
    <div style={{
      display: 'flex', height: '100vh', background: '#0a0812', overflow: 'hidden',
    }}>
      {victoryVisible && (
        <VictoryOverlay monsterName={monster.name} onClose={() => setVictoryVisible(false)} />
      )}

      {/* Left sidebar - combat log + chat */}
      <div style={{
        width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column',
        borderRight: '1px solid #3a2050', background: '#0d0620',
      }}>
        {/* Room code */}
        <div style={{
          padding: '12px 16px', borderBottom: '1px solid #3a2050',
          background: '#16092a',
        }}>
          <div style={{ fontSize: 9, color: '#8a7a9a', fontFamily: 'Cinzel, serif', letterSpacing: '0.15em' }}>
            ROOM CODE
          </div>
          <div style={{
            fontSize: 28, fontFamily: 'Cinzel, serif', color: '#e8cc80',
            letterSpacing: '0.3em', textShadow: '0 0 15px #c9a84c55',
          }}>
            {sessionCode}
          </div>
          <div style={{ fontSize: 10, color: connected ? '#27ae60' : '#e74c3c' }}>
            {connected ? '● Connected' : '○ Connecting...'}
          </div>
        </div>

        {/* Combat log */}
        <div style={{ flex: 1, overflow: 'hidden', padding: 8 }}>
          <CombatLog log={log} title="⚔ COMBAT LOG" />
        </div>

        {/* Chat */}
        <div style={{ borderTop: '1px solid #3a2050', padding: 8 }}>
          <div style={{ maxHeight: 100, overflowY: 'auto', marginBottom: 6 }}>
            {chat.map((m, i) => (
              <div key={i} style={{ fontSize: 11, color: '#8a7a9a', marginBottom: 2 }}>
                <span style={{ color: m.role === 'dm' ? '#c9a84c' : '#3498db' }}>{m.sender}: </span>
                {m.message}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              value={chatMsg}
              onChange={e => setChatMsg(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendChat()}
              placeholder="DM message..."
              style={{ flex: 1, fontSize: 12, padding: '4px 8px' }}
            />
            <button className="btn btn-gold btn-sm" onClick={sendChat}>▶</button>
          </div>
        </div>
      </div>

      {/* Main area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Tab bar */}
        <div style={{
          display: 'flex', gap: 0, borderBottom: '1px solid #3a2050',
          background: '#0d0620', flexShrink: 0,
        }}>
          {[
            { id: 'monster', label: '👾 Monster' },
            { id: 'players', label: '⚔ Players' },
            { id: 'scene', label: '🌄 Scene & Combat' },
          ].map(tab => (
            <button
              key={tab.id}
              className="btn"
              onClick={() => setActiveTab(tab.id)}
              style={{
                borderRadius: 0, padding: '10px 20px', fontSize: 12,
                background: activeTab === tab.id ? '#1a0a2e' : 'transparent',
                color: activeTab === tab.id ? '#e8cc80' : '#8a7a9a',
                borderBottom: activeTab === tab.id ? '2px solid #c9a84c' : '2px solid transparent',
              }}
            >
              {tab.label}
            </button>
          ))}
          <div style={{ flex: 1 }} />
          <button
            className="btn btn-ghost btn-sm"
            style={{ margin: '6px 8px', fontSize: 10 }}
            onClick={() => { sessionStorage.clear(); navigate('/'); }}
          >
            ✕ Leave
          </button>
        </div>

        {/* Tab content */}
        <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
          {activeTab === 'monster' && (
            <MonsterTab
              monster={monster}
              setMonster={setMonster}
              saveMonster={saveMonster}
              saving={saving}
              uploadMonsterImage={uploadMonsterImage}
              uploadingMonster={uploadingMonster}
              monsterImgRef={monsterImgRef}
              emitAndSaveMonster={emitAndSaveMonster}
            />
          )}
          {activeTab === 'players' && (
            <PlayersTab
              players={players}
              activeSlot={activePlayerSlot}
              setActiveSlot={setActivePlayerSlot}
              setPlayers={setPlayers}
              savePlayer={savePlayer}
              saving={saving}
              uploadPlayerPortrait={uploadPlayerPortrait}
              uploadingPortrait={uploadingPortrait}
              portraitRefs={portraitRefs}
              emitAndSavePlayer={emitAndSavePlayer}
              adjustHP={adjustHP}
              dmgAmount={dmgAmount}
              setDmgAmount={setDmgAmount}
            />
          )}
          {activeTab === 'scene' && (
            <SceneCombatTab
              scene={scene}
              uploadScene={uploadScene}
              uploadingScene={uploadingScene}
              sceneInputRef={sceneInputRef}
              monster={monster}
              players={players}
              attackTarget={attackTarget}
              setAttackTarget={setAttackTarget}
              attackAbilityIdx={attackAbilityIdx}
              setAttackAbilityIdx={setAttackAbilityIdx}
              triggerAttack={triggerAttack}
              adjustHP={adjustHP}
              dmgAmount={dmgAmount}
              setDmgAmount={setDmgAmount}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Monster Tab ────────────────────────────────────────────────────────────
function MonsterTab({ monster, setMonster, saveMonster, saving, uploadMonsterImage, uploadingMonster, monsterImgRef, emitAndSaveMonster }) {
  function setField(field, val) { setMonster(m => ({ ...m, [field]: val })); }

  function setAbility(idx, field, val) {
    setMonster(m => {
      const abs = [...(m.abilities || [])];
      abs[idx] = { ...abs[idx], [field]: val };
      return { ...m, abilities: abs };
    });
  }

  function addAbility() {
    if ((monster.abilities || []).length >= 6) return;
    setMonster(m => ({ ...m, abilities: [...(m.abilities || []), { name: '', description: '', damage: 0 }] }));
  }

  function removeAbility(idx) {
    setMonster(m => ({ ...m, abilities: m.abilities.filter((_, i) => i !== idx) }));
  }

  function setResistance(type, val) {
    setMonster(m => ({ ...m, resistances: { ...m.resistances, [type]: parseInt(val) || 0 } }));
  }

  function toggleStatus(key) {
    const updated = { ...monster, status_effects: { ...monster.status_effects, [key]: !monster.status_effects[key] } };
    emitAndSaveMonster(updated);
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, maxWidth: 900 }}>
      {/* Left column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionPanel title="Monster Identity">
          {/* Image */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
            <div
              onClick={() => monsterImgRef.current?.click()}
              style={{
                width: 100, height: 100, background: '#0d0620',
                border: '1px dashed #3a2050', borderRadius: 6,
                cursor: 'pointer', overflow: 'hidden',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {monster.image
                ? <img src={monster.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <span style={{ color: '#3a2050', fontSize: 12 }}>{uploadingMonster ? '...' : '+ Image'}</span>
              }
            </div>
            <input ref={monsterImgRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={e => e.target.files[0] && uploadMonsterImage(e.target.files[0])} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <FormRow label="Name">
                <input value={monster.name} onChange={e => setField('name', e.target.value)} style={{ width: '100%' }} />
              </FormRow>
              <FormRow label="Intent">
                <input value={monster.intent || ''} onChange={e => setField('intent', e.target.value)}
                  placeholder="What the monster plans..." style={{ width: '100%' }} />
              </FormRow>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <FormRow label="HP">
              <input type="number" value={monster.hp} onChange={e => setField('hp', parseInt(e.target.value) || 0)} style={{ width: '100%' }} />
            </FormRow>
            <FormRow label="Max HP">
              <input type="number" value={monster.max_hp} onChange={e => setField('max_hp', parseInt(e.target.value) || 0)} style={{ width: '100%' }} />
            </FormRow>
            <FormRow label="AC">
              <input type="number" value={monster.ac} onChange={e => setField('ac', parseInt(e.target.value) || 0)} style={{ width: '100%' }} />
            </FormRow>
            <FormRow label="Dmg/Hit">
              <input type="number" value={monster.damage_per_hit} onChange={e => setField('damage_per_hit', parseInt(e.target.value) || 0)} style={{ width: '100%' }} />
            </FormRow>
          </div>
        </SectionPanel>

        <SectionPanel title="Status Effects">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {STATUS_LIST.map(s => (
              <button
                key={s}
                className={`btn btn-sm ${monster.status_effects?.[s] ? 'btn-red' : 'btn-ghost'}`}
                onClick={() => toggleStatus(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </SectionPanel>

        <SectionPanel title="Resistances (%)">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {DMG_TYPES.map(type => (
              <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 70, fontSize: 12, textTransform: 'capitalize', color: '#8a7a9a' }}>{type}</span>
                <input
                  type="range" min={0} max={100} step={5}
                  value={monster.resistances?.[type] || 0}
                  onChange={e => setResistance(type, e.target.value)}
                  style={{ flex: 1, accentColor: '#c9a84c' }}
                />
                <span style={{ width: 36, fontSize: 12, color: '#e8cc80', textAlign: 'right' }}>
                  {monster.resistances?.[type] || 0}%
                </span>
              </div>
            ))}
          </div>
        </SectionPanel>
      </div>

      {/* Right column - Abilities */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionPanel title={`Abilities (${(monster.abilities || []).length}/6)`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(monster.abilities || []).map((ab, i) => (
              <div key={i} style={{
                background: '#0d0620', border: '1px solid #3a2050',
                borderRadius: 5, padding: 10,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: '#c9a84c', fontFamily: 'Cinzel, serif' }}>
                    Ability {i + 1}
                  </span>
                  <button className="btn btn-red btn-sm btn-icon" onClick={() => removeAbility(i)}>✕</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <input placeholder="Name" value={ab.name || ''} onChange={e => setAbility(i, 'name', e.target.value)} style={{ width: '100%' }} />
                  <textarea placeholder="Description" value={ab.description || ''} onChange={e => setAbility(i, 'description', e.target.value)}
                    style={{ width: '100%', resize: 'vertical', minHeight: 48 }} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <FormRow label="Damage">
                      <input type="number" value={ab.damage || 0} onChange={e => setAbility(i, 'damage', parseInt(e.target.value) || 0)} style={{ width: '70px' }} />
                    </FormRow>
                    <FormRow label="Effect">
                      <input placeholder="e.g. Stun" value={ab.effect || ''} onChange={e => setAbility(i, 'effect', e.target.value)} style={{ width: '100px' }} />
                    </FormRow>
                  </div>
                </div>
              </div>
            ))}
            {(monster.abilities || []).length < 6 && (
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={addAbility}>+ Add Ability</button>
            )}
          </div>
        </SectionPanel>

        <button className="btn btn-gold" style={{ width: '100%' }} onClick={saveMonster} disabled={saving}>
          {saving ? 'Saving...' : '✦ Save & Broadcast Monster'}
        </button>
      </div>
    </div>
  );
}

// ─── Players Tab ────────────────────────────────────────────────────────────
function PlayersTab({ players, activeSlot, setActiveSlot, setPlayers, savePlayer, saving,
  uploadPlayerPortrait, uploadingPortrait, portraitRefs, emitAndSavePlayer, adjustHP, dmgAmount, setDmgAmount }) {

  const p = players[activeSlot] || { slot: activeSlot, name: `Player ${activeSlot}`, hp: 100, max_hp: 100, mana: 100, max_mana: 100, ac: 10, attack_bonus: 0, portrait_image: null, abilities: [], traits: [] };

  function setField(field, val) {
    const updated = { ...p, [field]: val };
    setPlayers(prev => { const n = [...prev]; n[activeSlot] = updated; return n; });
  }

  function setAbility(idx, field, val) {
    const abs = [...(p.abilities || [])];
    abs[idx] = { ...abs[idx], [field]: val };
    setField('abilities', abs);
  }

  function addAbility() {
    if ((p.abilities || []).length >= 5) return;
    setField('abilities', [...(p.abilities || []), { name: '', description: '', mana_cost: 0, damage: 0 }]);
  }

  function removeAbility(idx) {
    setField('abilities', p.abilities.filter((_, i) => i !== idx));
  }

  function setTrait(idx, val) {
    const ts = [...(p.traits || [])];
    ts[idx] = val;
    setField('traits', ts);
  }

  function addTrait() {
    if ((p.traits || []).length >= 3) return;
    setField('traits', [...(p.traits || []), '']);
  }

  return (
    <div>
      {/* Player slot tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[1, 2, 3].map(slot => {
          const pl = players[slot];
          return (
            <button
              key={slot}
              className={`btn ${activeSlot === slot ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => setActiveSlot(slot)}
            >
              {pl?.name || `Player ${slot}`}
              {pl?.is_connected ? ' ●' : ' ○'}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, maxWidth: 900 }}>
        {/* Left */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionPanel title="Character Identity">
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <div
                onClick={() => portraitRefs.current[activeSlot]?.click()}
                style={{
                  width: 90, height: 90, background: '#0d0620',
                  border: '1px dashed #3a2050', borderRadius: 6,
                  cursor: 'pointer', overflow: 'hidden',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {p.portrait_image
                  ? <img src={p.portrait_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ color: '#3a2050', fontSize: 11 }}>{uploadingPortrait[activeSlot] ? '...' : '+ Portrait'}</span>
                }
              </div>
              <input
                ref={el => portraitRefs.current[activeSlot] = el}
                type="file" accept="image/*" style={{ display: 'none' }}
                onChange={e => e.target.files[0] && uploadPlayerPortrait(activeSlot, e.target.files[0])}
              />
              <div style={{ flex: 1 }}>
                <FormRow label="Name">
                  <input value={p.name || ''} onChange={e => setField('name', e.target.value)} style={{ width: '100%' }} />
                </FormRow>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                ['HP', 'hp'], ['Max HP', 'max_hp'],
                ['Mana', 'mana'], ['Max Mana', 'max_mana'],
                ['AC', 'ac'], ['Atk Bonus', 'attack_bonus'],
              ].map(([label, field]) => (
                <FormRow key={field} label={label}>
                  <input type="number" value={p[field] ?? 0}
                    onChange={e => setField(field, parseInt(e.target.value) || 0)}
                    style={{ width: '100%' }} />
                </FormRow>
              ))}
            </div>
          </SectionPanel>

          <SectionPanel title="Passive Traits (3 max)">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(p.traits || []).map((t, i) => (
                <div key={i} style={{ display: 'flex', gap: 6 }}>
                  <input value={t} onChange={e => setTrait(i, e.target.value)}
                    placeholder={`Trait ${i + 1}`} style={{ flex: 1 }} />
                  <button className="btn btn-red btn-sm btn-icon"
                    onClick={() => setField('traits', p.traits.filter((_, ii) => ii !== i))}>✕</button>
                </div>
              ))}
              {(p.traits || []).length < 3 && (
                <button className="btn btn-ghost btn-sm" onClick={addTrait}>+ Add Trait</button>
              )}
            </div>
          </SectionPanel>

          {/* Quick HP adjustment */}
          <SectionPanel title="Quick HP Adjust">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <input type="number" value={dmgAmount}
                onChange={e => setDmgAmount(Math.max(1, parseInt(e.target.value) || 1))}
                style={{ width: 70 }} min={1} />
              <span style={{ color: '#8a7a9a', fontSize: 12 }}>amount</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-red btn-sm" style={{ flex: 1 }}
                onClick={() => adjustHP('player', activeSlot, dmgAmount, false)}>
                ⚔ Damage
              </button>
              <button className="btn btn-green btn-sm" style={{ flex: 1 }}
                onClick={() => adjustHP('player', activeSlot, dmgAmount, true)}>
                ✚ Heal
              </button>
            </div>
            <div style={{ marginTop: 6, fontSize: 11, color: '#8a7a9a' }}>
              HP: {p.hp}/{p.max_hp} | Mana: {p.mana}/{p.max_mana}
            </div>
          </SectionPanel>
        </div>

        {/* Right - abilities */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionPanel title={`Ability Cards (${(p.abilities || []).length}/5)`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(p.abilities || []).map((ab, i) => (
                <div key={i} style={{
                  background: '#0d0620', border: '1px solid #3a2050',
                  borderRadius: 5, padding: 10,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: '#c9a84c', fontFamily: 'Cinzel, serif' }}>Ability {i + 1}</span>
                    <button className="btn btn-red btn-sm btn-icon" onClick={() => removeAbility(i)}>✕</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <input placeholder="Name" value={ab.name || ''} onChange={e => setAbility(i, 'name', e.target.value)} style={{ width: '100%' }} />
                    <textarea placeholder="Description" value={ab.description || ''}
                      onChange={e => setAbility(i, 'description', e.target.value)}
                      style={{ width: '100%', resize: 'vertical', minHeight: 42 }} />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <FormRow label="Mana">
                        <input type="number" value={ab.mana_cost || 0} onChange={e => setAbility(i, 'mana_cost', parseInt(e.target.value) || 0)} style={{ width: 60 }} />
                      </FormRow>
                      <FormRow label="Damage">
                        <input type="number" value={ab.damage || 0} onChange={e => setAbility(i, 'damage', parseInt(e.target.value) || 0)} style={{ width: 60 }} />
                      </FormRow>
                      <FormRow label="Effect">
                        <input value={ab.effect || ''} onChange={e => setAbility(i, 'effect', e.target.value)} style={{ width: 90 }} />
                      </FormRow>
                    </div>
                  </div>
                </div>
              ))}
              {(p.abilities || []).length < 5 && (
                <button className="btn btn-ghost" style={{ width: '100%' }} onClick={addAbility}>+ Add Ability Card</button>
              )}
            </div>
          </SectionPanel>

          <button className="btn btn-gold" style={{ width: '100%' }} onClick={() => savePlayer(activeSlot)} disabled={saving}>
            {saving ? 'Saving...' : `✦ Save & Broadcast Player ${activeSlot}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Scene & Combat Tab ──────────────────────────────────────────────────────
function SceneCombatTab({ scene, uploadScene, uploadingScene, sceneInputRef,
  monster, players, attackTarget, setAttackTarget, attackAbilityIdx, setAttackAbilityIdx,
  triggerAttack, adjustHP, dmgAmount, setDmgAmount }) {

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, maxWidth: 900 }}>
      {/* Scene */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionPanel title="Scene Background">
          <div
            onClick={() => sceneInputRef.current?.click()}
            style={{
              width: '100%', height: 180,
              background: scene ? `url(${scene}) center/cover no-repeat` : '#0d0620',
              border: '1px dashed #3a2050', borderRadius: 6,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative', overflow: 'hidden',
            }}
          >
            {!scene && (
              <span style={{ color: '#3a2050', fontSize: 13 }}>
                {uploadingScene ? 'Uploading...' : '+ Click to upload scene image'}
              </span>
            )}
            {scene && (
              <div style={{
                position: 'absolute', bottom: 0, left: 0, right: 0,
                background: '#0a081299', padding: '6px 8px',
                fontSize: 11, color: '#c9a84c', textAlign: 'center',
              }}>
                Click to change scene
              </div>
            )}
          </div>
          <input ref={sceneInputRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => e.target.files[0] && uploadScene(e.target.files[0])} />
          <p style={{ fontSize: 11, color: '#8a7a9a', marginTop: 6 }}>
            Scene image broadcasts to all players as the battle background.
          </p>
        </SectionPanel>

        {/* Monster Quick HP */}
        <SectionPanel title="Monster HP Control">
          <div style={{ marginBottom: 8 }}>
            <HPBar current={monster?.hp || 0} max={monster?.max_hp || 100} type="hp" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <input type="number" value={dmgAmount}
              onChange={e => setDmgAmount(Math.max(1, parseInt(e.target.value) || 1))}
              style={{ width: 70 }} min={1} />
            <span style={{ fontSize: 12, color: '#8a7a9a' }}>amount</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-red btn-sm" style={{ flex: 1 }}
              onClick={() => adjustHP('monster', null, dmgAmount, false)}>
              ⚔ Damage Monster
            </button>
            <button className="btn btn-green btn-sm" style={{ flex: 1 }}
              onClick={() => adjustHP('monster', null, dmgAmount, true)}>
              ✚ Heal Monster
            </button>
          </div>
        </SectionPanel>
      </div>

      {/* Combat */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionPanel title="⚔ Monster Attack">
          <div style={{ marginBottom: 10, fontSize: 13, color: '#8a7a9a' }}>
            Select a target and ability, then trigger the attack.
          </div>

          <FormRow label="Target Player">
            <select value={attackTarget} onChange={e => setAttackTarget(parseInt(e.target.value))}
              style={{ width: '100%' }}>
              {[1, 2, 3].map(s => (
                <option key={s} value={s}>{players[s]?.name || `Player ${s}`}</option>
              ))}
            </select>
          </FormRow>

          <FormRow label="Ability">
            <select value={attackAbilityIdx} onChange={e => setAttackAbilityIdx(parseInt(e.target.value))}
              style={{ width: '100%' }}>
              {(monster?.abilities || []).length === 0
                ? <option value={0}>No abilities — uses base damage</option>
                : (monster?.abilities || []).map((ab, i) => (
                  <option key={i} value={i}>{ab.name} ({ab.damage || monster.damage_per_hit} dmg)</option>
                ))
              }
            </select>
          </FormRow>

          <button
            className="btn btn-red"
            style={{ width: '100%', marginTop: 8, padding: '10px' }}
            onClick={triggerAttack}
          >
            💥 Trigger Attack!
          </button>
        </SectionPanel>

        {/* All players quick HP */}
        <SectionPanel title="Player HP Overview">
          {[1, 2, 3].map(slot => {
            const pl = players[slot];
            if (!pl) return null;
            return (
              <div key={slot} style={{ marginBottom: 10, padding: '8px', background: '#0d0620', borderRadius: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontFamily: 'Cinzel, serif', color: '#c9a84c' }}>{pl.name}</span>
                  <span style={{ fontSize: 11, color: '#8a7a9a' }}>{pl.hp}/{pl.max_hp}</span>
                </div>
                <HPBar current={pl.hp} max={pl.max_hp} type="hp" showNumbers={false} />
                <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                  <button className="btn btn-red btn-sm" style={{ flex: 1, fontSize: 10 }}
                    onClick={() => adjustHP('player', slot, dmgAmount, false)}>
                    -{dmgAmount}
                  </button>
                  <button className="btn btn-green btn-sm" style={{ flex: 1, fontSize: 10 }}
                    onClick={() => adjustHP('player', slot, dmgAmount, true)}>
                    +{dmgAmount}
                  </button>
                </div>
              </div>
            );
          })}
        </SectionPanel>
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function SectionPanel({ title, children }) {
  return (
    <div style={{
      background: '#16092a', border: '1px solid #3a2050',
      borderRadius: 6, padding: 14,
    }}>
      <div style={{
        fontFamily: 'Cinzel, serif', fontSize: 10, letterSpacing: '0.15em',
        color: '#c9a84c', marginBottom: 12, paddingBottom: 6,
        borderBottom: '1px solid #3a2050', textTransform: 'uppercase',
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function FormRow({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <label style={{ fontSize: 10, color: '#8a7a9a', fontFamily: 'Cinzel, serif', letterSpacing: '0.08em' }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function VictoryOverlay({ monsterName, onClose }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: '#0a081299', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div className="anim-fadein gold-border" style={{
        background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
        borderRadius: 12, padding: '40px 60px', textAlign: 'center',
        maxWidth: 400,
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🏆</div>
        <h2 style={{ fontSize: 28, marginBottom: 8 }}>Victory!</h2>
        <p style={{ color: '#8a7a9a', marginBottom: 24 }}>
          <span style={{ color: '#e8cc80' }}>{monsterName}</span> has been slain!
        </p>
        <button className="btn btn-gold" onClick={onClose}>Continue</button>
      </div>
    </div>
  );
}
