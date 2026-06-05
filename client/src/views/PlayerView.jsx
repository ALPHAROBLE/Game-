import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import socket from '../socket.js';
import SceneBackground from '../components/SceneBackground.jsx';
import MonsterCard from '../components/MonsterCard.jsx';
import CharacterCard from '../components/CharacterCard.jsx';
import CombatLog from '../components/CombatLog.jsx';
import HPBar from '../components/HPBar.jsx';
import AbilityCard from '../components/AbilityCard.jsx';

export default function PlayerView() {
  const navigate = useNavigate();
  const { slot: slotParam } = useParams();
  const slot = parseInt(slotParam);

  const sessionId = sessionStorage.getItem('sessionId');
  const sessionCode = sessionStorage.getItem('sessionCode');

  const [scene, setScene] = useState(null);
  const [monster, setMonster] = useState(null);
  const [players, setPlayers] = useState([null, null, null, null]);
  const [log, setLog] = useState([]);
  const [chat, setChat] = useState([]);
  const [chatMsg, setChatMsg] = useState('');
  const [connected, setConnected] = useState(false);
  const [shakingSlot, setShakingSlot] = useState(null);
  const [victoryVisible, setVictoryVisible] = useState(false);
  const [attackFlash, setAttackFlash] = useState(null); // { slot, damage }
  const [showLog, setShowLog] = useState(false);

  const portraitInputRef = useRef();

  useEffect(() => {
    if (!sessionId) { navigate('/'); return; }

    socket.connect();
    socket.emit('join:session', { sessionId, role: 'player', slot });

    socket.on('state:full', ({ session, monster: m, players: ps, log: l }) => {
      if (m) setMonster(m);
      if (ps) setPlayers([null, ...ps]);
      if (l) setLog(l);
      if (session?.scene_image) setScene(session.scene_image);
      setConnected(true);
    });

    socket.on('dm:updateScene', ({ sceneImage }) => setScene(sceneImage));
    socket.on('dm:updateMonster', ({ monster: m }) => {
      setMonster(m);
      if (m.hp === 0 && m.max_hp > 0) setVictoryVisible(true);
    });
    socket.on('dm:updatePlayer', ({ player: p }) => {
      setPlayers(prev => { const n = [...prev]; n[p.slot] = p; return n; });
    });
    socket.on('dm:triggerAttack', ({ targetSlot, damage }) => {
      if (targetSlot === slot) {
        setShakingSlot(slot);
        setAttackFlash({ slot, damage });
        setTimeout(() => setShakingSlot(null), 500);
        setTimeout(() => setAttackFlash(null), 1500);
      }
    });
    socket.on('log:update', ({ log: l }) => setLog(l));
    socket.on('chat:message', msg => setChat(c => [...c, msg]));

    return () => {
      socket.off('state:full');
      socket.off('dm:updateScene');
      socket.off('dm:updateMonster');
      socket.off('dm:updatePlayer');
      socket.off('dm:triggerAttack');
      socket.off('log:update');
      socket.off('chat:message');
      socket.disconnect();
    };
  }, [sessionId, slot]);

  function useAbility(ability) {
    socket.emit('player:useAbility', { sessionId, slot, ability });
  }

  function sendChat() {
    if (!chatMsg.trim()) return;
    const p = players[slot];
    socket.emit('chat:message', {
      sessionId,
      sender: p?.name || `Player ${slot}`,
      message: chatMsg,
      role: 'player',
    });
    setChatMsg('');
  }

  async function uploadPortrait(file) {
    const fd = new FormData(); fd.append('image', file);
    const res = await fetch(`/api/upload/portrait/${sessionId}/${slot}`, { method: 'POST', body: fd });
    const data = await res.json();
    if (data.url) {
      socket.emit('player:uploadPortrait', { sessionId, slot, portraitUrl: data.url });
      setPlayers(prev => {
        const n = [...prev];
        if (n[slot]) n[slot] = { ...n[slot], portrait_image: data.url };
        return n;
      });
    }
  }

  if (!sessionId) return null;

  const me = players[slot];
  const myAbilities = me?.abilities || [];
  const isDead = me && me.hp <= 0;

  return (
    <SceneBackground sceneImage={scene}>
      {/* Attack flash overlay */}
      {attackFlash && attackFlash.slot === slot && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: '#e74c3c33',
          pointerEvents: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'fadeInUp 0.1s ease',
        }}>
          <div style={{
            fontFamily: 'Cinzel, serif', fontSize: 72,
            color: '#e74c3c', fontWeight: 900,
            textShadow: '0 0 30px #e74c3c',
          }}>
            -{attackFlash.damage}
          </div>
        </div>
      )}

      {victoryVisible && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 600,
          background: '#0a081299', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div className="anim-fadein" style={{
            background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
            border: '1px solid #c9a84c', borderRadius: 12,
            padding: '40px 60px', textAlign: 'center',
            boxShadow: '0 0 40px #c9a84c44',
          }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🏆</div>
            <h2 style={{ fontSize: 32, marginBottom: 8 }}>Victory!</h2>
            <p style={{ color: '#8a7a9a', marginBottom: 24 }}>
              <span style={{ color: '#e8cc80' }}>{monster?.name}</span> has been defeated!
            </p>
            <button className="btn btn-gold" onClick={() => setVictoryVisible(false)}>Continue</button>
          </div>
        </div>
      )}

      <div style={{
        display: 'flex', flexDirection: 'column', height: '100vh',
        padding: '10px 12px',
        gap: 8,
      }}>
        {/* Top bar */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{
            fontFamily: 'Cinzel, serif', fontSize: 11,
            color: '#c9a84c', letterSpacing: '0.1em',
          }}>
            ARCANE TABLE · {sessionCode} · {me?.name || `Player ${slot}`}
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <div style={{
              width: 7, height: 7, borderRadius: '50%',
              background: connected ? '#27ae60' : '#e74c3c',
            }} />
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setShowLog(l => !l)}
            >
              📜 Log
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { sessionStorage.clear(); navigate('/'); }}
            >
              ✕ Leave
            </button>
          </div>
        </div>

        {/* Main battlefield area */}
        <div style={{ flex: 1, display: 'flex', gap: 10, overflow: 'hidden', minHeight: 0 }}>
          {/* Combat log panel */}
          {showLog && (
            <div className="anim-fadein" style={{
              width: 240, flexShrink: 0,
              background: '#0a081288', backdropFilter: 'blur(8px)',
              borderRadius: 8, overflow: 'hidden',
              display: 'flex', flexDirection: 'column',
            }}>
              <CombatLog log={log} title="⚔ COMBAT LOG" />
              {/* Chat */}
              <div style={{
                borderTop: '1px solid #3a2050', padding: 8,
                background: '#0d062088',
              }}>
                <div style={{ maxHeight: 80, overflowY: 'auto', marginBottom: 5 }}>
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
                    placeholder="Message..."
                    style={{ flex: 1, fontSize: 11, padding: '3px 7px' }}
                  />
                  <button className="btn btn-gold btn-sm" onClick={sendChat}>▶</button>
                </div>
              </div>
            </div>
          )}

          {/* Center space (scene filler) */}
          <div style={{ flex: 1 }} />

          {/* Monster card - right side */}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
            <MonsterCard monster={monster} />
          </div>
        </div>

        {/* Bottom strip - player cards + my abilities */}
        <div style={{
          flexShrink: 0,
          display: 'flex', flexDirection: 'column', gap: 8,
        }}>
          {/* My abilities row */}
          {myAbilities.length > 0 && (
            <div style={{
              background: '#0a081277', backdropFilter: 'blur(8px)',
              borderRadius: 8, padding: '8px 12px',
              border: '1px solid #3a2050',
            }}>
              <div style={{
                fontSize: 9, color: '#c9a84c', fontFamily: 'Cinzel, serif',
                letterSpacing: '0.15em', marginBottom: 8,
              }}>
                YOUR ABILITIES
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {myAbilities.map((ab, i) => (
                  <AbilityCard
                    key={i}
                    ability={ab}
                    onUse={() => useAbility(ab)}
                    disabled={!me || ab.mana_cost > me.mana || isDead}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Player cards row */}
          <div style={{
            display: 'flex', gap: 10, overflowX: 'auto',
            background: '#0a081277', backdropFilter: 'blur(8px)',
            borderRadius: 8, padding: '10px 12px',
            border: '1px solid #3a2050',
          }}>
            {/* Portrait upload for own character */}
            {!me?.portrait_image && (
              <div
                onClick={() => portraitInputRef.current?.click()}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  justifyContent: 'center', gap: 4,
                  width: 60, cursor: 'pointer',
                  color: '#3a2050', fontSize: 10, fontFamily: 'Cinzel, serif',
                  border: '1px dashed #3a2050', borderRadius: 6,
                  padding: 8,
                }}
              >
                <span style={{ fontSize: 20 }}>📷</span>
                <span>Upload portrait</span>
              </div>
            )}
            <input
              ref={portraitInputRef}
              type="file" accept="image/*" style={{ display: 'none' }}
              onChange={e => e.target.files[0] && uploadPortrait(e.target.files[0])}
            />

            {[1, 2, 3].map(s => {
              const p = players[s];
              if (!p) return null;
              return (
                <CharacterCard
                  key={s}
                  player={p}
                  isOwn={s === slot}
                  isShaking={shakingSlot === s}
                  onUseAbility={s === slot ? useAbility : null}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Dead overlay for own character */}
      {isDead && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 400,
          background: '#0a081277',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <div style={{
            fontFamily: 'Cinzel, serif', fontSize: 32,
            color: '#e74c3c', opacity: 0.6,
            textShadow: '0 0 20px #e74c3c',
          }}>
            ✞ FALLEN
          </div>
        </div>
      )}
    </SceneBackground>
  );
}
