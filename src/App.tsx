/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { WelcomeScreen } from './components/WelcomeScreen';
import { AuthScreen } from './components/AuthScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { MonitoringScreen } from './components/MonitoringScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { EmergencyScreen } from './components/EmergencyScreen';
import { ProfileScreen } from './components/ProfileScreen';

// Modals
import { SymptomModal } from './components/modals/SymptomModal';
import { ManualRecordModal } from './components/modals/ManualRecordModal';
import { ThresholdsModal } from './components/modals/ThresholdsModal';
import { PdfExportModal } from './components/modals/PdfExportModal';
import { EditProfileModal } from './components/modals/EditProfileModal';
import { ManageEmergencyContactsModal } from './components/modals/ManageEmergencyContactsModal';
import { CallModal } from './components/modals/CallModal';
import { NotificationsModal } from './components/modals/NotificationsModal';
import { IntegrationDisclosureModal } from './components/modals/IntegrationDisclosureModal';
import { DiagnosticModal } from './components/modals/DiagnosticModal';

const GlobalModals: React.FC = () => {
  const { showDisclosureModal, setShowDisclosureModal, showDiagnosticModal, setShowDiagnosticModal } = useApp();
  return (
    <>
      <SymptomModal />
      <ManualRecordModal />
      <ThresholdsModal />
      <PdfExportModal />
      <EditProfileModal />
      <ManageEmergencyContactsModal />
      <CallModal />
      <NotificationsModal />
      <IntegrationDisclosureModal
        isOpen={showDisclosureModal}
        onClose={() => setShowDisclosureModal(false)}
      />
      <DiagnosticModal
        isOpen={showDiagnosticModal}
        onClose={() => setShowDiagnosticModal(false)}
      />
    </>
  );
};

const MainScreenRouter: React.FC = () => {
  const { currentScreen } = useApp();

  switch (currentScreen) {
    case 'welcome':
      return <WelcomeScreen />;
    case 'auth':
      return <AuthScreen />;
    case 'dashboard':
      return <DashboardScreen />;
    case 'monitoring':
      return <MonitoringScreen />;
    case 'history':
      return <HistoryScreen />;
    case 'emergency':
      return <EmergencyScreen />;
    case 'profile':
      return <ProfileScreen />;
    default:
      return <DashboardScreen />;
  }
};

export default function App() {
  return (
    <AppProvider>
      <AppShell>
        <MainScreenRouter />
      </AppShell>
      {/* Global Modals & Overlays */}
      <GlobalModals />
    </AppProvider>
  );
}
