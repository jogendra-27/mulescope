import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Clock,
  Network,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { NavPage, SimulationState } from '../types';

interface OverviewPageProps {
  onNavigate: (page: NavPage) => void;
  onInspectAccount: (accountId: string) => void;
  onExploreNetwork: (accountId: string) => void;
  onSimUpdate: (sim: SimulationState) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  onNavigate,
  onInspectAccount,
  onExploreNetwork,
  onSimUpdate,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      const res = await api.getDashboardStats();
      setData(res);
      if (res.simulation) onSimUpdate(res.simulation);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const id = setInterval(fetchStats, 2500);
    return () => clearInterval(id);
  }, []);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-cyan-400 animate-pulse text-sm font-mono">
          Initializing MULESCOPE Command Center...
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="glass-card p-6 text-red-400 text-sm">
        Error loading dashboard: {error}
      </div>
    );
  }

  const kpis = data.kpis;

  const kpiCards = [
    {
      label: 'Monitored Accounts',
      value: kpis.total_accounts.toLocaleString(),
      sub: 'Across 5 simulated banks',
      icon: Users,
      accent: 'text-cyan-400',
    },
    {
      label: 'Total Transactions',
      value: kpis.total_transactions.toLocaleString(),
      sub: 'Synthetic ledger events',
      icon: Activity,
      accent: 'text-violet-400',
    },
    {
      label: 'Suspicious Accounts',
      value: kpis.suspicious_accounts.toLocaleString(),
      sub: `${kpis.critical_accounts} Critical risk`,
      icon: AlertOctagon,
      accent: 'text-red-400',
    },
    {
      label: 'High-Risk Networks',
      value: kpis.high_risk_networks.toLocaleString(),
      sub: 'Connected mule clusters',
      icon: Network,
      accent: 'text-amber-400',
    },
    {
      label: 'Throughput',
      value: `${kpis.tx_per_sec.toFixed(1)} tx/s`,
      sub: data.simulation.status === 'running' ? 'Live stream active' : 'Simulator idle',
      icon: Zap,
      accent: 'text-emerald-400',
    },
    {
      label: 'Avg Detection Latency',
      value: `${kpis.avg_latency_ms.toFixed(1)} ms`,
      sub: 'Hybrid graph + ML scoring',
      icon: Clock,
      accent: 'text-cyan-400',
    },
    {
      label: 'Mule Detection Rate',
      value: `${kpis.mule_detection_rate}%`,
      sub: 'Recall on synthetic mules',
      icon: ShieldCheck,
      accent: 'text-emerald-400',
    },
    {
      label: 'False-Positive Rate',
      value: `${kpis.false_positive_rate}%`,
      sub: 'Legitimate accounts flagged',
      icon: Activity,
      accent: 'text-amber-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Command Center Overview</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time cross-bank mule account surveillance & network intelligence
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('network')}
            className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Network className="w-4 h-4" />
            Open Network Explorer
          </button>
          <button
            onClick={() => onNavigate('transactions')}
            className="px-4 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Activity className="w-4 h-4" />
            Live Simulator
          </button>
        </div>
      </div>

      {/* 8 KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="glass-card p-4 hover:border-cyan-500/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.accent}`} />
              </div>
              <div className="text-2xl font-bold text-white mt-2 font-mono">{kpi.value}</div>
              <div className="text-[11px] text-slate-500 mt-1">{kpi.sub}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row 1: Volume Line + Fraud Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Transaction Volume (₹ Lakhs)</h3>
              <p className="text-[11px] text-slate-400">Hourly synthetic transfer volume</p>
            </div>
            <span className="text-[11px] font-mono text-cyan-400">Live Telemetry</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.volume_series}>
                <defs>
                  <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }}
                />
                <Area type="monotone" dataKey="volume" stroke="#06b6d4" strokeWidth={2} fill="url(#volGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Fraud Detection Trend</h3>
              <p className="text-[11px] text-slate-400">Total vs Suspicious transactions per bucket</p>
            </div>
            <span className="text-[11px] font-mono text-red-400">Anomaly Pulse</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.volume_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }}
                />
                <Line type="monotone" dataKey="total" name="Total Tx" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="suspicious" name="Suspicious Tx" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Risk Distribution Donut + Bank-wise Chart + Network Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Account Risk Distribution</h3>
          <p className="text-[11px] text-slate-400 mb-3">5,000 monitored accounts by tier</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.risk_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {data.risk_distribution.map((entry: any) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs mt-1">
            {data.risk_distribution.map((r: any) => (
              <div key={r.name} className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/60">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color }} />
                  {r.name}
                </span>
                <span className="font-mono text-slate-200">{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Bank-Wise Transaction Activity</h3>
          <p className="text-[11px] text-slate-400 mb-3">Total vs suspicious transfers by bank</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bank_stats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bank_id" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }}
                />
                <Bar dataKey="tx_count" name="Total Tx" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="suspicious_tx" name="Suspicious Tx" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Network Activity Summary */}
        <div className="glass-card p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white mb-1">Network Activity Summary</h3>
            <p className="text-[11px] text-slate-400 mb-4">In-memory NetworkX directed graph</p>
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Active Graph Nodes</span>
                <span className="font-mono font-semibold text-cyan-400">
                  {data.network_summary.total_nodes.toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Directed Transfer Edges</span>
                <span className="font-mono font-semibold text-violet-400">
                  {data.network_summary.total_edges.toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Cross-Bank Links</span>
                <span className="font-mono font-semibold text-amber-400">
                  {data.network_summary.cross_bank_edges.toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-between">
                <span className="text-xs text-red-300">High-Risk Mule Clusters</span>
                <span className="font-mono font-bold text-red-400">
                  {data.network_summary.high_risk_clusters}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => onNavigate('network')}
            className="mt-4 w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300 flex items-center justify-center gap-1.5 transition-colors"
          >
            Explore Graph Topology <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Recent Suspicious Alerts + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Recent Suspicious Alerts</h3>
            <button
              onClick={() => onNavigate('alerts')}
              className="text-xs text-cyan-400 hover:underline"
            >
              View all
            </button>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {data.recent_alerts.map((a: any) => (
              <div
                key={a.alert_id}
                className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-cyan-500/30 transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        a.severity === 'Critical'
                          ? 'bg-red-500/20 text-red-400'
                          : a.severity === 'High'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-cyan-500/20 text-cyan-400'
                      }`}
                    >
                      {a.severity}
                    </span>
                    <button
                      onClick={() => onInspectAccount(a.account_id)}
                      className="font-mono text-xs font-semibold text-white hover:text-cyan-400"
                    >
                      {a.account_id}
                    </button>
                    <span className="text-[11px] font-mono text-slate-500">Score: {a.risk_score}</span>
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-1">{a.detection_reason}</p>
                </div>
                <button
                  onClick={() => onExploreNetwork(a.account_id)}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-[11px] font-medium"
                >
                  Graph
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Live Activity Feed</h3>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs text-cyan-400 hover:underline"
            >
              Open monitor
            </button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {data.live_feed.map((tx: any) => (
              <div
                key={tx.tx_id}
                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  tx.is_suspicious
                    ? 'bg-red-500/10 border-red-500/30'
                    : 'bg-slate-900/60 border-slate-800/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-slate-300">{tx.sender_account}</span>
                    <span className="text-slate-500">→</span>
                    <span className="text-slate-300">{tx.receiver_account}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                      {tx.channel}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {tx.tx_id} • {tx.sender_bank} → {tx.receiver_bank}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono font-semibold text-white">
                    ₹{Number(tx.amount_inr).toLocaleString('en-IN')}
                  </div>
                  <div
                    className={`text-[10px] font-mono ${
                      tx.risk_score >= 60 ? 'text-red-400' : tx.risk_score >= 30 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    Risk {tx.risk_score}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
