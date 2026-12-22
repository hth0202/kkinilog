// 5.288.0 이상은 LOGIN_NOT_COMPLETED, 그 미만은 LOGIN_CODE_NOT_EXIST로 약관 화면 이탈을 알린다.
const LOGIN_CANCEL_CODES = new Set(['LOGIN_NOT_COMPLETED', 'LOGIN_CODE_NOT_EXIST']);

export function toLoginError(err) {
  const code = [err?.errorCode, err?.code].find((c) => typeof c === 'string' && c) ?? '';
  let message = '토스 로그인을 하지 못했어요. 잠시 후 다시 시도해주세요';
  if (code === 'LOGIN_NETWORK_ERROR') message = '토스 로그인을 하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해주세요';
  const wrapped = new Error(message, { cause: err });
  wrapped.code = LOGIN_CANCEL_CODES.has(code) ? 'TOSS_AUTH_CANCELLED' : code || 'TOSS_AUTH_FAILED';
  return wrapped;
}

// btoa는 Latin-1만 받으므로 한글 기록은 UTF-8 바이트로 바꿔 넘긴다.
export function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

// 사용자가 직접 취소한 경우에는 안내할 것이 없어 null을 돌려준다.
export function mediaErrorMessage(err, label) {
  const code = String(err?.code ?? '');
  if (code === 'CANCELED') return null;
  if (code === 'OS_PERMISSION_DENIED' || code === 'NOT_ALLOWED') {
    return `휴대폰 설정에서 토스의 ${label} 권한을 켜면 사진을 넣을 수 있어요`;
  }
  if (code === 'PERMISSION_DENIED' || /Permission/.test(`${err?.name} ${err?.constructor?.name}`)) {
    return `${label} 사용을 허용하면 사진을 넣을 수 있어요`;
  }
  return `${label}에서 사진을 가져오지 못했어요. 잠시 후 다시 시도해주세요`;
}
