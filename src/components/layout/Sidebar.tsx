import React from 'react';
import {
  LayoutDashboard,
  Boxes,
  ClipboardCheck,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowDownToLine,
  ArrowUpFromLine,
  QrCode,
  PackageX,
  Database,
  LogOut,
  Warehouse,
} from 'lucide-react';
import type { AppRoute, Profile } from '../../types/database';

interface SidebarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  user: Profile;
  onOpenScanner: () => void;
  onOpenSetupGuide: () => void;
  onSignOut: () => void;
  lowStockCount: number;
  outOfStockCount: number;
}

type NavIcon = React.ComponentType<{ className?: string }>;

interface NavItem {
  id: AppRoute;
  label: string;
  icon: NavIcon;
  children?: { id: AppRoute; label: string; icon: NavIcon }[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    id: 'materials',
    label: 'Master Material',
    icon: Boxes,
    children: [
      { id: 'inbound', label: 'Material Masuk', icon: ArrowDownToLine },
      { id: 'outbound', label: 'Material Keluar', icon: ArrowUpFromLine },
      { id: 'out-of-stock', label: 'Material Habis', icon: PackageX },
    ],
  },
  { id: 'opname', label: 'Stock Opname', icon: ClipboardCheck },
  { id: 'ledger', label: 'Kartu Stok', icon: History },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  user,
  onOpenScanner,
  onOpenSetupGuide,
  onSignOut,
  lowStockCount,
  outOfStockCount,
}: SidebarProps) {
  return (
    <aside
      className={`hidden lg:flex flex-col bg-[#0F172A] text-slate-200 border-r border-slate-800 shrink-0 transition-[width] duration-200 ease-out ${
        collapsed ? 'w-[72px]' : 'w-[256px]'
      }`}
    >
      {/* Brand Bar */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
              <Warehouse className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-white whitespace-nowrap truncate">
              LogiStock
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className={`p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ${
            collapsed ? 'mx-auto' : ''
          }`}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
        {!collapsed && (
          <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
            Menu Gudang
          </p>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <React.Fragment key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.id === 'materials' && lowStockCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-amber-300">
                    {lowStockCount}
                  </span>
                )}
              </button>

              {/* Tombol pintas di dalam Master Material */}
              {item.children && (
                <div
                  className={
                    collapsed
                      ? 'space-y-0.5'
                      : 'ml-5 pl-2.5 border-l border-slate-700 space-y-0.5'
                  }
                >
                  {item.children.map((child) => {
                    const ChildIcon = child.icon;
                    const childActive = activeRoute === child.id;
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => onNavigate(child.id)}
                        title={collapsed ? child.label : undefined}
                        className={`w-full flex items-center ${
                          collapsed ? 'justify-center' : 'justify-between'
                        } gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          childActive
                            ? 'bg-blue-600/20 text-blue-200'
                            : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                          {!collapsed && <span className="truncate">{child.label}</span>}
                        </span>
                        {!collapsed && child.id === 'out-of-stock' && outOfStockCount > 0 && (
                          <span className="text-xs font-mono tabular-nums text-red-300">
                            {outOfStockCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* Quick Operational Actions */}
        <div className="pt-5">
          {!collapsed && (
            <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
              Alat Bantu
            </p>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={onOpenScanner}
              title={collapsed ? 'Scan Qcode / QR' : undefined}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Scan Qcode / QR</span>}
            </button>
          </div>
        </div>
      </nav>

      {/* Bottom Controls */}
      <div className="p-3 border-t border-slate-800 space-y-1 shrink-0">
        <button
          type="button"
          onClick={onOpenSetupGuide}
          title={collapsed ? 'Integrasi Supabase & Vercel' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Database className="w-4 h-4 shrink-0 text-blue-400" />
          {!collapsed && <span>Setup Supabase & Vercel</span>}
        </button>
        <button
          type="button"
          onClick={onSignOut}
          title={collapsed ? 'Keluar Akun' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-red-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && (
            <span className="truncate">
              Keluar · {user.role === 'admin' ? 'Admin' : 'Staff'}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}