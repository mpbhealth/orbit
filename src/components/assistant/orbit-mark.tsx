import { useId } from "react";
import { cn } from "@/lib/utils/cn";

type OrbitMarkProps = {
  size?: number;
  /** The aurora and the flash move. Off for marks too small or too many to animate. */
  spinning?: boolean;
  /** Orbit is working: the same motion, faster. */
  busy?: boolean;
  className?: string;
};

// Its edge is a little over 188 units; the bands set pathLength so their dashes close exactly.
const TRIANGLE = "M32 1 63 56H1Z";
const LEGS = "M32 4 60 54H50.6L32 20.6 13.4 54H4Z";
const SLASH = "M18.6 54 46.6 30 50.2 36.5 28.6 54Z";

/** Orbit's mark: the ARYX A drawn inside a triangle, with an aurora running round its edge. */
export function OrbitMark({ size = 40, spinning = true, busy = false, className }: OrbitMarkProps) {
  const id = useId().replace(/:/g, "");
  const fill = `orbit-fill-${id}`;
  const cut = `orbit-cut-${id}`;
  const shape = `orbit-shape-${id}`;
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 64 58" className={cn("orbit-mark h-full w-full overflow-visible", !spinning && "orbit-mark-still", spinning && busy && "orbit-mark-busy")}>
        <defs>
          <linearGradient id={fill} x1="32" y1="4" x2="32" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFC300" />
            <stop offset="0.55" stopColor="#FF8A00" />
            <stop offset="1" stopColor="#F0540F" />
          </linearGradient>
          {/* The slash passes in front of the right leg, with a gap either side. */}
          <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="58">
            <rect width="64" height="58" fill="#fff" />
            <path d={SLASH} fill="#000" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
          </mask>
          <clipPath id={shape}>
            <path d={LEGS} />
            <path d={SLASH} />
          </clipPath>
        </defs>
        <g className="orbit-mark-aurora">
          <path className="orbit-mark-band orbit-mark-ember" d={TRIANGLE} pathLength={188} />
          <path className="orbit-mark-band orbit-mark-gold" d={TRIANGLE} pathLength={188} />
          <path className="orbit-mark-band orbit-mark-teal" d={TRIANGLE} pathLength={188} />
          <path className="orbit-mark-band orbit-mark-violet" d={TRIANGLE} pathLength={188} />
        </g>
        <path d={LEGS} fill={`url(#${fill})`} mask={`url(#${cut})`} />
        <path d={SLASH} fill={`url(#${fill})`} />
        <g clipPath={`url(#${shape})`}>
          <path className="orbit-mark-flash" d="M6 0h7L1 58h-7Z" fill="#FFF4D6" />
        </g>
      </svg>
    </span>
  );
}
