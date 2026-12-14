/** What the JWT guards put on request.user. */
export interface AuthUser {
  sub: string;
  role: string;
}
