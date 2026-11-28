import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';

export const WelcomeScreen: React.FC = () => {
  const { setCurrentScreen, vitals, isAuthenticated, guestLogin } = useApp();
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  const capabilities = [
    {
      icon: 'ecg_heart',
      iconBg: 'bg-primary-fixed text-primary',
      title: 'Real-time Vital Tracking',
      tag: 'STREAMING',
      tagStyle: 'bg-surface-container-high text-primary',
      desc: 'Streaming biometric telemetry connects live waveforms for heart rate, blood pressure, and core temperature with zero lag.',
      metricLabel: 'Sampling Standard',
      metricVal: 'High-Frequency BLE Stream',
    },
    {
      icon: 'emergency',
      iconBg: 'bg-error-container text-error',
      title: 'Emergency Health Alerts & SOS',
      tag: 'TRIAGE',
      tagStyle: 'bg-error-container text-on-error-container',
      desc: 'Automated threshold triggers notify designated clinical caregivers and dispatch telemetry packets instantly during clinical anomalies.',
      metricLabel: 'Response Latency',
      metricVal: '< 1.5s Triage Alert Engine',
    },
    {
      icon: 'analytics',
      iconBg: 'bg-secondary-fixed text-secondary',
      title: 'Clinical History & Trends',
      tag: '7-DAY',
      tagStyle: 'bg-surface-container-high text-primary',
      desc: 'Comprehensive retrospective analytics, variance heatmaps, and downloadable reports prepared for direct physician consultations.',
      metricLabel: 'Export Standard',
      metricVal: 'HL7 / FHIR Formatted',
    },
  ];

  const handleScroll = () => {
    if (!carouselRef.current) return;
    const scrollLeft = carouselRef.current.scrollLeft;
    const cardWidth = carouselRef.current.clientWidth * 0.85;
    const nextIdx = Math.min(2, Math.max(0, Math.round(scrollLeft / cardWidth)));
    setActiveSlide(nextIdx);
  };

  const scrollToSlide = (idx: number) => {
    triggerHaptic(15);
    setActiveSlide(idx);
    if (!carouselRef.current) return;
    const cardWidth = carouselRef.current.clientWidth * 0.85;
    carouselRef.current.scrollTo({
      left: cardWidth * idx,
      behavior: 'smooth',
    });
  };

  const handleGetStarted = () => {
    triggerHaptic(30);
    if (isAuthenticated) {
      setCurrentScreen('dashboard');
    } else {
      setCurrentScreen('auth');
    }
  };

  const handleSignIn = () => {
    triggerHaptic(30);
    setCurrentScreen('auth');
  };

  const handleGuestExplore = () => {
    triggerHaptic(20);
    guestLogin();
  };

  return (
    <div className="flex flex-col w-full pb-8">
      {/* Top Ambient Glow & Brand Bar */}
      <div className="relative overflow-hidden pt-4 pb-2">
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-secondary-fixed/30 dark:bg-primary/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col items-center text-center">
          {/* App Hero Brand Logo */}
          <div className="relative mb-3">
            <div className="w-16 h-16 rounded-2xl bg-surface-container-lowest shadow-md flex items-center justify-center p-2.5 transition-transform active:scale-95 duration-200 border border-surface-container">
              <img
                alt="Smart Health Shield Logo"
                className="w-full h-full object-contain"
                src="https://lh3.googleusercontent.com/aida/AEtjO1WdpZPeNFQyECuc0LEU4RNIncbXqJBDVMcTOp882Yv82tfoDGc21U6t0J1IE0QsHfTJ22xt-Idht6Ou0Q9x-y0Rg6SfNiHjfiX3gpU7QVEF1o-aosLV1Iwcm8xHGjyMzcx7y-_XDEWd2jFte89Mp3A1096RK2fooDH_Yhw_7zp6pcCBhY6kcv4QbNW_26Sh7ugoRgkNJJHDRFLfj6r9T56_GD0WnrG0msgT90_tru-UaQWyZRJvoziyqw"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container shadow-sm">
              <span className="material-symbols-outlined text-xs filled">verified</span>
            </div>
          </div>
          {/* App Title & Subtitle */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high mb-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="font-label-sm text-xs font-bold text-primary uppercase tracking-wider">Clinical Ambulatory Telemetry</span>
          </div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">Smart Health</h1>
          <p className="font-body text-sm text-on-surface-variant max-w-xs mt-0.5">Intelligent Vitals &amp; Wellness Tracking</p>
        </div>
      </div>

      {/* Hero Visual Graphic: Digital Vitals Telemetry Card */}
      <div className="mt-4 mb-5">
        <div className="relative rounded-3xl bg-surface-container-lowest p-5 shadow-sm overflow-hidden border border-surface-container">
          <div className="absolute top-0 right-0 w-44 h-44 bg-surface-container-high/60 rounded-full blur-2xl pointer-events-none" />
          
          {/* Graphic Header: Live Patient Simulation Monitor */}
          <div className="flex items-center justify-between mb-4 relative z-10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary-fixed flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-lg filled">monitor_heart</span>
              </div>
              <div>
                <span className="block font-label-md text-xs text-on-surface font-semibold">Active Telemetry Node</span>
                <span className="block font-body text-xs text-on-surface-variant">Continuous Biometric Feed</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container text-secondary font-label-sm text-[10px] font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-xs">bluetooth</span>
              {vitals.hasData ? (vitals.source === 'bluetooth_ble' ? 'LIVE SENSOR' : 'MANUAL') : 'BLE READY'}
            </span>
          </div>

          {/* Telemetry Graphic / Waveform Visualizer */}
          <div className="bg-surface-container-low rounded-2xl p-4 relative z-10">
            <div className="flex items-baseline justify-between mb-2">
              <div>
                <span className="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">Pulse Rate</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-metric text-3xl sm:text-4xl text-primary font-bold tracking-tight">
                    {vitals.hasData && vitals.pulseRate != null ? vitals.pulseRate : '--'}
                  </span>
                  <span className="font-label-md text-xs text-on-surface-variant font-medium">BPM</span>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container text-secondary font-label-sm text-[11px]">
                  <span className="material-symbols-outlined text-xs text-primary filled">favorite</span>
                  {vitals.hasData ? 'Active Stream' : 'Sensor Standby'}
                </span>
                <span className="block font-body text-[11px] text-outline mt-1 font-mono">
                  {vitals.hasData
                    ? `SpO2: ${vitals.spo2}% · ${vitals.bloodPressureSys || '--'}/${vitals.bloodPressureDia || '--'} mmHg`
                    : 'Sensor Disconnected · Standby'}
                </span>
              </div>
            </div>

            {/* Dynamic Medical ECG Waveform SVG with organic sweep */}
            <div className="w-full h-14 overflow-hidden relative flex items-center">
              <svg className="w-full h-full" fill="none" preserveAspectRatio="none" viewBox="0 0 340 56">
                <defs>
                  <linearGradient id="waveGlow" x1="0%" x2="100%" y1="0%" y2="0%">
                    <stop offset="0%" stopColor="#93ccff" stopOpacity="0.3" />
                    <stop offset="60%" stopColor="#006194" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#39b8fd" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,28 L35,28 L42,16 L48,38 L54,24 L60,32 L66,28 L115,28 L122,28 L127,10 L132,46 L137,4 L142,42 L147,24 L152,32 L158,28 L210,28 L217,14 L223,40 L229,8 L235,44 L240,24 L246,30 L252,28 L305,28 L312,18 L318,36 L324,28 L340,28"
                  stroke="url(#waveGlow)"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          </div>

          {/* Live Metric Badges Mini Grid */}
          <div className="grid grid-cols-3 gap-2 mt-3 relative z-10">
            <div className="bg-surface-container-low rounded-xl p-2.5 text-center">
              <span className="block font-label-sm text-[10px] text-on-surface-variant font-medium">SpO2 Level</span>
              <span className="block font-title-md text-sm sm:text-base text-on-surface font-bold mt-0.5">
                {vitals.hasData && vitals.spo2 != null ? `${vitals.spo2}%` : '--'}
              </span>
              <span className="block font-label-sm text-[10px] text-secondary font-semibold">
                {vitals.hasData ? 'Optimal' : 'No Data'}
              </span>
            </div>
            <div className="bg-surface-container-low rounded-xl p-2.5 text-center">
              <span className="block font-label-sm text-[10px] text-on-surface-variant font-medium">BP Systolic</span>
              <span className="block font-title-md text-sm sm:text-base text-on-surface font-bold mt-0.5">
                {vitals.hasData && vitals.bloodPressureSys != null ? `${vitals.bloodPressureSys}/${vitals.bloodPressureDia}` : '--/--'}
              </span>
              <span className="block font-label-sm text-[10px] text-secondary font-semibold">
                {vitals.hasData ? 'Normal' : 'No Data'}
              </span>
            </div>
            <div className="bg-surface-container-low rounded-xl p-2.5 text-center">
              <span className="block font-label-sm text-[10px] text-on-surface-variant font-medium">Core Temp</span>
              <span className="block font-title-md text-sm sm:text-base text-on-surface font-bold mt-0.5">
                {vitals.hasData && vitals.temperatureF != null ? `${vitals.temperatureF}°F` : '--'}
              </span>
              <span className="block font-label-sm text-[10px] text-secondary font-semibold">
                {vitals.hasData ? 'Stable' : 'No Data'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Carousel Cards (Snap Horizontal / Compact Cards) */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-base filled">insights</span>
            <h2 className="font-title-md text-sm sm:text-base text-on-surface font-bold">Platform Capabilities</h2>
          </div>
          <div className="flex items-center gap-1">
            {[0, 1, 2].map(idx => (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToSlide(idx)}
                className={`transition-all duration-200 rounded-full ${
                  activeSlide === idx ? 'w-4 h-1.5 bg-primary' : 'w-1.5 h-1.5 bg-surface-container-highest'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Scrollable Carousel Track */}
        <div
          ref={carouselRef}
          onScroll={handleScroll}
          className="flex gap-3 overflow-x-auto pb-1 pt-0.5 snap-x snap-mandatory scroll-smooth -mx-1 px-1 no-scrollbar"
        >
          {capabilities.map((cap, i) => (
            <div
              key={i}
              className="min-w-[85%] snap-center rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col justify-between border border-surface-container"
            >
              <div>
                <div className={`w-10 h-10 rounded-xl ${cap.iconBg} flex items-center justify-center mb-3`}>
                  <span className="material-symbols-outlined filled">{cap.icon}</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-title-md text-sm font-bold text-on-surface">{cap.title}</h3>
                  <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold ${cap.tagStyle}`}>{cap.tag}</span>
                </div>
                <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                  {cap.desc}
                </p>
              </div>
              <div className="mt-4 pt-3 flex items-center justify-between bg-surface-container-low rounded-xl px-3 py-2">
                <span className="font-label-sm text-xs text-on-surface-variant font-medium">{cap.metricLabel}</span>
                <span className="font-label-sm text-xs text-primary font-bold">{cap.metricVal}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hardware Telemetry & Cloud Firestore Notice */}
      <div className="mb-6 rounded-2xl bg-surface-container p-4 border border-surface-container-high">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-surface-container-lowest flex items-center justify-center text-primary shrink-0 mt-0.5 shadow-sm">
            <span className="material-symbols-outlined text-lg filled">bluetooth_connected</span>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-label-sm text-[10px] uppercase font-bold tracking-wide text-primary px-2 py-0.5 rounded-full bg-primary-fixed">
                Physical BLE Hardware Telemetry
              </span>
              <span className="font-label-sm text-[10px] text-outline font-semibold">Real-Data Mode</span>
            </div>
            <p className="font-body text-xs text-on-surface-variant leading-relaxed">
              Connect real Bluetooth Low Energy monitors (Heart Rate 0x180D, Thermometer 0x1809, or ESP32) for live telemetry streaming, or log manual records directly to your authenticated Firebase cloud account.
            </p>
          </div>
        </div>
      </div>

      {/* Action CTA Area */}
      <div className="flex flex-col gap-2.5">
        <button
          onClick={handleGetStarted}
          type="button"
          className="w-full h-14 rounded-2xl bg-primary text-on-primary font-label-lg text-sm font-bold shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-all duration-150 cursor-pointer"
        >
          <span>Get Started</span>
          <span className="material-symbols-outlined text-xl">arrow_forward</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleSignIn}
            type="button"
            className="h-11 rounded-xl bg-surface-container text-primary font-label-md text-xs font-semibold flex items-center justify-center gap-1.5 active:bg-surface-container-high transition-colors duration-150 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">account_circle</span>
            <span>Sign In</span>
          </button>

          <button
            onClick={handleGuestExplore}
            type="button"
            className="h-11 rounded-xl bg-surface-container text-secondary font-label-md text-xs font-semibold flex items-center justify-center gap-1.5 active:bg-surface-container-high transition-colors duration-150 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">science</span>
            <span>Guest Explore</span>
          </button>
        </div>
      </div>

      {/* Android System Compliance Footer Subtitle */}
      <div className="text-center mt-3">
        <p className="font-body text-xs text-outline">
          Version 2.4.0 · Smart Health Clinical Telemetry
        </p>
      </div>
    </div>
  );
};
