import type { ButtonHTMLAttributes, ReactNode } from "react";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  "aria-label": string;
  variant?: "default" | "ghost";
  children: ReactNode;
}

export function IconButton({
  variant = "default",
  type = "button",
  className = "",
  children,
  ...rest
}: IconButtonProps) {
  const classes = `ui-icon-btn ${
    variant === "ghost" ? "ui-icon-btn-ghost" : ""
  } ${className}`.trim();
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
