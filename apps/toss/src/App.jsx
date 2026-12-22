import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Tab, Toast } from '@toss/tds-mobile';
import { auth } from '@kkinilog/core/sync/firebase';
import { useAppStore } from '@kkinilog/core';
import { useConfirmStore } from './adapters/confirmStore';
import { hydrateTossKey, TOSS_LOGIN_ENABLED } from './adapters/tossPlatform';
import { useBackEvent } from './adapters/useBackEvent';
import HomeView from './components/HomeView';
import SummaryView from './components/SummaryView';
import SettingsView from './components/SettingsView';
import MealFormView from './components/MealFormView';
import ConditionBottomSheet from './components/ConditionBottomSheet';
import SearchView from './components/SearchView';
import TossConfirmDialog from './components/TossConfirmDialog';

const TAB_KEYS = ['today', 'flow', 'settings'];

export default function App() {
  const {
    appState, initState, setUser, activeTab, setActiveTab,
    editor, mealDetailId, conditionSheet, searchOpen, toast,
  } = useAppStore();

  useEffect(() => {
    initState();
  }, []);

  useEffect(() => {
    if (!TOSS_LOGIN_ENABLED) return undefined;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user?.uid) {
        await hydrateTossKey(`kkinilog-photos-synced-${user.uid}`);
      }
      if (await useAppStore.getState().clearIfTossUnlinked()) return;
      if (auth.currentUser?.uid !== user?.uid) return;
      setUser(user);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const store = useAppStore.getState;
    async function onVisibility() {
      if (document.visibilityState === 'hidden') {
        store().flushCloud();
        return;
      }
      store().refreshToday();
      if (await store().clearIfTossUnlinked()) return;
      store().syncCloud();
    }
    const onOnline = () => store().syncCloud();
    const timer = setInterval(() => store().refreshToday(), 60_000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const confirmOpen = useConfirmStore((s) => Boolean(s.dialog));
  const hasOverlay = Boolean(conditionSheet || editor || mealDetailId || searchOpen);
  useBackEvent(hasOverlay || confirmOpen, () => {
    const s = useAppStore.getState();
    if (confirmOpen) {
      useConfirmStore.getState().closeConfirm(false);
    } else if (s.conditionSheet) {
      s.closeConditionSheet();
    } else if (s.editor || s.mealDetailId) {
      window.dispatchEvent(new CustomEvent('kkinilog:toss-close-form'));
    } else if (s.searchOpen) {
      s.closeSearch();
    }
  });

  if (!appState) return null;

  const selectedIndex = Math.max(0, TAB_KEYS.indexOf(activeTab));

  return (
    <div className="toss-shell">
      <Tab
        size="large"
        onChange={(index) => setActiveTab(TAB_KEYS[index] || 'today')}
      >
        <Tab.Item selected={selectedIndex === 0}>홈</Tab.Item>
        <Tab.Item selected={selectedIndex === 1}>요약</Tab.Item>
        <Tab.Item selected={selectedIndex === 2}>설정</Tab.Item>
      </Tab>

      {selectedIndex === 0 && <HomeView />}
      {selectedIndex === 1 && <SummaryView />}
      {selectedIndex === 2 && <SettingsView />}

      {searchOpen && <SearchView />}
      {editor && <MealFormView mode="create" />}
      {mealDetailId && <MealFormView mode="edit" />}
      {conditionSheet && <ConditionBottomSheet />}
      <TossConfirmDialog />

      <Toast
        position="bottom"
        higherThanCTA
        open={Boolean(toast)}
        text={toast || ''}
        onClose={() => useAppStore.setState({ toast: null })}
      />
    </div>
  );
}
