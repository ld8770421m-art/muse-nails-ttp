import type { SVGProps } from "react";

/**
 * Botanical leaf motifs used throughout the Muse Nails TTP site.
 * Pure inline SVG — no external assets — so the design stays
 * self-contained and lightweight.
 *
 * Each motif accepts a className so callers can size, position,
 * colour and animate (e.g. .animate-float) the decoration.
 */

type LeafProps = SVGProps<SVGSVGElement> & { title?: string };

/** A single elegant leaf with a central vein. */
export function Leaf({ title = "Leaf", ...props }: LeafProps) {
  return (
    <svg viewBox="0 0 120 200" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path
        d="M60 4C30 24 14 70 14 120c0 30 12 56 32 72-8-32 0-66 26-92-12 32-12 66 4 92 8-4 16-12 20-24 16-48 0-118-32-150-4 24-8 42-18 58 8-32 14-54 30-72 4-4 8-8 14-10Z"
        fill="currentColor"
      />
      <path
        d="M60 8C50 36 40 60 26 80"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A slender pointed leaf, good for scattered accents. */
export function SlenderLeaf({ title = "Leaf", ...props }: LeafProps) {
  return (
    <svg viewBox="0 0 80 220" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path
        d="M40 2C24 28 16 70 16 120c0 40 8 76 24 98 16-22 24-58 24-98 0-50-8-92-24-118Z"
        fill="currentColor"
      />
      <path
        d="M40 10C34 50 30 90 30 130"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A small botanical sprig — a stem with three leaves. */
export function LeafSprig({ title = "Botanical sprig", ...props }: LeafProps) {
  return (
    <svg viewBox="0 0 160 200" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <g fill="currentColor">
        <path d="M80 8C74 60 74 110 80 192c6-82 6-132 0-184Z" />
        <path d="M80 56C64 44 40 40 18 46c10 18 30 26 50 22 6-2 10-6 12-12Z" />
        <path d="M80 56C96 44 120 40 142 46c-10 18-30 26-50 22-6-2-10-6-12-12Z" />
        <path d="M80 104C64 92 40 88 18 94c10 18 30 26 50 22 6-2 10-6 12-12Z" />
        <path d="M80 104C96 92 120 88 142 94c-10 18-30 26-50 22-6-2-10-6-12-12Z" />
        <path d="M80 152C66 142 46 138 28 142c8 14 24 20 40 18 6-1 10-4 12-8Z" />
        <path d="M80 152C94 142 114 138 132 142c-8 14-24 20-40 18-6-1-10-4-12-8Z" />
      </g>
    </svg>
  );
}

/** A soft arching branch of leaves — used as a divider. */
export function LeafBranch({ title = "Leaf branch", ...props }: LeafProps) {
  return (
    <svg viewBox="0 0 320 80" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <g fill="currentColor">
        <path
          d="M6 40C80 40 240 40 314 40"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.5"
        />
        {[
          [40, 30],
          [90, 50],
          [140, 30],
          [190, 50],
          [240, 30],
          [284, 50],
        ].map(([cx, cy], i) => (
          <path
            key={i}
            d={`M${cx} 40 C ${cx - 18} ${cy - 6}, ${cx - 22} ${cy - 26}, ${cx - 4} ${cy - 28} C ${cx + 14} ${cy - 26}, ${cx + 10} ${cy - 6}, ${cx} 40 Z`}
          />
        ))}
      </g>
    </svg>
  );
}

/** A circular botanical seal — used as a subtle brand mark. */
export function LeafSeal({ title = "Muse leaf seal", ...props }: LeafProps) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <circle
        cx="60"
        cy="60"
        r="56"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.45"
      />
      <circle
        cx="60"
        cy="60"
        r="50"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.75"
        opacity="0.25"
      />
      <g fill="currentColor">
        <path d="M60 30C50 40 44 56 44 72c0 10 4 18 10 22-3-10 0-20 8-28-4 10-4 20 2 28 3-2 5-4 6-8 4-16 0-40-12-56-2 8-4 14-8 18 3-10 4-16 10-22 1-1 2-2 4-3Z" />
      </g>
    </svg>
  );
}
