import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, HardDrive, KeyRound, Lock, Rocket, Check } from 'lucide-react';
import { api, extractApiError, formatMB, formatVND } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function DeployPage() {
  const navigate = useNavigate();
  const { profile, refreshProfile } = useAuth();

  const [plans, setPlans] = useState([]);
  const [osTemplates, setOsTemplates] = useState([]);
  const [pool, setPool] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedOs, setSelectedOs] = useState(null);
  const [hostname, setHostname] = useState('web-demo-01');
  const [authMethod, setAuthMethod] = useState('password'); // password | ssh
  const [password, setPassword] = useState('');
  const [sshKeys, setSshKeys] = useState('');
  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/api/plans'), api.get('/api/health')])
      .then(([plansRes, healthRes]) => {
        const p = plansRes.data.plans || [];
        const o = plansRes.data.osTemplates || [];
        setPlans(p);
        setOsTemplates(o);
        setPool(healthRes.data.pool || null);
        const defaultPlan = p.find((item) => item.slug === 'basic') || p[0] || null;
        setSelectedPlan(defaultPlan);
        if (defaultPlan) {
          const matchingOs = o.find((item) => item.type === defaultPlan.type);
          setSelectedOs(matchingOs || null);
        }
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
    if (!selectedOs || selectedOs.type !== plan.type) {
      const matchingOs = osTemplates.find((o) => o.type === plan.type);
      setSelectedOs(matchingOs || null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPlan || !selectedOs) return;
    setError('');
    setDeploying(true);
    try {
      const payload = {
        hostname: hostname.trim(),
        planSlug: selectedPlan.slug,
        osId: selectedOs.id,
      };
      if (authMethod === 'password') {
        payload.password = password;
      } else {
        payload.sshKeys = sshKeys;
      }
      const res = await api.post('/api/vps/create', payload);
      await refreshProfile();
      navigate(`/vps/${res.data.instance._id}`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDeploying(false);
    }
  };

  if (loading) {
    return <div className="text-slate-500">Đang tải cấu hình gói cước...</div>;
  }

  const compatibleOs = osTemplates.filter((o) => !selectedPlan || o.type === selectedPlan.type);
  const ramOverBudget =
    pool && selectedPlan && pool.allocatedRamMB + selectedPlan.ramMB > pool.budgetRamMB;
  const lowBalance = profile && selectedPlan && profile.balance < selectedPlan.pricePerHour;

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Khởi tạo Máy chủ Ảo (Deploy VPS)
        </h1>
        <p className="text-sm text-slate-500">
          Chọn gói cước, hệ điều hành Cloud-Init/LXC và cấu hình đăng nhập.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          1. Chọn Gói cước (Plan)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const active = selectedPlan?.slug === plan.slug;
            return (
              <button
                type="button"
                key={plan.slug}
                onClick={() => handleSelectPlan(plan)}
                className={`text-left p-5 rounded-2xl border transition-all shadow-sm ${
                  active
                    ? 'bg-sky-50/70 border-sky-500 ring-2 ring-sky-500/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900">{plan.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-sky-700 font-mono uppercase font-medium">
                    {plan.type}
                  </span>
                </div>
                <div className="text-xl font-bold text-sky-600 mb-3">
                  {formatVND(plan.pricePerHour)}
                  <span className="text-xs font-normal text-slate-500"> / giờ</span>
                </div>
                <div className="space-y-1 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-3.5 h-3.5 text-slate-400" /> {plan.cpu} vCPU ·{' '}
                    {formatMB(plan.ramMB)} RAM
                  </div>
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-3.5 h-3.5 text-slate-400" /> {plan.diskGB} GB SSD
                    (Thin)
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500 leading-relaxed">{plan.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          2. Chọn Hệ điều hành (OS Image)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {compatibleOs.map((os) => {
            const active = selectedOs?.id === os.id;
            return (
              <button
                type="button"
                key={os.id}
                onClick={() => setSelectedOs(os)}
                className={`p-4 rounded-xl border text-left flex items-center justify-between transition-all shadow-sm ${
                  active
                    ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900">{os.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5 font-mono">
                    User: {os.defaultUser}
                    {os.templateVmid ? ` · Template #${os.templateVmid}` : ' · LXC Template'}
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          3. Cấu hình truy cập & Hostname
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Hostname (3–32 ký tự chữ/số/gạch ngang)
            </label>
            <input
              type="text"
              required
              pattern="[a-zA-Z0-9-]{3,32}"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              placeholder="vd: ubuntu-web-01"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Phương thức xác thực
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAuthMethod('password')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                  authMethod === 'password'
                    ? 'bg-sky-50 border-sky-500 text-sky-700 font-semibold'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Lock className="w-3.5 h-3.5" /> Mật khẩu
              </button>
              <button
                type="button"
                onClick={() => setAuthMethod('ssh')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                  authMethod === 'ssh'
                    ? 'bg-sky-50 border-sky-500 text-sky-700 font-semibold'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" /> SSH Public Key
              </button>
            </div>
          </div>
        </div>

        {authMethod === 'password' ? (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Mật khẩu cho user <span className="font-mono text-sky-600 font-semibold">{selectedOs?.defaultUser}</span>
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu tối thiểu 6 ký tự"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              SSH Public Key (ssh-ed25519 / ssh-rsa)
            </label>
            <textarea
              required
              rows={3}
              value={sshKeys}
              onChange={(e) => setSshKeys(e.target.value)}
              placeholder="ssh-ed25519 AAAA..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
            />
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="text-sm space-y-1">
          <div className="text-slate-900 font-semibold">
            Tổng cấu hình: {selectedPlan?.name} · {selectedOs?.name}
          </div>
          <div className="text-xs text-slate-500">
            {pool && `RAM còn trống trong Pool: ${pool.remainingRamMB} MB`}
            {ramOverBudget && <span className="text-rose-600 font-medium ml-2">(Vượt ngưỡng RAM Pool!)</span>}
            {lowBalance && <span className="text-rose-600 font-medium ml-2">(Số dư ví không đủ!)</span>}
          </div>
        </div>
        <button
          type="submit"
          disabled={deploying || ramOverBudget || lowBalance}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
        >
          <Rocket className="w-4 h-4" />
          {deploying ? 'Đang khởi tạo trên Proxmox...' : 'Khởi tạo VPS ngay'}
        </button>
      </div>
    </form>
  );
}
