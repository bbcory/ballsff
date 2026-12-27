const league = { id: "00000000-0000-0000-0000-00000000000a", name: "Test Dynasty", sport: "nfl", isDynasty: true };
export const useActiveLeague = () => ({ activeLeagueId: league.id, activeLeague: league, leagues: [league], switchLeague: () => {}, isCommish: false, switching: false });
export const storedActiveLeagueId = () => league.id;
export const presetActiveLeague = () => {};
export const ActiveLeagueProvider = ({ children }: { children: unknown }) => children;
export const useAuth = () => ({ ready: true, user: { id: "u1" }, profile: { id: "u1" }, isSiteAdmin: false, isBeta: false });
export const AuthProvider = ActiveLeagueProvider;
