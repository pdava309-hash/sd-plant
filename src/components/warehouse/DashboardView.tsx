import React, { useMemo, useState } from 'react';
import {
  Boxes,
  PackageCheck,
  AlertTriangle,
  ArrowLeftRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  QrCode,
  TrendingUp,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type { AppRoute, Material, StockTransaction } from '../../types/database';
import {
  formatCurrencyIDR,
  formatDateTimeID,
  formatNumber,
  getStockHealth,
} from '../../lib/utils';

interface DashboardViewProps {
  materials: Material[];
  transactions: StockTransaction[];
  onNavigate: (route: AppRoute) => void;
  onRestockMaterial: (materialId: string) => void;
  onOpenTransaction: (type: 'in' | 'out') => void;
  onOpenScanner: () => void;
  onViewMaterialLedger: (materialId: string) => void;
}

export function DashboardView({
  materials,
  transactions,
  onNavigate,
  onRestockMaterial,
  onOpenTransaction,
  onOpenScanner,
  onViewMaterialLedger,
}: DashboardViewProps) {
  const [chartRange, setChartRange] = useState<7 | 30>(7);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const kpis = useMemo(() => {
    const activeMaterials = materials.filter((m) => m.status === 'Aktif');
    const totalPhysicalUnits = activeMaterials.reduce((acc, m) => acc + m.stok_saat_ini, 0);
    const totalValuation = activeMaterials.reduce(
      (acc, m) => acc + m.stok_saat_ini * m.harga_satuan,
      0
    );
    const criticalItems = activeMaterials.filter(
      (m) => m.stok_saat_ini <= m.stok_minimum
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTxCount = transactions.filter(
      (t) => t.transaction_date.slice(0, 10) === todayStr
    ).length;

    return {
      activeMaterialCount: activeMaterials.length,
      totalPhysicalUnits,
      totalValuation,
      criticalCount: criticalItems.length,
      outOfStockCount: criticalItems.filter((m) => m.stok_saat_ini <= 0).length,
      todayTxCount,
      criticalItems: [...criticalItems].sort((a, b) => {
        if (a.stok_saat_ini <= 0 && b.stok_saat_ini > 0) return -1;
        if (b.stok_saat_ini <= 0 && a.stok_saat_ini > 0) return 1;
        const ratioA = a.stok_minimum > 0 ? a.stok_saat_ini / a.stok_minimum : 1;
        const ratioB = b.stok_minimum > 0 ? b.stok_saat_ini / b.stok_minimum : 1;
        return ratioA - ratioB;
      }),
    };
  }, [materials, transactions]);

  const chartData = useMemo(() => {
    const days: { dateKey: string; label: string; inbound: number; outbound: number }[] = [];
    const now = new Date();
    for (let i = chartRange - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
      }).format(d);
      days.push({ dateKey, label, inbound: 0, outbound: 0 });
    }

    const dayMap = new Map(days.map((d) => [d.dateKey, d]));
    transactions.forEach((tx) => {
      const key = tx.transaction_date.slice(0, 10);
      const bucket = dayMap.get(key);
      if (!bucket) return;
      if (tx.transaction_type === 'in') {
        bucket.inbound += Math.abs(tx.quantity);
      } else if (tx.transaction_type === 'out') {
        bucket.outbound += Math.abs(tx.quantity);
      }
    });

    return days;
  }, [transactions, chartRange]);

  const maxChartVal = useMemo(() => {
    const peak = Math.max(
      10,
      ...chartData.map((d) => Math.max(d.inbound, d.outbound))
    );
    return Math.ceil(peak * 1.15);
  }, [chartData]);

  const recentFeed = useMemo(() => transactions.slice(0, 7), [transactions]);

  return (
    <div className="space-y-6">
      {/* Mobile Field Operator Quick Bar */}
      <div className="grid grid-cols-3 gap-2.5 md:hidden">
        <button
          type="button"
          onClick={() => onOpenTransaction('in')}
          className="min-h-[48px] px-3 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <ArrowDownToLine className="w-4 h-4 shrink-0" />
          <span>Masuk</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenTransaction('out')}
          className="min-h-[48px] px-3 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <ArrowUpFromLine className="w-4 h-4 shrink-0" />
          <span>Keluar</span>
        </button>
        <button
          type="button"
          onClick={onOpenScanner}
          className="min-h-[48px] px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span>Scan QR</span>
        </button>
      </div>

      {/* KPI Cards Grid (4 columns desktop, 2 columns mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Material Aktif</span>
            <Boxes className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatNumber(kpis.activeMaterialCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 truncate">
            {materials.length} total katalog terdaftar
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Unit Fisik</span>
            <PackageCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatNumber(kpis.totalPhysicalUnits)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 truncate tabular-nums">
            Valuasi {formatCurrencyIDR(kpis.totalValuation)}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Stok Menipis / Habis</span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                kpis.criticalCount > 0 ? 'text-red-600' : 'text-emerald-600'
              }`}
            />
          </div>
          <p
            className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-2 ${
              kpis.criticalCount > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatNumber(kpis.criticalCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 truncate">
            {kpis.outOfStockCount > 0
              ? `${kpis.outOfStockCount} item stok kosong (0)`
              : 'Seluruh item di atas batas nol'}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Transaksi Hari Ini</span>
            <ArrowLeftRight className="w-4 h-4 text-slate-600 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatNumber(kpis.todayTxCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 truncate">
            {transactions.length} total mutasi tercatat
          </p>
        </Card>
      </div>

      {/* Main Analytics + Critical Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Stock Movement Chart */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader
            title="Grafik Pergerakan Stok"
            subtitle={`Perbandingan unit Barang Masuk vs Barang Keluar (${chartRange} hari terakhir)`}
            action={
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setChartRange(7)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    chartRange === 7
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  onClick={() => setChartRange(30)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    chartRange === 30
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  30 Hari
                </button>
              </div>
            }
          />
          <div className="p-5">
            {/* Legend */}
            <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
              <div className="flex items-center gap-5 text-xs text-slate-600">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
                  Barang Masuk
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block" />
                  Barang Keluar
                </span>
              </div>
              {hoveredDayIdx !== null && chartData[hoveredDayIdx] && (
                <div className="text-xs font-mono tabular-nums text-slate-700">
                  {chartData[hoveredDayIdx].label} · Masuk:{' '}
                  <strong className="text-emerald-700">
                    +{formatNumber(chartData[hoveredDayIdx].inbound)}
                  </strong>{' '}
                  · Keluar:{' '}
                  <strong className="text-amber-700">
                    -{formatNumber(chartData[hoveredDayIdx].outbound)}
                  </strong>
                </div>
              )}
            </div>

            {/* Responsive SVG Bar Chart */}
            <div className="w-full overflow-x-auto">
              <div className="min-w-[460px]">
                <svg
                  viewBox="0 0 680 230"
                  className="w-full h-56 select-none"
                  role="img"
                  aria-label="Grafik pergerakan barang masuk dan keluar"
                >
                  {/* Horizontal Gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                    const y = 195 - step * 165;
                    const val = Math.round(maxChartVal * step);
                    return (
                      <g key={step}>
                        <line
                          x1="44"
                          y1={y}
                          x2="668"
                          y2={y}
                          stroke="#E2E8F0"
                          strokeDasharray={step === 0 ? undefined : '3 3'}
                        />
                        <text
                          x="36"
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px] font-mono"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {chartData.map((d, idx) => {
                    const plotWidth = 620;
                    const slotW = plotWidth / chartData.length;
                    const barW = Math.max(4, Math.min(18, slotW * 0.34));
                    const centerX = 48 + idx * slotW + slotW / 2;
                    const inH = (d.inbound / maxChartVal) * 165;
                    const outH = (d.outbound / maxChartVal) * 165;
                    const showLabel =
                      chartRange === 7 || idx % 5 === 0 || idx === chartData.length - 1;

                    return (
                      <g
                        key={d.dateKey}
                        onMouseEnter={() => setHoveredDayIdx(idx)}
                        onMouseLeave={() => setHoveredDayIdx(null)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={centerX - slotW / 2}
                          y={20}
                          width={slotW}
                          height={175}
                          fill={hoveredDayIdx === idx ? '#F8FAFC' : 'transparent'}
                        />
                        <rect
                          x={centerX - barW - 1}
                          y={195 - inH}
                          width={barW}
                          height={Math.max(inH, d.inbound > 0 ? 2 : 0)}
                          rx="2"
                          className="fill-emerald-600 transition-opacity"
                          opacity={hoveredDayIdx !== null && hoveredDayIdx !== idx ? 0.55 : 1}
                        />
                        <rect
                          x={centerX + 1}
                          y={195 - outH}
                          width={barW}
                          height={Math.max(outH, d.outbound > 0 ? 2 : 0)}
                          rx="2"
                          className="fill-amber-500 transition-opacity"
                          opacity={hoveredDayIdx !== null && hoveredDayIdx !== idx ? 0.55 : 1}
                        />
                        {showLabel && (
                          <text
                            x={centerX}
                            y={216}
                            textAnchor="middle"
                            className="fill-slate-500 text-[10px]"
                          >
                            {d.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </Card>

        {/* Right Column: Critical Reorder Alerts */}
        <Card className="overflow-hidden">
          <CardHeader
            title="Peringatan Stok Kritis"
            subtitle="Material di bawah batas minimum (Reorder Point)"
            action={
              <button
                type="button"
                onClick={() => onNavigate('materials')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                Semua
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          {kpis.criticalItems.length === 0 ? (
            <EmptyState
              title="Semua Stok Aman"
              description="Tidak ada material yang berada di bawah batas stok minimum saat ini."
              icon={<TrendingUp className="w-6 h-6 text-emerald-600" />}
            />
          ) : (
            <div className="divide-y divide-slate-200 max-h-[340px] overflow-y-auto">
              {kpis.criticalItems.map((item) => {
                const health = getStockHealth(item);
                const isZero = health === 'Habis';
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-mono text-slate-500">{item.qcode}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span
                          className={`font-semibold ${
                            isZero ? 'text-red-600' : 'text-amber-700'
                          }`}
                        >
                          {health}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                        {item.nama_material}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        Stok: <strong className={isZero ? 'text-red-600' : 'text-slate-900'}>{formatNumber(item.stok_saat_ini)}</strong> / Min {formatNumber(item.stok_minimum)} {item.satuan}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={isZero ? 'danger' : 'secondary'}
                      onClick={() => onRestockMaterial(item.id)}
                    >
                      Restock
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Real-time Recent Activity Feed */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Aktivitas Mutasi Terbaru"
          subtitle="Log kronologis transaksi barang masuk, keluar, dan penyesuaian opname"
          action={
            <Button size="sm" variant="secondary" onClick={() => onNavigate('ledger')}>
              Lihat Semua Mutasi
            </Button>
          }
        />
        {recentFeed.length === 0 ? (
          <EmptyState
            title="Belum Ada Transaksi"
            description="Catat transaksi barang masuk atau keluar pertama Anda untuk melihat histori pergerakan stok."
            icon={<Clock className="w-6 h-6" />}
          />
        ) : (
          <div className="divide-y divide-slate-200">
            {recentFeed.map((tx) => {
              const isIn = tx.transaction_type === 'in';
              const isOut = tx.transaction_type === 'out';
              const typeText = isIn ? 'Masuk' : isOut ? 'Keluar' : 'Opname';
              const deltaColor = isIn
                ? 'text-emerald-700'
                : isOut
                ? 'text-red-600'
                : 'text-blue-700';

              return (
                <div
                  key={tx.id}
                  onClick={() => onViewMaterialLedger(tx.material_id)}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                      <span className="font-semibold text-slate-800">{typeText}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{tx.reference_no}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tx.party_name}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                      {tx.nama_material || tx.qcode}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className={`text-sm font-mono tabular-nums font-semibold ${deltaColor}`}>
                        {tx.quantity > 0 ? `+${formatNumber(tx.quantity)}` : formatNumber(tx.quantity)}{' '}
                        {tx.satuan}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        Saldo akhir: {formatNumber(tx.balance_after)} {tx.satuan}
                      </p>
                    </div>
                    <div className="text-right hidden md:block min-w-[140px]">
                      <p className="text-xs font-medium text-slate-700 truncate">
                        {tx.created_by_name}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTimeID(tx.transaction_date)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
