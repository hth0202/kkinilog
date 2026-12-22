import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import { hydrateTossStorage, initTossPlatform } from './adapters/tossPlatform';
import ErrorBoundary, { LoadError } from './components/ErrorBoundary';
import App from './App.jsx';
import './index.css';

async function bootstrap() {
  initTossPlatform();
  const root = createRoot(document.getElementById('root'));
  try {
    await hydrateTossStorage();
  } catch (err) {
    console.error('Toss storage load failed:', err);
    root.render(<LoadError title="기록을 불러오지 못했어요" />);
    return;
  }
  root.render(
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
