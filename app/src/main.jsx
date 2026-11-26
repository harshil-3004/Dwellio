import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { HouseholdProvider } from './context/HouseholdContext';
import { ToastProvider } from './context/ToastContext';
import { PWAProvider } from './context/PWAContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <PWAProvider>
        <AuthProvider>
          <NotificationProvider>
            <HouseholdProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </HouseholdProvider>
          </NotificationProvider>
        </AuthProvider>
      </PWAProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// Register service worker with immediate readiness check
if ('serviceWorker' in navigator) {
  const registerServiceWorker = async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      console.log('[Dwellio PWA] Service Worker registered with scope:', reg.scope);
    } catch (err) {
      console.warn('[Dwellio PWA] Service Worker registration failed:', err);
    }
  };

  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker);
  }
}
