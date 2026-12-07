import { AssistantSituationMode } from '../types';

interface AssistantAvatarProps {
  mode?: AssistantSituationMode;
  size?: 'sm' | 'lg';
}

export function AssistantAvatar({ mode = 'prevencion', size = 'lg' }: AssistantAvatarProps) {
  const dim = size === 'sm' ? 'w-11 h-11' : 'w-20 h-20 sm:w-24 sm:h-24';
  const badgeColor =
    mode === 'durante'
      ? '#C2410C'
      : mode === 'despues'
      ? '#15803D'
      : mode === 'aprendizaje'
      ? '#0284C7'
      : '#006398';

  return (
    <div
      className={`${dim} shrink-0 rounded-lg bg-sky-soft border border-light-outline-variant flex items-center justify-center p-1.5`}
    >
      <svg
        viewBox="0 0 96 96"
        className="w-full h-full"
        role="img"
        aria-label="Kori, guía preventivo de Huamanga Previene"
      >
        {/* Fondo escudo suave */}
        <circle cx="48" cy="48" r="44" fill="#E7F2FF" />
        {/* Chaleco cívico azul y banda naranja preventiva */}
        <path d="M22 86 C22 65, 34 58, 48 58 C62 58, 74 65, 74 86 Z" fill="#006398" />
        <rect x="33" y="67" width="30" height="7" rx="3" fill="#C2410C" />
        <rect x="44" y="60" width="8" height="24" rx="2" fill="#FFFFFF" opacity="0.9" />
        {/* Rostro amigable */}
        <circle cx="48" cy="41" r="15" fill="#FDE6D8" />
        {/* Casco protector azul con franja naranja */}
        <path d="M31 37 C31 24, 65 24, 65 37 Z" fill="#00182C" />
        <rect x="29" y="34" width="38" height="5" rx="2.5" fill="#C2410C" />
        <circle cx="48" cy="29" r="3.5" fill="#FFFFFF" />
        {/* Ojos y sonrisa */}
        <circle cx="43" cy="42" r="1.8" fill="#00182C" />
        <circle cx="53" cy="42" r="1.8" fill="#00182C" />
        <path d="M43 47 Q48 51 53 47" fill="none" stroke="#00182C" strokeWidth="2" strokeLinecap="round" />
        {/* Indicador de estado/modo */}
        <circle cx="77" cy="21" r="10" fill={badgeColor} stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M77 16 V26 M72 21 H82" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </div>
  );
}
