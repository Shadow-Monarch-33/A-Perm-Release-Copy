export function APermLogo({ size = 24, className = "brand-icon" }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}aperm-mark.svg`}
      width={size}
      height={size}
      className={className}
      alt=""
      aria-hidden="true"
    />
  );
}
