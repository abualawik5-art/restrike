import React, { useState, useEffect } from 'react';
import arenaBgUrl from '../../assets/images/ping_pong_arena_1789911991558.jpg';
import { AppTab } from './types';
import { InteractiveSandbox } from './components/InteractiveSandbox';
import { VisualPipelineBreakdown } from './components/VisualPipelineBreakdown';
import { MathematicalPhysicsModel } from './components/MathematicalPhysicsModel';
import { CodeImplementationView } from './components/CodeImplementationView';
import {
  Gamepad2,
  Compass,
  Calculator,
  Code2,
  Cpu,
  Zap,
  Activity,
  ChevronRight,
  Bug,
  Play,
  Flame,
  Sparkles,
  ShieldCheck,
  Trophy,
  Bot,
  Sliders,
  Layers,
  ArrowRight
} from 'lucide-react';

import { Language } from '../../utils/translations';

interface GameManagerProps {
  onBackToMenu?: () => void;
  initialControlMode?: 'camera-motion' | 'mouse-touch' | 'dual-ai';
  initialTargetPoints?: number;
  language?: Language;
}

export default function GameManager({
  onBackToMenu,
  initialControlMode,
  initialTargetPoints = 10,
  language = 'en',
}: GameManagerProps = {}) {
  const [isGameActive, setIsGameActive] = useState<boolean>(true);
  const [isDebug, setIsDebug] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<AppTab>('interactive-engine');

  // Preload arena background image as soon as Ping Pong hub mounts
  useEffect(() => {
    const img = new Image();
    img.src = arenaBgUrl;
  }, []);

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
  // GAME ACTIVE VIEW: Shows ONLY the Canvas Game & HUD
  // ----------------------------------------------------
  if (isGameActive) {
    return (
      <div className="fixed inset-0 w-full h-full bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden select-none z-50">
        <InteractiveSandbox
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
  // HOME PAGE VIEW: Welcome Screen & Start Game CTA
  // ----------------------------------------------------
  const tabs = [
    {
      id: 'interactive-engine' as AppTab,
      label: '1. Playable 2.5D Engine & Sandbox',
      icon: Gamepad2,
      badge: '60+ FPS Live',
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      id: 'visual-pipeline' as AppTab,
      label: '2. Visual Pipeline Breakdown',
      icon: Compass,
      badge: 'Architecture',
      badgeColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      id: 'mathematical-model' as AppTab,
      label: '3. Mathematical & Physics Model',
      icon: Calculator,
      badge: 'Formulas & Raycast',
      badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      id: 'code-implementation' as AppTab,
      label: '4. Code & Shaders',
      icon: Code2,
      badge: 'TS + GLSL',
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
                id="btn-pingpong-back-hub"
                onClick={onBackToMenu}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5 text-xs mr-1"
                title="Return to Arcade Hub"
              >
                <ArrowRight className="w-4 h-4 rotate-180" />
                <span className="hidden sm:inline">Hub</span>
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950 font-bold">
              <Cpu className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  2.5D Ping Pong Arcade
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Activity className="w-3 h-3 animate-pulse" />
                  60 FPS Engine
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pseudo-3D Hybrid Rendering & Physics Architecture
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              id="btn-toggle-debug-home"
              onClick={() => setIsDebug(!isDebug)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs transition cursor-pointer border ${
                isDebug
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 border-slate-700/80'
              }`}
              title="Toggle Developer Debug Panel (Key D)"
            >
              <Bug className="w-3.5 h-3.5 text-amber-400" />
              <span>Debug: {isDebug ? 'ON' : 'OFF'}</span>
            </button>

            <button
              id="btn-start-game-header"
              onClick={() => setIsGameActive(true)}
              className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs transition active:scale-95 shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Game</span>
            </button>
          </div>
        </div>

        {/* Global Navigation Tabs (Visible when Debug Mode is ON) */}
        {isDebug && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 border-t border-slate-800/60 flex overflow-x-auto no-scrollbar gap-1 py-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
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
        )}
      </header>

      {/* Main Home Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-10">
        {!isDebug ? (
          <>
            {/* Hero Banner Section */}
            <section className="relative w-full rounded-3xl border-2 border-emerald-500/30 bg-gradient-to-b from-slate-900/90 via-slate-900/80 to-slate-950 p-8 sm:p-12 overflow-hidden shadow-2xl flex flex-col items-center text-center gap-6">
              {/* Subtle background glow grid */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.18),transparent_70%)] pointer-events-none" />

              {/* Status Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold shadow-sm">
                <Sparkles className="w-4 h-4" />
                <span>2.5D ARCADE TABLE TENNIS</span>
              </div>

              {/* Hero Title */}
              <div className="max-w-2xl flex flex-col gap-3">
                <h2 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
                  Ready to Play <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">Ping Pong</span>?
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-medium">
                  Fast-paced 2.5D rallies with spin physics, smart 3-point aim targeting & 60 FPS performance.
                </p>
              </div>

              {/* Primary Start Game CTA Button */}
              <div className="flex flex-col sm:flex-row items-center gap-4 mt-2">
                <button
                  id="btn-start-game"
                  onClick={() => setIsGameActive(true)}
                  className="group relative flex items-center gap-3 px-10 py-4.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 font-black text-lg sm:text-xl shadow-xl shadow-emerald-500/30 hover:shadow-emerald-500/50 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-950/90 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                  <span>START MATCH NOW</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>

              {/* Quick Info Badges */}
              <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-slate-400 font-mono pt-4 border-t border-slate-800/80 w-full max-w-xl">
                <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <Zap className="w-3.5 h-3.5" />
                  60 FPS Smooth
                </span>
                <span className="flex items-center gap-1.5 font-bold text-cyan-400">
                  <Bot className="w-3.5 h-3.5" />
                  Dual AI & Manual Play
                </span>
                <span className="flex items-center gap-1.5 font-bold text-amber-400">
                  <Flame className="w-3.5 h-3.5" />
                  3-Zone Court Shots
                </span>
              </div>
            </section>

            {/* Feature Cards Grid */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col gap-3 hover:border-slate-700 transition">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Full Canvas Game Mode</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Clicking <strong>"Start Game"</strong> launches a clean gameplay area focused entirely on the court canvas with an instant <strong>"X" Exit Button</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col gap-3 hover:border-slate-700 transition">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold">
                  <Sliders className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Dual AI & Manual Control</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Toggle seamlessly between automated Dual-AI trajectory simulation or manual pointer/touch paddle control to defend your side.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col gap-3 hover:border-slate-700 transition">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 font-bold">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Analytical Shading & Physics</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Features contact shadows, Blinn-Phong specular highlights, magnus effect spin curves, and low-end mobile optimization.
                </p>
              </div>
            </section>
          </>
        ) : (
          /* Debug Engineering Tabs Content */
          <>
            {activeTab === 'interactive-engine' && (
              <InteractiveSandbox
                isDebug={true}
                onToggleDebug={() => setIsDebug(false)}
                onExitGame={() => setIsGameActive(false)}
              />
            )}
            {activeTab === 'visual-pipeline' && <VisualPipelineBreakdown />}
            {activeTab === 'mathematical-model' && <MathematicalPhysicsModel />}
            {activeTab === 'code-implementation' && <CodeImplementationView />}
          </>
        )}
      </main>

      {/* Home Footer */}
      <footer className="w-full border-t border-slate-800/80 bg-slate-900/50 py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span>2.5D Ping Pong Arcade</span>
            <span>•</span>
            <span>Optimized for Low-End Mobile & Desktop Browsers</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsGameActive(true)}
              className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Play Now</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
