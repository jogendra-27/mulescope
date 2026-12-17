import React from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { NavPage, SimulationState, UserProfile } from '../types';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  user: UserProfile;
  onLogout: () => void;
  simulation: SimulationState | null;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: React.ComponentType<any>; badge?: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Live Transactions', icon: Activity },
  { id: 'network', label: 'Network Explorer', icon: Network, badge: 'CORE' },
  { id: 'detection', label: 'Mule Account Detection', icon: Radar },
  { id: 'investigation', label: 'Account Investigation', icon: Search },
  { id: 'alerts', label: 'Alerts & Cases', icon: AlertTriangle },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'models', label: 'Model Performance', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  user,
  onLogout,
  simulation,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const simStatus = simulation?.status || 'stopped';
  const simColor =
    simStatus === 'running'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : simStatus === 'paused'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : 'bg-slate-800/80 text-slate-400 border-slate-700';

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800/80">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
          <ShieldAlert className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-base font-bold tracking-wider text-white">MULESCOPE</div>
          <div className="text-[10px] uppercase tracking-widest text-cyan-400 font-medium">
            Cross-Bank Intel
          </div>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                {item.label}
              </span>
              {item.badge && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Synthetic Notice */}
      <div className="mx-3 mb-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
        <span className="text-cyan-400 font-semibold">Academic Prototype:</span> Uses 100% synthetic
        banking data across 5 simulated banks.
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-violet-500/20 border border-violet-500/40 flex items-center justify-center text-violet-300">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="truncate">
            <div className="text-xs font-semibold text-slate-200 truncate">{user.name}</div>
            <div className="text-[10px] text-slate-400 truncate">{user.role}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          title="Sign out"
          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#050814] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 left-0 bg-[#080d1c]/95 border-r border-slate-800/80 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-[#080d1c] border-r border-slate-800 z-10 flex flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-[#070b18]/85 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span>AI-Powered Cross-Bank Mule Account Detection & Network Intelligence</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium ${simColor}`}>
              <span
                className={`w-2 h-2 rounded-full ${
                  simStatus === 'running'
                    ? 'bg-emerald-400 animate-ping'
                    : simStatus === 'paused'
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
              <span>
                Simulator: <strong className="uppercase">{simStatus}</strong>
              </span>
              {simulation && simStatus === 'running' && (
                <span className="font-mono text-[11px] opacity-85">
                  ({simulation.tx_per_sec.toFixed(1)} tx/s)
                </span>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
