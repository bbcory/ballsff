// The bench has no server: every server function is a stub that never answers.
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
function chain(): Any {
  const f: Any = () => new Promise(() => undefined);
  for (const k of ["validator", "inputValidator", "middleware", "handler", "server", "client"]) f[k] = () => chain();
  return f;
}
export const createServerFn = chain;
export const createMiddleware = chain;
export const createServerOnlyFn = (f: Any) => f;
export const createClientOnlyFn = (f: Any) => f;
export const createIsomorphicFn = chain;
export const createStart = chain;
export const useServerFn = (f: Any) => f;
export const getRequest = () => null;
export const getRequestHeader = () => undefined;
export const getRequestHeaders = () => new Headers();
export const setResponseHeader = () => undefined;
export const setResponseHeaders = () => undefined;
export const setResponseStatus = () => undefined;
export const getCookie = () => undefined;
export const setCookie = () => undefined;
