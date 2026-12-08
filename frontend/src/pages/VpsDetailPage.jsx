import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Square,
  RotateCw,
  Trash2,
  ExternalLink,
  Camera,
  ArrowUpCircle,
  Activity,
  Monitor,
  Terminal,
  RotateCcw,
} from 'lucide-react';
import { api, extractApiError, formatMB, formatVND } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import MonitoringCharts from '../components/MonitoringCharts';
import VncConsole from '../components/VncConsole';
import WebSshTerminal from '../components/WebSshTerminal';

export default function VpsDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  const [instance, setInstance] = useState(null);
  const [live, setLive] = useState(null);
  const [tab, setTab] = useState('monitoring'); // monitoring | vnc | ssh | snapshots | resize
  const [timeframe, setTimeframe] = useState('hour');
  const [rrddata, setRrddata] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [snapName, setSnapName] = useState('');
  const [snapDesc, setSnapDesc] = useState('');
  const [plans, setPlans] = useState([]);
  const [targetPlan, setTargetPlan] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api.get(`/api/vps/${id}`);
      setInstance(res.data.instance);
      setLive(res.data.live);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchRrd = useCallback(async () => {
    try {
      const res = await api.get(`/api/vps/${id}/rrddata?timeframe=${timeframe}`);
      setRrddata(res.data.rrddata || []);
    } catch {
      // ignore
    }
  }, [id, timeframe]);

  const fetchSnapshots = useCallback(async () => {
    try {
      const res = await api.get(`/api/vps/${id}/snapshots`);
      setSnapshots((res.data.snapshots || []).filter((s) => s.name !== 'current'));
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
    api.get('/api/plans').then((res) => setPlans(res.data.plans || [])).catch(() => {});
  }, [fetchDetail]);

  useEffect(() => {
    if (tab === 'monitoring') fetchRrd();
    if (tab === 'snapshots') fetchSnapshots();
  }, [tab, fetchRrd, fetchSnapshots]);

  const handlePower = async (action) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/api/vps/${id}/action`, { action });
      await Promise.all([fetchDetail(), refreshProfile()]);
      setNotice(`Đã thực hiện lệnh ${action} thành công.`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA VĨNH VIỄN VPS ${instance.hostname}?`)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/vps/${id}`);
      navigate('/');
    } catch (err) {
      setError(extractApiError(err));
      setBusy(false);
    }
  };

  const handleCreateSnapshot = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/api/vps/${id}/snapshots`, { name: snapName, description: snapDesc });
      setSnapName('');
      setSnapDesc('');
      await fetchSnapshots();
      setNotice('Tạo snapshot thành công.');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (name) => {
    if (!window.confirm(`Rollback về snapshot "${name}"? Dữ liệu hiện tại sau thời điểm snapshot sẽ mất.`))
      return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/api/vps/${id}/snapshots/${name}/rollback`);
      await fetchDetail();
      setNotice(`Đã rollback về snapshot ${name}.`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSnap = async (name) => {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/vps/${id}/snapshots/${name}`);
      await fetchSnapshots();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResize = async (e) => {
    e.preventDefault();
    if (!targetPlan) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/api/vps/${id}/resize`, { planSlug: targetPlan });
      await fetchDetail();
      setNotice('Nâng cấp cấu hình (Elastic Scaling) thành công!');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="text-slate-500">Đang tải thông tin VPS...</div>;
  if (!instance) {
    return (
      <div className="space-y-4">
        <div className="text-rose-600 font-medium">{error || 'Không tìm thấy VPS.'}</div>
        <Link to="/" className="text-sky-600 hover:underline text-sm font-medium">
          ← Quay lại danh sách
        </Link>
      </div>
    );
  }

  const currentStatus = live?.status || instance.status;
  const compatibleResizePlans = plans.filter(
    (p) => (p.type === 'lxc' ? 'lxc' : 'qemu') === instance.type && p.slug !== instance.planSlug
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại danh sách VPS
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{instance.hostname}</h1>
            <StatusBadge status={currentStatus} throttled={instance.throttled} />
          </div>
          <div className="text-xs text-slate-500 font-mono flex flex-wrap gap-x-4 gap-y-1">
            <span>VMID #{instance.vmid}</span>
            <span>IP: {instance.ipAddress}</span>
            <span>
              {instance.cpu} vCPU · {formatMB(instance.ramMB)} RAM · {instance.diskGB} GB Disk
            </span>
            <a
              href={`https://${instance.webDomain}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700 hover:underline"
            >
              https://{instance.webDomain}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentStatus === 'running' ? (
            <>
              <button
                onClick={() => handlePower('reboot')}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-amber-50 hover:border-amber-200 text-xs font-medium text-amber-700 shadow-sm disabled:opacity-50 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" /> Reboot
              </button>
              <button
                onClick={() => handlePower('stop')}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-rose-50 hover:border-rose-200 text-xs font-medium text-rose-700 shadow-sm disabled:opacity-50 transition-colors"
              >
                <Square className="w-3.5 h-3.5" /> Stop
              </button>
            </>
          ) : (
            <button
              onClick={() => handlePower('start')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition-colors"
            >
              <Play className="w-3.5 h-3.5" /> Start
            </button>
          )}
          <button
            onClick={handleDelete}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-xs font-medium text-rose-700 disabled:opacity-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Xóa VPS
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'monitoring', label: 'Giám sát (RRD)', icon: Activity },
          { id: 'vnc', label: 'noVNC Console', icon: Monitor },
          { id: 'ssh', label: 'Web SSH Terminal', icon: Terminal },
          { id: 'snapshots', label: 'Snapshots', icon: Camera },
          { id: 'resize', label: 'Nâng cấp gói (Resize)', icon: ArrowUpCircle },
        ].map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            onClick={() => setTab(tabId)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
              tab === tabId
                ? 'bg-sky-600 text-white shadow-sm font-semibold'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'monitoring' && (
        <MonitoringCharts
          rrddata={rrddata}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
        />
      )}

      {tab === 'vnc' && <VncConsole vmid={instance.vmid} status={currentStatus} />}

      {tab === 'ssh' && (
        <WebSshTerminal
          vmid={instance.vmid}
          defaultUser={instance.ciUser || 'ubuntu'}
          status={currentStatus}
        />
      )}

      {tab === 'snapshots' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateSnapshot}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit shadow-sm"
          >
            <h3 className="text-sm font-semibold text-slate-900">Tạo Snapshot mới</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tên Snapshot (vd: before_nginx)
              </label>
              <input
                type="text"
                required
                pattern="[a-zA-Z][a-zA-Z0-9_-]{1,30}"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 font-mono focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ghi chú</label>
              <input
                type="text"
                value={snapDesc}
                onChange={(e) => setSnapDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
            >
              {busy ? 'Đang tạo...' : 'Lưu Snapshot'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 text-sm font-semibold text-slate-900">
              Danh sách Snapshots
            </div>
            {snapshots.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Chưa có snapshot nào.</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {snapshots.map((s) => (
                  <div key={s.name} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-sm font-medium text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {s.description || 'Không có mô tả'}
                        {s.snaptime
                          ? ` · ${new Date(s.snaptime * 1000).toLocaleString('vi-VN')}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRollback(s.name)}
                        disabled={busy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-xs font-medium hover:bg-amber-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Rollback
                      </button>
                      <button
                        onClick={() => handleDeleteSnap(s.name)}
                        disabled={busy}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-100"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'resize' && (
        <form
          onSubmit={handleResize}
          className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5 shadow-sm"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Elastic Scaling — Nâng cấp cấu hình VPS
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Hệ thống sẽ tạm dừng VPS, cập nhật CPU/RAM/Disk trên Proxmox và tự bật lại. Dữ liệu
              cũ được giữ nguyên.
            </p>
          </div>

          {compatibleResizePlans.length === 0 ? (
            <div className="text-sm text-slate-500">
              Không có gói phù hợp khác cùng loại ({instance.type.toUpperCase()}) để chuyển đổi.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {compatibleResizePlans.map((p) => (
                  <button
                    type="button"
                    key={p.slug}
                    onClick={() => setTargetPlan(p.slug)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      targetPlan === p.slug
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-semibold text-sm text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {p.cpu} vCPU · {formatMB(p.ramMB)} RAM · {p.diskGB} GB Disk
                    </div>
                    <div className="text-xs text-sky-600 font-semibold mt-2">
                      {formatVND(p.pricePerHour)}/giờ
                    </div>
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={busy || !targetPlan}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
              >
                {busy ? 'Đang nâng cấp cấu hình...' : 'Xác nhận Resize VPS'}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
