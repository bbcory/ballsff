/** The test page has no server: anything that would ask one gets nothing. */
const chain: any = new Proxy(() => Promise.resolve(null), { get: (_, k) => (k === "then" ? undefined : () => chain) });
export const createServerFn = () => chain;
export const createMiddleware = () => chain;
export const createStart = () => chain;
export const createServerOnlyFn = () => chain;
export const createClientOnlyFn = (f: unknown) => f;
export const createIsomorphicFn = () => chain;
export const useServerFn = (f: unknown) => f;
export const getRequest = () => null;
export const getRequestHeader = () => undefined;
export const getRequestHeaders = () => ({});
export const setResponseHeader = () => undefined;
export const setResponseHeaders = () => undefined;
