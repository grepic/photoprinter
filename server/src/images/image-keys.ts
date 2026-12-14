const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Original photo uploaded by a user. */
export const originalKey = (userId: string, id: string) => `images/${userId}/${id}.jpg`;
/** Screen-size copy of the same photo, used for live previews. */
export const previewKeyOf = (key: string) => key.replace(/^images\//, 'previews/');

/**
 * True when the key is an original photo uploaded by this user. Pass every id the user has had:
 * photos taken as a guest stay theirs after signing in.
 */
export function isOwnImageKey(userIds: string | string[], key: string): boolean {
  return [userIds].flat().some((id) =>
    new RegExp(`^images/${id.replace(/[^0-9a-f-]/gi, '')}/${UUID}\\.jpg$`).test(key),
  );
}
