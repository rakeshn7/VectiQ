import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ExternalLink, Menu } from 'lucide-react';
import { NAV_ITEMS } from '@/components/navigation/Sidebar';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const location = useLocation();

  const currentNav =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.to)) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 h-16">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-border bg-background-surface text-text-secondary hover:text-brand-navy shadow-editorial-sm shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-brand-navy tracking-tight truncate">
              {currentNav.label}
            </h1>
            <p className="text-xs text-text-muted truncate hidden sm:block">
              {currentNav.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-background-surface text-xs text-text-secondary hover:text-brand-navy hover:border-brand-slate/50 transition-colors"
          >
            <span>Home</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </header>
  );
};
