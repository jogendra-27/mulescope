import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  MessageSquarePlus,
  Search,
  UserPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { AlertItem, CaseItem } from '../types';

interface AlertsCasesPageProps {
  onInspectAccount: (accountId: string) => void;
  onExploreNetwork: (accountId: string) => void;
}

const INVESTIGATORS = ['Unassigned', 'Arjun Mehta', 'Priya Nair', 'Rohan Kulkarni', 'Sneha Iyer'];
const STATUSES = ['Open', 'Under Review', 'Escalated', 'Resolved', 'False Positive'];

export const AlertsCasesPage: React.FC<AlertsCasesPageProps> = ({
  onInspectAccount,
  onExploreNetwork,
}) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [severity, setSeverity] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AlertItem | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const loadAlerts = async () => {
    setLoading(true);
    try {
      const res = await api.getAlerts({ severity, status: statusFilter, search, limit: 60 });
      setAlerts(res.alerts);
      setCases(res.cases);
      if (selected) {
        const updated = res.alerts.find((a: AlertItem) => a.alert_id === selected.alert_id);
        if (updated) setSelected(updated);
      } else if (res.alerts.length > 0) {
        setSelected(res.alerts[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [severity, statusFilter, search]);

  const handleUpdate = async (patch: { status?: string; assigned_to?: string; note?: string }) => {
    if (!selected) return;
    const updated = await api.updateAlert(selected.alert_id, patch);
    setSelected(updated);
    setNoteInput('');
    setFeedback('Alert updated');
    setTimeout(() => setFeedback(''), 2000);
    loadAlerts();
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const title = caseTitle.trim() || `Mule Investigation: ${selected.account_id}`;
    await api.createCase({
      alert_id: selected.alert_id,
      title,
      assigned_to: selected.assigned_to !== 'Unassigned' ? selected.assigned_to : 'Arjun Mehta',
      summary: selected.detection_reason,
    });
    setCaseTitle('');
    setFeedback('Investigation case created');
    setTimeout(() => setFeedback(''), 2500);
    loadAlerts();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            Alerts & Case Management
          </h1>
          <p className="text-xs text-slate-400">
            Triage high-risk mule signals, assign investigators, and escalate to formal cases
          </p>
        </div>

        {/* Severity Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', 'Critical', 'High', 'Medium', 'Low'].map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverity(sev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                severity === sev
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Alert ID, Account ID, or reason..."
            className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
        >
          <option value="ALL">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {feedback && (
          <span className="text-xs text-emerald-400 font-medium px-2">{feedback}</span>
        )}
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Alert List */}
        <div className="lg:col-span-7 glass-card overflow-hidden">
          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-800/60">
            {loading && alerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading alerts...</div>
            ) : alerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No alerts match these filters.</div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.alert_id}
                  onClick={() => setSelected(a)}
                  className={`p-4 cursor-pointer transition-colors ${
                    selected?.alert_id === a.alert_id ? 'bg-cyan-500/12' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          a.severity === 'Critical'
                            ? 'bg-red-500/20 text-red-400'
                            : a.severity === 'High'
                            ? 'bg-orange-500/20 text-orange-400'
                            : a.severity === 'Medium'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {a.severity}
                      </span>
                      <span className="font-mono text-xs font-bold text-white">{a.alert_id}</span>
                      <span className="font-mono text-xs text-cyan-400">{a.account_id}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-red-400 font-bold">
                        Risk {a.risk_score}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {a.status}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5">{a.detection_reason}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                    <span>Connected: {a.connected_account_count} accounts • Assigned: {a.assigned_to}</span>
                    <span className="font-mono">{a.timestamp.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Alert Detail + Actions + Cases */}
        <div className="lg:col-span-5 space-y-4">
          {selected ? (
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">{selected.alert_id}</div>
                  <div className="text-lg font-mono font-bold text-white">{selected.account_id}</div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => onExploreNetwork(selected.account_id)}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-medium"
                  >
                    Graph
                  </button>
                  <button
                    onClick={() => onInspectAccount(selected.account_id)}
                    className="px-2.5 py-1.5 rounded-lg bg-violet-500/15 text-violet-300 text-xs font-medium"
                  >
                    Investigate
                  </button>
                </div>
              </div>

              {selected.suspicious_path?.length > 0 && (
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Suspicious Path</div>
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 font-mono text-[11px] text-red-300">
                    {selected.suspicious_path.join(' → ')}
                  </div>
                </div>
              )}

              {/* Quick Mark Reviewed + Status + Assignee */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Status</label>
                  <select
                    value={selected.status}
                    onChange={(e) => handleUpdate({ status: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 flex items-center gap-1">
                    <UserPlus className="w-3 h-3" /> Assign Investigator
                  </label>
                  <select
                    value={selected.assigned_to}
                    onChange={(e) => handleUpdate({ assigned_to: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {INVESTIGATORS.map((inv) => (
                      <option key={inv} value={inv}>{inv}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                onClick={() => handleUpdate({ status: 'Under Review' })}
                className="w-full py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Mark as Reviewed
              </button>

              {/* Investigation Notes */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-300">
                  Alert History & Investigation Notes ({selected.notes?.length || 0})
                </div>
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {(selected.notes || []).map((n, i) => (
                    <div key={i} className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px]">
                      <div className="flex justify-between text-slate-500 text-[10px]">
                        <span>{n.author}</span>
                        <span>{n.timestamp.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                      <div className="text-slate-200 mt-0.5">{n.text}</div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add investigation note..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() => noteInput.trim() && handleUpdate({ note: noteInput })}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 text-xs font-medium flex items-center gap-1"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              {/* Create Case */}
              <form onSubmit={handleCreateCase} className="pt-2 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-violet-400" /> Escalate to Investigation Case
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={caseTitle}
                    onChange={(e) => setCaseTitle(e.target.value)}
                    placeholder={`Case title for ${selected.account_id}...`}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold"
                  >
                    Create Case
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {/* Active Cases List */}
          <div className="glass-card p-4">
            <h3 className="text-xs font-semibold text-white mb-2">Active Investigation Cases ({cases.length})</h3>
            {cases.length === 0 ? (
              <p className="text-[11px] text-slate-500">No escalated cases yet. Create one from any alert above.</p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {cases.map((c) => (
                  <div key={c.case_id} className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                    <div className="flex justify-between font-mono">
                      <span className="text-violet-400 font-bold">{c.case_id}</span>
                      <span className="text-slate-400">{c.account_id}</span>
                    </div>
                    <div className="text-slate-200 font-medium mt-0.5">{c.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Assigned: {c.assigned_to} • {c.status}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
