import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: process.env.VITE_TOSS_APP_NAME || 'kkinilog',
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
