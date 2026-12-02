import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

export type WorkspaceTab = "overview" | "flow" | "findings" | "compliance";

interface NavItemProps {
  icon?: IconName;
  dot?: string;
  label: string;
  count?: number;
  muted?: boolean;
  active?: boolean;
  onClick?: () => void;
}

function NavItem({ icon, dot, label, count, muted, active, onClick }: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors ${
        active ? "bg-brand-soft font-semibold text-brand" : "text-muted hover:bg-canvas hover:text-ink"
      }`}
    >
      {icon && <Icon name={icon} size={17} className="shrink-0" />}
      {dot && <span className="ml-1 mr-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span
          className={`min-w-6 rounded-full px-1.5 text-center text-xs font-semibold tabular-nums ${
            muted ? "bg-line text-muted" : "bg-brand text-white"
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mt-5 mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-faint first:mt-0">
      {children}
    </p>
  );
}

export interface ProjectItem {
  name: string;
  path: string;
  color: string;
}

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  gapCount: number;
  projects: ProjectItem[];
  activeProjectPath: string;
  onSelectProject: (path: string) => void;
  onAddProject: () => void;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  gapCount,
  projects,
  activeProjectPath,
  onSelectProject,
  onAddProject,
}: SidebarProps) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-14 items-center gap-2.5 px-5" data-tauri-drag-region>
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white">
          <Icon name="flow" size={18} />
        </div>
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-tight tracking-tight">VisualIT</p>
          <p className="text-xs text-muted">Visualisasi audit kode</p>
        </div>
      </div>

      <nav aria-label="Navigasi utama" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <SectionLabel>Ruang kerja</SectionLabel>
        <div className="space-y-0.5">
          <NavItem
            icon="grid"
            label="Ikhtisar"
            active={activeTab === "overview"}
            onClick={() => onSelectTab("overview")}
          />
          <NavItem
            icon="flow"
            label="Alur kode"
            active={activeTab === "flow"}
            onClick={() => onSelectTab("flow")}
          />
          <NavItem
            icon="file"
            label="Temuan audit"
            count={gapCount}
            active={activeTab === "findings"}
            onClick={() => onSelectTab("findings")}
          />
          <NavItem
            icon="shield"
            label="Kepatuhan"
            active={activeTab === "compliance"}
            onClick={() => onSelectTab("compliance")}
          />
        </div>

        <SectionLabel>Proyek</SectionLabel>
        <div className="space-y-0.5">
          {projects.map((proj) => (
            <NavItem
              key={proj.path}
              dot={proj.color}
              label={proj.name}
              active={proj.path === activeProjectPath}
              onClick={() => onSelectProject(proj.path)}
            />
          ))}
          <NavItem icon="plus" label="Tambah proyek" muted onClick={onAddProject} />
        </div>
      </nav>

      <div className="space-y-1 border-t border-line p-3">
        <NavItem icon="box" label="Local-First Engine" muted />
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#cfe7df] text-xs font-bold text-[#1f4d40]">
            IT
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Auditor Lokal</p>
            <p className="truncate text-xs text-muted">Mode Offline</p>
          </div>
        </div>
      </div>
    </aside>
  );
}