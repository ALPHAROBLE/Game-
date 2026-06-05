import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LandingPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState(null); // 'dm' | 'player'
  const [code, setCode] = useState('');
  const [playerSlot, setPlayerSlot] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCreateSession() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/sessions/create', { method: 'POST' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      sessionStorage.setItem('sessionId', data.session.id);
      sessionStorage.setItem('sessionCode', data.session.code);
      sessionStorage.setItem('role', 'dm');
      navigate('/dm');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin() {
    if (!code.trim()) { setError('Enter a room code'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/sessions/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      sessionStorage.setItem('sessionId', data.session.id);
      sessionStorage.setItem('sessionCode', data.session.code);
      sessionStorage.setItem('role', 'player');
      sessionStorage.setItem('playerSlot', playerSlot);
      navigate(`/player/${playerSlot}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at center top, #1a0a2e 0%, #0a0812 60%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      overflow: 'auto',
    }}>
      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: 48 }}>
        <div style={{
          fontSize: 11, letterSpacing: '0.4em', color: '#c9a84c',
          fontFamily: 'Cinzel, serif', marginBottom: 12, textTransform: 'uppercase',
        }}>
          ✦ Welcome to ✦
        </div>
        <h1 style={{
          fontSize: 56, letterSpacing: '0.1em',
          background: 'linear-gradient(135deg, #e8cc80, #c9a84c, #a07830)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          textShadow: 'none',
          marginBottom: 8,
        }}>
          Arcane Table
        </h1>
        <div style={{ color: '#8a7a9a', fontSize: 15, fontStyle: 'italic' }}>
          Real-time virtual tabletop RPG
        </div>
      </div>

      {/* Rune divider */}
      <div style={{ color: '#c9a84c44', fontSize: 20, marginBottom: 36, letterSpacing: 8 }}>
        ⟡ ✦ ⟡ ✦ ⟡
      </div>

      {!mode && (
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          <RoleCard
            icon="📜"
            title="Dungeon Master"
            description="Create a session, control the world, manage monsters and players."
            onClick={() => setMode('dm')}
          />
          <RoleCard
            icon="⚔"
            title="Player"
            description="Join an existing session with a room code. Fight, cast spells, survive."
            onClick={() => setMode('player')}
          />
        </div>
      )}

      {mode === 'dm' && (
        <div className="anim-fadein" style={{ textAlign: 'center', maxWidth: 380 }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>Dungeon Master</h2>
          <p style={{ color: '#8a7a9a', marginBottom: 24, fontSize: 14 }}>
            Create a new session and get a room code to share with your players.
          </p>
          {error && <ErrorBox msg={error} />}
          <button
            className="btn btn-gold"
            style={{ width: '100%', padding: '12px 24px', fontSize: 15, marginBottom: 12 }}
            onClick={handleCreateSession}
            disabled={loading}
          >
            {loading ? 'Creating...' : '✦ Create New Session'}
          </button>
          <button className="btn btn-ghost" onClick={() => { setMode(null); setError(''); }}>
            ← Back
          </button>
        </div>
      )}

      {mode === 'player' && (
        <div className="anim-fadein" style={{ textAlign: 'center', maxWidth: 380, width: '100%' }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>Join Session</h2>
          <p style={{ color: '#8a7a9a', marginBottom: 24, fontSize: 14 }}>
            Enter the room code from your Dungeon Master.
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[1, 2, 3].map(s => (
              <button
                key={s}
                className={`btn ${playerSlot === s ? 'btn-gold' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => setPlayerSlot(s)}
              >
                Player {s}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="ENTER ROOM CODE"
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === 'Enter' && handleJoin()}
            maxLength={6}
            style={{
              width: '100%', marginBottom: 12, textAlign: 'center',
              fontSize: 22, letterSpacing: '0.3em', padding: '10px',
              fontFamily: 'Cinzel, serif', textTransform: 'uppercase',
            }}
          />
          {error && <ErrorBox msg={error} />}
          <button
            className="btn btn-gold"
            style={{ width: '100%', padding: '12px 24px', fontSize: 15, marginBottom: 12 }}
            onClick={handleJoin}
            disabled={loading}
          >
            {loading ? 'Joining...' : '⚔ Enter the Session'}
          </button>
          <button className="btn btn-ghost" onClick={() => { setMode(null); setError(''); }}>
            ← Back
          </button>
        </div>
      )}
    </div>
  );
}

function RoleCard({ icon, title, description, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
        border: '1px solid #3a2050',
        borderRadius: 10,
        padding: '28px 32px',
        width: 240,
        textAlign: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
        fontFamily: 'inherit',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = '#c9a84c';
        e.currentTarget.style.boxShadow = '0 0 20px #c9a84c33';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = '#3a2050';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
      <h3 style={{ fontSize: 16, marginBottom: 8, color: '#e8cc80' }}>{title}</h3>
      <p style={{ fontSize: 13, color: '#8a7a9a', lineHeight: 1.5 }}>{description}</p>
    </button>
  );
}

function ErrorBox({ msg }) {
  return (
    <div style={{
      background: '#e74c3c11', border: '1px solid #e74c3c44',
      borderRadius: 4, padding: '8px 12px', marginBottom: 12,
      color: '#e74c3c', fontSize: 13,
    }}>
      {msg}
    </div>
  );
}
