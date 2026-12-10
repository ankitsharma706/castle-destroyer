import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { soundEngine } from './audio/soundEngine';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { AuthPage } from './pages/AuthPage';
import { CampaignMapPage } from './pages/CampaignMapPage';
import { ChapterBriefingPage } from './pages/ChapterBriefingPage';
import { DynastyIntroPage } from './pages/DynastyIntroPage';
import { EndingPage } from './pages/EndingPage';
import { GameplayPage } from './pages/GameplayPage';
import { HomePage } from './pages/HomePage';
import { HowToPlayPage } from './pages/HowToPlayPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { useGameStore } from './store/useGameStore';

export default function App() {
  const settings = useGameStore((s) => s.progress.settings);

  useEffect(() => {
    soundEngine.syncSettings(settings);
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [settings]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/campaign" element={<CampaignMapPage />} />
        <Route path="/dynasty/:dynastyId/intro" element={<DynastyIntroPage />} />
        <Route path="/chapter/:chapterId/briefing" element={<ChapterBriefingPage />} />
        <Route path="/chapter/:chapterId/play" element={<GameplayPage />} />
        <Route path="/ending" element={<EndingPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/how-to-play" element={<HowToPlayPage />} />
        <Route path="/about" element={<AboutProjectPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
