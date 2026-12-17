import React, { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Network, Search, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

interface AccountInvestigationPageProps {
  initialAccountId?: string | null;
  onExploreNetwork: (accountId: string) => void;
}

export const AccountInvestigationPage: React.FC<AccountInvestigationPageProps> = ({
  initialAccountId,
  onExploreNetwork,
}) => {
  const [accountId, setAccountId] = useState(initialAccountId || '');
  const [searchInput, setSearchInput] = useState(initialAccountId || '');
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialAccountId) {
      setAccountId(initialAccountId);
      setSearchInput(initialAccountId);
    } else if (!accountId) {
      // Load top suspicious account as default
      api.getAccounts({ min_risk: 60, limit: 1 }).then((res) => {
        if (res.items?.[0]) {
          setAccountId(res.items[0].account_id);
          setSearchInput(res.items[0].account_id);
        }
      });
    }
  }, [initialAccountId]);

  useEffect(() => {
    if (!accountId) return;
    setLoading(true);
    setError('');
    api
      .getAccountDetail(accountId)
      .then((res) => setDetail(res))
      .catch((err) => setError(err.message || 'Account not found'))
      .finally(() => setLoading(false));
  }, [accountId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setAccountId(searchInput.trim().toUpperCase());
    }
  };

  const acc = detail?.account;
  const txs = detail?.transactions || [];
  const connected = detail?.connected_accounts || [];

  // Build timeline chart data from recent transactions
  const timelineData = txs
    .slice(0, 20)
    .reverse()
    .map((t: any) => ({
      time: t.timestamp.slice(5, 16).replace('T', ' '),
      incoming: t.receiver_account === acc?.account_id ? t.amount_inr : 0,
      outgoing: t.sender_account === acc?.account_id ? t.amount_inr : 0,
    }));

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Account Investigation</h1>
          <p className="text-xs text-slate-400">
            Deep-dive forensic profile, counterparty connections, and transaction timeline
          </p>
        </div>
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Enter Account ID..."
              className="bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500 w-56"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
          >
            Investigate
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {loading && !acc ? (
        <div className="glass-card p-10 text-center text-xs text-cyan-400 font-mono">
          Loading account forensic dossier...
        </div>
      ) : acc ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="glass-card p-4 lg:col-span-2 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">Account Identity</div>
                <div className="text-xl font-mono font-bold text-white mt-0.5">{acc.account_id}</div>
                <div className="text-xs text-slate-300 mt-1">
                  {acc.holder_name} • <span className="text-cyan-400">{acc.bank_name}</span>
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                  <Calendar className="w-3 h-3" /> Created: {acc.created_at.slice(0, 10)} ({acc.account_age_days} days old)
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-mono font-bold text-red-400">{acc.risk_score.toFixed(1)}</div>
                <div className="text-xs font-semibold text-amber-400">{acc.risk_level}</div>
                <button
                  onClick={() => onExploreNetwork(acc.account_id)}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Network className="w-3.5 h-3.5" /> Open Graph
                </button>
              </div>
            </div>

            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Total Incoming</div>
              <div className="text-xl font-mono font-bold text-emerald-400 mt-2">
                ₹{Number(acc.total_incoming).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">In-Degree: {acc.in_degree} sources</div>
            </div>

            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Total Outgoing</div>
              <div className="text-xl font-mono font-bold text-violet-400 mt-2">
                ₹{Number(acc.total_outgoing).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Out-Degree: {acc.out_degree} targets • {acc.tx_count} total tx
              </div>
            </div>
          </div>

          {/* Activity Timeline + Connected Accounts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 glass-card p-5">
              <h3 className="text-sm font-semibold text-white mb-1">Account Activity Timeline</h3>
              <p className="text-[11px] text-slate-400 mb-4">Incoming vs Outgoing INR flow</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={10} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: 10, fontSize: 12 }}
                    />
                    <Bar dataKey="incoming" name="Incoming (₹)" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="outgoing" name="Outgoing (₹)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 glass-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Connected Counterparty Accounts ({connected.length})
              </h3>
              <p className="text-[11px] text-slate-400">Click any connected account to pivot investigation</p>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {connected.map((c: any) => (
                  <button
                    key={c.account_id}
                    onClick={() => {
                      setAccountId(c.account_id);
                      setSearchInput(c.account_id);
                    }}
                    className="w-full p-2.5 rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/40 flex items-center justify-between text-left transition-all"
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold text-white">{c.account_id}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.holder_name} • {c.bank_id}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono font-bold ${
                          c.risk_score >= 60 ? 'text-red-400' : c.risk_score >= 30 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {Number(c.risk_score).toFixed(0)}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Transaction History */}
          <div className="glass-card overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Recent Transaction History</h3>
              <span className="text-xs text-slate-400 font-mono">{txs.length} records</span>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/80 text-[11px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">TX ID</th>
                    <th className="py-2.5 px-4">Direction</th>
                    <th className="py-2.5 px-4">Counterparty</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4">Channel</th>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4 text-center">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {txs.map((t: any) => {
                    const isIn = t.receiver_account === acc.account_id;
                    const cp = isIn ? t.sender_account : t.receiver_account;
                    return (
                      <tr key={t.tx_id} className="hover:bg-slate-800/30">
                        <td className="py-2 px-4 font-mono text-slate-300">{t.tx_id}</td>
                        <td className="py-2 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              isIn ? 'bg-emerald-500/15 text-emerald-400' : 'bg-violet-500/15 text-violet-400'
                            }`}
                          >
                            {isIn ? 'INBOUND' : 'OUTBOUND'}
                          </span>
                        </td>
                        <td className="py-2 px-4">
                          <button
                            onClick={() => {
                              setAccountId(cp);
                              setSearchInput(cp);
                            }}
                            className="font-mono text-cyan-400 hover:underline"
                          >
                            {cp}
                          </button>
                        </td>
                        <td className="py-2 px-4 text-right font-mono font-semibold text-white">
                          ₹{Number(t.amount_inr).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-4 font-mono text-slate-400">{t.channel}</td>
                        <td className="py-2 px-4 font-mono text-slate-400">
                          {t.timestamp.replace('T', ' ').replace('Z', '')}
                        </td>
                        <td className="py-2 px-4 text-center font-mono">
                          <span className={t.risk_score >= 60 ? 'text-red-400 font-bold' : 'text-slate-300'}>
                            {t.risk_score}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
