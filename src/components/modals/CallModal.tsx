import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const CallModal: React.FC = () => {
  const { callingContact, setCallingContact, showToast } = useApp();
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);

  useEffect(() => {
    if (!callingContact) {
      setDuration(0);
      return;
    }
    const timer = setInterval(() => {
      setDuration(d => d + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callingContact]);

  if (!callingContact) return null;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleEndCall = () => {
    triggerHaptic(50);
    showToast(`Call ended with ${callingContact.name}. Audio log archived.`, 'call_end');
    setCallingContact(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div 
        className="w-full max-w-sm bg-slate-900 text-white rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center border border-slate-800"
        onClick={e => e.stopPropagation()}
      >
        <span className="px-3 py-1 rounded-full bg-blue-950/80 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-6 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Telehealth VoIP Link Active
        </span>

        <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-blue-400/40 shadow-xl mb-4 relative">
          <img src={callingContact.avatarUrl} alt={callingContact.name} className="w-full h-full object-cover" />
        </div>

        <h3 className="text-xl font-bold tracking-tight text-white">{callingContact.name}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{callingContact.role}</p>
        <p className="text-sm text-blue-400 font-mono mt-1">{callingContact.phone}</p>

        <div className="mt-4 py-1.5 px-4 rounded-full bg-slate-800 text-slate-300 text-xs font-mono">
          {formatTime(duration)}
        </div>

        <div className="grid grid-cols-3 gap-4 w-full mt-8 mb-6">
          <button
            type="button"
            onClick={() => {
              setIsMuted(!isMuted);
              triggerHaptic(20);
            }}
            className={`p-3.5 rounded-full flex flex-col items-center justify-center gap-1 transition-all ${
              isMuted ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">{isMuted ? 'mic_off' : 'mic'}</span>
            <span className="text-[10px]">{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSpeaker(!isSpeaker);
              triggerHaptic(20);
            }}
            className={`p-3.5 rounded-full flex flex-col items-center justify-center gap-1 transition-all ${
              isSpeaker ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">{isSpeaker ? 'volume_up' : 'volume_down'}</span>
            <span className="text-[10px]">Speaker</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(20);
              showToast('Dialpad audio tones active', 'dialpad');
            }}
            className="p-3.5 rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 flex flex-col items-center justify-center gap-1"
          >
            <span className="material-symbols-outlined text-[22px]">dialpad</span>
            <span className="text-[10px]">Keypad</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleEndCall}
          className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 active:scale-90 text-white flex items-center justify-center shadow-lg transition-transform"
        >
          <span className="material-symbols-outlined text-[32px]">call_end</span>
        </button>
      </div>
    </div>
  );
};
