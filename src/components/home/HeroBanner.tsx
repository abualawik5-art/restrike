import { Sparkles, Trophy, Flame, Zap, Star } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { Language, TRANSLATIONS } from '../../utils/translations';

interface HeroBannerProps {
  language: Language;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  language,
}) => {
  const t = TRANSLATIONS[language];
  
  return (
    <div className="relative w-full max-w-5xl mx-auto px-4 pt-4 pb-2 flex flex-col items-center text-center gap-4">
      {/* Floating Animated Cartoon Stars */}
      <div className="absolute top-0 left-8 sm:left-16 text-amber-300 animate-bounce pointer-events-none">
        <Star className="w-8 h-8 fill-amber-300 stroke-slate-900 stroke-[2.5]" />
      </div>
      <div className="absolute top-4 right-10 sm:right-20 text-yellow-300 animate-pulse pointer-events-none rotate-12">
        <Sparkles className="w-8 h-8 stroke-slate-900 stroke-[2.5]" />
      </div>

      {/* Cartoony Pill Badge */}
      <div 
        onClick={() => cartoonyAudio.playCoin()}
        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 border-3 border-slate-900 font-sans font-black text-xs uppercase tracking-wider shadow-[3px_3px_0px_#0f172a] -rotate-1 hover:rotate-0 transition-transform cursor-pointer"
      >
        <Flame className="w-4 h-4 text-slate-950 fill-slate-950 animate-bounce" />
        <span>{t.heroBadge}</span>
        <Sparkles className="w-4 h-4 text-slate-950 animate-spin" />
      </div>

      {/* Main Bold Bright Cartoon Headline */}
      <div className="flex flex-col items-center gap-1.5">
        <h2 className="text-4xl sm:text-6xl font-black tracking-tight text-cyan-300 uppercase font-heading leading-none drop-shadow-[0_4px_0_#0f172a]">
          {t.heroTitle} <span className="text-amber-300 drop-shadow-[0_2px_0_#0f172a]">{t.heroArena}</span>
        </h2>
      </div>
    </div>
  );
};
