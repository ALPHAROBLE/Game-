import React from 'react';
import HPBar from './HPBar.jsx';

const STATUS_ICONS = {
  poisoned: { icon: '☠', color: '#27ae60', label: 'Poisoned' },
  frozen: { icon: '❄', color: '#3498db', label: 'Frozen' },
  burning: { icon: '🔥', color: '#e74c3c', label: 'Burning' },
  stunned: { icon: '⚡', color: '#f1c40f', label: 'Stunned' },
};

const RESIST_COLORS = {
  fire: '#e74c3c',
  ice: '#3498db',
  lightning: '#f1c40f',
  poison: '#27ae60',
  physical: '#95a5a6',
};

export default function MonsterCard({ monster, intent }) {
  if (!monster) return (
    <div style={{
      background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
      border: '1px solid #3a2050',
      borderRadius: 8, padding: 16, width: 220,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#3a2050', fontFamily: 'Cinzel, serif', fontSize: 12,
      minHeight: 300,
    }}>
      No Monster Set
    </div>
  );

  const isDead = monster.hp <= 0;
  const activeEffects = Object.entries(monster.status_effects || {})
    .filter(([, v]) => v)
    .map(([k]) => k);

  const resistances = monster.resistances || {};

  return (
    <div style={{
      background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
      border: '1px solid #c9a84c44',
      borderRadius: 8,
      padding: '12px',
      width: 220,
      boxShadow: '0 0 20px #c9a84c22',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
    }}>
      {/* Portrait */}
      <div style={{
        width: '100%', height: 160,
        background: '#0d0620',
        borderRadius: 6,
        overflow: 'hidden',
        border: '1px solid #3a2050',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        position: 'relative',
      }}>
        {monster.image ? (
          <img src={monster.image} alt={monster.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span style={{ fontSize: 64, opacity: 0.2 }}>👾</span>
        )}
        {isDead && (
          <div style={{
            position: 'absolute', inset: 0,
            background: '#0a081299',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(3px)',
          }}>
            <span style={{ fontFamily: 'Cinzel, serif', color: '#e74c3c', fontSize: 22 }}>
              ✞ SLAIN
            </span>
          </div>
        )}
      </div>

      {/* Name */}
      <div style={{
        fontFamily: 'Cinzel, serif', fontSize: 16,
        color: '#e8cc80', textAlign: 'center',
        textShadow: '0 0 10px #c9a84c44',
      }}>
        {monster.name}
      </div>

      {/* HP Bar */}
      <HPBar current={monster.hp} max={monster.max_hp} type="hp" label="❤ HP" />

      {/* Stats */}
      <div style={{
        display: 'flex', justifyContent: 'space-around',
        fontSize: 11, fontFamily: 'Cinzel, serif',
        color: '#8a7a9a',
      }}>
        <span title="Armor Class">🛡 AC {monster.ac}</span>
        <span title="Damage per hit">⚔ {monster.damage_per_hit} dmg</span>
      </div>

      {/* Status Effects */}
      {activeEffects.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
          {activeEffects.map(eff => {
            const s = STATUS_ICONS[eff];
            return (
              <span key={eff} title={s.label} style={{
                background: `${s.color}22`,
                border: `1px solid ${s.color}66`,
                borderRadius: 10,
                padding: '2px 6px',
                fontSize: 10,
                color: s.color,
                fontFamily: 'Cinzel, serif',
              }}>
                {s.icon} {s.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Resistances */}
      <div>
        <div style={{ fontSize: 9, color: '#8a7a9a', fontFamily: 'Cinzel, serif', letterSpacing: '0.1em', marginBottom: 4 }}>
          RESISTANCES
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {Object.entries(resistances).map(([type, pct]) => (
            pct > 0 ? (
              <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 55, fontSize: 9, color: RESIST_COLORS[type] || '#8a7a9a', fontFamily: 'Cinzel, serif', textTransform: 'capitalize' }}>
                  {type}
                </span>
                <div style={{ flex: 1, height: 5, background: '#0d0620', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{
                    width: `${pct}%`, height: '100%',
                    background: RESIST_COLORS[type] || '#8a7a9a',
                    borderRadius: 3,
                  }} />
                </div>
                <span style={{ width: 28, fontSize: 9, color: '#8a7a9a', textAlign: 'right' }}>{pct}%</span>
              </div>
            ) : null
          ))}
        </div>
      </div>

      {/* Intent */}
      {(intent || monster.intent) && (
        <div style={{
          background: '#1a0a2e',
          border: '1px solid #8e44ad44',
          borderRadius: 5,
          padding: '6px 8px',
          fontSize: 11,
          color: '#c39bd3',
          fontStyle: 'italic',
        }}>
          <span style={{ color: '#8e44ad', fontFamily: 'Cinzel, serif', fontSize: 9 }}>INTENT: </span>
          {intent || monster.intent}
        </div>
      )}
    </div>
  );
}
