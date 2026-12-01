import { ChessDataService } from "../lib/data/chessDataService";
import { useAsyncResource } from "./useAsyncResource";

const loadProfile = (username: string) => ChessDataService.fetchUserProfile(username);
const loadCountry = (countryUrl: string) => ChessDataService.fetchCountryInfo(countryUrl);

export function useChessProfile(username: string | undefined) {
    const { value: profile, error } = useAsyncResource(username, loadProfile);
    const { value: country } = useAsyncResource(profile?.country || undefined, loadCountry);

    return {
        profile: profile ?? null,
        country: country ?? null,
        error: error ? "Failed to fetch user profile." : null,
    };
}
