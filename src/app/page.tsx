'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { useFreightStore } from '@/store/useFreightStore';
import { DashboardPage } from '@/components/pages/DashboardPage';
import { LanesPage } from '@/components/pages/LanesPage';
import { AgentsPage } from '@/components/pages/AgentsPage';
import { SettingsPage } from '@/components/pages/SettingsPage';
import { EmailsPage } from '@/components/pages/EmailsPage';
import { LoadsPage } from '@/components/pages/LoadsPage';
import { CarriersPage } from '@/components/pages/CarriersPage';
import { MoneyDashboardPage } from '@/components/pages/MoneyDashboardPage';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';

function AppContent() {
  const { activePage, setActivePage } = useFreightStore();
  const searchParams = useSearchParams();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  const oauthSuccess = searchParams.get('oauth_success') || undefined;
  const oauthError = searchParams.get('oauth_error') || undefined;

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((settings: Record<string, string>) => {
        const emailConnected = !!(settings.gmail_email || settings.outlook_email || settings.imap_user);
        const completed = settings.onboarding_completed === 'true';
        if (!completed || oauthSuccess || oauthError || !emailConnected) {
          setShowOnboarding(true);
        }
        setOnboardingChecked(true);
      })
      .catch(() => setOnboardingChecked(true));
  }, [oauthSuccess, oauthError]);

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
    setActivePage('emails');
    window.history.replaceState({}, '', '/');
  };

  if (!onboardingChecked) return null;

  return (
    <>
      {showOnboarding && (
        <OnboardingWizard
          onComplete={handleOnboardingComplete}
          oauthError={oauthError}
          oauthSuccess={oauthSuccess}
        />
      )}
      <Shell>
        {activePage === 'dashboard' && <DashboardPage />}
        {activePage === 'lanes' && <LanesPage />}
        {activePage === 'agents' && <AgentsPage />}
        {activePage === 'emails' && <EmailsPage />}
        {activePage === 'shipments' && <LoadsPage />}
        {activePage === 'carriers' && <CarriersPage />}
        {activePage === 'money' && <MoneyDashboardPage />}
        {activePage === 'settings' && <SettingsPage />}
      </Shell>
    </>
  );
}

export default function Home() {
  return (
    <Suspense>
      <AppContent />
    </Suspense>
  );
}
