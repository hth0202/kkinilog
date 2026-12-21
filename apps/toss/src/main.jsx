import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import { hydrateTossStorage, initTossPlatform } from './adapters/tossPlatform';
import ErrorBoundary from './components/ErrorBoundary';
import App from './App.jsx';
import './index.css';

async function bootstrap() {
  initTossPlatform();
  await hydrateTossStorage();
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <TDSMobileAITProvider>
          <App />
        </TDSMobileAITProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}

bootstrap();
