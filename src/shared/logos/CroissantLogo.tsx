interface CroissantLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textClassName?: string;
}

// The croissant is five flat bands laid along a crescent with small gaps
// between them and no outlines, pale gold at the tips and crust in between.
// Each band is stroked in its own colour, which rounds its corners. The paths
// follow the construction in docs/brand/marks.md;
// docs/brand/croissant-tiled.svg is the same drawing.
const BANDS = [
  { d: 'M36.5 159.2 L34.6 156.7 L32.7 154.1 L31.0 151.3 L29.5 148.4 L28.2 145.4 L27.3 142.2 L26.6 139.1 L26.4 135.9 L26.6 132.7 L27.1 129.6 L28.0 126.6 L29.3 123.7 L30.8 121.0 L32.6 118.4 L62.2 133.1 L61.5 134.7 L60.9 136.4 L60.2 138.0 L59.5 139.6 L58.8 141.2 L58.1 142.8 L57.3 144.5 L56.5 146.2 L55.6 147.9 L54.7 149.7 L53.9 151.5 L53.1 153.5 L52.4 155.4 L51.7 157.5 Z', fill: '#F2C27B' },
  { d: 'M35.7 109.4 L36.0 105.8 L36.5 102.0 L37.4 98.4 L38.5 94.8 L40.0 91.4 L41.9 88.3 L44.2 85.5 L46.8 83.0 L49.7 80.9 L52.8 79.2 L56.2 77.9 L59.7 76.9 L63.3 76.4 L67.0 76.1 L84.8 117.0 L83.6 118.1 L82.4 119.1 L81.2 120.2 L80.0 121.2 L78.8 122.1 L77.6 123.0 L76.3 123.8 L74.9 124.5 L73.5 125.2 L72.0 126.0 L70.4 126.7 L68.8 127.5 L67.2 128.3 L65.6 129.2 Z', fill: '#D99A4E' },
  { d: 'M76.3 72.0 L79.2 69.5 L82.3 67.1 L85.6 65.0 L89.0 63.3 L92.6 62.1 L96.3 61.3 L100.0 61.0 L103.7 61.3 L107.4 62.1 L111.0 63.3 L114.4 65.0 L117.7 67.1 L120.8 69.5 L123.7 72.0 L110.7 115.7 L109.1 116.0 L107.4 116.3 L105.9 116.6 L104.4 116.9 L102.9 117.1 L101.4 117.3 L100.0 117.3 L98.6 117.3 L97.1 117.1 L95.6 116.9 L94.1 116.6 L92.6 116.3 L90.9 116.0 L89.3 115.7 Z', fill: '#E9B56C' },
  { d: 'M133.0 76.1 L136.7 76.4 L140.3 76.9 L143.8 77.9 L147.2 79.2 L150.3 80.9 L153.2 83.0 L155.8 85.5 L158.1 88.3 L160.0 91.4 L161.5 94.8 L162.6 98.4 L163.5 102.0 L164.0 105.8 L164.3 109.4 L134.4 129.2 L132.8 128.3 L131.2 127.5 L129.6 126.7 L128.0 126.0 L126.5 125.2 L125.1 124.5 L123.7 123.8 L122.4 123.0 L121.2 122.1 L120.0 121.2 L118.8 120.2 L117.6 119.1 L116.4 118.1 L115.2 117.0 Z', fill: '#D99A4E' },
  { d: 'M167.4 118.4 L169.2 121.0 L170.7 123.7 L172.0 126.6 L172.9 129.6 L173.4 132.7 L173.6 135.9 L173.4 139.1 L172.7 142.2 L171.8 145.4 L170.5 148.4 L169.0 151.3 L167.3 154.1 L165.4 156.7 L163.5 159.2 L148.3 157.5 L147.6 155.4 L146.9 153.5 L146.1 151.5 L145.3 149.7 L144.4 147.9 L143.5 146.2 L142.7 144.5 L141.9 142.8 L141.2 141.2 L140.5 139.6 L139.8 138.0 L139.1 136.4 L138.5 134.7 L137.8 133.1 Z', fill: '#F2C27B' },
];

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
        viewBox="22 32 156 156"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 hover:scale-105"
        aria-hidden="true"
      >
        <g strokeWidth="5" strokeLinejoin="round">
          {BANDS.map(({ d, fill }) => (
            <path key={d} d={d} fill={fill} stroke={fill} />
          ))}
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
