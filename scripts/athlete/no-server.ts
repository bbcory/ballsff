// Stands in for the app's server on the test pages: anything can be built from it, and a call never comes back with anything.
const chain: any = new Proxy(() => Promise.reject(new Error("no server here")), { get: (_t, k) => (k === "then" ? undefined : () => chain) });
export const createServerFn = () => chain;
export const useServerFn = (f: unknown) => f;
export const createMiddleware = () => chain;
export const createCsrfMiddleware = () => chain;
export const createStart = () => chain;
export const getRequest = () => undefined;
/** Nobody is signed in. */
export const useAuth = () => ({ user: null, session: null, loading: false, profile: null, isAdmin: false });
