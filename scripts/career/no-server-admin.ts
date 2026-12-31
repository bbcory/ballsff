// The timing page's sign-in: the site admin, so that Career opens. Server calls answer nothing (../athlete/no-server.ts).
export * from "../athlete/no-server";
export const useAuth = () => ({ user: null, session: null, loading: false, profile: null, isAdmin: true, isSiteAdmin: true, isBeta: true, ready: true });
