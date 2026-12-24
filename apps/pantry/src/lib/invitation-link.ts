/** Remembers the invitation while the person signs in with Google. */
export const INVITATION_COOKIE = 'avraverse.invitation';

/** Checked before it goes in an address, because it comes from a link or a cookie. */
export const isInvitationId = (id: unknown): id is string =>
  typeof id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export const invitationPath = (id: string): string => `/invitation/${id}`;
