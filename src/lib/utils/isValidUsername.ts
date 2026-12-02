import { CHESS_COM_API, getJson } from '../api/chessComApi';

export type UsernameCheck = 'exists' | 'missing' | 'unreachable';

/**
 * Asks Chess.com whether a username exists. Only a 404 means "missing"; anything else that isn't
 * a success (outage, rate limit, network trouble) is "unreachable", so the user isn't told their
 * account doesn't exist when Chess.com simply didn't answer.
 * Shares the request with the profile fetch that follows on the dashboard.
 */
export async function checkUsername(username: string): Promise<UsernameCheck> {
  const name = username?.trim().toLowerCase();
  if (!name) return 'missing';

  try {
    const res = await getJson(`${CHESS_COM_API}/player/${name}`);
    if (res.ok) return 'exists';
    return res.status === 404 ? 'missing' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}

/** True only when Chess.com confirms the username exists. */
export async function isValidUsername(username: string): Promise<boolean> {
  return (await checkUsername(username)) === 'exists';
}
