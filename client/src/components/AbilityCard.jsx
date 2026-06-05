import React from 'react';

export default function AbilityCard({ ability, onUse, disabled, compact = false }) {
  if (!ability || !ability.name) return null;

  return (
    <div
      className={compact ? '' : 'gold-border'}
      style={{
        background: 'linear-gradient(160deg, #16092a, #0d0620)',
        borderRadius: 6,
        padding: compact ? '6px 8px' : '10px 12px',
        cursor: onUse && !disabled ? 'pointer' : 'default',
        transition: 'all 0.2s',
        opacity: disabled ? 0.5 : 1,
        border: compact ? '1px solid #3a2050' : undefined,
        minWidth: compact ? 0 : 110,
        maxWidth: compact ? '100%' : 140,
        flexShrink: 0,
        position: 'relative',
      }}
      onClick={onUse && !disabled ? onUse : undefined}
      title={ability.description}
    >
      {ability.mana_cost > 0 && (
        <div style={{
          position: 'absolute', top: compact ? 4 : 6, right: compact ? 4 : 6,
          background: 'linear-gradient(135deg, #2980b9, #1a5276)',
          color: '#fff', fontSize: 10, borderRadius: 8,
          padding: '1px 5px', fontFamily: 'Cinzel, serif',
          border: '1px solid #3498db',
        }}>
          {ability.mana_cost}✦
        </div>
      )}
      <div style={{
        fontFamily: 'Cinzel, serif',
        fontSize: compact ? 11 : 12,
        color: '#e8cc80',
        marginBottom: compact ? 2 : 4,
        paddingRight: ability.mana_cost > 0 ? 28 : 0,
        lineHeight: 1.2,
      }}>
        {ability.name}
      </div>
      {!compact && ability.description && (
        <div style={{ fontSize: 11, color: '#8a7a9a', lineHeight: 1.3, marginBottom: 4 }}>
          {ability.description}
        </div>
      )}
      {ability.damage > 0 && (
        <div style={{
          fontSize: compact ? 10 : 11,
          color: '#e74c3c',
          fontFamily: 'Cinzel, serif',
          fontWeight: 600,
        }}>
          ⚔ {ability.damage}
        </div>
      )}
      {ability.effect && !ability.damage && (
        <div style={{ fontSize: 10, color: '#c9a84c' }}>✧ {ability.effect}</div>
      )}
      {onUse && (
        <div style={{
          marginTop: 6,
          fontSize: 10, color: '#c9a84c', textAlign: 'center',
          fontFamily: 'Cinzel, serif', letterSpacing: '0.1em',
          opacity: disabled ? 0.4 : 0.7,
        }}>
          {disabled ? 'NO MANA' : '▶ USE'}
        </div>
      )}
    </div>
  );
}
