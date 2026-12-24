// The bench has no sign-in: a made-up site admin (sees Cards 4), or a member with ?member=1.
const admin = !new URLSearchParams(location.search).has("member");
export const useAuth = () => ({ user: { id: "bench" }, session: null, isSiteAdmin: admin, isAdmin: admin, loading: false, profile: null });
export const AuthProvider = ({ children }: { children: unknown }) => children;
