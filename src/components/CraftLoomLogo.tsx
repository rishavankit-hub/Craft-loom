import { useId } from 'react';

interface CraftLoomLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
  className?: string;
}

export function CraftLoomLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: CraftLoomLogoProps) {
  const gradId = useId();
  const iconDim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-[17px]' : 'text-[19px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconDim} shrink-0`}
      >
        <defs>
          <linearGradient id={gradId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="55%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Colourful Artisan Gradient Tile */}
        <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill={`url(#${gradId})`} />

        {/* Interwoven Warp & Weft Loom Arcs */}
        <path
          d="M11.5 16.5C11.5 12.634 14.634 9.5 18.5 9.5H24.5C27.538 9.5 30 11.962 30 15V15.5"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
        />
        <path
          d="M28.5 23.5C28.5 27.366 25.366 30.5 21.5 30.5H15.5C12.462 30.5 10 28.038 10 25V24.5"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
        />

        {/* Colourful Cross-woven Shuttle Strands */}
        <path
          d="M11.5 20C14.8 15.2 25.2 15.2 28.5 20"
          stroke="#FEF08A"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M28.5 20C25.2 24.8 14.8 24.8 11.5 20"
          stroke="#99F6E4"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Crisp Focal Center */}
        <circle cx="20" cy="20" r="3.1" fill="#FFFFFF" />
        <circle cx="20" cy="20" r="1.3" fill="#6D28D9" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display ${textSize} leading-none font-bold tracking-[-0.03em] text-[var(--text-primary)]`}
        >
          Craft<span className="prism-gradient-text">Loom</span>
        </span>
      )}
    </span>
  );
}
