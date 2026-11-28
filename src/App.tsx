/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import { DashboardSkeleton } from './components/ui/Skeleton';
import { ToastContainer, type ToastItem } from './components/ui/Toast';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { DashboardView } from './components/warehouse/DashboardView';
import { MaterialsView } from './components/warehouse/MaterialsView';
import { MaterialFormModal } from './components/warehouse/MaterialFormModal';
import { TransactionFormModal } from './components/warehouse/TransactionFormModal';
import { StockOpnameView } from './components/warehouse/StockOpnameView';
import { StockLedgerView } from './components/warehouse/StockLedgerView';
import { TransactionHistoryView } from './components/warehouse/TransactionHistoryView';
import { OutOfStockView } from './components/warehouse/OutOfStockView';
import { MaterialInboundFormModal } from './components/warehouse/MaterialInboundFormModal';
import { TransactionTypeChooserModal } from './components/warehouse/TransactionTypeChooserModal';
import { ScannerModal } from './components/warehouse/ScannerModal';
import { AuthView } from './components/warehouse/AuthView';
import { DeploymentGuideModal } from './components/warehouse/DeploymentGuideModal';
import { UserManagementModal } from './components/warehouse/UserManagementModal';
import type {
  AppRoute,
  Material,
  Profile,
  StockTransaction,
  UserRole,
} from './types/database';
import { getSupabaseClient } from './lib/supabase/client';
import { warehouseService } from './lib/supabase/warehouseService';
import { ROLE_DESCRIPTION, ROLE_LABEL, hasPermission } from './lib/roles';

