interface ManifoldLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textClassName?: string;
}

export default function ManifoldLogo({
  size = 32,
  className = '',
  showText = false,
  textClassName = 'text-xl font-bold tracking-tight text-text-primary'
}: ManifoldLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 hover:scale-105"
      >
        <defs>
          {/* Background Glow */}
          <radialGradient id="m-bg-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
          </radialGradient>

          {/* Purple Gradient (Left Wing) */}
          <linearGradient id="m-purple" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D8B4FE" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>

          {/* Cyan Gradient (Right Wing) */}
          <linearGradient id="m-cyan" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>

          {/* Surface Facet Fills */}
          <linearGradient id="m-facet-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.05" />
          </linearGradient>

          <linearGradient id="m-facet-right" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Ambient Glow */}
        <circle cx="256" cy="256" r="240" fill="url(#m-bg-glow)" />

        {/* Manifold 3D Coordinate Grid M */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Left Isometric Pillar Facet */}
          <polygon points="96,120 176,80 176,416 96,376" fill="url(#m-facet-left)" stroke="url(#m-purple)" strokeWidth="16" />

          {/* Right Isometric Pillar Facet */}
          <polygon points="416,120 336,80 336,416 416,376" fill="url(#m-facet-right)" stroke="url(#m-cyan)" strokeWidth="16" />

          {/* Central V-Dip Mesh Surface */}
          <polygon points="176,80 256,260 336,80 256,360" fill="url(#m-facet-left)" stroke="url(#m-purple)" strokeWidth="14" strokeOpacity="0.9" />

          {/* Coordinate Grid Lines (Left Wing) */}
          <line x1="96" y1="184" x2="176" y2="144" stroke="url(#m-purple)" strokeWidth="6" strokeOpacity="0.65" />
          <line x1="96" y1="248" x2="176" y2="208" stroke="url(#m-purple)" strokeWidth="6" strokeOpacity="0.65" />
          <line x1="96" y1="312" x2="176" y2="272" stroke="url(#m-purple)" strokeWidth="6" strokeOpacity="0.65" />

          {/* Coordinate Grid Lines (Right Wing) */}
          <line x1="416" y1="184" x2="336" y2="144" stroke="url(#m-cyan)" strokeWidth="6" strokeOpacity="0.65" />
          <line x1="416" y1="248" x2="336" y2="208" stroke="url(#m-cyan)" strokeWidth="6" strokeOpacity="0.65" />
          <line x1="416" y1="312" x2="336" y2="272" stroke="url(#m-cyan)" strokeWidth="6" strokeOpacity="0.65" />

          {/* Parametric Manifold Contour Curves */}
          <path d="M 176 160 Q 256 300 336 160" stroke="#38BDF8" strokeWidth="8" fill="none" strokeOpacity="0.9" />
          <path d="M 176 240 Q 256 370 336 240" stroke="#8B5CF6" strokeWidth="8" fill="none" strokeOpacity="0.9" />
          <path d="M 176 320 Q 256 426 336 320" stroke="#C084FC" strokeWidth="8" fill="none" strokeOpacity="0.8" />

          {/* Glowing Coordinate Vertex Nodes */}
          <circle cx="96" cy="120" r="10" fill="#F3E8FF" />
          <circle cx="176" cy="80" r="11" fill="#D8B4FE" />
          <circle cx="256" cy="260" r="13" fill="#38BDF8" />
          <circle cx="336" cy="80" r="11" fill="#A5F3FC" />
          <circle cx="416" cy="120" r="10" fill="#CFFAFE" />
          <circle cx="256" cy="360" r="11" fill="#8B5CF6" />
          <circle cx="96" cy="376" r="10" fill="#8B5CF6" />
          <circle cx="416" cy="376" r="10" fill="#06B6D4" />
        </g>
      </svg>

      {showText && (
        <span className={textClassName}>
          Manifold
        </span>
      )}
    </div>
  );
}
