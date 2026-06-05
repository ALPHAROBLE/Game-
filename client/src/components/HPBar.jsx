import React from 'react';

export default function HPBar({ current, max, type = 'hp', label, showNumbers = true }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
  const isHp = type === 'hp';

  const color = isHp
    ? pct > 60 ? '#27ae60' : pct > 30 ? '#f39c12' : '#e74c3c'
    : '#2980b9';

  return (
    <div style={{ width: '100%' }}>
      {(label || showNumbers) && (
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          fontSize: 11, color: '#8a7a9a', marginBottom: 3,
          fontFamily: 'Cinzel, serif', letterSpacing: '0.05em',
        }}>
          <span>{label || (isHp ? '❤ HP' : '✦ MP')}</span>
          {showNumbers && <span style={{ color: '#d4c5e2' }}>{current}/{max}</span>}
        </div>
      )}
      <div style={{
        width: '100%', height: isHp ? 10 : 8,
        background: '#0d0620',
        borderRadius: 5,
        border: '1px solid #3a2050',
        overflow: 'hidden',
      }}>
        <div style={{
          width: `${pct}%`,
          height: '100%',
          background: `linear-gradient(90deg, ${color}aa, ${color})`,
          borderRadius: 5,
          transition: 'width 0.4s ease',
          boxShadow: `0 0 6px ${color}66`,
        }} />
      </div>
    </div>
  );
}
