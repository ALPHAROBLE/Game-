import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './views/LandingPage.jsx';
import DMDashboard from './views/DMDashboard.jsx';
import PlayerView from './views/PlayerView.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dm" element={<DMDashboard />} />
        <Route path="/player/:slot" element={<PlayerView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
