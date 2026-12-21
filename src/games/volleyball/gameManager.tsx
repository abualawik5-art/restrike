import React, { useState, useEffect } from 'react';
import { VolleyballAppTab } from './types';
import { InteractiveVolleyballSandbox } from './components/InteractiveVolleyballSandbox';
import { VolleyballVisualPipeline } from './components/VolleyballVisualPipeline';
import { VolleyballPhysicsModel } from './components/VolleyballPhysicsModel';
import { VolleyballCodeView } from './components/VolleyballCodeView';
import {
  Gamepad2,
  Compass,
  Calculator,
  Code2,
  Cpu,
  Zap,
  Activity,
  Bug,
  Play,
  Flame,
  Sparkles,
  ArrowRight,
  Trophy,
  ArrowLeft
} from 'lucide-react';

import { Language } from '../../utils/translations';

interface VolleyballGameManagerProps {
  onBackToMenu?: () => void;
  isStandalone?: boolean;
  initialControlMode?: 'camera-motion' | 'keyboard-touch';
  initialTargetPoints?: number;
  language?: Language;
}

export default function VolleyballGameManager({
  onBackToMenu,
  isStandalone = false,
  initialControlMode,
  initialTargetPoints = 10,
  language = 'en',
}: VolleyballGameManagerProps) {
  const [isGameActive, setIsGameActive] = useState<boolean>(true);
  const [isDebug, setIsDebug] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<VolleyballAppTab>('interactive-engine');

  // Keyboard shortcut: Press 'd' to toggle debug mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === 'd' || e.key === 'D') &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setIsDebug((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ----------------------------------------------------
  // GAME ACTIVE VIEW: Shows Fullscreen Canvas Game & HUD
  // ----------------------------------------------------
  if (isGameActive) {
    return (
      <div className="fixed inset-0 w-full h-full bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden select-none z-50">
        <InteractiveVolleyballSandbox
          isStandaloneGame={true}
          isDebug={isDebug}
          initialControlMode={initialControlMode}
          initialTargetPoints={initialTargetPoints}
          language={language}
          onToggleDebug={() => setIsDebug((prev) => !prev)}
          onExitGame={() => {
            if (onBackToMenu) {
              onBackToMenu();
            } else {
              setIsGameActive(false);
            }
          }}
        />
      </div>
    );
  }

  // ----------------------------------------------------
  // HOME PAGE VIEW: Welcome Screen, Live Sandbox & Architecture Tabs
  // ----------------------------------------------------
  const tabs = [
    {
      id: 'interactive-engine' as VolleyballAppTab,
      label: '1. 2.5D Arena & Sandbox',
      icon: Gamepad2,
      badge: '60+ FPS Live',
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      id: 'visual-pipeline' as VolleyballAppTab,
      label: '2. Visual Pipeline Breakdown',
      icon: Compass,
      badge: 'Architecture',
      badgeColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      id: 'mathematical-model' as VolleyballAppTab,
      label: '3. Math & Trajectory Model',
      icon: Calculator,
      badge: 'Formulas & Raycast',
      badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      id: 'code-implementation' as VolleyballAppTab,
      label: '4. Code & Shaders',
      icon: Code2,
      badge: 'TS Engine',
      badgeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
  ];

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      {/* Home Header Bar */}
      <header className="w-full border-b border-slate-800/80 bg-slate-900/80 backdrop-blur-md relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {onBackToMenu && (
              <button
                id="btn-volleyball-back-hub"
                onClick={onBackToMenu}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5 text-xs mr-1"
                title="Return to Arcade Hub"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Hub</span>
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950 font-bold">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  2.5D Pro Volleyball
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Activity className="w-3 h-3 animate-pulse" />
                  60 FPS Engine
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Spatial Positioning & Sweet-Spot Smash Mechanics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              id="btn-toggle-debug-volleyball"
              onClick={() => setIsDebug(!isDebug)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs transition cursor-pointer border ${
                isDebug
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700/80'
              }`}
              title="Toggle Engineering Tabs (Key D)"
            >
              <Bug className="w-3.5 h-3.5 text-amber-400" />
              <span>Tabs: {isDebug ? 'ON' : 'OFF'}</span>
            </button>

            <button
              id="btn-start-volleyball-fullscreen"
              onClick={() => setIsGameActive(true)}
              className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs transition active:scale-95 shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Fullscreen Arena</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 border-t border-slate-800/60 flex overflow-x-auto no-scrollbar gap-1 py-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-volleyball-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono border ${tab.badgeColor}`}>
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main UI layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-8">
        {activeTab === 'interactive-engine' && (
          <InteractiveVolleyballSandbox
            isDebug={isDebug}
            onToggleDebug={() => setIsDebug(!isDebug)}
            onExitGame={() => setIsGameActive(false)}
          />
        )}

        {activeTab === 'visual-pipeline' && <VolleyballVisualPipeline />}
        {activeTab === 'mathematical-model' && <VolleyballPhysicsModel />}
        {activeTab === 'code-implementation' && <VolleyballCodeView />}
      </main>

      <footer className="w-full border-t border-slate-800/80 bg-slate-900/50 py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span>2.5D Pro Volleyball Championship</span>
            <span>•</span>
            <span>Optimized for Low-End Mobile & Desktop Hardware (60 FPS Solid)</span>
          </div>
          <button
            onClick={() => setIsGameActive(true)}
            className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer transition text-xs"
          >
            <span>Play Fullscreen Arena</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>
    </div>
  );
}
export { VolleyballGameManager };
