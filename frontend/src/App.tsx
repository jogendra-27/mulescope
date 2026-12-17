import React, { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { LiveTransactionsPage } from './pages/LiveTransactionsPage';
import { NetworkExplorerPage } from './pages/NetworkExplorerPage';
import { MuleDetectionPage } from './pages/MuleDetectionPage';
import { AccountInvestigationPage } from './pages/AccountInvestigationPage';
import { AlertsCasesPage } from './pages/AlertsCasesPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { SettingsPage } from './pages/SettingsPage';
import { NavPage, SimulationState, UserProfile } from './types';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('mulescope_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [simulation, setSimulation] = useState<SimulationState | null>(null);
  const [investigateAccountId, setInvestigateAccountId] = useState<string | null>(null);
  const [networkAccountId, setNetworkAccountId] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  const handleInspectAccount = (accountId: string) => {
    setInvestigateAccountId(accountId);
    setActivePage('investigation');
  };

  const handleExploreNetwork = (accountId: string) => {
    setNetworkAccountId(accountId);
    setActivePage('network');
  };

  const handleLogout = () => {
    localStorage.removeItem('mulescope_user');
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      user={user}
      onLogout={handleLogout}
      simulation={simulation}
    >
      {activePage === 'overview' && (
        <OverviewPage
          onNavigate={setActivePage}
          onInspectAccount={handleInspectAccount}
          onExploreNetwork={handleExploreNetwork}
          onSimUpdate={setSimulation}
        />
      )}
      {activePage === 'transactions' && (
        <LiveTransactionsPage
          simulation={simulation}
          onSimUpdate={setSimulation}
          onInspectAccount={handleInspectAccount}
        />
      )}
      {activePage === 'network' && (
        <NetworkExplorerPage
          initialAccountId={networkAccountId}
          onInspectAccount={handleInspectAccount}
        />
      )}
      {activePage === 'detection' && (
        <MuleDetectionPage
          onInspectAccount={handleInspectAccount}
          onExploreNetwork={handleExploreNetwork}
        />
      )}
      {activePage === 'investigation' && (
        <AccountInvestigationPage
          initialAccountId={investigateAccountId}
          onExploreNetwork={handleExploreNetwork}
        />
      )}
      {activePage === 'alerts' && (
        <AlertsCasesPage
          onInspectAccount={handleInspectAccount}
          onExploreNetwork={handleExploreNetwork}
        />
      )}
      {activePage === 'analytics' && <AnalyticsReportsPage />}
      {activePage === 'models' && <ModelPerformancePage />}
      {activePage === 'settings' && (
        <SettingsPage
          user={user}
          theme={theme}
          onToggleTheme={setTheme}
          onSimUpdate={setSimulation}
        />
      )}
    </Layout>
  );
}

export default App;
