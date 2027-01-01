import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Toast } from './components/ui/Toast';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/LanguageContext';
import './index.css';

// Register Service Worker for offline shell & low-bandwidth resilience
import './client/registerSW';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <LanguageProvider>
        <App />
        <Toast />
      </LanguageProvider>
    </AuthProvider>
  </StrictMode>,
);
