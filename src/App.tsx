import React, { useState, useEffect } from 'react';
import PingPongGameManager from './games/pingPong/gameManager.tsx';
import VolleyballGameManager from './games/volleyball/gameManager.tsx';
import HeadballGameManager from './games/headball/gameManager.tsx';
import CyberStrikeGameManager from './games/cyberStrike/gameManager.tsx';

import { CartoonyHeader } from './components/home/CartoonyHeader';
import { HeroBanner } from './components/home/HeroBanner';
import { GameCardsGrid } from './components/home/GameCardsGrid';
import { SurpriseWheelModal } from './components/home/SurpriseWheelModal';
import { TrophyShelfModal } from './components/home/TrophyShelfModal';
import { HowToPlayModal, GameGuideTab } from './components/home/HowToPlayModal';
import { cartoonyAudio } from './utils/cartoonyAudio';
import { ThemeId, THEMES } from './utils/themeConfig';
import { warmupCamera } from './utils/cameraWarmup';
import { setupMediaPipeLite } from './utils/mediapipeLite';
import { Language } from './utils/translations';

import { CameraPermissionError } from './components/home/CameraPermissionError';

type GameSelection = 'none' | 'ping-pong' | 'volleyball' | 'head-ball' | 'cyber-strike';
type CameraStatus = 'pending' | 'granted' | 'denied';

