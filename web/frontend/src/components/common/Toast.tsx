import React, { useState, useEffect } from 'react';
import { CheckCircle, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  type?: 'success' | 'info' | 'error';
}

let toastListener: ((toast: ToastMessage) => void) | null = null;

export const showToast = (title: string, type: 'success' | 'info' | 'error' = 'success') => {
  if (toastListener) {
    toastListener({ id: Math.random().toString(), title, type });
  }
};

const ToastContainer = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    toastListener = (newToast) => {
      setToasts((prev) => [...prev, newToast]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
      }, 3500);
    };
    return () => {
      toastListener = null;
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast-item">
          {toast.type === 'success' && <CheckCircle size={18} style={{ color: '#2ecc71' }} />}
          {toast.type === 'error' && <AlertCircle size={18} style={{ color: '#e74c3c' }} />}
          {toast.type === 'info' && <Info size={18} style={{ color: '#00b4d8' }} />}
          <span>{toast.title}</span>
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
