import { defineConfig } from '@apps-in-toss/web-framework/config';
import { loadEnv } from 'vite';

// ait CLI는 .env를 읽지 않으므로 vite build와 같은 규칙으로 직접 읽는다.
const env = loadEnv('production', process.cwd(), 'VITE_');

export default defineConfig({
  appName: env.VITE_TOSS_APP_NAME || 'kkinilog',
  permissions: [
    { name: 'camera', access: 'access' },
    { name: 'photos', access: 'read' },
  ],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
});
