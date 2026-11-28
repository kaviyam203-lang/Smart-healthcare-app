import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';

export const EmergencyScreen: React.FC = () => {
  const {
    thresholds,
    setShowThresholdsModal,
    emergencyContacts,
    setShowEmergencyContactsModal,
    simulatedLogs,
    setCallingContact,
    triggerSosAlert,
    soundEnabled,
    setSoundEnabled,
    showToast,
  } = useApp();

  // Hold-to-trigger interactive SOS mechanics
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdRemainingSeconds, setHoldRemainingSeconds] = useState(3);
  const [sosDispatched, setSosDispatched] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);

  const firstContact = emergencyContacts && emergencyContacts.length > 0 ? emergencyContacts[0] : null;
  const cleanPhone = firstContact?.phone ? firstContact.phone.replace(/[^0-9+]/g, '') : '';
  const callHref = cleanPhone ? `tel:${cleanPhone}` : undefined;
  const smsHref = cleanPhone ? `sms:${cleanPhone}?body=${encodeURIComponent('EMERGENCY: Smart Health Alert triggered. Please contact immediately.')}` : undefined;

  const holdIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const holdStartTimeRef = useRef<number>(0);
  const REQUIRED_MS = 3000;

  const startHold = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (sosDispatched) return;
    setIsHolding(true);
    holdStartTimeRef.current = Date.now();
    triggerHaptic(25);

    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);

    holdIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartTimeRef.current;
      const progress = Math.min(100, (elapsed / REQUIRED_MS) * 100);
      setHoldProgress(progress);
      const remaining = Math.max(0, Math.ceil((REQUIRED_MS - elapsed) / 1000));
      setHoldRemainingSeconds(remaining);

      if (elapsed >= REQUIRED_MS) {
        if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
        setIsHolding(false);
        setSosDispatched(true);
        triggerSosAlert();
        setShowSosModal(true);
      }
    }, 50);
  };

  const endHold = () => {
    if (sosDispatched) return;
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    setIsHolding(false);
    setHoldProgress(0);
    setHoldRemainingSeconds(3);
  };

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  const resetSosState = () => {
    setSosDispatched(false);
    setHoldProgress(0);
    setHoldRemainingSeconds(3);
    showToast('Emergency SOS state reset', 'restart_alt');
  };

  return (
    <div className="flex flex-col w-full gap-4 pb-6">
      {/* Header Banner & 24/7 Safety Guard Status Indicator */}
      <section className="flex flex-col gap-1 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-secondary" />
            </span>
            <span className="font-label-md text-xs font-bold text-secondary uppercase tracking-wider">
              24/7 Safety Guard Active
            </span>
          </div>
          <span className="bg-surface-container-high text-on-surface-variant px-2.5 py-0.5 rounded-full font-label-sm text-[11px] flex items-center gap-1 border border-surface-container">
            <span className="material-symbols-outlined text-[14px]">sensors</span>
            Telemetry Sync: 12s ago
          </span>
        </div>

        <div className="flex items-center justify-between mt-1">
          <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface">Emergency Alerts &amp; Protocol</h2>
          <button
            aria-label="Audio safety settings"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              showToast(next ? 'Audible clinical chimes enabled' : 'Audible safety alerts muted', next ? 'volume_up' : 'volume_off');
            }}
            className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-primary transition-colors cursor-pointer border border-surface-container-high"
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      </section>

      {/* High-Dominance Emergency SOS Card with Interactive Confirmation Countdown */}
      <section className="relative overflow-hidden rounded-2xl bg-error text-on-error p-5 sm:p-6 shadow-xl shadow-error/25">
        <div className="absolute -right-8 -bottom-8 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col gap-3.5 relative z-10">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                <span className="material-symbols-outlined text-[22px] text-white filled">e911_emergency</span>
              </div>
              <div>
                <span className="font-label-sm text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full uppercase tracking-wider font-bold inline-block">
                  Demonstration Mode
                </span>
                <h3 className="font-headline text-lg sm:text-xl text-white font-bold leading-tight mt-0.5">
                  One-Tap Emergency SOS
                </h3>
              </div>
            </div>
            <span className="material-symbols-outlined text-white/80 text-[24px] filled">verified_user</span>
          </div>

          <p className="font-body text-xs text-white/90 leading-relaxed">
            Triggers synthetic panic broadcast, alerts designated primary contacts, and prepares dispatch coordinates.
          </p>

          {/* SOS Interactive Trigger Area */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 flex flex-col gap-2.5 border border-white/15">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-white/80">timer</span>
                <span className="font-label-md text-xs text-white font-semibold">Safety Confirmation Delay</span>
              </div>
              <span className="font-label-md text-xs bg-white/20 px-2 py-0.5 rounded-full text-white font-mono">
                {sosDispatched ? 'Dispatched' : isHolding ? `${holdRemainingSeconds}s remaining` : '3s Safeguard'}
              </span>
            </div>

            {/* Hold Button */}
            {!sosDispatched ? (
              <button
                onMouseDown={startHold}
                onMouseUp={endHold}
                onMouseLeave={endHold}
                onTouchStart={startHold}
                onTouchEnd={endHold}
                className="w-full py-4 px-4 bg-white text-error rounded-full font-headline text-sm font-bold shadow-md hover:bg-slate-50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 select-none cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[24px] filled">
                  {isHolding ? 'crisis_alert' : 'touch_app'}
                </span>
                <span>
                  {isHolding ? `KEEP HOLDING... (${holdRemainingSeconds}s)` : 'HOLD 3 SECONDS TO TRIGGER SOS'}
                </span>
              </button>
            ) : (
              <div className="flex gap-2">
                <div className="flex-1 py-3 px-4 bg-white/20 rounded-full font-headline text-xs font-bold text-white flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-[20px] filled text-white">check_circle</span>
                  <span>SIMULATED SOS SENT</span>
                </div>
                <button
                  onClick={resetSosState}
                  className="py-3 px-4 bg-white text-error rounded-full font-label-md text-xs font-bold shadow-md hover:bg-slate-100 cursor-pointer"
                  type="button"
                >
                  Reset
                </button>
              </div>
            )}

            {/* Progress Bar Container */}
            {isHolding && (
              <div className="w-full bg-white/30 rounded-full h-2.5 overflow-hidden transition-all">
                <div
                  className="bg-white h-full transition-all duration-75 ease-linear rounded-full"
                  style={{ width: `${holdProgress}%` }}
                />
              </div>
            )}

            {/* Quick First Contact SOS Actions */}
            {firstContact && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {callHref ? (
                  <a
                    href={callHref}
                    onClick={() => {
                      triggerHaptic(30);
                      showToast(`Opening emergency call to ${firstContact.name}...`, 'call', 'warning');
                    }}
                    className="py-2.5 px-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-label-md text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px] filled">call</span>
                    <span className="truncate">Call {firstContact.name.split(' ')[0]}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => showToast('No phone number configured for first contact', 'warning', 'warning')}
                    className="py-2.5 px-3 bg-white/20 text-white rounded-xl font-label-md text-xs font-bold"
                  >
                    No Phone
                  </button>
                )}

                {smsHref ? (
                  <a
                    href={smsHref}
                    onClick={() => {
                      triggerHaptic(30);
                      showToast(`Opening emergency SMS to ${firstContact.name}...`, 'sms', 'warning');
                    }}
                    className="py-2.5 px-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-label-md text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px] filled">sms</span>
                    <span className="truncate">SMS {firstContact.name.split(' ')[0]}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => showToast('No phone number configured for first contact', 'warning', 'warning')}
                    className="py-2.5 px-3 bg-white/20 text-white rounded-xl font-label-md text-xs font-bold"
                  >
                    No SMS
                  </button>
                )}
              </div>
            )}

            {/* Dispatched Notice */}
            {sosDispatched && (
              <div className="p-2.5 bg-white/20 rounded-xl text-center font-body text-xs text-white leading-relaxed">
                Simulated SOS dispatched to EMS Sandbox.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Vital Alert Threshold Configurations */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <h3 className="font-headline text-base font-bold text-on-surface">Auto-Triage Thresholds</h3>
            <p className="font-body text-xs text-on-surface-variant">Continuous heuristic guard rails</p>
          </div>
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowThresholdsModal(true);
            }}
            className="font-label-md text-xs text-primary font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
            type="button"
          >
            <span>Adjust Limits</span>
            <span className="material-symbols-outlined text-[16px]">tune</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Tachycardia Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-1 border border-surface-container">
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[18px] filled">cardiology</span>
              </div>
              <span className="font-label-sm text-[10px] bg-surface-container-high text-primary px-1.5 py-0.5 rounded-full font-bold">
                ACTIVE
              </span>
            </div>
            <div className="mt-1">
              <p className="font-label-md text-xs text-on-surface-variant font-medium">Tachycardia Alert</p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-metric text-2xl font-bold text-on-surface">&gt; {thresholds.tachycardia}</span>
                <span className="font-label-md text-xs text-on-surface-variant font-bold">BPM</span>
              </div>
            </div>
            <div className="flex items-center gap-1 font-body text-[11px] text-primary pt-1">
              <span className="material-symbols-outlined text-[14px]">notifications_active</span>
              <span>Instant Push + Alarm</span>
            </div>
          </div>

          {/* Bradycardia Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-1 border border-surface-container">
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-secondary">
                <span className="material-symbols-outlined text-[18px] filled">favorite</span>
              </div>
              <span className="font-label-sm text-[10px] bg-surface-container-high text-secondary px-1.5 py-0.5 rounded-full font-bold">
                ACTIVE
              </span>
            </div>
            <div className="mt-1">
              <p className="font-label-md text-xs text-on-surface-variant font-medium">Bradycardia Alert</p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-metric text-2xl font-bold text-on-surface">&lt; {thresholds.bradycardia}</span>
                <span className="font-label-md text-xs text-on-surface-variant font-bold">BPM</span>
              </div>
            </div>
            <div className="flex items-center gap-1 font-body text-[11px] text-secondary pt-1">
              <span className="material-symbols-outlined text-[14px]">notifications_active</span>
              <span>Instant Push + Alarm</span>
            </div>
          </div>

          {/* Hypoxia Alert Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-1 border border-surface-container">
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[18px]">air</span>
              </div>
              <span className="font-label-sm text-[10px] bg-surface-container-high text-primary px-1.5 py-0.5 rounded-full font-bold">
                ACTIVE
              </span>
            </div>
            <div className="mt-1">
              <p className="font-label-md text-xs text-on-surface-variant font-medium">Hypoxia Alert</p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-metric text-2xl font-bold text-on-surface">&lt; {thresholds.hypoxia}</span>
                <span className="font-label-md text-xs text-on-surface-variant font-bold">% SpO2</span>
              </div>
            </div>
            <div className="flex items-center gap-1 font-body text-[11px] text-primary pt-1">
              <span className="material-symbols-outlined text-[14px]">alarm</span>
              <span>3-Min Recheck Loop</span>
            </div>
          </div>

          {/* High Fever Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-1 border border-surface-container">
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-tertiary">
                <span className="material-symbols-outlined text-[18px]">device_thermostat</span>
              </div>
              <span className="font-label-sm text-[10px] bg-surface-container-high text-tertiary px-1.5 py-0.5 rounded-full font-bold">
                ACTIVE
              </span>
            </div>
            <div className="mt-1">
              <p className="font-label-md text-xs text-on-surface-variant font-medium">High Fever Alert</p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-metric text-2xl font-bold text-on-surface">&gt; {thresholds.highFever}</span>
                <span className="font-label-md text-xs text-on-surface-variant font-bold">°F</span>
              </div>
            </div>
            <div className="flex items-center gap-1 font-body text-[11px] text-tertiary pt-1">
              <span className="material-symbols-outlined text-[14px]">sms</span>
              <span>Caregiver Notification</span>
            </div>
          </div>
        </div>
      </section>

      {/* Emergency Contacts Quick Connect */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-headline text-base font-bold text-on-surface">Emergency Contacts</h3>
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowEmergencyContactsModal(true);
            }}
            className="font-label-md text-xs text-primary font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
            type="button"
          >
            <span>Manage</span>
            <span className="material-symbols-outlined text-[16px]">edit</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          {emergencyContacts.map(contact => (
            <div
              key={contact.id}
              className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3 border border-surface-container"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-surface-container border border-surface-container-highest">
                  <img
                    className="w-full h-full object-cover"
                    src={contact.avatarUrl}
                    alt={contact.photoAlt || contact.name}
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-headline text-sm sm:text-base font-bold text-on-surface truncate">
                      {contact.name}
                    </span>
                    <span
                      className={`font-label-sm text-[10px] px-1.5 py-0.2 rounded font-bold uppercase shrink-0 ${
                        contact.type === 'immediate'
                          ? 'bg-error-container text-on-error-container'
                          : contact.type === 'primary'
                          ? 'bg-secondary-fixed text-on-secondary-fixed'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {contact.type === 'immediate' ? 'Immediate' : contact.type === 'primary' ? 'Primary' : 'Next of Kin'}
                    </span>
                  </div>
                  <p className="font-body text-xs text-on-surface-variant truncate">{contact.role}</p>
                  <p
                    className={`font-label-sm text-xs font-mono font-medium tracking-wide mt-0.5 ${
                      contact.type === 'immediate' ? 'text-error font-bold' : 'text-secondary'
                    }`}
                  >
                    {contact.phone}
                  </p>
                </div>
              </div>

              {/* Call Action Button */}
              <button
                aria-label={`Call ${contact.name}`}
                onClick={() => {
                  triggerHaptic(30);
                  setCallingContact(contact);
                }}
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer shadow-sm ${
                  contact.type === 'immediate'
                    ? 'bg-error text-on-error hover:bg-error/90'
                    : 'bg-surface-container-high hover:bg-surface-container-highest text-primary'
                }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[20px] filled">
                  {contact.type === 'immediate' ? 'emergency' : 'call'}
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Simulated Alert Event Log */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <h3 className="font-headline text-base font-bold text-on-surface">Triage &amp; Emergency Event Logs</h3>
            <p className="font-body text-xs text-on-surface-variant">Clinical emergency audit trail</p>
          </div>
          <span className="font-label-sm text-[10px] bg-surface-container-high px-2 py-1 rounded-full text-on-surface-variant font-bold border border-surface-container">
            Audit Verified
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {simulatedLogs.map(log => (
            <div
              key={log.id}
              className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex items-start gap-3 border border-surface-container"
            >
              <div className="w-9 h-9 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[20px] filled">
                  {log.statusColor === 'error' ? 'crisis_alert' : 'monitor_heart'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-xs sm:text-sm text-on-surface font-bold truncate">
                    {log.title}
                  </span>
                  <span className="font-label-sm text-[10px] text-on-surface-variant shrink-0">{log.timestamp}</span>
                </div>
                <p className="font-body text-xs text-on-surface-variant mt-0.5 leading-relaxed">{log.description}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span
                    className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      log.statusColor === 'error'
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-surface-container-high text-primary'
                    }`}
                  >
                    {log.status}
                  </span>
                  {log.duration && (
                    <span className="font-label-sm text-[10px] text-on-surface-variant">Duration: {log.duration}</span>
                  )}
                  {log.target && (
                    <span className="font-label-sm text-[10px] text-on-surface-variant">Target: {log.target}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Medical Compliance & Disclaimer Banner */}
      <section className="bg-surface-container rounded-2xl p-4 mb-2 border border-surface-container-high">
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0 mt-0.5">
            <span className="material-symbols-outlined text-[16px] filled">info</span>
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="font-label-md text-xs text-on-surface font-bold uppercase tracking-wider">
              CRITICAL NOTICE &amp; CLINICAL DISCLAIMER
            </h4>
            <p className="font-body text-xs text-on-surface-variant leading-relaxed">
              This application is a technology demonstration running with synthetic simulation data. In a real medical emergency, immediately call <strong className="text-on-surface">911</strong> or proceed to the nearest hospital emergency department. Do not rely on this demonstration system for clinical diagnosis, critical triage, or emergency life-support decisions.
            </p>
          </div>
        </div>
      </section>

      {/* SOS Action Modal for First Contact & EMS */}
      {showSosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl flex flex-col gap-4 border border-error/30 animate-scaleUp">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-error text-on-error flex items-center justify-center shrink-0 shadow-md">
                <span className="material-symbols-outlined text-[28px] filled animate-pulse">crisis_alert</span>
              </div>
              <div>
                <h3 className="font-headline text-lg font-bold text-on-surface">Emergency SOS Triggered</h3>
                <p className="font-body text-xs text-on-surface-variant">Connect directly with first contact</p>
              </div>
            </div>

            {firstContact ? (
              <div className="p-3.5 bg-surface-container-low rounded-xl border border-surface-container flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label-sm text-[10px] uppercase font-bold text-error tracking-wider">First Contact</span>
                  <span className="font-label-sm text-[10px] bg-secondary-fixed text-on-secondary-fixed px-1.5 py-0.2 rounded font-bold uppercase">{firstContact.type}</span>
                </div>
                <p className="font-headline text-base font-bold text-on-surface">{firstContact.name}</p>
                <p className="font-body text-xs text-on-surface-variant">{firstContact.role}</p>
                <p className="font-mono text-xs text-primary font-bold">{firstContact.phone}</p>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant italic">No emergency contact currently configured.</p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {callHref && (
                <a
                  href={callHref}
                  onClick={() => triggerHaptic(30)}
                  className="w-full py-3 px-4 rounded-xl bg-error hover:bg-error/90 text-on-error font-headline text-sm font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95"
                >
                  <span className="material-symbols-outlined text-[20px] filled">call</span>
                  <span>Call {firstContact?.name || 'Contact'} Immediately</span>
                </a>
              )}

              {smsHref && (
                <a
                  href={smsHref}
                  onClick={() => triggerHaptic(20)}
                  className="w-full py-2.5 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-lg text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95"
                >
                  <span className="material-symbols-outlined text-[18px] filled">sms</span>
                  <span>Send SOS SMS to {firstContact?.name?.split(' ')[0] || 'Contact'}</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(15);
                  setShowSosModal(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-surface-container text-on-surface-variant font-label-md text-xs font-semibold cursor-pointer hover:bg-surface-container-high transition-colors"
              >
                Dismiss Modal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
