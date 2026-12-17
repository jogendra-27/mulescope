import React, { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, Network, Radar, Search } from 'lucide-react';
import { api } from '../api/client';
import { Account } from '../types';

interface MuleDetectionPageProps {
  onInspectAccount: (accountId: string) => void;
  onExploreNetwork: (accountId: string) => void;
}

export const MuleDetectionPage: React.FC<MuleDetectionPageProps> = ({
  onInspectAccount,
  onExploreNetwork,
}) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [pattern, setPattern] = useState('ALL');
  const [minRisk, setMinRisk] = useState(30);
  const [selected, setSelected] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const res = await api.getAccounts({
        search,
        risk_level: riskLevel,
        pattern,
        min_risk: minRisk,
        limit: 50,
      });
      setAccounts(res.items);
      setTotal(res.total);
      if (res.items.length > 0 && !selected) {
        setSelected(res.items[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, [search, riskLevel, pattern, minRisk]);

  return (
    <div className="space-y-5">
      {/* Header + Important Disclaimer */}
      <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Radar className="w-5 h-5 text-cyan-400" />
            AI Mule Account Detection Engine
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Hybrid Behavioral + Graph Analytics (NetworkX) + Temporal Burst Scoring • {total} flagged accounts
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Investigation Notice:</strong> A high risk score is an investigation signal, not proof of criminal activity.
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Account ID or holder name..."
            className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>

        <select
          value={riskLevel}
          onChange={(e) => setRiskLevel(e.target.value)}
          className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
        >
          <option value="ALL">All Classifications</option>
          <option value="Critical Risk">Critical Risk (80–100)</option>
          <option value="High Risk">High Risk (60–79)</option>
          <option value="Medium Risk">Medium Risk (30–59)</option>
          <option value="Low Risk">Low Risk (0–29)</option>
        </select>

        <select
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
        >
          <option value="ALL">All Patterns</option>
          <option value="rapid_pass_through">Rapid Pass-Through</option>
          <option value="fan_in">Fan-In</option>
          <option value="fan_out">Fan-Out</option>
          <option value="multi_hop_layering">Multi-Hop Layering</option>
          <option value="circular_flow">Circular Flow</option>
          <option value="dormant_activation">Dormant Activation</option>
          <option value="cross_bank_chain">Cross-Bank Chain</option>
        </select>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span>Min Score:</span>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={minRisk}
            onChange={(e) => setMinRisk(Number(e.target.value))}
            className="accent-cyan-500"
          />
          <span className="font-mono text-cyan-400 w-6">{minRisk}</span>
        </div>
      </div>

      {/* Split View: Table + Hybrid Feature Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card overflow-hidden">
          <div className="overflow-x-auto max-h-[580px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-900/95 border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-3 px-4">Account ID</th>
                  <th className="py-3 px-4">Bank</th>
                  <th className="py-3 px-4 text-center">Score</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Primary Signal</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Running hybrid risk queries...
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No accounts match the selected filters.
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => {
                    const isSel = selected?.account_id === acc.account_id;
                    return (
                      <tr
                        key={acc.account_id}
                        onClick={() => setSelected(acc)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-cyan-500/15' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-white">
                          {acc.account_id}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-400">{acc.bank_id}</td>
                        <td className="py-2.5 px-4 text-center font-mono font-bold text-red-400">
                          {acc.risk_score.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              acc.risk_score >= 80
                                ? 'bg-red-500/20 text-red-400'
                                : acc.risk_score >= 60
                                ? 'bg-orange-500/20 text-orange-400'
                                : acc.risk_score >= 30
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            {acc.risk_level}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-300 max-w-[200px] truncate">
                          {acc.risk_reasons?.[0] || acc.pattern_type.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-4 text-right space-x-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onExploreNetwork(acc.account_id);
                            }}
                            className="px-2 py-1 rounded bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 text-[10px]"
                          >
                            Graph
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectAccount(acc.account_id);
                            }}
                            className="px-2 py-1 rounded bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 text-[10px]"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Detailed Hybrid Feature Vector */}
        <div className="lg:col-span-5 glass-card p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs text-slate-400">Explainable Risk Profile</div>
                  <h3 className="text-lg font-mono font-bold text-white">{selected.account_id}</h3>
                  <div className="text-xs text-slate-400">
                    {selected.holder_name} • {selected.bank_name}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-mono font-bold text-red-400">
                    {selected.risk_score.toFixed(1)}
                    <span className="text-xs text-slate-500">/100</span>
                  </div>
                  <div className="text-[11px] text-amber-400">{selected.risk_level}</div>
                </div>
              </div>

              {/* Explainable Reasons */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">Explainable Reasons</div>
                {(selected.risk_reasons?.length ? selected.risk_reasons : ['No elevated signals']).map((r, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-200"
                  >
                    • {r}
                  </div>
                ))}
              </div>

              {/* Behavioral, Graph, Temporal Metrics */}
              {selected.features && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Flow-Through Ratio</div>
                    <div className="font-mono font-semibold text-cyan-400">
                      {(Number(selected.features.flow_through_ratio || 0) * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Min Turnaround</div>
                    <div className="font-mono font-semibold text-amber-400">
                      {selected.features.min_turnaround_min != null
                        ? `${selected.features.min_turnaround_min} min`
                        : 'N/A'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">In / Out Degree</div>
                    <div className="font-mono font-semibold text-white">
                      {selected.in_degree} / {selected.out_degree}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Cross-Bank Links</div>
                    <div className="font-mono font-semibold text-violet-400">
                      {selected.features.cross_bank_count ?? 0} banks
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">10-Min Burst / Velocity</div>
                    <div className="font-mono font-semibold text-white">
                      {selected.features.max_10m_burst ?? 0} tx ({selected.features.velocity ?? 0}/hr)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Neighbour Avg Risk</div>
                    <div className="font-mono font-semibold text-red-400">
                      {selected.features.neighbour_risk ?? 0}
                    </div>
                  </div>
                </div>
              )}

              {/* Connected Accounts */}
              {selected.connected_accounts && selected.connected_accounts.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Connected Accounts</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.connected_accounts.map((cid) => (
                      <button
                        key={cid}
                        onClick={() => onInspectAccount(cid)}
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500 text-[11px] font-mono text-cyan-300"
                      >
                        {cid}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => onExploreNetwork(selected.account_id)}
                  className="flex-1 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Network className="w-4 h-4" /> Explore Network Path
                </button>
                <button
                  onClick={() => onInspectAccount(selected.account_id)}
                  className="flex-1 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" /> Full Investigation
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 py-10 text-center">
              Select an account to view its hybrid risk breakdown.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
