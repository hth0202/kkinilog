import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initPlatform } from './adapters/initPlatform';
import ErrorBoundary from './components/shared/ErrorBoundary';
import './index.css';
import App from './App.jsx';

initPlatform();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
