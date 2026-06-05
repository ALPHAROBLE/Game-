import React from 'react';

export default function SceneBackground({ sceneImage, children }) {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: sceneImage
        ? `url(${sceneImage}) center/cover no-repeat`
        : 'linear-gradient(135deg, #0a0812, #1a0a2e, #0a0812)',
      transition: 'background-image 0.5s ease',
    }}>
      {/* Overlay to darken scene for readability */}
      <div style={{
        position: 'absolute', inset: 0,
        background: sceneImage
          ? 'linear-gradient(to top, #0a081299 0%, transparent 50%, #0a081244 100%)'
          : 'transparent',
      }} />
      <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>
        {children}
      </div>
    </div>
  );
}
