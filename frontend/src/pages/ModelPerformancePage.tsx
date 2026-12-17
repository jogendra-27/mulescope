import React, { useEffect, useState } from 'react';
import { Clock, Cpu, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

export const ModelPerformancePage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [selectedModel, setSelectedModel] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadPerf = async (refresh = false) => {
    setLoading(true);
    try {
      const res = await api.getModelPerformance(refresh);
      setData(res);
      if (res.models?.length) {
        setSelectedModel(res.models[res.models.length - 1]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerf(false);
  }, []);

  if (loading && !data) {
    return (
      <div className="glass-card p-10 text-center text-xs font-mono text-cyan-400">
        Running chronological time-based train/test evaluation across 5 models...
      </div>
    );
  }

  const split = data?.split_info;
  const models = data?.models || [];
  const gnn = data?.gnn_extension;

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            Model Performance & Benchmarking
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {split?.strategy} • Cutoff: {split?.split_timestamp?.slice(0, 19).replace('T', ' ')} UTC (Zero Future Leakage)
          </p>
        </div>

        <button
          onClick={() => loadPerf(true)}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-Run Benchmark
        </button>
      </div>

      {/* Split Summary */}
      {split && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="glass-card p-3.5">
            <div className="text-slate-400">Train Window Transactions</div>
            <div className="text-lg font-mono font-bold text-white mt-1">
              {split.train_transactions.toLocaleString()}
            </div>
          </div>
          <div className="glass-card p-3.5">
            <div className="text-slate-400">Test Window Transactions</div>
            <div className="text-lg font-mono font-bold text-cyan-400 mt-1">
              {split.test_transactions.toLocaleString()}
            </div>
          </div>
          <div className="glass-card p-3.5">
            <div className="text-slate-400">Train Accounts</div>
            <div className="text-lg font-mono font-bold text-white mt-1">
              {split.train_accounts.toLocaleString()}
            </div>
          </div>
          <div className="glass-card p-3.5">
            <div className="text-slate-400">Test Accounts</div>
            <div className="text-lg font-mono font-bold text-violet-400 mt-1">
              {split.test_accounts.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* Comparative Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-900/80 border-b border-slate-800 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="py-3 px-4">Model Architecture</th>
                <th className="py-3 px-4 text-right">Accuracy</th>
                <th className="py-3 px-4 text-right">Precision</th>
                <th className="py-3 px-4 text-right">Recall</th>
                <th className="py-3 px-4 text-right">F1-Score</th>
                <th className="py-3 px-4 text-right">FPR</th>
                <th className="py-3 px-4 text-right">Latency</th>
                <th className="py-3 px-4 text-right">Early Lead Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {models.map((m: any) => {
                const isSel = selectedModel?.model === m.model;
                return (
                  <tr
                    key={m.model}
                    onClick={() => setSelectedModel(m)}
                    className={`cursor-pointer transition-colors ${
                      isSel ? 'bg-cyan-500/12' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-white">{m.model}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-200">{m.accuracy}%</td>
                    <td className="py-3 px-4 text-right font-mono text-cyan-400">{m.precision}%</td>
                    <td className="py-3 px-4 text-right font-mono text-violet-400">{m.recall}%</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">{m.f1_score}%</td>
                    <td className="py-3 px-4 text-right font-mono text-amber-400">{m.false_positive_rate}%</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-300">{m.processing_latency_ms} ms</td>
                    <td className="py-3 px-4 text-right font-mono text-cyan-300">+{m.early_detection_lead_min} min</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chart + Confusion Matrix + GNN Extension */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Precision / Recall / F1 Comparison</h3>
          <p className="text-[11px] text-slate-400 mb-4">Evaluated on unseen future test window</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={models}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="model" stroke="#64748b" fontSize={10} interval={0} />
                <YAxis stroke="#64748b" fontSize={10} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="precision" name="Precision %" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recall" name="Recall %" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="f1_score" name="F1-Score %" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selectedModel && (
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-white mb-1">
                Confusion Matrix — {selectedModel.model}
              </h3>
              <p className="text-[11px] text-slate-400 mb-3">Click any model row above to inspect</p>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
                  <div className="text-[10px] text-emerald-300 uppercase">True Positive (TP)</div>
                  <div className="text-xl font-mono font-bold text-emerald-400 mt-1">
                    {selectedModel.confusion_matrix.tp}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30">
                  <div className="text-[10px] text-amber-300 uppercase">False Positive (FP)</div>
                  <div className="text-xl font-mono font-bold text-amber-400 mt-1">
                    {selectedModel.confusion_matrix.fp}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30">
                  <div className="text-[10px] text-red-300 uppercase">False Negative (FN)</div>
                  <div className="text-xl font-mono font-bold text-red-400 mt-1">
                    {selectedModel.confusion_matrix.fn}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 uppercase">True Negative (TN)</div>
                  <div className="text-xl font-mono font-bold text-slate-200 mt-1">
                    {selectedModel.confusion_matrix.tn}
                  </div>
                </div>
              </div>
            </div>
          )}

          {gnn && (
            <div className="glass-card p-4 border-violet-500/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> {gnn.name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-mono">
                  Optional Extension
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{gnn.note}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
