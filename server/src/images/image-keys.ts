const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Original photo uploaded by a user. */
export const originalKey = (userId: string, id: string) => `images/${userId}/${id}.jpg`;
/** Screen-size copy of the same photo, used for live previews. */
export const previewKeyOf = (key: string) => key.replace(/^images\//, 'previews/');

/** True when the key is an original photo uploaded by this user. */
export function isOwnImageKey(userId: string, key: string): boolean {
  return new RegExp(`^images/${userId.replace(/[^0-9a-f-]/gi, '')}/${UUID}\\.jpg$`).test(key);
}
