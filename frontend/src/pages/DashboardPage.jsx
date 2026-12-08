import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Server,
  Play,
  Square,
  RotateCw,
  ExternalLink,
  RefreshCw,
  Cpu,
  Wallet,
} from 'lucide-react';
import { api, extractApiError, formatMB, formatVND } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage() {
  const { profile, refreshProfile } = useAuth();
  const [instances, setInstances] = useState([]);
  const [pool, setPool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setError('');
    try {
      const [vpsRes, healthRes] = await Promise.all([
        api.get('/api/vps'),
        api.get('/api/health'),
      ]);
      setInstances(vpsRes.data.instances || []);
      setPool(healthRes.data.pool || null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, 15000);
    return () => clearInterval(timer);
  }, [fetchData]);

  const handleQuickAction = async (inst, action) => {
    setBusyId(inst._id);
    setError('');
    try {
      await api.post(`/api/vps/${inst._id}/action`, { action });
      await Promise.all([fetchData(), refreshProfile()]);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const ramPct = pool
    ? Math.min(100, Math.round((pool.allocatedRamMB / pool.budgetRamMB) * 100))
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Danh sách Máy chủ Ảo</h1>
          <p className="text-sm text-slate-500">
            Quản lý, điều khiển nguồn và truy cập Console/SSH các VPS trong pool.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700 shadow-sm transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Làm mới
          </button>
          <Link
            to="/deploy"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Tạo VPS mới
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
            <span>VPS đang sở hữu</span>
            <Server className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {instances.length}{' '}
            <span className="text-sm font-normal text-emerald-600">
              ({instances.filter((i) => i.status === 'running').length} running)
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
            <span>Tài nguyên Pool (vps-project-pool)</span>
            <Cpu className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 mb-2">
            {pool ? `${formatMB(pool.allocatedRamMB)} / ${formatMB(pool.budgetRamMB)}` : '...'}
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${ramPct}%` }} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
            <span>Số dư ví khả dụng</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {profile ? formatVND(profile.balance) : '...'}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500 shadow-sm">
          Đang tải danh sách máy chủ...
        </div>
      ) : instances.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3 shadow-sm">
          <Server className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="text-slate-900 font-semibold">Bạn chưa có máy chủ ảo nào</div>
          <p className="text-sm text-slate-500">
            Khởi tạo ngay một VPS Ubuntu/Debian hoặc LXC Container chỉ trong vài giây.
          </p>
          <Link
            to="/deploy"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Deploy VPS đầu tiên
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Máy chủ</th>
                  <th className="px-4 py-3 font-semibold">Cấu hình</th>
                  <th className="px-4 py-3 font-semibold">Mạng & Tên miền</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {instances.map((inst) => (
                  <tr key={inst._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/vps/${inst._id}`}
                        className="font-semibold text-slate-900 hover:text-sky-600 transition-colors"
                      >
                        {inst.hostname}
                      </Link>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        VMID #{inst.vmid} · {inst.type.toUpperCase()} · {inst.osTemplate}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <div className="font-medium">
                        {inst.cpu} vCPU · {formatMB(inst.ramMB)} · {inst.diskGB} GB
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {formatVND(inst.pricePerHour)}/giờ
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-mono text-slate-700 font-medium">{inst.ipAddress}</div>
                      <a
                        href={`https://${inst.webDomain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700 hover:underline mt-0.5"
                      >
                        {inst.webDomain}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        status={inst.live?.status || inst.status}
                        throttled={inst.throttled}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(inst.live?.status || inst.status) === 'running' ? (
                          <>
                            <button
                              onClick={() => handleQuickAction(inst, 'reboot')}
                              disabled={busyId === inst._id}
                              title="Khởi động lại"
                              className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-amber-50 hover:border-amber-200 text-amber-600 shadow-sm disabled:opacity-50 transition-colors"
                            >
                              <RotateCw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleQuickAction(inst, 'stop')}
                              disabled={busyId === inst._id}
                              title="Tắt nguồn"
                              className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 shadow-sm disabled:opacity-50 transition-colors"
                            >
                              <Square className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleQuickAction(inst, 'start')}
                            disabled={busyId === inst._id}
                            title="Bật nguồn"
                            className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 text-emerald-600 shadow-sm disabled:opacity-50 transition-colors"
                          >
                            <Play className="w-4 h-4" />
                          </button>
                        )}
                        <Link
                          to={`/vps/${inst._id}`}
                          className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-semibold transition-colors"
                        >
                          Chi tiết
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
