import React from 'react';

interface AyacuchoMotifProps {
  className?: string;
}

/**
 * Sutil guardilla geométrica andina inspirada en telares ayacuchanos.
 * Mantiene estética sobria, institucional y sin saturación visual.
 */
export const AyacuchoMotif: React.FC<AyacuchoMotifProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden select-none pointer-events-none ${className}`}
    >
      <svg
        viewBox="0 0 600 10"
        preserveAspectRatio="none"
        className="w-full h-2 block"
      >
        <defs>
          <pattern id="ayacucho-fret" width="40" height="10" patternUnits="userSpaceOnUse">
            <rect width="40" height="10" fill="transparent" />
            <polygon points="10,1 18,5 10,9 2,5" fill="#0284C7" fillOpacity="0.35" />
            <polygon points="10,3 14,5 10,7 6,5" fill="#C2410C" fillOpacity="0.7" />
            <path d="M22 5 L30 1 L38 5 L30 9 Z" fill="none" stroke="#00182C" strokeWidth="1" strokeOpacity="0.35" />
            <circle cx="30" cy="5" r="1.2" fill="#0284C7" fillOpacity="0.65" />
          </pattern>
        </defs>
        <rect width="600" height="10" fill="url(#ayacucho-fret)" />
      </svg>
    </div>
  );
};
