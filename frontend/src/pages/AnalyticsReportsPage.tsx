import React, { useEffect, useState } from 'react';
import { BarChart3, Download, FileText } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

export const AnalyticsReportsPage: React.FC = () => {
  const [bank, setBank] = useState('ALL');
  const [days, setDays] = useState(14);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalyticsMetrics(bank, days)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [bank, days]);

  const handleDownloadReport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mulescope_analytics_report_${bank}_${days}d.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="glass-card p-10 text-center text-xs font-mono text-cyan-400">
        Computing analytics from synthetic ledger...
      </div>
    );
  }

  const s = data?.summary || {};

  const metricCards = [
    { label: 'Fraud Detection Rate', value: `${s.fraud_detection_rate}%`, color: 'text-emerald-400' },
    { label: 'False-Positive Rate', value: `${s.false_positive_rate}%`, color: 'text-amber-400' },
    { label: 'Precision', value: `${s.precision}%`, color: 'text-cyan-400' },
    { label: 'Recall', value: `${s.recall}%`, color: 'text-violet-400' },
    { label: 'F1-Score', value: `${s.f1_score}%`, color: 'text-cyan-300' },
    { label: 'Detection Latency', value: `${s.avg_detection_latency_ms} ms`, color: 'text-slate-100' },
    { label: 'Network Detection Rate', value: `${s.network_detection_rate}%`, color: 'text-emerald-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            Analytics & Reports
          </h1>
          <p className="text-xs text-slate-400">
            Calculated directly from the synthetic banking dataset & ground-truth evaluation labels
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
          >
            <option value={3}>Last 3 Days</option>
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>

          <select
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
          >
            <option value="ALL">All 5 Banks</option>
            <option value="ANB">Aegis National (ANB)</option>
            <option value="VTB">Vanguard Trust (VTB)</option>
            <option value="HMB">Horizon Metro (HMB)</option>
            <option value="CFB">Crestline Finance (CFB)</option>
            <option value="SCB">Solstice Commercial (SCB)</option>
          </select>

          <a
            href={`/api/analytics/export?bank=${encodeURIComponent(bank)}`}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>

          <button
            onClick={handleDownloadReport}
            className="px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" /> Download Report
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {metricCards.map((m) => (
          <div key={m.label} className="glass-card p-3.5">
            <div className="text-[11px] text-slate-400">{m.label}</div>
            <div className={`text-xl font-mono font-bold mt-1.5 ${m.color}`}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Transaction Volume Over Time (₹ Lakhs)</h3>
          <p className="text-[11px] text-slate-400 mb-4">Daily synthetic volume & suspicious count</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }} />
                <Area type="monotone" dataKey="volume_lakhs" name="Volume (₹L)" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Bank-Wise Suspicious Activity</h3>
          <p className="text-[11px] text-slate-400 mb-4">High-risk & critical accounts per bank</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bank_suspicious}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bank_id" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="suspicious_accounts" name="Suspicious (>=60)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="critical_accounts" name="Critical (>=80)" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pattern Breakdown */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-semibold text-white mb-3">Detected Mule Pattern Breakdown</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.pattern_breakdown.map((p: any) => (
            <div key={p.pattern} className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-xs font-semibold text-slate-200">{p.pattern}</div>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-lg font-mono font-bold text-cyan-400">{p.count} accounts</span>
                <span className="text-xs font-mono text-red-400">Avg Risk: {p.avg_risk}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
