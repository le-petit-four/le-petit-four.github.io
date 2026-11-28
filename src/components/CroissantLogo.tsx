interface CroissantLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textClassName?: string;
}

// The croissant is a lune: the disc of radius 48 centred at (130, 100) minus
// the disc of radius 40 centred at (152, 84). The two arcs meet at (128, 52)
// and (175, 116.8). See docs/brand.md.
const LUNE = 'M128 52 A48 48 0 1 0 175 116.8 A40 40 0 0 1 128 52 Z';

export default function CroissantLogo({
  size = 32,
  className = '',
  showText = false,
  textClassName = 'text-xl font-bold tracking-tight text-text-primary'
}: CroissantLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="78 48 104 104"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 hover:scale-105"
        aria-hidden="true"
      >
        <path d={LUNE} fill="#D99A4E" stroke="#9C6324" strokeWidth="3" strokeLinejoin="round" />
        <g stroke="#9C6324" strokeWidth="3" strokeLinecap="round">
          <line x1="145.1" y1="123.4" x2="156.1" y2="140.4" />
          <line x1="117.4" y1="104" x2="84.3" y2="114.5" />
          <line x1="114.4" y1="70.3" x2="107.6" y2="57.4" />
        </g>
      </svg>

      {showText && (
        <span className={textClassName}>
          Croissant
        </span>
      )}
    </div>
  );
}
