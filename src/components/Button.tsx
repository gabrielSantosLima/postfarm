import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: IconName;
  tooltip?: string;
  children: ReactNode;
};

export function Button({
  variant = "secondary",
  icon,
  tooltip,
  children,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={["btn", `btn-${variant}`, className].filter(Boolean).join(" ")}
      data-tooltip={tooltip}
      {...rest}
    >
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  tooltip?: string;
  tone?: "default" | "danger";
};

export function IconButton({
  icon,
  label,
  tooltip,
  tone = "default",
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={["icon-btn", tone === "danger" ? "icon-btn-danger" : "", className]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
      data-tooltip={tooltip ?? label}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}
