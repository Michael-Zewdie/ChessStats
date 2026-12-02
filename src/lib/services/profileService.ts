import type { ChessProfile, ChessProfileStats, rawChessProfile } from '../../Types/index';
import { toChessProfile, toChessProfileStats } from '../utils/profileHelpers';
import { CHESS_COM_API, getJson } from '../api/chessComApi';

const normalize = (username: string) => username.trim().toLowerCase();

export class ProfileService {
  private static readonly BASE_URL = `${CHESS_COM_API}/player`;

  static async fetchUserProfile(username: string): Promise<ChessProfile | null> {
    try {
      const res = await getJson(`${this.BASE_URL}/${normalize(username)}`);
      if (!res.ok) {
        return null;
      }
      return toChessProfile(res.data as rawChessProfile);
    } catch {
      return null;
    }
  }

  static async fetchUserStats(username: string): Promise<ChessProfileStats> {
    const res = await getJson(`${this.BASE_URL}/${normalize(username)}/stats`);
    if (!res.ok) {
      throw new Error(`Failed to fetch stats for ${username}: ${res.status}`);
    }
    return toChessProfileStats(res.data as ChessProfileStats);
  }

  static async fetchCountryInfo(countryUrl: string): Promise<string> {
    try {
      const res = await getJson(countryUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch country info: ${res.status}`);
      }
      return (res.data as { name: string }).name;
    } catch {
      return '';
    }
  }
}
