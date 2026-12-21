import { configurePlatform } from '@kkinilog/core';
import { useConfirmStore } from './confirmStore';
import { getNativeAuthAdapter } from './nativeBridge';

export function initPlatform() {
  configurePlatform({
    confirm: (options) => useConfirmStore.getState().openConfirm(options),
    auth: getNativeAuthAdapter(),
  });
}
