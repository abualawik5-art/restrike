export type ThemeId = 'vibrant' | 'bubblegum' | 'rainbow' | 'tropical' | 'berry';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  icon: string;
  badge: string;
  appBg: string;
  headerBg: string;
  headerBorder: string;
  headerText: string;
  accentText: string;
  cardStyle: 'cartoon';
  pingPongCardBg: string;
  pingPongCardText: string;
  pingPongBtnBg: string;
  volleyballCardBg: string;
  volleyballCardText: string;
  volleyballBtnBg: string;
  headBallCardBg: string;
  headBallCardText: string;
  headBallBtnBg: string;
  footerBg: string;
  footerText: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  vibrant: {
    id: 'vibrant',
    name: 'Vibrant Cartoon',
    icon: '🎨',
    badge: 'Royal Indigo & Sky Pop',
    appBg: 'bg-gradient-to-br from-indigo-700 via-purple-700 to-sky-600 text-slate-100',
    headerBg: 'bg-indigo-950/85 backdrop-blur-md',
    headerBorder: 'border-b-4 border-slate-900 shadow-[0_4px_0_#0f172a]',
    headerText: 'text-white',
    accentText: 'text-amber-300',
    cardStyle: 'cartoon',
    pingPongCardBg: 'bg-emerald-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    pingPongCardText: 'text-slate-950',
    pingPongBtnBg: 'bg-amber-300 hover:bg-amber-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    volleyballCardBg: 'bg-cyan-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    volleyballCardText: 'text-slate-950',
    volleyballBtnBg: 'bg-amber-300 hover:bg-amber-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    headBallCardBg: 'bg-amber-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    headBallCardText: 'text-slate-950',
    headBallBtnBg: 'bg-cyan-300 hover:bg-cyan-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    footerBg: 'bg-indigo-950/90 border-t-4 border-slate-900',
    footerText: 'text-amber-300',
  },

  bubblegum: {
    id: 'bubblegum',
    name: 'Bubblegum Sunset',
    icon: '🍬',
    badge: 'Fuchsia & Sunset Pop',
    appBg: 'bg-gradient-to-br from-rose-500 via-purple-600 to-amber-500 text-slate-100',
    headerBg: 'bg-rose-950/85 backdrop-blur-md',
    headerBorder: 'border-b-4 border-slate-900 shadow-[0_4px_0_#0f172a]',
    headerText: 'text-white',
    accentText: 'text-pink-300',
    cardStyle: 'cartoon',
    pingPongCardBg: 'bg-teal-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    pingPongCardText: 'text-slate-950',
    pingPongBtnBg: 'bg-pink-300 hover:bg-pink-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    volleyballCardBg: 'bg-pink-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    volleyballCardText: 'text-slate-950',
    volleyballBtnBg: 'bg-yellow-300 hover:bg-yellow-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    headBallCardBg: 'bg-amber-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    headBallCardText: 'text-slate-950',
    headBallBtnBg: 'bg-pink-300 hover:bg-pink-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    footerBg: 'bg-rose-950/90 border-t-4 border-slate-900',
    footerText: 'text-pink-300',
  },

  rainbow: {
    id: 'rainbow',
    name: 'Rainbow Candy',
    icon: '🌈',
    badge: 'Electric Lime & Candy Pop',
    appBg: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-sky-500 text-slate-100',
    headerBg: 'bg-emerald-950/85 backdrop-blur-md',
    headerBorder: 'border-b-4 border-slate-900 shadow-[0_4px_0_#0f172a]',
    headerText: 'text-white',
    accentText: 'text-amber-300',
    cardStyle: 'cartoon',
    pingPongCardBg: 'bg-yellow-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    pingPongCardText: 'text-slate-950',
    pingPongBtnBg: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    volleyballCardBg: 'bg-emerald-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    volleyballCardText: 'text-slate-950',
    volleyballBtnBg: 'bg-amber-300 hover:bg-amber-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    headBallCardBg: 'bg-purple-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    headBallCardText: 'text-slate-950',
    headBallBtnBg: 'bg-yellow-300 hover:bg-yellow-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    footerBg: 'bg-emerald-950/90 border-t-4 border-slate-900',
    footerText: 'text-amber-300',
  },

  tropical: {
    id: 'tropical',
    name: 'Tropical Splash',
    icon: '🏄',
    badge: 'Cyan & Coral Reef',
    appBg: 'bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 text-slate-100',
    headerBg: 'bg-cyan-950/85 backdrop-blur-md',
    headerBorder: 'border-b-4 border-slate-900 shadow-[0_4px_0_#0f172a]',
    headerText: 'text-white',
    accentText: 'text-yellow-300',
    cardStyle: 'cartoon',
    pingPongCardBg: 'bg-orange-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    pingPongCardText: 'text-slate-950',
    pingPongBtnBg: 'bg-yellow-300 hover:bg-yellow-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    volleyballCardBg: 'bg-yellow-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    volleyballCardText: 'text-slate-950',
    volleyballBtnBg: 'bg-cyan-300 hover:bg-cyan-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    headBallCardBg: 'bg-cyan-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    headBallCardText: 'text-slate-950',
    headBallBtnBg: 'bg-orange-400 hover:bg-orange-300 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    footerBg: 'bg-cyan-950/90 border-t-4 border-slate-900',
    footerText: 'text-yellow-300',
  },

  berry: {
    id: 'berry',
    name: 'Cosmic Berry',
    icon: '🍇',
    badge: 'Violet & Emerald Burst',
    appBg: 'bg-gradient-to-br from-purple-600 via-pink-600 to-indigo-600 text-slate-100',
    headerBg: 'bg-purple-950/85 backdrop-blur-md',
    headerBorder: 'border-b-4 border-slate-900 shadow-[0_4px_0_#0f172a]',
    headerText: 'text-white',
    accentText: 'text-cyan-300',
    cardStyle: 'cartoon',
    pingPongCardBg: 'bg-pink-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    pingPongCardText: 'text-slate-950',
    pingPongBtnBg: 'bg-cyan-300 hover:bg-cyan-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    volleyballCardBg: 'bg-emerald-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    volleyballCardText: 'text-slate-950',
    volleyballBtnBg: 'bg-yellow-300 hover:bg-yellow-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    headBallCardBg: 'bg-amber-300 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]',
    headBallCardText: 'text-slate-950',
    headBallBtnBg: 'bg-purple-300 hover:bg-purple-200 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a]',
    footerBg: 'bg-purple-950/90 border-t-4 border-slate-900',
    footerText: 'text-cyan-300',
  },
};
