interface PetitFourLogoProps {
  size?: number;
  className?: string;
}

// Four glazed cakes on a 2x2 tray: a pale fondant top drips over a deeper
// body, and the last cake has a piped dot. The icing path is in the local
// coordinates of one 43 x 43 cake. See docs/brand.md.
const ICING =
  'M0 15 V9.5 A9.5 9.5 0 0 1 9.5 0 H33.5 A9.5 9.5 0 0 1 43 9.5 V15 Q43 19 40 19 Q36 19 36 23 Q36 28 31.5 28 Q27 28 27 23 V20 Q27 17 22 17 Q17 17 17 20 V21 Q17 25 13 25 Q9 25 9 21 V18 Q9 15 5 15 H0 Z';
const CAKES = [
  { x: 5, y: 5, body: '#ea9fb0', icing: '#f4b6c2' },
  { x: 52, y: 5, body: '#b9d394', icing: '#cfe3b0' },
  { x: 5, y: 52, body: '#bfb1e2', icing: '#d7ccf0' },
  { x: 52, y: 52, body: '#d6336c', icing: '#f27a9c' },
];

export default function PetitFourLogo({ size = 40, className = '' }: PetitFourLogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`shrink-0 ${className}`} aria-hidden="true">
      {CAKES.map(({ x, y, body, icing }) => (
        <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
          <rect width="43" height="43" rx="9.5" fill={body} />
          <path d={ICING} fill={icing} />
        </g>
      ))}
      <circle cx="73.5" cy="62" r="5" fill="var(--color-background)" />
    </svg>
  );
}
