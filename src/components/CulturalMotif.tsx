import React from 'react';

/**
 * Subtle Ayacucho Andean geometric textile hairline border motif (Chakana / Awapa step-fret rhythm).
 * Designed cleanly to honor local cultural identity without compromising contrast or visual clarity.
 */
export const CulturalMotif: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`w-full h-1.5 overflow-hidden bg-slate-100 border-y border-slate-200/70 ${className}`}
    >
      <svg
        className="w-full h-full"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="ayacucho-awapa" width="32" height="6" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="32" height="6" fill="#eff6ff" />
            <rect x="0" y="0" width="8" height="6" fill="#0d52b2" />
            <rect x="8" y="2" width="4" height="2" fill="#0ea5e9" />
            <rect x="12" y="0" width="4" height="6" fill="#ffffff" />
            <rect x="16" y="1" width="4" height="4" fill="#ea580c" />
            <rect x="20" y="0" width="4" height="6" fill="#ffffff" />
            <rect x="24" y="2" width="4" height="2" fill="#0ea5e9" />
            <rect x="28" y="0" width="4" height="6" fill="#1e3a8a" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#ayacucho-awapa)" />
      </svg>
    </div>
  );
};
