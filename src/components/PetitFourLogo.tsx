interface PetitFourLogoProps {
  size?: number;
  className?: string;
}

/** Four iced squares on a 2x2 tray, the last with a piped dot. See docs/brand.md. */
export default function PetitFourLogo({ size = 40, className = '' }: PetitFourLogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect x="6" y="6" width="42" height="42" rx="9" fill="#f4b6c2" />
      <rect x="52" y="6" width="42" height="42" rx="9" fill="#cfe3b0" />
      <rect x="6" y="52" width="42" height="42" rx="9" fill="#d7ccf0" />
      <rect x="52" y="52" width="42" height="42" rx="9" fill="#d6336c" />
      <circle cx="73" cy="73" r="6" fill="var(--color-background)" />
    </svg>
  );
}
