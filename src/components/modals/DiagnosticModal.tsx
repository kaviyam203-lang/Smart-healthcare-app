import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';
import { runFirestoreDiagnostics, DiagnosticResult } from '../../services/firebase';

export const DiagnosticModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const { isFirebaseConnected, showToast } = useApp();
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [history, setHistory] = useState<DiagnosticResult[]>([]);

  if (!isOpen) return null;

  const handleRunDiagnostic = async () => {
    triggerHaptic(20);
    setIsRunning(true);
    try {
      const res = await runFirestoreDiagnostics();
      setResult(res);
      setHistory(prev => [res, ...prev.slice(0, 4)]);
      if (res.status === 'Success') {
        showToast(`Diagnostic Passed: Round-trip ${res.totalLatencyMs}ms`, 'check_circle', 'success');
      } else {
        showToast(`Diagnostic Failed: ${res.errorMessage || 'Latency probe error'}`, 'error', 'error');
      }
    } catch (err) {
      const fallbackResult: DiagnosticResult = {
        status: 'Error',
        totalLatencyMs: 0,
        writeLatencyMs: 0,
        readLatencyMs: 0,
        docId: 'unknown',
        errorMessage: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString(),
      };
      setResult(fallbackResult);
      setHistory(prev => [fallbackResult, ...prev.slice(0, 4)]);
      showToast('Diagnostic probe encountered an unhandled exception', 'error', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm transition-all duration-200">
      <div 
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar border border-surface-container"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]">network_check</span>
            </div>
            <div>
              <h3 className="font-headline text-base font-bold text-on-surface">Firestore Diagnostics Tool</h3>
              <p className="font-body text-xs text-on-surface-variant">Live round-trip probe to 'diagnostics' collection</p>
            </div>
          </div>
          <button 
            onClick={() => {
              triggerHaptic(15);
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Overview explanation */}
        <div className="py-4 space-y-4">
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container text-xs text-on-surface-variant leading-relaxed">
            <p>
              This diagnostic probe executes an authentic end-to-end transaction against Cloud Firestore:
            </p>
            <ol className="list-decimal pl-4 mt-2 space-y-1 text-on-surface font-medium">
              <li>Generates an isolated timestamped benchmark document.</li>
              <li>Writes the document to Cloud Firestore under the <code className="bg-surface-container px-1 py-0.5 rounded font-mono text-[11px] text-primary">diagnostics</code> collection.</li>
              <li>Reads back the exact document from Firestore to verify parity.</li>
              <li>Measures and displays write latency, read latency, and overall round-trip latency.</li>
            </ol>
          </div>

          {/* Action Trigger Card */}
          <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-headline text-sm font-bold text-on-surface">Cloud Firestore Status</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isFirebaseConnected ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-surface-container text-outline'
                }`}>
                  {isFirebaseConnected ? 'ACTIVE' : 'STANDBY'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5 font-mono">
                Collection: <span className="text-primary font-bold">diagnostics/</span>
              </p>
            </div>

            <button
              onClick={handleRunDiagnostic}
              disabled={isRunning}
              className={`w-full sm:w-auto px-4 py-2.5 rounded-xl font-headline text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                isRunning
                  ? 'bg-surface-container-high text-outline cursor-not-allowed'
                  : 'bg-primary text-on-primary hover:bg-primary/90 active:scale-95'
              }`}
            >
              {isRunning ? (
                <>
                  <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>Probing Firestore...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                  <span>Run Live Diagnostic Probe</span>
                </>
              )}
            </button>
          </div>

          {/* Diagnostic Result Banner (prominently displays Success or Error with Latency) */}
          {result && (
            <div
              className={`p-4 rounded-xl border transition-all ${
                result.status === 'Success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                  : 'bg-red-500/10 border-red-500/30 text-red-950 dark:text-red-200'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[24px] filled">
                    {result.status === 'Success' ? 'check_circle' : 'error'}
                  </span>
                  <div>
                    <h4 className="font-headline text-sm font-bold tracking-wide uppercase">
                      Diagnostic Result: {result.status}
                    </h4>
                    <p className="text-[11px] opacity-80">
                      Executed at {new Date(result.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xl font-mono font-bold">
                    {result.totalLatencyMs} <span className="text-xs font-normal">ms</span>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider font-semibold opacity-75">
                    Round-Trip Latency
                  </div>
                </div>
              </div>

              {/* Latency breakdown stats */}
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-black/10 dark:border-white/10 font-mono text-xs">
                <div className="bg-surface-container-lowest/60 dark:bg-surface-container-high/40 p-2 rounded-lg">
                  <span className="text-[10px] uppercase text-on-surface-variant block font-sans font-bold">
                    Write Latency
                  </span>
                  <span className="font-bold text-on-surface">{result.writeLatencyMs} ms</span>
                </div>
                <div className="bg-surface-container-lowest/60 dark:bg-surface-container-high/40 p-2 rounded-lg">
                  <span className="text-[10px] uppercase text-on-surface-variant block font-sans font-bold">
                    Read Latency
                  </span>
                  <span className="font-bold text-on-surface">{result.readLatencyMs} ms</span>
                </div>
              </div>

              {/* Document ID reference */}
              <div className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10 flex flex-col gap-1 text-[11px] font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant font-sans">Document ID:</span>
                  <span className="text-primary font-bold truncate max-w-[240px]">{result.docId}</span>
                </div>
                {result.errorMessage && (
                  <div className="text-error font-sans text-xs mt-1 p-2 bg-error/10 rounded-lg">
                    <strong>Error Details:</strong> {result.errorMessage}
                  </div>
                )}
              </div>

              {/* Verified Payload snippet */}
              {result.dataReadBack && (
                <div className="mt-3">
                  <span className="text-[11px] font-bold text-on-surface font-sans block mb-1">
                    Verified Read-Back Payload:
                  </span>
                  <pre className="p-2.5 rounded-lg bg-surface-container-lowest dark:bg-surface-dim font-mono text-[10px] text-on-surface overflow-x-auto max-h-28">
                    {JSON.stringify(result.dataReadBack, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Previous runs history */}
          {history.length > 1 && (
            <div className="mt-4">
              <h4 className="font-headline text-xs font-bold text-on-surface mb-2 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-secondary">history</span>
                Recent Probe History
              </h4>
              <div className="space-y-1.5">
                {history.slice(1).map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`material-symbols-outlined text-[16px] ${item.status === 'Success' ? 'text-emerald-500' : 'text-error'}`}>
                        {item.status === 'Success' ? 'check_circle' : 'cancel'}
                      </span>
                      <span className="font-bold">{item.status}</span>
                      <span className="text-on-surface-variant text-[11px] font-mono">{item.docId}</span>
                    </div>
                    <span className="font-mono font-bold text-on-surface">{item.totalLatencyMs} ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 border-t border-surface-container flex items-center justify-end">
          <button
            onClick={() => {
              triggerHaptic(15);
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-headline text-xs font-bold transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
