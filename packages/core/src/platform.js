const defaultPlatform = {
  storage: {
    getItem(key) {
      return globalThis.localStorage?.getItem(key) ?? null;
    },
    setItem(key, value) {
      globalThis.localStorage?.setItem(key, value);
    },
    removeItem(key) {
      globalThis.localStorage?.removeItem(key);
    },
  },
  async confirm(options = {}) {
    const message = typeof options === 'string' ? options : options.message || '';
    return globalThis.confirm ? globalThis.confirm(message) : true;
  },
  auth: {
    signInWithGoogle: null,
    signInWithApple: null,
    signInWithToss: null,
    reauthenticate: null,
    isTossUnlinked: null,
  },
};

let currentPlatform = {
  storage: defaultPlatform.storage,
  confirm: defaultPlatform.confirm,
  auth: { ...defaultPlatform.auth },
};

export function configurePlatform(partial = {}) {
  currentPlatform = {
    ...currentPlatform,
    ...partial,
    storage: partial.storage ? { ...currentPlatform.storage, ...partial.storage } : currentPlatform.storage,
    auth: partial.auth ? { ...currentPlatform.auth, ...partial.auth } : currentPlatform.auth,
  };
}

export function getPlatform() {
  return currentPlatform;
}
