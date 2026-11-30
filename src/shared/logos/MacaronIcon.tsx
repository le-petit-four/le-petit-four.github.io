interface MacaronIconProps {
  width?: number;
  className?: string;
}

// Slanted ruffle ticks across one foot, starting at its top edge y.
const ticks = (y: number) =>
  Array.from({ length: 15 }, (_, i) => (
    <line key={i} x1={11 + i * 4.2} y1={y + 1.8} x2={10 + i * 4.2} y2={y + 4.2} />
  ));

/**
 * A macaron seen from the side (Framboise): domed shells, each on a ruffled
 * foot, around the filling. Symmetric about y = 28 with 4 px margins:
 * dome 13 | foot 6 | filling 10 | foot 6 | dome 13. See docs/brand/marks.md.
 */
export default function MacaronIcon({ width = 80, className = '' }: MacaronIconProps) {
  return (
    <svg width={width} height={(width * 56) / 80} viewBox="0 0 80 56" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M6 17 C6 0 74 0 74 17 Z" fill="#f4b6c2" />
      <path d="M6 39 C6 56 74 56 74 39 Z" fill="#f4b6c2" />
      <rect x="5" y="17" width="70" height="6" rx="3" fill="#ea9fb0" />
      <rect x="5" y="33" width="70" height="6" rx="3" fill="#ea9fb0" />
      <g stroke="#dc8399" strokeWidth="1.6" strokeLinecap="round">
        {ticks(17)}
        {ticks(33)}
      </g>
      <rect x="9" y="23" width="62" height="10" rx="5" fill="#d6336c" />
    </svg>
  );
}
