import React from 'react';
import { CyberStrikeArena } from './components/CyberStrikeArena';
import { CyberStrikeControlMode } from './types';
import { Language } from '../../utils/translations';

interface CyberStrikeGameManagerProps {
  onBackToMenu?: () => void;
  initialControlMode?: CyberStrikeControlMode;
  language?: Language;
}

export default function CyberStrikeGameManager({
  onBackToMenu,
  language = 'en',
}: CyberStrikeGameManagerProps) {
  return (
    <CyberStrikeArena
      initialControlMode="mouse-touch"
      language={language}
      onExitGame={() => {
        if (onBackToMenu) onBackToMenu();
      }}
    />
  );
}
