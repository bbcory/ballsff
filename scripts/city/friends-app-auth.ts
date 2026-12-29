// Stands in for who is signed in, on friends-app.html only: the address says (admin=1, tester=1, who=2).
const q = new URLSearchParams(location.search);
export const useAuth = () => ({ user: null, isSiteAdmin: q.get("admin") === "1", isBeta: q.get("admin") === "1" || q.get("tester") === "1", profile: { display_name: `Test ${q.get("who") ?? 1}`, username: "" } });
