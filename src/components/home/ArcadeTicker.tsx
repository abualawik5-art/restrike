import { Activity, Gamepad2, Bot, Sparkles } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { Language, TRANSLATIONS } from '../../utils/translations';

interface ArcadeTickerProps {
  language: Language;
}

export const ArcadeTicker: React.FC<ArcadeTickerProps> = ({ language }) => {
  const t = TRANSLATIONS[language];
  
  return (
    <div className="w-full max-w-5xl mx-auto px-4 my-2">
      <div 
        onClick={() => cartoonyAudio.playHover()}
        className="w-full rounded-2xl bg-amber-400 border-3 border-slate-900 p-3.5 flex flex-wrap items-center justify-around gap-4 text-xs font-sans font-black text-slate-950 shadow-[4px_4px_0px_#0f172a] cursor-pointer hover:bg-amber-300 transition-colors"
      >
        <span className="flex items-center gap-1.5 text-emerald-600 font-bold">
          <Activity className="w-4 h-4" />
          <span>{t.tickerMotion}</span>
        </span>

        <span className="flex items-center gap-1.5">
          <Gamepad2 className="w-4 h-4 text-slate-950" />
          <span>{t.tickerPhysics}</span>
        </span>

        <span className="flex items-center gap-1.5">
          <Bot className="w-4 h-4 text-slate-950" />
          <span>{t.tickerAI}</span>
        </span>

        <span className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-slate-950 animate-spin" />
          <span>{t.tickerDevice}</span>
        </span>
      </div>
    </div>
  );
};
