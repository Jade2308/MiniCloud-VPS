import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

function formatTime(unixSec) {
  if (!unixSec) return '';
  return new Date(unixSec * 1000).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const tooltipStyle = {
  backgroundColor: '#ffffff',
  borderColor: '#e2e8f0',
  borderRadius: '0.75rem',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  color: '#0f172a',
  fontSize: '12px',
};

export default function MonitoringCharts({ rrddata = [], timeframe, onTimeframeChange }) {
  const chartData = rrddata
    .filter((d) => d && d.time)
    .map((d) => ({
      time: formatTime(d.time),
      cpuPct: d.cpu != null ? Number((d.cpu * 100).toFixed(1)) : 0,
      memMB: d.mem != null ? Math.round(d.mem / (1024 * 1024)) : 0,
      netInKB: d.netin != null ? Number((d.netin / 1024).toFixed(1)) : 0,
      netOutKB: d.netout != null ? Number((d.netout / 1024).toFixed(1)) : 0,
      diskReadKB: d.diskread != null ? Number((d.diskread / 1024).toFixed(1)) : 0,
      diskWriteKB: d.diskwrite != null ? Number((d.diskwrite / 1024).toFixed(1)) : 0,
    }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Giám sát tài nguyên (Proxmox RRD)</h3>
        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-xl p-1">
          {['hour', 'day', 'week'].map((tf) => (
            <button
              key={tf}
              onClick={() => onTimeframeChange(tf)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                timeframe === tf
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tf === 'hour' ? '1 Giờ' : tf === 'day' ? '24 Giờ' : '7 Ngày'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="CPU Usage (%)">
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="cpuPct" name="CPU %" stroke="#0284c7" fill="#0ea5e9" fillOpacity={0.16} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="RAM Usage (MB)">
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="memMB" name="RAM (MB)" stroke="#059669" fill="#10b981" fillOpacity={0.16} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Network Traffic (KB/s)">
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="netInKB" name="In (KB/s)" stroke="#4f46e5" fill="#6366f1" fillOpacity={0.14} strokeWidth={2} />
              <Area type="monotone" dataKey="netOutKB" name="Out (KB/s)" stroke="#db2777" fill="#ec4899" fillOpacity={0.14} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Disk I/O (KB/s)">
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="diskReadKB" name="Read (KB/s)" stroke="#d97706" fill="#f59e0b" fillOpacity={0.14} strokeWidth={2} />
              <Area type="monotone" dataKey="diskWriteKB" name="Write (KB/s)" stroke="#e11d48" fill="#f43f5e" fillOpacity={0.14} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="text-xs font-semibold text-slate-700 mb-3">{title}</div>
      {children}
    </div>
  );
}