export default function App() {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('pending');
  const getGameFromUrl = () => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    
    const game = searchParams.get('game') || hashParams.get('game');
    if (game && ['ping-pong', 'volleyball', 'head-ball', 'cyber-strike'].includes(game)) {
      return game as GameSelection;
    }
    return 'none';
  };

  const getModeFromUrl = () => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    return searchParams.get('mode') || hashParams.get('mode') || 'camera-motion';
  };

  const [selectedGame, setSelectedGame] = useState<GameSelection>(getGameFromUrl);
  const [selectedControlMode, setSelectedControlMode] = useState<string>(getModeFromUrl);

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('app_language');
    return (saved === 'ar' || saved === 'en') ? saved : 'en';
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isWheelOpen, setIsWheelOpen] = useState<boolean>(false);
  const [isTrophyOpen, setIsTrophyOpen] = useState<boolean>(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState<boolean>(false);
  const [howToPlayTab, setHowToPlayTab] = useState<GameGuideTab>('ping-pong');

  // Request camera permission & warm up hardware + preload MediaPipe Lite in standby mode
  const handleCameraCheck = async (isRetry = false) => {
    const success = await warmupCamera(isRetry);
    setCameraStatus(success ? 'granted' : 'denied');
  };

  useEffect(() => {
    handleCameraCheck();
    setupMediaPipeLite();
  }, []);

  // Theme selection state with localStorage persistence (Default: 'berry' - Cosmic Berry)
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('cartoony_theme');
    return (saved && saved in THEMES) ? (saved as ThemeId) : 'berry';
  });

  // Handle language changes and RTL
  useEffect(() => {
    document.documentElement.lang = language;
    // CRITICAL: Always keep root direction LTR to ensure window scrollbar stays on the right side
    document.documentElement.dir = 'ltr';
    document.body.dir = 'ltr';
    document.documentElement.style.direction = 'ltr';
    document.body.style.direction = 'ltr';
    localStorage.setItem('app_language', language);
  }, [language]);

  // Handle browser navigation (back/forward)
  useEffect(() => {
    const handleLocationChange = () => {
      setSelectedGame(getGameFromUrl());
      setSelectedControlMode(getModeFromUrl());
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Update URL when game selection changes
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const currentGame = searchParams.get('game') || hashParams.get('game');
    const currentMode = searchParams.get('mode') || hashParams.get('mode');

    if (selectedGame !== 'none') {
      if (currentGame !== selectedGame || currentMode !== selectedControlMode) {
        // If it was a hash link, keep using hash. Otherwise use search.
        if (window.location.hash.includes('game=')) {
          hashParams.set('game', selectedGame);
          hashParams.set('mode', selectedControlMode);
          window.history.pushState({}, '', `${window.location.pathname}${window.location.search}#${hashParams.toString()}`);
        } else {
          searchParams.set('game', selectedGame);
          searchParams.set('mode', selectedControlMode);
          window.history.pushState({}, '', `${window.location.pathname}?${searchParams.toString()}${window.location.hash}`);
        }
      }
    } else {
      // Clear game params if back to menu
      if (searchParams.has('game') || hashParams.has('game')) {
        searchParams.delete('game');
        searchParams.delete('mode');
        hashParams.delete('game');
        hashParams.delete('mode');
        
        let newUrl = window.location.pathname;
        if (searchParams.toString()) newUrl += `?${searchParams.toString()}`;
        if (hashParams.toString()) newUrl += `#${hashParams.toString()}`;
        
        window.history.pushState({}, '', newUrl);
      }
    }
  }, [selectedGame, selectedControlMode]);

  const activeTheme = THEMES[currentTheme];

  // Player stats stored in state
  const [matchesPlayed, setMatchesPlayed] = useState<number>(() => {
    const saved = localStorage.getItem('cartoony_matches_played');
    return saved ? parseInt(saved, 10) : 3;
  });

  const [highRally, setHighRally] = useState<number>(() => {
    const saved = localStorage.getItem('cartoony_high_rally');
    return saved ? parseInt(saved, 10) : 12;
  });

  useEffect(() => {
    cartoonyAudio.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const fullThemeClass = `w-full min-h-screen ${activeTheme.appBg}`;
    document.documentElement.className = fullThemeClass;
    document.body.className = fullThemeClass;
    const rootEl = document.getElementById('root');
    if (rootEl) {
      rootEl.className = fullThemeClass;
    }
  }, [activeTheme]);

  const handleSelectTheme = (theme: ThemeId) => {
    setCurrentTheme(theme);
    localStorage.setItem('cartoony_theme', theme);
  };

  const [selectedTargetPoints, setSelectedTargetPoints] = useState<number>(10);

  const handleSelectGame = (
    game: 'ping-pong' | 'volleyball' | 'head-ball' | 'cyber-strike',
    mode: string = 'camera-motion',
    targetPoints: number = 10
  ) => {
    setSelectedGame(game);
    setSelectedControlMode(mode);
    setSelectedTargetPoints(targetPoints);
    const newCount = matchesPlayed + 1;
    setMatchesPlayed(newCount);
    localStorage.setItem('cartoony_matches_played', newCount.toString());
  };

  if (selectedGame === 'ping-pong') {
    return (
      <PingPongGameManager
        initialControlMode={selectedControlMode as 'camera-motion' | 'mouse-touch' | 'dual-ai'}
        initialTargetPoints={selectedTargetPoints}
        onBackToMenu={() => setSelectedGame('none')}
        language={language}
      />
    );
  }

  if (selectedGame === 'volleyball') {
    return (
      <VolleyballGameManager
        initialControlMode={selectedControlMode as 'camera-motion' | 'keyboard-touch'}
        initialTargetPoints={selectedTargetPoints}
        onBackToMenu={() => setSelectedGame('none')}
        language={language}
      />
    );
  }

  if (selectedGame === 'head-ball') {
    return (
      <HeadballGameManager
        initialControlMode={selectedControlMode as 'camera-motion' | 'keyboard-touch'}
        initialTargetPoints={selectedTargetPoints}
        onBackToMenu={() => setSelectedGame('none')}
        language={language}
      />
    );
  }

  if (selectedGame === 'cyber-strike') {
    return (
      <CyberStrikeGameManager
        initialControlMode={selectedControlMode === 'mouse-touch' ? 'mouse-touch' : 'camera-motion'}
        onBackToMenu={() => setSelectedGame('none')}
        language={language}
      />
    );
  }

  return (
    <div 
      className={`min-h-screen w-full ${activeTheme.appBg} flex flex-col font-sans selection:bg-amber-400 selection:text-slate-950 relative transition-colors duration-300`}
      style={{ direction: 'ltr' }}
    >
      <div 
        className="flex flex-col flex-1"
        dir={language === 'ar' ? 'rtl' : 'ltr'}
      >
        {/* Cartoon Sky Bubbles & Glows */}
        <div className="absolute top-0 left-1/4 w-[35rem] h-[35rem] bg-amber-400/15 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute top-1/3 right-1/4 w-[35rem] h-[35rem] bg-cyan-400/15 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute bottom-10 left-1/3 w-[35rem] h-[35rem] bg-emerald-400/15 rounded-full blur-3xl pointer-events-none -z-10" />

        {/* Cartoony Top Bar */}
        <CartoonyHeader
          currentTheme={currentTheme}
          onSelectTheme={handleSelectTheme}
          language={language}
          onToggleLanguage={() => setLanguage(language === 'en' ? 'ar' : 'en')}
        />

        {/* Main Home Content - section below header with 30px top and bottom padding */}
        <main className="max-w-6xl w-full mx-auto flex-1 flex flex-col items-center justify-evenly pt-[30px] pb-[30px] px-4 gap-2 sm:gap-3 min-h-0">
          {/* Hero Title & Stats Banner */}
          <HeroBanner
            language={language}
          />

          {/* 3 Cartoony Game Arena Cards */}
          <GameCardsGrid
            onSelectGame={handleSelectGame}
            currentTheme={currentTheme}
            language={language}
            onOpenHowToPlay={(game) => {
              setHowToPlayTab(game);
              setIsHowToPlayOpen(true);
            }}
          />
        </main>
      </div>

      {/* Modals */}
      <HowToPlayModal
        isOpen={isHowToPlayOpen}
        initialTab={howToPlayTab}
        language={language}
        onClose={() => setIsHowToPlayOpen(false)}
        onSelectGame={(game) => {
          setIsHowToPlayOpen(false);
          handleSelectGame(game);
        }}
      />

      <SurpriseWheelModal
        isOpen={isWheelOpen}
        onClose={() => setIsWheelOpen(false)}
        language={language}
        onSelectGame={(game) => {
          setIsWheelOpen(false);
          handleSelectGame(game);
        }}
      />

      <TrophyShelfModal
        isOpen={isTrophyOpen}
        onClose={() => setIsTrophyOpen(false)}
        language={language}
        matchesPlayed={matchesPlayed}
        highRally={highRally}
      />

      {cameraStatus === 'denied' && (
        <CameraPermissionError 
          language={language} 
          onRetry={() => handleCameraCheck(true)} 
        />
      )}
    </div>
  );
}
