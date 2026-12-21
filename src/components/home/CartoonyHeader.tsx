import { Gamepad2, Palette, Globe } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { ThemeId, THEMES } from '../../utils/themeConfig';
import { Language, TRANSLATIONS } from '../../utils/translations';

interface CartoonyHeaderProps {
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  language: Language;
  onToggleLanguage: () => void;
}

const THEME_CYCLE: ThemeId[] = ['berry', 'vibrant', 'bubblegum', 'rainbow', 'tropical'];

export const CartoonyHeader: React.FC<CartoonyHeaderProps> = ({
  currentTheme,
  onSelectTheme,
  language,
  onToggleLanguage,
}) => {
  const activeTheme = THEMES[currentTheme];
  const t = TRANSLATIONS[language];

  const handleCycleTheme = () => {
    cartoonyAudio.playCoin();
    const currentIndex = THEME_CYCLE.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % THEME_CYCLE.length;
    onSelectTheme(THEME_CYCLE[nextIndex]);
  };

  return (
    <header className={`w-full ${activeTheme.headerBg} ${activeTheme.headerBorder} relative z-20 transition-colors duration-300`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
        {/* Cartoon Logo / Brand */}
        <div 
          onClick={() => cartoonyAudio.playCoin()}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-400 border-3 border-slate-900 flex items-center justify-center text-slate-950 font-black shadow-[4px_4px_0px_#0f172a] -rotate-3 group-hover:rotate-0 group-hover:scale-105 transition-all duration-200">
            <Gamepad2 className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.5] text-slate-950" />
            <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-slate-900 animate-ping" />
            <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-slate-900" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-black tracking-wider uppercase font-heading drop-shadow-[0_2px_0_#0f172a]">
                <span className={activeTheme.accentText}>{t.appTitle}</span>
              </h1>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Language Toggle Button */}
          <button
            onClick={() => {
              cartoonyAudio.playPop();
              onToggleLanguage();
            }}
            onMouseEnter={() => cartoonyAudio.playHover()}
            className="px-3 sm:px-4 py-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white border-3 border-slate-900 text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-[3px_3px_0px_#0f172a] active:translate-y-0.5 active:shadow-[1px_1px_0px_#0f172a]"
            title="Switch Language"
          >
            <Globe className="w-4 h-4 text-white stroke-[2.5]" />
            <span className="uppercase font-sans">{t.currentLanguage}</span>
          </button>

          {/* Theme Palette Icon Button */}
          <button
            onClick={handleCycleTheme}
            onMouseEnter={() => cartoonyAudio.playHover()}
            className="p-2 sm:p-2.5 rounded-2xl bg-purple-300 hover:bg-purple-200 text-slate-950 border-3 border-slate-900 transition-all cursor-pointer shadow-[3px_3px_0px_#0f172a] active:translate-y-0.5 active:shadow-[1px_1px_0px_#0f172a] flex items-center justify-center"
            title={`Theme: ${activeTheme.name} (Click to change theme)`}
            aria-label={`Change theme, current: ${activeTheme.name}`}
          >
            <Palette className="w-5 h-5 text-slate-950 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </header>
  );
};
