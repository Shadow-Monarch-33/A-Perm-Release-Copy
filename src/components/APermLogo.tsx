export function APermLogo({ size = 24, className = "brand-icon" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Precision A Perm corner 3-cycle architectural glyph */}
      <path
        d="M3.75 20.25L12 3.75L20.25 20.25"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.9 14H17.1"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      {/* Dynamic corner apex facet */}
      <polygon
        points="12,5.75 14.75,10.75 9.25,10.75"
        fill="var(--sidebar-accent, var(--accent))"
      />
    </svg>
  );
}
