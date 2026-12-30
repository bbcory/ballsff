export const useServerFn = <T,>(f: T) => f;
// A server function here is a call to the page's fake server. Its name is filled in by the build (vite.config.ts) after the module loads.
export const createServerFn = () => {
  const fn = Object.assign((a: unknown) => (globalThis as never as { __srv: (n: string, a: unknown) => Promise<unknown> }).__srv(fn.__name, a), { __stub: true, __name: "?" });
  const chain: Record<string, unknown> = { middleware: () => chain, inputValidator: () => chain, validator: () => chain, handler: () => fn };
  return chain;
};
export const createMiddleware = () => ({ server: () => null, client: () => null });
export const createIsomorphicFn = () => ({ server: () => ({ client: (f: unknown) => f }), client: (f: unknown) => f });
export const getRequest = () => null; export const setResponseHeader = () => {}; export const getRequestHeader = () => null; export const getCookie = () => null;
