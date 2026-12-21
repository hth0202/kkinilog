export function createBackupPayload(appState, normalizeFn) {
  return {
    app: 'kkinilog',
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    state: normalizeFn(appState || {}),
  };
}

export function parseBackupJson(rawText, normalizeFn) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('올바른 JSON 파일이 아니에요');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('끼니록 백업 형식이 아니에요');
  }

  const candidate =
    parsed.app === 'kkinilog' && parsed.state && typeof parsed.state === 'object'
      ? parsed.state
      : Array.isArray(parsed.state?.meals)
        ? parsed.state
        : Array.isArray(parsed.meals)
          ? parsed
          : null;

  if (!candidate) {
    throw new Error('끼니록 백업 형식이 아니에요');
  }

  return normalizeFn(candidate);
}
