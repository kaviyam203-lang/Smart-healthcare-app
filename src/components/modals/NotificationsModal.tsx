import React from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const NotificationsModal: React.FC = () => {
  const { showNotificationsModal, setShowNotificationsModal, setUnreadNotifications, showToast } = useApp();

  if (!showNotificationsModal) return null;

  const notifications = [
    {
      id: 'notif-1',
      title: 'Shield Patch Battery at 94%',
      time: '12m ago',
      desc: 'Optimal induction charge detected on ambulatory patch v3 node.',
      type: 'info',
      icon: 'battery_charging_full',
    },
    {
      id: 'notif-2',
      title: 'Resting Baseline Recomputed',
      time: '1h ago',
      desc: '7-day moving average calibrated to 72 BPM with normal sinus rhythm.',
      type: 'success',
      icon: 'check_circle',
    },
    {
      id: 'notif-3',
      title: 'Clinical Sandbox Ready',
      time: '3h ago',
      desc: 'Synthetic stream synchronized with St. Jude Telehealth test bed.',
      type: 'info',
      icon: 'science',
    },
  ];

  const handleClear = () => {
    setUnreadNotifications(0);
    triggerHaptic(20);
    showToast('All notifications marked as read', 'done_all');
    setShowNotificationsModal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-2 sm:p-4 bg-black/50 backdrop-blur-sm transition-all">
      <div 
        className="w-full max-w-sm bg-surface-container-lowest text-on-surface rounded-2xl p-5 shadow-2xl flex flex-col max-h-[85vh] overflow-y-auto no-scrollbar border border-surface-container mt-14"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[22px]">notifications</span>
            <h3 className="font-title-md text-title-md font-bold text-on-surface">Notifications</h3>
          </div>
          <button 
            onClick={() => setShowNotificationsModal(false)}
            className="w-7 h-7 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>

        <div className="py-3 space-y-2.5">
          {notifications.map(n => (
            <div key={n.id} className="p-3 rounded-xl bg-surface-container-low flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[18px]">{n.icon}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-label-md text-label-md font-semibold text-on-surface truncate">{n.title}</h4>
                  <span className="font-body-sm text-body-sm text-outline shrink-0 ml-1">{n.time}</span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5 leading-relaxed">{n.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-surface-container">
          <button
            type="button"
            onClick={handleClear}
            className="w-full py-2.5 rounded-xl bg-surface-container-high text-primary font-label-md text-label-md hover:bg-surface-container-highest active:scale-95 transition-all text-center"
          >
            Mark All as Read
          </button>
        </div>
      </div>
    </div>
  );
};
