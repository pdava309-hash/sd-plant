import React, { useCallback, useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Profile, UserRole } from '../../types/database';
import { warehouseService } from '../../lib/supabase/warehouseService';
import { ROLE_DESCRIPTION, ROLE_LABEL, ROLE_ORDER } from '../../lib/roles';

interface UserManagementModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: Profile;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const ROLE_BADGE: Record<UserRole, string> = {
  admin: 'bg-blue-50 text-blue-700',
  staff: 'bg-emerald-50 text-emerald-700',
  karyawan: 'bg-slate-100 text-slate-600',
};

export function UserManagementModal({
  open,
  onClose,
  currentUser,
  onNotify,
}: UserManagementModalProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProfiles(await warehouseService.fetchProfiles());
    } catch (err) {
      onNotify(
        'error',
        'Gagal Memuat Pengguna',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (open) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleChangeRole = async (profile: Profile, role: UserRole) => {
    if (role === profile.role) return;
    setSavingId(profile.id);
    try {
      await warehouseService.updateProfileRole(profile.id, role, currentUser);
      setProfiles((prev) => prev.map((p) => (p.id === profile.id ? { ...p, role } : p)));
      onNotify('success', 'Level Diperbarui', `${profile.full_name} sekarang ${ROLE_LABEL[role]}.`);
    } catch (err) {
      onNotify(
        'error',
        'Gagal Mengubah Level',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kelola Pengguna"
      subtitle="Atur level akses: Admin, Staff, atau Karyawan."
      maxWidth="lg"
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {ROLE_ORDER.map((r) => (
            <li key={r} className="rounded-lg border border-slate-200 px-3 py-2">
              <p className="text-xs font-semibold text-slate-900">{ROLE_LABEL[r]}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{ROLE_DESCRIPTION[r]}</p>
            </li>
          ))}
        </ul>

        {loading ? (
          <p className="text-xs text-slate-500 py-6 text-center">Memuat pengguna...</p>
        ) : profiles.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">Belum ada pengguna.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 overflow-hidden">
            {profiles.map((p) => {
              const isSelf = p.id === currentUser.id;
              return (
                <li key={p.id} className="px-3 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {p.full_name}
                      {isSelf && (
                        <span className="ml-1.5 text-[10px] font-semibold text-slate-400">Anda</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {p.email} · {p.department}
                    </p>
                  </div>

                  {isSelf ? (
                    <span
                      className={`shrink-0 text-[11px] font-semibold px-2 py-1 rounded ${ROLE_BADGE[p.role]}`}
                    >
                      {ROLE_LABEL[p.role]}
                    </span>
                  ) : (
                    <select
                      value={p.role}
                      disabled={savingId === p.id}
                      onChange={(e) => handleChangeRole(p, e.target.value as UserRole)}
                      aria-label={`Level ${p.full_name}`}
                      className="shrink-0 min-h-[40px] md:min-h-[34px] px-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 disabled:opacity-60"
                    >
                      {ROLE_ORDER.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
