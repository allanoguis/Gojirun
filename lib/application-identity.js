import supabaseAdmin from './supabase-admin.js';

const GUEST_USER_ID = '000000';

export function isVerifiedEmail(sessionUser) {
  return sessionUser?.email_verified === true || sessionUser?.email_verified === 'true';
}

export function isValidDate(value) {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(
    typeof value === 'number'
      ? (value < 1000000000000 ? value * 1000 : value)
      : value
  );
  return !Number.isNaN(date.getTime());
}

export function toIsoDate(value) {
  if (!isValidDate(value)) return null;
  const date = value instanceof Date ? value : new Date(
    typeof value === 'number'
      ? (value < 1000000000000 ? value * 1000 : value)
      : value
  );
  return date.toISOString();
}

export async function resolveApplicationIdentity(sessionUser) {
  const subject = sessionUser?.sub;
  if (typeof subject !== 'string' || !subject.trim() || subject === GUEST_USER_ID) return null;

  // Prior email-derived links may already have moved games between accounts.
  const { data: ownLink, error: ownLinkError } = await supabaseAdmin
    .from('auth_identity_links')
    .select('app_user_id')
    .eq('auth0_subject', subject)
    .maybeSingle();
  if (ownLinkError) throw ownLinkError;
  if (ownLink && ownLink.app_user_id !== subject) return null;

  const { data: incomingLinks, error: incomingLinkError } = await supabaseAdmin
    .from('auth_identity_links')
    .select('auth0_subject')
    .eq('app_user_id', subject)
    .neq('auth0_subject', subject)
    .limit(1);
  if (incomingLinkError) throw incomingLinkError;
  if (incomingLinks.length > 0) return null;

  return subject;
}

export async function getSessionApplicationIdentity(auth0) {
  const session = await auth0.getSession();
  if (!session?.user?.sub) return null;
  return resolveApplicationIdentity(session.user);
}

export function getAuthenticationTimestamp(sessionUser) {
  const claimCandidates = [
    sessionUser?.auth_time,
    sessionUser?.last_login,
    sessionUser?.last_sign_in_at,
    sessionUser?.iat
  ];

  for (const value of claimCandidates) {
    const iso = toIsoDate(value);
    if (iso) return iso;
  }
  return new Date().toISOString();
}

export function getAccountCreationTimestamp(sessionUser) {
  return toIsoDate(sessionUser?.created_at) || new Date().toISOString();
}

export async function syncApplicationUser(sessionUser, profile = {}) {
  const appUserId = await resolveApplicationIdentity(sessionUser);
  if (!appUserId) return null;
  const email = isVerifiedEmail(sessionUser) && typeof sessionUser.email === 'string'
    ? sessionUser.email.trim().toLowerCase().slice(0, 254) || null
    : null;

  const { data: existing, error: existingError } = await supabaseAdmin
    .from('users')
    .select('created_at')
    .eq('user_id', appUserId)
    .maybeSingle();

  if (existingError) throw existingError;

  const now = new Date().toISOString();
  const insertedCreatedAt = getAccountCreationTimestamp(sessionUser);
  const createdAt = toIsoDate(existing?.created_at) || insertedCreatedAt || now;
  const lastSignInAt = getAuthenticationTimestamp(sessionUser);

  const { data, error } = await supabaseAdmin
    .from('users')
    .upsert({
      user_id: appUserId,
      email,
      fullname: (typeof profile.fullname === 'string' && profile.fullname.trim().slice(0, 200)) || sessionUser.given_name || sessionUser.nickname || sessionUser.name || 'User',
      profile_image_url: (typeof profile.profileImageUrl === 'string' && profile.profileImageUrl.slice(0, 2048)) || sessionUser.picture || null,
      created_at: createdAt,
      last_sign_in_at: lastSignInAt
    }, { onConflict: 'user_id' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export { GUEST_USER_ID };
