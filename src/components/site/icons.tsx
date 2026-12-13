import type { SVGProps } from "react";

/**
 * Small inline SVG feature icons drawn in a single hairline style.
 * They inherit the current text colour, so callers tint them with
 * `text-leaf` for the accent.
 */

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 32 32",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Premium products — a bottle/dropper. */
export function PremiumIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M13 4h6v4h-6z" />
      <path d="M11 8h10l-1 4a8 8 0 0 1-8 0Z" />
      <path d="M12 12a8 8 0 0 0 8 0v14a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2Z" />
      <path d="M16 17v8" opacity="0.6" />
    </svg>
  );
}

/** Hygiene-first — a shield with a check. */
export function HygieneIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16 3 6 7v7c0 6 4 11 10 15 6-4 10-9 10-15V7Z" />
      <path d="m11 16 3.5 3.5L21 12" />
    </svg>
  );
}

/** Artisan detail — a fine brush. */
export function ArtisanIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 27c4-1 7-4 9-7" />
      <path d="M14 18 22 10c1.5-1.5 4-1.5 5.5 0s1.5 4 0 5.5L20 23Z" />
      <path d="M14 18l-2 1" opacity="0.6" />
    </svg>
  );
}

/** A small leaf — used inline as a bullet / divider accent. */
export function MiniLeaf(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12 2C7 5 4 11 4 17c0 2 1 4 3 5-1-4 0-7 3-9-1 4-1 7 1 9 1-1 2-2 2-3 2-5 0-13-4-17Z" />
    </svg>
  );
}

/** Map pin — used in the About details card. */
export function PinIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16 28c6-6 10-11 10-16a10 10 0 1 0-20 0c0 5 4 10 10 16Z" />
      <circle cx="16" cy="12" r="3.2" />
    </svg>
  );
}

/** Clock — used for opening hours. */
export function ClockIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="16" cy="16" r="12" />
      <path d="M16 9v7l5 3" />
    </svg>
  );
}

/** Mail — used in contact + footer. */
export function MailIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="6" width="26" height="20" rx="3" />
      <path d="m4 8 12 9 12-9" />
    </svg>
  );
}

/** Calendar — used for preferred date field. */
export function CalendarIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="6" width="24" height="22" rx="3" />
      <path d="M4 12h24M10 3v6M22 3v6" />
      <path d="M10 18h2M16 18h2M22 18h2M10 23h2M16 23h2" opacity="0.6" />
    </svg>
  );
}

/** Sparkle — a small editorial flourish. */
export function SparkleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12 1c.6 5 2.9 7.4 8 8-5.1.6-7.4 3-8 8-.6-5-2.9-7.4-8-8 5.1-.6 7.4-3 8-8Z" />
    </svg>
  );
}
