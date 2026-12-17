import React, { useEffect, useState } from 'react';
import { Moon, RotateCcw, Save, Settings as SettingsIcon, Sun } from 'lucide-react';
import { api } from '../api/client';
import { SimulationState, UserProfile } from '../types';

interface SettingsPageProps {
  user: UserProfile;
  theme: 'dark' | 'light';
  onToggleTheme: (t: 'dark' | 'light') => void;
  onSimUpdate: (sim: SimulationState) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  theme,
  onToggleTheme,
  onSimUpdate,
}) => {
  const [riskThreshold, setRiskThreshold] = useState(60);
  const [simSpeed, setSimSpeed] = useState(1200);
  const [autoAlert, setAutoAlert] = useState(true);
  const [analystName, setAnalystName] = useState(user.name);
  const [analystRole, setAnalystRole] = useState(user.role);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.getSettings().then((s) => {
      if (s.risk_threshold) setRiskThreshold(Number(s.risk_threshold));
      if (s.simulation_speed_ms) setSimSpeed(Number(s.simulation_speed_ms));
      if (s.auto_alert_enabled) setAutoAlert(s.auto_alert_enabled === 'true');
      if (s.analyst_name) setAnalystName(s.analyst_name);
      if (s.analyst_role) setAnalystRole(s.analyst_role);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await api.updateSettings({
        risk_threshold: riskThreshold,
        simulation_speed_ms: simSpeed,
        auto_alert_enabled: autoAlert,
        theme,
        analyst_name: analystName,
        analyst_role: analystRole,
      });
      setMsg('Settings saved and risk thresholds recomputed.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setMsg('');
    try {
      const st = await api.resetSimulation();
      onSimUpdate(st);
      setMsg('Synthetic dataset restored to clean initial state (5,000 accounts, 20,000+ transactions).');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="glass-card p-5">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-cyan-400" />
          Platform Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure theme, investigator profile, alert thresholds, and synthetic simulator parameters
        </p>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="glass-card p-6 space-y-6">
        {/* Theme */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <div className="text-sm font-semibold text-white">Interface Theme</div>
            <div className="text-xs text-slate-400">Switch between Dark Cybersecurity & Light Analyst modes</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleTheme('dark')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                theme === 'dark'
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme('light')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                theme === 'light'
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
          </div>
        </div>

        {/* User Profile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Investigator Name</label>
            <input
              type="text"
              value={analystName}
              onChange={(e) => setAnalystName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Role</label>
            <input
              type="text"
              value={analystRole}
              onChange={(e) => setAnalystRole(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        {/* Risk Threshold & Simulation */}
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-300">Alert Risk Threshold</span>
              <span className="font-mono text-cyan-400 font-bold">{riskThreshold} / 100</span>
            </div>
            <input
              type="range"
              min={30}
              max={90}
              step={5}
              value={riskThreshold}
              onChange={(e) => setRiskThreshold(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-300">Simulator Event Interval</span>
              <span className="font-mono text-violet-400 font-bold">{simSpeed} ms</span>
            </div>
            <input
              type="range"
              min={400}
              max={3000}
              step={200}
              value={simSpeed}
              onChange={(e) => setSimSpeed(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAlert}
              onChange={(e) => setAutoAlert(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-cyan-500"
            />
            Automatically generate alerts when simulated accounts cross risk threshold
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <button
            type="button"
            disabled={resetting}
            onClick={handleReset}
            className="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetting ? 'Resetting Dataset...' : 'Reset Synthetic Dataset'}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
