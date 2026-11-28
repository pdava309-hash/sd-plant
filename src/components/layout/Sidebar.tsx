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
  onOpenTransaction: (type: 'in' | 'out') => void;
  onOpenScanner: () => void;
  onOpenSetupGuide: () => void;
  onSignOut: () => void;
  lowStockCount: number;
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'materials', label: 'Master Material', icon: Boxes },
  { id: 'opname', label: 'Stock Opname', icon: ClipboardCheck },
  { id: 'ledger', label: 'Kartu Stok', icon: History },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  user,
  onOpenTransaction,
  onOpenScanner,
  onOpenSetupGuide,
  onSignOut,
  lowStockCount,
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
            <button
              key={item.id}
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
          );
        })}

        {/* Quick Operational Actions */}
        <div className="pt-5">
          {!collapsed && (
            <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
              Transaksi Cepat
            </p>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onOpenTransaction('in')}
              title={collapsed ? 'Barang Masuk' : undefined}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-300 hover:bg-slate-800/80 hover:text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowDownToLine className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Barang Masuk</span>}
            </button>
            <button
              type="button"
              onClick={() => onOpenTransaction('out')}
              title={collapsed ? 'Barang Keluar' : undefined}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-amber-300 hover:bg-slate-800/80 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowUpFromLine className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Barang Keluar</span>}
            </button>
            <button
              type="button"
              onClick={onOpenScanner}
              title={collapsed ? 'Scan SKU / QR' : undefined}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Scan SKU / QR</span>}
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