export default function App() {
  const [user, setUser] = useState<Profile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(true);

  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [materials, setMaterials] = useState<Material[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modal & contextual states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<'in' | 'out'>('in');
  const [txInitialMaterialId, setTxInitialMaterialId] = useState<string | null>(null);
  const [txChooserOpen, setTxChooserOpen] = useState(false);

  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<Material | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [setupGuideOpen, setSetupGuideOpen] = useState(false);
  const [ledgerMaterialId, setLedgerMaterialId] = useState<string | null>(null);
  const [userMgmtOpen, setUserMgmtOpen] = useState(false);
  const [recovering, setRecovering] = useState(false);

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadWarehouseData = useCallback(async () => {
    try {
      const [mats, txs] = await Promise.all([
        warehouseService.fetchMaterials(),
        warehouseService.fetchTransactions(),
      ]);
      setMaterials(mats);
      setTransactions(txs);
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memuat Data Gudang',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca database.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [pushToast]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const sessionUser = await warehouseService.getSessionUser();
        if (mounted) {
          setUser(sessionUser);
          setAuthChecking(false);
          if (sessionUser) {
            await loadWarehouseData();
          } else {
            setLoadingData(false);
          }
        }
      } catch {
        if (mounted) {
          setAuthChecking(false);
          setLoadingData(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [loadWarehouseData]);

  // Tautan reset password dari email (Supabase) -> tampilkan form kata sandi baru
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Subscribe ke Supabase Realtime jika env aktif
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;

    const channel = supabase
      .channel('wms-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'materials' },
        () => {
          void loadWarehouseData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'stock_transactions' },
        () => {
          void loadWarehouseData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, loadWarehouseData]);

  const lowStockCount = useMemo(
    () =>
      materials.filter(
        (m) => m.status === 'Aktif' && m.stok_saat_ini <= m.stok_minimum
      ).length,
    [materials]
  );

  const outOfStockCount = useMemo(
    () => materials.filter((m) => m.status === 'Aktif' && m.stok_saat_ini <= 0).length,
    [materials]
  );

  const canRecordTransaction = hasPermission(user?.role, 'recordTransaction');

  const notifyRestricted = (message: string) =>
    pushToast('info', 'Akses Dibatasi', message);

  const openTransactionModal = (type: 'in' | 'out', materialId?: string) => {
    if (!canRecordTransaction) {
      notifyRestricted('Peran Karyawan hanya dapat melihat data stok dan riwayat.');
      return;
    }
    setTxModalType(type);
    setTxInitialMaterialId(materialId ?? null);
    setTxModalOpen(true);
  };

  const openTransactionChooser = () => {
    if (!canRecordTransaction) {
      notifyRestricted('Peran Karyawan hanya dapat melihat data stok dan riwayat.');
      return;
    }
    setTxChooserOpen(true);
  };

  /** Master material (tambah/ubah/hapus) hanya untuk Admin. */
  const requireManageMaterials = (): boolean => {
    if (hasPermission(user?.role, 'manageMaterials')) return true;
    notifyRestricted('Hanya Admin Gudang yang dapat mengelola master material.');
    return false;
  };

  const handleViewMaterialLedger = (materialId: string) => {
    setLedgerMaterialId(materialId);
    setActiveRoute('ledger');
  };

  const handleChooseTransaction = (type: 'in' | 'out') => {
    setTxChooserOpen(false);
    setLedgerMaterialId(null);
    setActiveRoute(type === 'in' ? 'inbound' : 'outbound');
    openTransactionModal(type);
  };

  const handleSwitchDemoRole = async (role: UserRole) => {
    const updated = await warehouseService.signInWithDemoRole(role);
    setUser(updated);
    pushToast('info', `Peran Aktif: ${ROLE_LABEL[role]}`, ROLE_DESCRIPTION[role]);
  };

  const handleSignOut = async () => {
    await warehouseService.signOut();
    setUser(null);
  };

  const handleAuthenticated = async (profile: Profile) => {
    setUser(profile);
    setLoadingData(true);
    await loadWarehouseData();
    pushToast('success', `Selamat datang, ${profile.full_name}`);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMaterial) return;
    setDeleteLoading(true);
    try {
      await warehouseService.deleteMaterial(deletingMaterial.id);
      await loadWarehouseData();
      pushToast(
        'success',
        'Material Dihapus',
        `${deletingMaterial.nama_material} (${deletingMaterial.qcode}) telah dihapus.`
      );
      setDeletingMaterial(null);
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Material',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  if (recovering) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <AuthView
          recoveryMode
          onAuthenticated={handleAuthenticated}
          onRecoveryDone={async () => {
            setRecovering(false);
            const profile = await warehouseService.getSessionUser();
            if (profile) await handleAuthenticated(profile);
          }}
        />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <AuthView onAuthenticated={handleAuthenticated} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Desktop Left Sidebar */}
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={(route) => {
          if (route !== 'ledger') setLedgerMaterialId(null);
          setActiveRoute(route);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        user={user}
        onOpenScanner={() => setScannerOpen(true)}
        onOpenSetupGuide={() => setSetupGuideOpen(true)}
        onSignOut={handleSignOut}
        lowStockCount={lowStockCount}
        outOfStockCount={outOfStockCount}
      />

      {/* Right Main Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Header
          activeRoute={activeRoute}
          user={user}
          materials={materials}
          onSelectMaterialFromSearch={(mat) => {
            handleViewMaterialLedger(mat.id);
          }}
          onOpenScanner={() => setScannerOpen(true)}
          onOpenTransaction={openTransactionChooser}
          onSwitchDemoRole={handleSwitchDemoRole}
          onOpenSetupGuide={() => setSetupGuideOpen(true)}
          onOpenUserManagement={() => setUserMgmtOpen(true)}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 p-4 lg:p-6 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <DashboardSkeleton />
          ) : (
            <>
              {activeRoute === 'dashboard' && (
                <DashboardView
                  materials={materials}
                  transactions={transactions}
                  onNavigate={setActiveRoute}
                  onRestockMaterial={(id) => openTransactionModal('in', id)}
                  onOpenTransaction={(type) => openTransactionModal(type)}
                  onOpenScanner={() => setScannerOpen(true)}
                  onViewMaterialLedger={handleViewMaterialLedger}
                />
              )}

              {activeRoute === 'materials' && (
                <MaterialsView
                  materials={materials}
                  userRole={user.role}
                  onAddMaterial={() => {
                    if (!requireManageMaterials()) return;
                    setEditingMaterial(null);
                    setMaterialModalOpen(true);
                  }}
                  onEditMaterial={(mat) => {
                    if (!requireManageMaterials()) return;
                    setEditingMaterial(mat);
                    setMaterialModalOpen(true);
                  }}
                  onDeleteMaterial={(mat) => {
                    if (!requireManageMaterials()) return;
                    setDeletingMaterial(mat);
                  }}
                  onQuickTransaction={(type, matId) => openTransactionModal(type, matId)}
                  onViewLedger={handleViewMaterialLedger}
                />
              )}

              {activeRoute === 'inbound' && (
                <TransactionHistoryView
                  type="in"
                  materials={materials}
                  transactions={transactions}
                  onRecord={() => openTransactionModal('in')}
                  onViewLedger={handleViewMaterialLedger}
                />
              )}

              {activeRoute === 'outbound' && (
                <TransactionHistoryView
                  type="out"
                  materials={materials}
                  transactions={transactions}
                  onRecord={() => openTransactionModal('out')}
                  onViewLedger={handleViewMaterialLedger}
                />
              )}

              {activeRoute === 'out-of-stock' && (
                <OutOfStockView
                  materials={materials}
                  transactions={transactions}
                  onRestock={(id) => openTransactionModal('in', id)}
                  onViewLedger={handleViewMaterialLedger}
                />
              )}

              {activeRoute === 'opname' && (
                <StockOpnameView
                  materials={materials}
                  transactions={transactions}
                  user={user}
                  onSuccess={async () => {
                    await loadWarehouseData();
                    pushToast(
                      'success',
                      'Stock Opname Disimpan',
                      'Stok sistem telah disesuaikan dan dicatat ke Kartu Stok.'
                    );
                  }}
                  onError={(msg) => pushToast('error', 'Penyesuaian Gagal', msg)}
                />
              )}

              {activeRoute === 'ledger' && (
                <StockLedgerView
                  materials={materials}
                  transactions={transactions}
                  initialMaterialId={ledgerMaterialId}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation + FAB */}
      <BottomNav
        activeRoute={activeRoute}
        onNavigate={(route) => {
          if (route !== 'ledger') setLedgerMaterialId(null);
          setActiveRoute(route);
        }}
        onOpenQuickTransaction={openTransactionChooser}
      />

      {/* Modals */}
      <TransactionTypeChooserModal
        open={txChooserOpen}
        onClose={() => setTxChooserOpen(false)}
        onChoose={handleChooseTransaction}
      />

      <MaterialInboundFormModal
        open={txModalOpen && txModalType === 'in'}
        onClose={() => setTxModalOpen(false)}
        initialMaterialId={txInitialMaterialId}
        materials={materials}
        user={user}
        onRequestScanner={() => {
          setTxModalOpen(false);
          setScannerOpen(true);
        }}
        onSuccess={async (message) => {
          await loadWarehouseData();
          pushToast('success', 'Material Masuk Tercatat', message);
        }}
        onError={(msg) => pushToast('error', 'Transaksi Ditolak', msg)}
      />

      <TransactionFormModal
        open={txModalOpen && txModalType === 'out'}
        onClose={() => setTxModalOpen(false)}
        initialType={txModalType}
        initialMaterialId={txInitialMaterialId}
        lockType
        materials={materials}
        user={user}
        onRequestScanner={() => {
          setTxModalOpen(false);
          setScannerOpen(true);
        }}
        onSuccess={async (type, count) => {
          await loadWarehouseData();
          pushToast(
            'success',
            type === 'in' ? 'Material Masuk Tercatat' : 'Material Keluar Tercatat',
            `${count} baris material berhasil diperbarui secara atomik.`
          );
        }}
        onError={(msg) => pushToast('error', 'Transaksi Ditolak', msg)}
      />

      <MaterialFormModal
        open={materialModalOpen}
        onClose={() => setMaterialModalOpen(false)}
        editingMaterial={editingMaterial}
        onSaved={async (mat, isEdit) => {
          await loadWarehouseData();
          pushToast(
            'success',
            isEdit ? 'Material Diperbarui' : 'Material Ditambahkan',
            `${mat.nama_material} (${mat.qcode})`
          );
        }}
        onError={(msg) => pushToast('error', 'Gagal Menyimpan Material', msg)}
      />

      <ScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        materials={materials}
        onAction={(action, matId) => {
          if (action === 'ledger') {
            handleViewMaterialLedger(matId);
          } else {
            openTransactionModal(action, matId);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingMaterial)}
        onClose={() => setDeletingMaterial(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Hapus Master Material?"
        description={
          deletingMaterial
            ? `Anda akan menghapus ${deletingMaterial.nama_material} (${deletingMaterial.qcode}). Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
      />

      <UserManagementModal
        open={userMgmtOpen}
        onClose={() => setUserMgmtOpen(false)}
        currentUser={user}
        onNotify={pushToast}
      />

      <DeploymentGuideModal
        open={setupGuideOpen}
        onClose={() => setSetupGuideOpen(false)}
        onResetDemoData={async () => {
          warehouseService.resetLocalDemoData();
          await loadWarehouseData();
          setSetupGuideOpen(false);
          pushToast('info', 'Data Demo Direset', 'Data awal gudang telah dipulihkan.');
        }}
      />
    </div>
  );
}