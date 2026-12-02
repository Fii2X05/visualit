import Icon from "./Icon";
import { STATUS_META } from "../data";
import type { Status } from "../lib/types";

interface StatusBadgeProps {
  status: Status;
  /** Compact = icon only (for graph cards). Full = icon + text label. */
  variant?: "compact" | "full";
}

export default function StatusBadge({ status, variant = "full" }: StatusBadgeProps) {
  const meta = STATUS_META[status];

  if (variant === "compact") {
    return (
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${meta.soft} ${meta.line} ${meta.text}`}
        title={meta.label}
      >
        <Icon name={meta.icon} size={13} />
        <span className="sr-only">{meta.label}</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.soft} ${meta.line} ${meta.text}`}>
      <Icon name={meta.icon} size={13} />
      {meta.label}
    </span>
  );
}
