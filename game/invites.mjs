export function inviteCode(url) {
  const code = new URL(url).searchParams.get('room')?.trim().toUpperCase();
  return code && /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
}

export function inviteLink(origin, code, game) {
  const url = new URL('/', origin);
  url.searchParams.set('room', code);
  if (game && game !== '500') url.searchParams.set('game', game);
  return url.href;
}
