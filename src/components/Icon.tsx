import type { ReactNode } from "react";

export type IconName =
  | "grid"
  | "flow"
  | "file"
  | "shield"
  | "box"
  | "search"
  | "chevron"
  | "more"
  | "plus"
  | "minus"
  | "target"
  | "alert"
  | "check"
  | "database"
  | "server"
  | "layout"
  | "branch"
  | "lightbulb"
  | "list"
  | "map"
  | "x"
  | "refresh"
  | "arrow"
  | "folder"
  | "download"
  | "route"
  | "minimap"
  | "vertical"
  | "horizontal";

const PATHS: Record<IconName, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  flow: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" /><path d="M8.5 6h7M7.3 8.2l3.5 7.5M16.7 8.2l-3.5 7.5" /></>,
  file: <><path d="M6 2.8h8l4 4V21H6z" /><path d="M14 3v5h4M9 12h6M9 16h5" /></>,
  shield: <><path d="M12 2.5 20 6v5.7c0 4.9-3.4 8.2-8 9.8-4.6-1.6-8-4.9-8-9.8V6z" /><path d="m9 12 2 2 4-4" /></>,
  box: <><path d="m4 7 8-4 8 4-8 4z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4zM12 11v10" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  alert: <><path d="M12 3 2.8 20h18.4z" /><path d="M12 9v5M12 17.5v.1" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" /></>,
  server: <><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /><path d="M7 7h.1M7 17h.1M11 7h7M11 17h7" /></>,
  layout: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11" /></>,
  branch: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="7" r="2" /><circle cx="6" cy="19" r="2" /><path d="M6 7v10M8 11h4a6 6 0 0 0 6-2" /></>,
  lightbulb: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  map: <><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  refresh: <><path d="M20 11a8 8 0 1 0-2.3 5.6" /><path d="M20 4v7h-7" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  folder: <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.3l2 2.5h8.7A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />,
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  route: <><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H14a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h5.5" /></>,
  minimap: <><rect x="3" y="4" width="18" height="16" rx="2" /><rect x="13" y="12" width="5" height="4" rx="0.8" /><path d="M7 8h3M7 11h2" /></>,
  vertical: <><path d="M12 4v16M7 15l5 5 5-5" /><rect x="8" y="2.5" width="8" height="3" rx="1" /></>,
  horizontal: <><path d="M4 12h16M15 7l5 5-5 5" /><rect x="2.5" y="8" width="3" height="8" rx="1" /></>,
};

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

export default function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
