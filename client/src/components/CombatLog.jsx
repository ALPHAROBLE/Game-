import React, { useEffect, useRef } from 'react';

const TYPE_STYLES = {
  damage: { color: '#e74c3c', icon: '⚔' },
  attack: { color: '#e74c3c', icon: '💥' },
  heal: { color: '#27ae60', icon: '✚' },
  ability: { color: '#c9a84c', icon: '✦' },
  info: { color: '#8a7a9a', icon: '◆' },
  chat: { color: '#3498db', icon: '◈' },
};

export default function CombatLog({ log = [], title = 'Combat Log' }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [log]);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%',
      background: 'linear-gradient(180deg, #16092a, #0d0620)',
      border: '1px solid #3a2050',
      borderRadius: 6,
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '8px 12px',
        fontFamily: 'Cinzel, serif',
        fontSize: 10,
        letterSpacing: '0.15em',
        color: '#c9a84c',
        borderBottom: '1px solid #3a2050',
        background: '#1a0a2e',
        flexShrink: 0,
      }}>
        {title}
      </div>
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}>
        {log.length === 0 && (
          <div style={{ color: '#3a2050', fontSize: 12, textAlign: 'center', marginTop: 20, fontStyle: 'italic' }}>
            No events yet...
          </div>
        )}
        {log.map((entry, i) => {
          const style = TYPE_STYLES[entry.type] || TYPE_STYLES.info;
          const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          return (
            <div key={entry.id || i} className="anim-fadein" style={{
              fontSize: 12,
              lineHeight: 1.4,
              padding: '4px 6px',
              background: '#12082099',
              borderRadius: 3,
              borderLeft: `2px solid ${style.color}`,
            }}>
              <span style={{ color: '#3a2050', fontSize: 9, marginRight: 4 }}>{time}</span>
              <span style={{ color: style.color }}>{style.icon} </span>
              <span style={{ color: '#c9a84c', fontWeight: 600 }}>{entry.actor}</span>
              {' '}
              <span style={{ color: '#8a7a9a' }}>{entry.action}</span>
              {entry.target && (
                <> <span style={{ color: '#d4c5e2' }}>{entry.target}</span></>
              )}
              {entry.value > 0 && (
                <span style={{ color: style.color, fontWeight: 600 }}> [{entry.value}]</span>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
