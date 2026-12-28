import React from 'react';
import { Loader2 } from 'lucide-react';
import { SettingsProvider } from './contexts/SettingsContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginScreen } from './components/LoginScreen';
import { OwnerPortal } from './components/owner/OwnerPortal';
import { WorkerPortal } from './components/worker/WorkerPortal';
import { DspLogo } from './components/DspLogo';

const AppRouter: React.FC = () => {
  const { user, profile, loading, isConfigured } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 gap-4">
        <DspLogo size={64} className="rounded-2xl shadow-md" />
        <div className="flex items-center gap-2 text-sm font-bold text-brand">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>DSP Construction</span>
        </div>
      </div>
    );
  }

  if (!isConfigured || !user || !profile) {
    return <LoginScreen />;
  }

  if (profile.role === 'owner') {
    return <OwnerPortal />;
  }

  return <WorkerPortal />;
};

export function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </SettingsProvider>
  );
}

export default App;
