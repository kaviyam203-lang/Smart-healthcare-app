import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { EmergencyContact } from '../../types';
import { triggerHaptic } from '../../utils/audio';

export const ManageEmergencyContactsModal: React.FC = () => {
  const {
    showEmergencyContactsModal,
    setShowEmergencyContactsModal,
    emergencyContacts,
    updateEmergencyContacts,
    showToast,
    isFirebaseConnected,
  } = useApp();

  const [contacts, setContacts] = useState<EmergencyContact[]>(emergencyContacts);
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<'primary' | 'next-of-kin' | 'immediate'>('primary');

  // Edit contact state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editType, setEditType] = useState<'primary' | 'next-of-kin' | 'immediate'>('primary');

  // Sync state whenever modal opens
  React.useEffect(() => {
    if (showEmergencyContactsModal) {
      setContacts(emergencyContacts);
      setIsAdding(false);
      setEditingId(null);
    }
  }, [showEmergencyContactsModal, emergencyContacts]);

  if (!showEmergencyContactsModal) return null;

  const handleStartEdit = (contact: EmergencyContact) => {
    setEditingId(contact.id);
    setEditName(contact.name);
    setEditRole(contact.role);
    setEditPhone(contact.phone);
    setEditType(contact.type);
    setIsAdding(false);
    triggerHaptic(15);
  };

  const handleUpdateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim() || !editingId) {
      showToast('Please enter contact name and phone number', 'warning', 'warning');
      return;
    }

    setContacts(prev =>
      prev.map(c =>
        c.id === editingId
          ? {
              ...c,
              name: editName.trim(),
              role: editRole.trim() || 'Emergency Contact',
              phone: editPhone.trim(),
              type: editType,
            }
          : c
      )
    );
    setEditingId(null);
    triggerHaptic(20);
    showToast(`Updated contact details`, 'check', 'success');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) {
      showToast('Please enter both contact name and phone number', 'warning', 'warning');
      return;
    }

    const defaultAvatars = [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCtigfGSyyypBh5rMyESzWOrWit87hUYEoW_Mxsn2ffCvfoMp28_8pTuMPc2thpMqVgyAlDDJ6yvU7FwGwPvGCBNruspjRnneuxGSodfHSPVdvAYxUnCVvR2nmlB4nspgDfs_4GTh6YA8CzLkwRg4DmKPtA49mfiIC8hQNfeZMY_Vsyk3GHHoAnUhr5EeQLxOLl1baDE8qLVliMUMzRAuZFJjtD2BnDXlKE0I8ebBvDxPR_ofn8Pjrx',
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCtjzrp9hJE1lbPoB709e4NNsBI9p8DpFKF6bUnKdtdDt322-wVKKMs1DVtFUGJYhh9iotb_jaNTLFkM3mp03N5OOO0VpwtLM0jOnuu2KQ6vACPUlNmKCAZk_YDPFmYYzbe7X9eKk18ubcrUU-gBFn848Pj53Rzr7znWH77NMIk8NeuCZpj9oFQXLc_B55jeJl90Hr751j7WP0vQBbOwjv8ABhVCUa6NAcAmfNNZ__xj_PDyD4Unz9V',
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDvGWtexxPFocNhmAa7cA7c-x5UForXtX6MYhr8SKNpU_aro0VGIVNjb2Bfe6be_1jdMpJlUB9r1CLEfhdm0oLHSzB0tYrQMjguEgJPTk_H7O16YfQ8H6JNgPOZ6Dzl6z37RmNqpIz_cMXw3TkchOSICbquvqJfXgh3zxDM6ugwJOe7MLWrots51B6Re6jtKQVjSCCA4uLcwoSjwFi91LrGyqUnscu021wczFFzK6l8zn9_7PAVq9Vh',
    ];

    const newContact: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: newName.trim(),
      role: newRole.trim() || 'Caregiver Proxy',
      phone: newPhone.trim(),
      type: newType,
      avatarUrl: defaultAvatars[Math.floor(Math.random() * defaultAvatars.length)],
      photoAlt: `${newName.trim()}, emergency contact`,
    };

    setContacts(prev => [...prev, newContact]);
    setNewName('');
    setNewRole('');
    setNewPhone('');
    setNewType('primary');
    setIsAdding(false);
    triggerHaptic(20);
    showToast(`Added ${newContact.name} to contacts list`, 'person_add', 'success');
  };

  const handleDelete = (id: string, name: string) => {
    triggerHaptic(15);
    setContacts(prev => prev.filter(c => c.id !== id));
    showToast(`Removed ${name}`, 'delete', 'info');
  };

  const handleSaveAll = async () => {
    triggerHaptic(30);
    setIsSaving(true);
    try {
      await updateEmergencyContacts(contacts);
      setShowEmergencyContactsModal(false);
    } catch (e) {
      console.error(e);
      showToast('Error saving emergency contacts', 'error', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm transition-all duration-200">
      <div
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-surface-container-highest rounded-full mx-auto mb-4 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-error-container text-on-error-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">emergency</span>
            </div>
            <div>
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">Manage Emergency Contacts</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Cloud-synced emergency response network</p>
            </div>
          </div>
          <button
            onClick={() => setShowEmergencyContactsModal(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Cloud Sync Status Indicator */}
        <div className="my-3 p-3 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary text-[18px] filled">cloud_sync</span>
            <span className="font-body-sm text-xs text-on-surface">
              Stored under user ID in Cloud Firestore
            </span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {isFirebaseConnected ? 'Active' : 'Offline Mode'}
          </span>
        </div>

        {/* Contacts List */}
        <div className="py-2 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs font-bold text-on-surface-variant uppercase tracking-wider">
              Assigned Contacts ({contacts.length})
            </span>
            {!isAdding && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(15);
                  setIsAdding(true);
                }}
                className="font-label-sm text-xs font-bold text-primary flex items-center gap-1 hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">add_circle</span>
                <span>Add Contact</span>
              </button>
            )}
          </div>

          {/* Add Contact Inline Form */}
          {isAdding && (
            <form onSubmit={handleAddContact} className="p-4 rounded-xl bg-surface-container-low border border-primary/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-xs font-bold text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">person_add</span>
                  New Emergency Contact
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="text-on-surface-variant hover:text-on-surface text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Robert Martinez"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2.5 text-xs text-on-surface outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Relationship / Role</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Cardiologist or Spouse"
                    value={newRole}
                    onChange={e => setNewRole(e.target.value)}
                    className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2.5 text-xs text-on-surface outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="(555) 019-0000"
                    value={newPhone}
                    onChange={e => setNewPhone(e.target.value)}
                    className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2.5 text-xs text-on-surface outline-none focus:border-primary font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Contact Priority Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'primary', label: 'Primary' },
                    { id: 'next-of-kin', label: 'Next of Kin' },
                    { id: 'immediate', label: 'Immediate' },
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNewType(item.id as typeof newType)}
                      className={`py-1.5 px-2 rounded-lg text-center text-[11px] font-semibold border transition-all cursor-pointer ${
                        newType === item.id
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container border-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container text-xs text-on-surface-variant"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold shadow-sm"
                >
                  Add to List
                </button>
              </div>
            </form>
          )}

          {contacts.map((contact) => (
            editingId === contact.id ? (
              <form
                key={contact.id}
                onSubmit={handleUpdateContact}
                className="p-4 rounded-xl bg-surface-container-high border-2 border-primary/40 flex flex-col gap-3 animate-fadeIn"
              >
                <div className="flex items-center justify-between pb-1">
                  <span className="font-headline text-xs font-bold text-primary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    Edit Emergency Contact
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="text-on-surface-variant hover:text-on-surface text-xs"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2 text-xs text-on-surface outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Role / Relationship</label>
                    <input
                      type="text"
                      required
                      value={editRole}
                      onChange={e => setEditRole(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2 text-xs text-on-surface outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={editPhone}
                      onChange={e => setEditPhone(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-lowest border border-surface-container p-2 text-xs text-on-surface outline-none focus:border-primary font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Priority</label>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'primary', label: 'Primary' },
                        { id: 'next-of-kin', label: 'Next of Kin' },
                        { id: 'immediate', label: 'Immediate' },
                      ].map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setEditType(item.id as typeof editType)}
                          className={`py-1.5 px-1 rounded-md text-center text-[10px] font-semibold border transition-all cursor-pointer ${
                            editType === item.id
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container border-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-3 py-1.5 rounded-lg bg-surface-container text-xs text-on-surface-variant cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold shadow-sm cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <div
                key={contact.id}
                className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-surface-container-highest border border-surface-container">
                    <img
                      src={contact.avatarUrl}
                      alt={contact.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-headline text-xs sm:text-sm font-bold text-on-surface truncate">
                        {contact.name}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                          contact.type === 'immediate'
                            ? 'bg-error-container text-on-error-container'
                            : contact.type === 'primary'
                            ? 'bg-secondary-fixed text-on-secondary-fixed'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {contact.type}
                      </span>
                    </div>
                    <p className="font-body text-[11px] text-on-surface-variant truncate">{contact.role}</p>
                    <p className="font-mono text-[11px] text-secondary font-medium">{contact.phone}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(contact)}
                    title="Edit Contact"
                    className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant hover:text-primary hover:bg-surface-container-highest flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(contact.id, contact.name)}
                    title="Remove Contact"
                    className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant hover:text-error hover:bg-error-container/40 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            )
          ))}

          {contacts.length === 0 && (
            <div className="text-center py-6 text-on-surface-variant text-xs">
              No emergency contacts configured. Tap &ldquo;Add Contact&rdquo; above.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 mt-2 border-t border-surface-container flex gap-3">
          <button
            type="button"
            onClick={() => setShowEmergencyContactsModal(false)}
            className="flex-1 py-3 rounded-xl bg-surface-container text-on-surface-variant font-label-md text-label-md active:scale-95 transition-transform cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAll}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">cloud_upload</span>
            <span>{isSaving ? 'Syncing...' : 'Save to Firestore'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
