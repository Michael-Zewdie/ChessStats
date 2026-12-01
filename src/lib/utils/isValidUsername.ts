import { CHESS_COM_API, getJson } from '../api/chessComApi';

/**
 * Validates if a Chess.com username exists by making an API call.
 * Shares the request with the profile fetch that follows on the dashboard.
 * @param username - The username to validate
 * @returns Promise<boolean> - true if username exists, false otherwise
 */
export async function isValidUsername(username: string): Promise<boolean> {
  if (!username || username.trim().length === 0) {
    return false;
  }

  try {
    const res = await getJson(`${CHESS_COM_API}/player/${username.trim().toLowerCase()}`);
    // 200 means the user exists; 404 or any other failure is treated as invalid.
    return res.ok;
  } catch {
    return false;
  }
}
