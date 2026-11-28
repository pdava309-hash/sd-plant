import React from 'react';
import {
  LayoutDashboard,
  Boxes,
  ClipboardCheck,
  History,
  Plus,
  ArrowDownToLine,
  ArrowUpFromLine,
  PackageX,
} from 'lucide-react';
import type { AppRoute } from '../../types/database';

interface BottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenQuickTransaction: () => void;
}

const MOBILE_TABS: { id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'materials', label: 'Material', icon: Boxes },
  { id: 'inbound', label: 'Masuk', icon: ArrowDownToLine },
  { id: 'outbound', label: 'Keluar', icon: ArrowUpFromLine },
  { id: 'out-of-stock', label: 'Habis', icon: PackageX },
  { id: 'opname', label: 'Opname', icon: ClipboardCheck },
  { id: 'ledger', label: 'Mutasi', icon: History },
];

export function BottomNav({
  activeRoute,
  onNavigate,
  onOpenQuickTransaction,
}: BottomNavProps) {
  return (
    <>
      {/* Thumb-friendly Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={onOpenQuickTransaction}
        aria-label="Catat Barang Masuk atau Keluar"
        className="md:hidden fixed right-4 bottom-20 z-40 h-12 px-4 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-900/25 flex items-center gap-2 text-xs font-semibold active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-5 h-5" />
        <span>Catat Masuk/Keluar</span>
      </button>

      {/* Fixed Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 flex items-stretch overflow-x-auto"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`h-full flex-1 min-w-[68px] shrink-0 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
