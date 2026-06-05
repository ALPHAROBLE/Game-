import React, { useState } from 'react';
import HPBar from './HPBar.jsx';
import AbilityCard from './AbilityCard.jsx';

export default function CharacterCard({ player, isOwn, onUseAbility, isShaking }) {
  const [expanded, setExpanded] = useState(false);
  if (!player) return null;

  const isDead = player.hp <= 0;
  const abilities = player.abilities || [];

  return (
    <div
      className={isShaking ? 'anim-shake' : ''}
      style={{
        background: 'linear-gradient(160deg, #1a0a2e, #0d0620)',
        border: `1px solid ${isOwn ? '#c9a84c' : '#3a2050'}`,
        borderRadius: 8,
        padding: '10px',
        width: 160,
        flexShrink: 0,
        position: 'relative',
        boxShadow: isOwn ? '0 0 16px #c9a84c33' : 'none',
        opacity: isDead ? 0.6 : 1,
        transition: 'all 0.3s',
      }}
    >
      {isDead && (
        <div style={{
          position: 'absolute', inset: 0,
          background: '#0a081288',
          borderRadius: 8,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10,
          backdropFilter: 'blur(2px)',
        }}>
          <span style={{ fontFamily: 'Cinzel, serif', color: '#e74c3c', fontSize: 14 }}>
            ✞ FALLEN
          </span>
        </div>
      )}

      {/* Portrait */}
      <div style={{
        width: '100%', height: 90,
        background: '#0d0620',
        borderRadius: 5,
        marginBottom: 8,
        overflow: 'hidden',
        border: '1px solid #3a2050',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {player.portrait_image ? (
          <img
            src={player.portrait_image}
            alt={player.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <span style={{ fontSize: 36, opacity: 0.3 }}>⚔</span>
        )}
      </div>

      {/* Name */}
      <div style={{
        fontFamily: 'Cinzel, serif',
        fontSize: 12,
        color: isOwn ? '#e8cc80' : '#c9a84c',
        textAlign: 'center',
        marginBottom: 6,
        letterSpacing: '0.05em',
      }}>
        {player.name}
        {!player.is_connected && (
          <span style={{ color: '#8a7a9a', fontSize: 9, display: 'block' }}>offline</span>
        )}
      </div>

      {/* HP + Mana */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 }}>
        <HPBar current={player.hp} max={player.max_hp} type="hp" />
        <HPBar current={player.mana} max={player.max_mana} type="mana" />
      </div>

      {/* Stats row */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        fontSize: 10, color: '#8a7a9a',
        fontFamily: 'Cinzel, serif',
        marginBottom: 6,
      }}>
        <span title="Armor Class">🛡 {player.ac}</span>
        <span title="Attack Bonus">⚔ +{player.attack_bonus}</span>
      </div>

      {/* Abilities */}
      {abilities.length > 0 && (
        <>
          <button
            className="btn btn-ghost btn-sm"
            style={{ width: '100%', marginBottom: 4, fontSize: 9 }}
            onClick={() => setExpanded(e => !e)}
          >
            {expanded ? '▲ ABILITIES' : '▼ ABILITIES'} ({abilities.length})
          </button>
          {expanded && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {abilities.map((ab, i) => (
                <AbilityCard
                  key={i}
                  ability={ab}
                  compact
                  onUse={isOwn && onUseAbility ? () => onUseAbility(ab) : null}
                  disabled={isOwn && ab.mana_cost > player.mana}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
