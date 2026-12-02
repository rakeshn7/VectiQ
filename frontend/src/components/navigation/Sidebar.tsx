import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Atom,
  BarChart3,
  Compass,
  GitCompareArrows,
  Home,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { cn } from '@/utils/cn';

export interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/overview',
    label: 'Overview',
    description: 'Model overview & concepts',
    icon: LayoutDashboard,
  },
  {
    to: '/explorer',
    label: 'Semantic Explorer',
    description: 'Browse corpus & space map',
    icon: Compass,
  },
  {
    to: '/steering',
    label: 'Vector Steering',
    description: 'Adjust concept strength',
    icon: SlidersHorizontal,
  },
  {
    to: '/comparison',
    label: 'Comparison Lab',
    description: 'Original vs. steered diff',
    icon: GitCompareArrows,
  },
  {
    to: '/evaluation',
    label: 'Evaluation Dashboard',
    description: 'Monotonicity & preservation',
    icon: BarChart3,
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-background-surface border-r border-border">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-border-subtle">
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate/40 rounded-xl"
        >
          <div className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center shadow-editorial-sm group-hover:bg-brand-navyHover transition-colors">
            <Atom className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-brand-navy">VectiQ</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background-secondary text-brand-slate border border-border">
                Studio
              </span>
            </div>
            <p className="text-[11px] text-text-muted leading-none mt-1">Semantic Research UI</p>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-text-muted hover:text-brand-navy hover:bg-background-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate/40"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-text-muted">
            Introduction
          </div>
          <NavLink
            to="/"
            end
            onClick={onCloseMobile}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2 rounded-xl border transition-all duration-150 group',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate/40',
                isActive
                  ? 'bg-background-secondary border-border text-brand-navy font-medium'
                  : 'border-transparent text-text-secondary hover:text-brand-navy hover:bg-background-secondary/60'
              )
            }
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center border border-border bg-background-surface text-brand-slate shrink-0">
              <Home className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-medium">Landing Page</span>
          </NavLink>
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-text-muted">
            Workspace Modules
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl border transition-all duration-150 group',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate/40',
                    isActive
                      ? 'bg-brand-navy text-white border-brand-navy shadow-editorial-sm'
                      : 'border-transparent text-text-secondary hover:text-brand-navy hover:bg-background-secondary/75'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 transition-colors',
                        isActive
                          ? 'bg-white/15 border-white/20 text-white'
                          : 'bg-background-secondary border-border text-brand-slate group-hover:text-brand-navy'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div
                        className={cn(
                          'text-[11px] truncate',
                          isActive ? 'text-slate-200' : 'text-text-muted'
                        )}
                      >
                        {item.description}
                      </div>
                    </div>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 xl:w-72 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-brand-navy/30 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-editorial-lg">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
