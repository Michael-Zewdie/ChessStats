import type { ChessProfile } from "../../../Types/index";
import { getCountryFlag } from "../../../lib/utils/countryFlag";

interface ProfileMiniProps {
  profile: ChessProfile;
  country: string | null;
}

export default function ProfileMini({ profile, country }: ProfileMiniProps) {
  // Simple: user's avatar or a single public fallback
  const fallbackAvatar = `${import.meta.env.BASE_URL}default-avatar.png`;
  const avatarSrc = profile?.avatar && profile.avatar.trim() !== ''
    ? profile.avatar.trim()
    : fallbackAvatar;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '1.5rem' // Doubled from 0.75rem
    }}>
      <img
        src={avatarSrc}
        alt={profile.username}
        style={{
          width: '6rem', // Doubled from 3rem
          height: '6rem', // Doubled from 3rem
          borderRadius: '50%',
          objectFit: 'cover',
          border: '4px solid #374151' // Doubled from 2px
        }}
        onError={(e) => {
          const img = e.currentTarget as HTMLImageElement;
          if (!img.src.endsWith(fallbackAvatar)) {
            img.src = fallbackAvatar;
          }
        }}
        loading="lazy"
      />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <div style={{ fontSize: '2rem', fontWeight: '500' }}>{profile.username}</div> 
        <div style={{ fontSize: '2.5rem' }}>{getCountryFlag(country)}</div> 
      </div>
    </div>
  );
}