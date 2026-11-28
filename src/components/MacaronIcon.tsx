interface MacaronIconProps {
  width?: number;
  className?: string;
}

/** A macaron seen from the side: shell, filling, shell (Framboise). */
export default function MacaronIcon({ width = 80, className = '' }: MacaronIconProps) {
  return (
    <svg width={width} height={(width * 56) / 80} viewBox="0 0 80 56" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect x="4" y="6" width="72" height="20" rx="10" fill="#f4b6c2" />
      <rect x="7" y="25" width="66" height="7" rx="3" fill="#d6336c" />
      <rect x="4" y="31" width="72" height="18" rx="9" fill="#f4b6c2" />
    </svg>
  );
}
