import React from 'react';
import { useApp } from '../context/AppContext';
import { ScreenId } from '../types';
import { triggerHaptic } from '../utils/audio';
import { auth } from '../services/firebase';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentScreen,
    setCurrentScreen,
    profile,
    currentUser,
    vitals,
    darkMode,
    toggleDarkMode,
    sensorDisconnected,
    setSensorDisconnected,
    unreadNotifications,
    setShowNotificationsModal,
    setShowDisclosureModal,
    setShowDiagnosticModal,
    activeToast,
    viewMode,
    setViewMode,
  } = useApp();

  const isHighHr = vitals?.pulseRate != null && vitals.pulseRate > 120;
  const isLowHr = vitals?.pulseRate != null && vitals.pulseRate > 0 && vitals.pulseRate < 50;
  const isHeartRateWarning = isHighHr || isLowHr;

  const activeUser = currentUser || (auth.currentUser ? {
    id: auth.currentUser.uid,
    name: auth.currentUser.displayName || (auth.currentUser.email ? auth.currentUser.email.split('@')[0] : 'Clinical User'),
    photoUrl: auth.currentUser.photoURL || undefined,
  } : null);

  const isDemo = !activeUser || activeUser.id === 'usr-demo-sarah-jenkins';
  const headerAvatarUrl = isDemo
    ? (profile.photoUrl || 'https://lh3.googleusercontent.com/aida-public/AB6AXuAsM-1kuXU_kb0r7bNTFRkcnctJM1ZdidERos_-OSwtgoCU_ZgGo5mow-3K4uTxxGzgUK2djseQVOrBFpCE3pJcz1xwlx-JDLrgqi-agdiM_ZoVpNj_WHBEEbQZG_ojOX4jWc40N8Fg8_OSBElglxsrFuhOT1Ncthd0ow5s2Ro1RlXKDBPbguNqA5akxXxGQ6Tomp4RhDaztHwwCe8Hip-E6l1b0acqAPZGTDVVIj20xoW_IMU6hOUF')
    : (activeUser.photoUrl || profile.photoUrl || auth.currentUser?.photoURL || null);

  const headerUserInitials = ((isDemo ? profile.name : (activeUser.name || profile.name)) || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || 'U';

  const isStandaloneScreen = currentScreen === 'welcome' || currentScreen === 'auth';

  const screenTitles: Record<ScreenId, string> = {
    welcome: 'Smart Health',
    auth: 'Clinical Access',
    dashboard: 'Dashboard',
    monitoring: 'Live Telemetry',
    history: 'History Records',
    emergency: 'Emergency Alerts',
    profile: 'Patient Profile',
  };

  const navItems = [
    { id: 'dashboard' as ScreenId, label: 'Dashboard', icon: 'dashboard' },
    { id: 'monitoring' as ScreenId, label: 'Live', icon: 'monitor_heart' },
    { id: 'history' as ScreenId, label: 'History', icon: 'show_chart' },
    { id: 'emergency' as ScreenId, label: 'Emergency', icon: 'e911_emergency', isEmergency: true },
    { id: 'profile' as ScreenId, label: 'Profile', icon: 'person' },
  ];

  const handleNavClick = (screen: ScreenId) => {
    triggerHaptic(20);
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-surface-dim/40 dark:bg-surface-dim flex flex-col items-center justify-start selection:bg-secondary-fixed selection:text-on-secondary-fixed">
      {/* Top Device / Viewport Toggle Toolbar (Visible on tablet/desktop) */}
      <div className="w-full bg-surface-container-highest/80 dark:bg-surface-container/80 backdrop-blur-md px-4 py-1.5 flex items-center justify-between border-b border-surface-container text-xs text-on-surface-variant z-40 hidden md:flex">
        <div className="flex items-center gap-2">
          <span className="font-bold text-on-surface flex items-center gap-1.5">
            <span className="material-symbols-outlined text-sm text-primary filled">health_and_safety</span>
            Smart Health Android Ambulatory Telemetry
          </span>
          <span className="text-outline">·</span>
          <span>Screen: <strong>{screenTitles[currentScreen]}</strong></span>
        </div>

        <div className="flex items-center gap-3">
          {/* Quick Screen Switcher */}
          <div className="flex items-center gap-1 bg-surface-container-low p-0.5 rounded-lg border border-surface-container">
            {(['welcome', 'auth', 'dashboard', 'monitoring', 'history', 'emergency', 'profile'] as ScreenId[]).map(sc => (
              <button
                key={sc}
                onClick={() => setCurrentScreen(sc)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-all cursor-pointer ${
                  currentScreen === sc
                    ? 'bg-primary text-on-primary font-bold shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {sc === 'monitoring' ? 'live' : sc}
              </button>
            ))}
          </div>

          {/* Mobile Frame vs Full Width Toggle */}
          <div className="flex items-center gap-1 bg-surface-container-low p-0.5 rounded-lg border border-surface-container">
            <button
              onClick={() => setViewMode('mobile')}
              className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'mobile'
                  ? 'bg-surface-container-lowest text-primary shadow-xs font-bold'
                  : 'text-on-surface-variant'
              }`}
              title="View in mobile handset frame"
            >
              <span className="material-symbols-outlined text-[14px]">smartphone</span>
              <span>Mobile Device</span>
            </button>
            <button
              onClick={() => setViewMode('expanded')}
              className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'expanded'
                  ? 'bg-surface-container-lowest text-primary shadow-xs font-bold'
                  : 'text-on-surface-variant'
              }`}
              title="Expand to fluid layout"
            >
              <span className="material-symbols-outlined text-[14px]">tablet</span>
              <span>Expanded</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container Wrapper (Constrained to mobile width or fluid) */}
      <div
        className={`w-full flex-1 flex flex-col relative transition-all duration-300 ${
          viewMode === 'mobile'
            ? 'max-w-[430px] my-0 md:my-6 md:rounded-[40px] md:shadow-2xl md:border-4 md:border-surface-container-highest overflow-hidden bg-surface'
            : 'max-w-3xl my-0 md:my-4 bg-surface md:rounded-3xl md:shadow-xl overflow-hidden'
        }`}
      >
        {/* Android Simulated Status Bar in Mobile Mode */}
        <div className="w-full bg-surface/90 backdrop-blur-md px-6 pt-2 pb-1 flex items-center justify-between text-[11px] font-mono text-on-surface-variant z-50 select-none">
          <span className="font-bold text-on-surface">9:41</span>
          <div className="w-20 h-3.5 bg-black/15 dark:bg-white/10 rounded-full mx-auto hidden md:block" />
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[13px]">signal_cellular_4_bar</span>
            <span className="material-symbols-outlined text-[13px]">wifi</span>
            <span className="material-symbols-outlined text-[14px]">battery_5_bar</span>
          </div>
        </div>

        {/* Global Sensor Disconnect Alert Banner */}
        {sensorDisconnected && (
          <div className="w-full bg-error text-on-error px-4 py-2 flex items-center justify-between z-50 text-xs font-semibold animate-pulse shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[18px]">sensors_off</span>
              <span className="truncate">TELEMETRY LOST: Sensor patch disconnected!</span>
            </div>
            <button
              onClick={() => setSensorDisconnected(false)}
              className="px-2 py-0.5 rounded bg-white text-error font-bold text-[10px] shrink-0 hover:bg-slate-100 cursor-pointer"
            >
              Reconnect
            </button>
          </div>
        )}

        {/* Global Heart Rate Warning Banner (> 120 or < 50 BPM) */}
        {isHeartRateWarning && !sensorDisconnected && !isStandaloneScreen && (
          <div className={`w-full px-4 py-2.5 flex items-center justify-between z-50 text-xs font-bold shadow-lg transition-all animate-pulse border-b ${
            isHighHr
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-amber-500 text-slate-950 border-amber-600'
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[20px] shrink-0 filled">
                {isHighHr ? 'crisis_alert' : 'warning'}
              </span>
              <span className="truncate font-headline text-xs sm:text-sm">
                {isHighHr
                  ? `WARNING: Tachycardia Detected (${vitals.pulseRate} BPM) — exceeds safe limit of 120 BPM!`
                  : `WARNING: Bradycardia Detected (${vitals.pulseRate} BPM) — below safe limit of 50 BPM!`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              <button
                onClick={() => setCurrentScreen('emergency')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold shadow-xs cursor-pointer transition-colors ${
                  isHighHr
                    ? 'bg-white text-red-700 hover:bg-slate-100'
                    : 'bg-slate-950 text-white hover:bg-slate-800'
                }`}
              >
                Emergency SOS
              </button>
            </div>
          </div>
        )}

        {/* Top App Header (On Authenticated Screens) */}
        {!isStandaloneScreen ? (
          <header className="sticky top-0 inset-x-0 z-40 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-surface-container">
            <div className="h-16 px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => setCurrentScreen('welcome')}
                  className="shrink-0 active:scale-95 transition-transform cursor-pointer"
                  title="App Home / Overview"
                >
                  <img
                    alt="Smart Health Shield Logo"
                    className="h-8 w-8 object-contain rounded-lg"
                    src="https://lh3.googleusercontent.com/aida/AEtjO1WdpZPeNFQyECuc0LEU4RNIncbXqJBDVMcTOp882Yv82tfoDGc21U6t0J1IE0QsHfTJ22xt-Idht6Ou0Q9x-y0Rg6SfNiHjfiX3gpU7QVEF1o-aosLV1Iwcm8xHGjyMzcx7y-_XDEWd2jFte89Mp3A1096RK2fooDH_Yhw_7zp6pcCBhY6kcv4QbNW_26Sh7ugoRgkNJJHDRFLfj6r9T56_GD0WnrG0msgT90_tru-UaQWyZRJvoziyqw"
                  />
                </button>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1">
                    <span className={`font-label-sm text-[9px] px-1.5 py-0.5 rounded-full font-bold tracking-wider uppercase shrink-0 ${
                      vitals.source === 'bluetooth_ble'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                        : vitals.source === 'manual_entry'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                        : 'bg-surface-container text-outline'
                    }`}>
                      {vitals.source === 'bluetooth_ble'
                        ? 'LIVE SENSOR'
                        : vitals.source === 'manual_entry'
                        ? 'MANUAL ENTRY'
                        : 'SENSOR NOT CONNECTED'}
                    </span>
                  </div>
                  <h1 className="font-headline text-base sm:text-lg font-bold text-on-surface truncate">
                    {screenTitles[currentScreen]}
                  </h1>
                </div>
              </div>

              {/* Right Utilities: Disclosures, Dark mode toggle, Notifications, Profile Avatar */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Live Firestore Diagnostics Probe Tool */}
                <button
                  aria-label="Firestore Diagnostics Tool"
                  onClick={() => {
                    triggerHaptic(15);
                    setShowDiagnosticModal(true);
                  }}
                  className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary active:bg-surface-container transition-colors cursor-pointer"
                  title="Run Firestore Diagnostics & Latency Probe"
                >
                  <span className="material-symbols-outlined text-[20px]">network_check</span>
                </button>

                {/* System & Hardware Architecture Disclosure */}
                <button
                  aria-label="Hardware & System Disclosures"
                  onClick={() => {
                    triggerHaptic(15);
                    setShowDisclosureModal(true);
                  }}
                  className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary active:bg-surface-container transition-colors cursor-pointer"
                  title="Real vs. Simulated Disclosures & Hardware Requirements"
                >
                  <span className="material-symbols-outlined text-[20px]">science</span>
                </button>

                {/* Dark Mode Toggle */}
                <button
                  aria-label="Toggle Dark Mode"
                  onClick={toggleDarkMode}
                  className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary active:bg-surface-container transition-colors cursor-pointer"
                  title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {darkMode ? 'light_mode' : 'dark_mode'}
                  </span>
                </button>

                {/* Notifications Bell with Counter */}
                <button
                  aria-label="Notifications"
                  onClick={() => {
                    triggerHaptic(15);
                    setShowNotificationsModal(true);
                  }}
                  className="w-10 h-10 relative flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary active:bg-surface-container transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[22px]">notifications</span>
                  {unreadNotifications > 0 && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-error ring-2 ring-surface" />
                  )}
                </button>

                {/* Profile Avatar Button */}
                <button
                  aria-label="User Profile"
                  onClick={() => {
                    triggerHaptic(15);
                    setCurrentScreen('profile');
                  }}
                  className="w-10 h-10 flex items-center justify-center rounded-full active:scale-95 transition-transform cursor-pointer ml-0.5"
                  title="Patient Profile"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-primary/40 bg-surface-container flex items-center justify-center shadow-xs">
                    {headerAvatarUrl ? (
                      <img
                        alt="Profile"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        src={headerAvatarUrl}
                      />
                    ) : (
                      <span className="font-bold text-xs text-primary">{headerUserInitials}</span>
                    )}
                  </div>
                </button>
              </div>
            </div>
          </header>
        ) : (
          /* Subtle Header for Welcome & Auth screens */
          <div className="w-full px-4 pt-3 pb-1 flex items-center justify-between z-40">
            <button
              onClick={() => setCurrentScreen(currentScreen === 'auth' ? 'welcome' : 'dashboard')}
              className="flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary font-semibold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {currentScreen === 'auth' ? 'arrow_back' : 'skip_next'}
              </span>
              <span>{currentScreen === 'auth' ? 'Back to Intro' : 'Skip to Dashboard'}</span>
            </button>

            <button
              aria-label="Toggle Dark Mode"
              onClick={toggleDarkMode}
              className="w-9 h-9 flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary active:bg-surface-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {darkMode ? 'light_mode' : 'dark_mode'}
              </span>
            </button>
          </div>
        )}

        {/* Content Body */}
        <main className={`flex-1 flex flex-col relative w-full px-4 ${!isStandaloneScreen ? 'pb-24 pt-2' : 'pt-2'}`}>
          {children}
        </main>

        {/* Bottom Navigation Bar (Android M3 Navigation Bar) */}
        {!isStandaloneScreen && (
          <nav className="fixed md:sticky bottom-0 inset-x-0 z-40 bg-surface-container-lowest/95 dark:bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_-2px_12px_rgba(0,0,0,0.05)] border-t border-surface-container">
            <div className="flex items-center justify-around h-16 px-1 max-w-[430px] mx-auto">
              {navItems.map(item => {
                const isActive = currentScreen === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center min-w-[56px] h-13 gap-0.5 transition-all cursor-pointer relative ${
                      isActive
                        ? item.isEmergency
                          ? 'text-error font-bold'
                          : 'text-primary font-bold'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    {/* Active Pill indicator behind icon */}
                    {isActive && (
                      <span
                        className={`absolute top-1 w-11 h-6 rounded-full -z-10 transition-transform ${
                          item.isEmergency ? 'bg-error-container/40' : 'bg-secondary-fixed/50 dark:bg-primary/20'
                        }`}
                      />
                    )}
                    <span
                      className={`material-symbols-outlined text-[22px] ${
                        isActive ? 'filled' : ''
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="font-label-sm text-[11px] tracking-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Android Gesture Bar */}
        <div className="w-full py-1.5 flex justify-center bg-surface-container-lowest/90 dark:bg-surface-container-lowest/90">
          <div className="w-32 h-1 bg-outline/40 rounded-full" />
        </div>
      </div>

      {/* Floating Interactive Toast Feedback */}
      {activeToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl bg-inverse-surface text-inverse-on-surface shadow-2xl font-label-md text-xs flex items-center gap-2.5 max-w-[90vw] animate-in fade-in slide-in-from-bottom-4 duration-200 border border-white/10">
          <span
            className={`material-symbols-outlined text-[20px] ${
              activeToast.type === 'error'
                ? 'text-error'
                : activeToast.type === 'success'
                ? 'text-secondary-fixed'
                : 'text-primary'
            }`}
          >
            {activeToast.icon || 'info'}
          </span>
          <span className="font-medium text-xs text-inverse-on-surface leading-tight">
            {activeToast.message}
          </span>
        </div>
      )}
    </div>
  );
};
