import React, { useEffect, useState } from 'react';
import {
  ArrowDownUp,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { SimulationState, Transaction } from '../types';

interface LiveTransactionsPageProps {
  simulation: SimulationState | null;
  onSimUpdate: (sim: SimulationState) => void;
  onInspectAccount: (accountId: string) => void;
}

export const LiveTransactionsPage: React.FC<LiveTransactionsPageProps> = ({
  simulation,
  onSimUpdate,
  onInspectAccount,
}) => {
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [bank, setBank] = useState('ALL');
  const [risk, setRisk] = useState('ALL');
  const [sortBy, setSortBy] = useState<'timestamp' | 'amount_inr' | 'risk_score'>('timestamp');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [loading, setLoading] = useState(true);
  const [busySim, setBusySim] = useState(false);

  const loadTransactions = async () => {
    try {
      const res = await api.getTransactions({
        search,
        bank,
        risk,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: 60,
        offset: 0,
      });
      setTxs(res.items);
      setTotal(res.total);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [search, bank, risk, sortBy, sortDir]);

  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const st = await api.getSimulationStatus();
        onSimUpdate(st);
        if (st.status === 'running') {
          loadTransactions();
        }
      } catch {
        // ignore
      }
    }, 1500);
    return () => clearInterval(id);
  }, [search, bank, risk, sortBy, sortDir]);

  const handleSimAction = async (action: 'start' | 'pause' | 'resume' | 'reset', scenario?: string) => {
    setBusySim(true);
    try {
      let st;
      if (action === 'start') st = await api.startSimulation(scenario);
      else if (action === 'pause') st = await api.pauseSimulation();
      else if (action === 'resume') st = await api.resumeSimulation();
      else st = await api.resetSimulation();
      onSimUpdate(st);
      await loadTransactions();
    } finally {
      setBusySim(false);
    }
  };

  const handleScenarioSwitch = async (scenario: string) => {
    setBusySim(true);
    try {
      const st = await api.setScenario(scenario);
      onSimUpdate(st);
      await loadTransactions();
    } finally {
      setBusySim(false);
    }
  };

  const simStatus = simulation?.status || 'stopped';

  return (
    <div className="space-y-5">
      {/* Header + Simulator Controls */}
      <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Live Transaction Monitor</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Controlled synthetic event stream across 5 banks • {total.toLocaleString()} matching records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {simStatus === 'stopped' && (
            <button
              disabled={busySim}
              onClick={() => handleSimAction('start')}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-all"
            >
              <Play className="w-3.5 h-3.5" /> Start Simulation
            </button>
          )}
          {simStatus === 'running' && (
            <button
              disabled={busySim}
              onClick={() => handleSimAction('pause')}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-all"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          {simStatus === 'paused' && (
            <button
              disabled={busySim}
              onClick={() => handleSimAction('resume')}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-all"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
          )}
          <button
            disabled={busySim}
            onClick={() => handleSimAction('reset')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          {/* Demo Scenarios */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            {[
              { id: 'normal', label: 'Normal Activity' },
              { id: 'rapid_mule', label: 'Rapid Mule' },
              { id: 'cross_bank_layering', label: 'Cross-Bank Layering' },
            ].map((sc) => (
              <button
                key={sc.id}
                disabled={busySim}
                onClick={() => handleScenarioSwitch(sc.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all ${
                  simulation?.scenario === sc.id
                    ? 'bg-violet-500/20 border-violet-500/50 text-violet-300'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TXN ID, sender, receiver, or pattern..."
            className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <select
          value={bank}
          onChange={(e) => setBank(e.target.value)}
          className="bg-slate-900/80 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200"
        >
          <option value="ALL">All 5 Banks</option>
          <option value="ANB">Aegis National (ANB)</option>
          <option value="VTB">Vanguard Trust (VTB)</option>
          <option value="HMB">Horizon Metro (HMB)</option>
          <option value="CFB">Crestline Finance (CFB)</option>
          <option value="SCB">Solstice Commercial (SCB)</option>
        </select>

        <select
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
          className="bg-slate-900/80 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="CRITICAL">Critical (80–100)</option>
          <option value="HIGH">High (60–100)</option>
          <option value="MEDIUM">Medium (30–59)</option>
          <option value="LOW">Low (0–29)</option>
        </select>

        <button
          onClick={() => {
            if (sortBy === 'timestamp') setSortDir(sortDir === 'desc' ? 'asc' : 'desc');
            else {
              setSortBy('timestamp');
              setSortDir('desc');
            }
          }}
          className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-1.5 ${
            sortBy === 'timestamp'
              ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
              : 'bg-slate-900/80 border-slate-700/80 text-slate-300'
          }`}
        >
          <ArrowDownUp className="w-3.5 h-3.5" /> Time ({sortBy === 'timestamp' ? sortDir : 'desc'})
        </button>

        <button
          onClick={() => {
            if (sortBy === 'amount_inr') setSortDir(sortDir === 'desc' ? 'asc' : 'desc');
            else {
              setSortBy('amount_inr');
              setSortDir('desc');
            }
          }}
          className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-1.5 ${
            sortBy === 'amount_inr'
              ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
              : 'bg-slate-900/80 border-slate-700/80 text-slate-300'
          }`}
        >
          <ArrowDownUp className="w-3.5 h-3.5" /> Amount ({sortBy === 'amount_inr' ? sortDir : 'desc'})
        </button>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Sender Account</th>
                <th className="py-3 px-4">Receiver Account</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4 text-right">Amount (INR)</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-center">Risk Score</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading && txs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading synthetic transactions...
                  </td>
                </tr>
              ) : txs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                txs.map((tx) => {
                  const isHigh = tx.risk_score >= 60;
                  const isMed = tx.risk_score >= 30 && tx.risk_score < 60;
                  return (
                    <tr
                      key={tx.tx_id}
                      className={`transition-colors ${
                        isHigh
                          ? 'bg-red-500/8 hover:bg-red-500/15'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-300">{tx.tx_id}</td>
                      <td className="py-2.5 px-4">
                        <button
                          onClick={() => onInspectAccount(tx.sender_account)}
                          className="font-mono text-cyan-400 hover:underline"
                        >
                          {tx.sender_account}
                        </button>
                      </td>
                      <td className="py-2.5 px-4">
                        <button
                          onClick={() => onInspectAccount(tx.receiver_account)}
                          className="font-mono text-violet-400 hover:underline"
                        >
                          {tx.receiver_account}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-400">
                        {tx.sender_bank} → {tx.receiver_bank}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-100">
                        ₹{Number(tx.amount_inr).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                          {tx.channel}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">
                        {tx.timestamp.replace('T', ' ').replace('Z', '')}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono font-semibold text-[11px] ${
                            isHigh
                              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                              : isMed
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {tx.risk_score.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] capitalize ${
                            tx.status === 'flagged'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
