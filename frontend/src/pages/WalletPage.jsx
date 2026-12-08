import { useCallback, useEffect, useState } from 'react';
import { Wallet, ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import { api, extractApiError, formatVND } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const PRESETS = [50000, 100000, 200000, 500000];

export default function WalletPage() {
  const { profile, refreshProfile } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [amount, setAmount] = useState('100000');
  const [loading, setLoading] = useState(true);
  const [depositing, setDepositing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadTransactions = useCallback(async () => {
    try {
      const res = await api.get('/api/wallet/transactions');
      setTransactions(res.data.transactions || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleDeposit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setDepositing(true);
    try {
      const res = await api.post('/api/wallet/deposit', { amount: Number(amount) });
      await Promise.all([refreshProfile(), loadTransactions()]);
      setMessage(`Nạp tiền thành công! Số dư mới: ${formatVND(res.data.balance)}`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDepositing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Ví & Lịch sử Giao dịch</h1>
        <p className="text-sm text-slate-500">
          Measured Service — Hệ thống tự động trừ tiền theo giờ thực tế VPS chạy.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm h-fit">
          <div>
            <div className="text-xs font-medium text-slate-500 flex items-center gap-2 mb-1">
              <Wallet className="w-4 h-4 text-emerald-600" /> Số dư hiện tại
            </div>
            <div className="text-3xl font-bold text-emerald-600">
              {profile ? formatVND(profile.balance) : '...'}
            </div>
          </div>

          <form onSubmit={handleDeposit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Nạp tiền giả lập (VND)
              </label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {PRESETS.map((val) => (
                  <button
                    type="button"
                    key={val}
                    onClick={() => setAmount(String(val))}
                    className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                      Number(amount) === val
                        ? 'bg-sky-50 border-sky-500 text-sky-700 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {formatVND(val)}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1000}
                max={10000000}
                step={1000}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
              />
            </div>

            {message && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {message}
              </div>
            )}
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={depositing}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {depositing ? 'Đang nạp...' : 'Nạp tiền vào ví'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 font-semibold text-sm text-slate-900">
            Lịch sử giao dịch gần nhất
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Đang tải...</div>
          ) : transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Chưa có giao dịch nào.</div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[520px] overflow-y-auto">
              {transactions.map((tx) => {
                const isPositive = tx.amount >= 0;
                return (
                  <div
                    key={tx._id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                          isPositive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                            : 'bg-rose-50 border-rose-200 text-rose-600'
                        }`}
                      >
                        {isPositive ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-slate-900 font-medium">{tx.description}</div>
                        <div className="text-xs text-slate-500">
                          {new Date(tx.createdAt).toLocaleString('vi-VN')}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`font-semibold font-mono ${
                        isPositive ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isPositive ? `+${formatVND(tx.amount)}` : formatVND(tx.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
