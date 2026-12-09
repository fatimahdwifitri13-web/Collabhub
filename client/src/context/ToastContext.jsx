import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 170);
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type, exiting: false }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed top-20 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const barColor =
            t.type === 'error' ? '#9F1239' : t.type === 'info' ? '#7A2E4D' : '#166534';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3.5 rounded-2xl shadow-md border bg-white ${
                t.exiting ? 'animate-toast-out' : 'animate-toast-in'
              }`}
              style={{
                borderColor:
                  t.type === 'error' ? '#FECDD3' : t.type === 'info' ? '#EFDBE0' : '#BBF7D0',
              }}
            >
              {t.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-[#9F1239] shrink-0 mt-0.5" />
              ) : t.type === 'info' ? (
                <Info className="w-5 h-5 text-[#7A2E4D] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
              )}
              <p className="text-sm font-medium text-[#30272D] flex-1 leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-[#858585] hover:text-[#30272D] ch-icon-press rounded-full p-0.5"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Hairline auto-dismiss countdown bar (4.2s) */}
              <div
                className="absolute bottom-0 left-0 right-0 h-[2.5px] opacity-70 animate-toast-countdown"
                style={{ backgroundColor: barColor }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
