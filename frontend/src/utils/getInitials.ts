/**
 * Extract up to two uppercase initials from a user's name.
 * e.g. ("roba", "rikita") -> "RR", (undefined, undefined, "roba rikita") -> "RR", ("Eyob") -> "E"
 */
export function getInitials(
  firstName?: string | null,
  lastName?: string | null,
  fullName?: string | null
): string {
  const f = (firstName || '').trim();
  const l = (lastName || '').trim();

  if (f && l) {
    return `${f[0]}${l[0]}`.toUpperCase();
  }

  const combined = (f || fullName || '').trim();
  if (!combined) return 'U';

  const parts = combined.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0][0].toUpperCase();
}

