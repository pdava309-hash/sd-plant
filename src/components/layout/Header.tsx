import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  QrCode,
  Plus,
  ChevronDown,
  LogOut,
  Database,
  Warehouse,
  Users,
} from 'lucide-react';
import type { AppRoute, Material, Profile, UserRole } from '../../types/database';
import { formatNumber } from '../../lib/utils';
import { ROLE_LABEL, ROLE_ORDER, ROLE_SHORT_LABEL, hasPermission } from '../../lib/roles';

interface HeaderProps {
  activeRoute: AppRoute;
  user: Profile;
  materials: Material[];
  onSelectMaterialFromSearch: (material: Material) => void;
  onOpenScanner: () => void;
  onOpenTransaction: (type: 'in' | 'out') => void;
  onSwitchDemoRole: (role: UserRole) => void;
  onOpenSetupGuide: () => void;
  onOpenUserManagement: () => void;
  onSignOut: () => void;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard Analitik',
  materials: 'Master Data Material',
  inbound: 'Material Masuk',
  outbound: 'Material Keluar',
  'out-of-stock': 'Material Habis',
  opname: 'Stock Opname',
  ledger: 'Kartu Stok & Laporan',
};

export function Header({
  activeRoute,
  user,
  materials,
  onSelectMaterialFromSearch,
  onOpenScanner,
  onOpenTransaction,
  onSwitchDemoRole,
  onOpenSetupGuide,
  onOpenUserManagement,
  onSignOut,
}: HeaderProps) {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = query.trim()
    ? materials
        .filter((m) => {
          const q = query.toLowerCase();
          return (
            m.qcode.toLowerCase().includes(q) ||
            m.nama_material.toLowerCase().includes(q) ||
            m.deskripsi.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Brand / Desktop Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="lg:hidden w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center text-white shrink-0">
          <Warehouse className="w-4 h-4" />
        </div>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden lg:inline text-slate-400 whitespace-nowrap">Gudang Utama</span>
          <span className="hidden lg:inline text-slate-300" aria-hidden="true">/</span>
          <h1 className="font-semibold text-slate-900 truncate">
            {ROUTE_TITLES[activeRoute]}
          </h1>
        </div>
      </div>

      {/* Center: Global Quick Search (Desktop & Tablet) */}
      <div className="hidden md:block relative flex-1 max-w-md">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Cari cepat nama material, Qcode, atau deskripsi... (Ctrl+K)"
            className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>

        {searchFocused && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
            {searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-500">
                Tidak ada material cocok dengan &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {searchResults.map((mat) => (
                  <li key={mat.id}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        onSelectMaterialFromSearch(mat);
                        setQuery('');
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {mat.nama_material}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {mat.qcode}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-medium text-slate-700 shrink-0">
                        {formatNumber(mat.stok_saat_ini)} {mat.satuan}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right: Scanner + Primary CTA + User Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenScanner}
          aria-label="Scan Qcode atau QR Code"
          title="Scan Qcode / QR"
          className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <QrCode className="w-4 h-4" />
        </button>

        {hasPermission(user.role, 'recordTransaction') && (
          <button
            type="button"
            onClick={() => onOpenTransaction('in')}
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi
          </button>
        )}

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="min-h-[44px] md:min-h-[36px] pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2 transition-colors cursor-pointer"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {user.full_name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">
                {user.full_name}
              </p>
              <p className="text-[11px] text-slate-500">
                {ROLE_LABEL[user.role]}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {profileMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
              <div className="px-3.5 py-2 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-900 truncate">{user.full_name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
              </div>
              <div className="px-3.5 py-2 border-b border-slate-100">
                <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Simulasi Peran (RBAC)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {ROLE_ORDER.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        onSwitchDemoRole(r);
                        setProfileMenuOpen(false);
                      }}
                      className={`min-h-[36px] px-1.5 rounded-lg text-[11px] font-medium flex items-center justify-center border cursor-pointer ${
                        user.role === r
                          ? 'bg-blue-50 border-blue-200 text-blue-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {ROLE_SHORT_LABEL[r]}
                    </button>
                  ))}
                </div>
              </div>
              {hasPermission(user.role, 'manageUsers') && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenUserManagement();
                    setProfileMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                  Kelola Pengguna
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenSetupGuide();
                  setProfileMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5 text-blue-600" />
                Panduan Setup Supabase & Vercel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  setProfileMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar / Ganti Akun
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}