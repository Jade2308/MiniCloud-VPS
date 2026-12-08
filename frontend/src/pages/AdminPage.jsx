import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, PlayCircle, Cpu, Users, Server } from 'lucide-react';
import { api, extractApiError, formatMB } from '../lib/api';

export default function AdminPage() {
  const [overview, setOverview] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningTick, setRunningTick] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const fetchAdmin = useCallback(async () => {
    try {
      const [ovRes, alRes] = await Promise.all([
        api.get('/api/admin/overview'),
        api.get('/api/admin/alerts'),
      ]);
      setOverview(ovRes.data);
      setAlerts(alRes.data.alerts || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmin();
  }, [fetchAdmin]);

  const runBillingTick = async () => {
    setRunningTick(true);
    setMsg('');
    setError('');
    try {
      await api.post('/api/admin/billing/tick');
      setMsg('Đã chạy chu kỳ trừ tiền Metering thủ công!');
      await fetchAdmin();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setRunningTick(false);
    }
  };

  if (loading) return <div className="text-slate-500">Đang tải dữ liệu Admin...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Quản trị Hạ tầng & Resource Guard
          </h1>
          <p className="text-sm text-slate-500">
            Giám sát tổng pool tài nguyên, cảnh báo CPU vượt ngưỡng và kích hoạt tính tiền demo.
          </p>
        </div>
        <button
          onClick={runBillingTick}
          disabled={runningTick}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
        >
          <PlayCircle className="w-4 h-4" />
          {runningTick ? 'Đang chạy...' : 'Chạy Metering Tick ngay'}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {msg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard
            icon={Cpu}
            label="RAM Pool đã cấp"
            value={`${formatMB(overview.poolSummary?.allocatedRamMB)} / ${formatMB(
              overview.poolSummary?.budgetRamMB
            )}`}
          />
          <StatCard icon={Server} label="Tổng VPS trong DB" value={overview.instancesCount} />
          <StatCard icon={Users} label="Người dùng" value={overview.usersCount} />
          <StatCard icon={ShieldAlert} label="Cảnh báo mở" value={overview.openAlerts} />
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 font-semibold text-sm text-slate-900">
          Nhật ký Resource Guard (Auto-Throttle CPU &gt; 90%)
        </div>
        {alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có cảnh báo quá tải CPU nào.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {alerts.map((a) => (
              <div key={a._id} className="px-5 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50/70">
                <div>
                  <div className="font-mono font-medium text-slate-900">
                    VMID #{a.vmid} · CPU {a.value}%
                  </div>
                  <div className="text-xs text-amber-700 font-medium">{a.actionTaken}</div>
                </div>
                <div className="text-xs text-slate-500">
                  {new Date(a.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-sky-600" />
      </div>
      <div className="text-xl font-bold text-slate-900">{value}</div>
    </div>
  );
}
