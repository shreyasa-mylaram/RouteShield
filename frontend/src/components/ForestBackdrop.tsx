import React from 'react';
import { useTheme } from '../context/ThemeContext';

/**
 * Photorealistic misty pine-forest highway backdrop rendered behind the UI.
 * Uses dedicated Light ("Forest Mist") and Dark ("Midnight Forest") photography
 * with a subtle veil so cards, map controls, and text remain crisp and readable.
 */
export const ForestBackdrop: React.FC = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
    >
      <img
        src={isDark ? '/forest-road-dark.jpg' : '/forest-road-light.jpg'}
        alt=""
        className="w-full h-full object-cover object-bottom transition-opacity duration-300"
      />
      {/* Subtle atmospheric readability veil */}
      <div
        className={
          isDark
            ? 'absolute inset-0 bg-gradient-to-b from-[#0B1D16]/55 via-[#0B1D16]/35 to-[#0B1D16]/25'
            : 'absolute inset-0 bg-gradient-to-b from-[#F4F8F5]/45 via-[#F4F8F5]/20 to-transparent'
        }
      />
    </div>
  );
};
