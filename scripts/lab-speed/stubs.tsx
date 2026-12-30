export const useActiveLeague = () => ({ activeLeagueId: null, activeLeague: null, leagues: [], switchLeague: () => {}, isCommish: false, switching: false });
export const storedActiveLeagueId = () => null;
export const presetActiveLeague = () => {};
export const ActiveLeagueProvider = ({ children }: { children: unknown }) => children;
export const useAuth = () => ({ ready: true, user: { id: "u1" }, profile: { id: "u1" }, isSiteAdmin: false, isBeta: false, session: null });
export const AuthProvider = ActiveLeagueProvider;
