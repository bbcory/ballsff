export const useServerFn = <T,>(f: T) => f;
export const createServerFn = () => { throw new Error("not in this test"); };
export const createMiddleware = () => ({ server: () => null, client: () => null });
export const createIsomorphicFn = () => ({ server: () => ({ client: (f: unknown) => f }), client: (f: unknown) => f });
export const getRequest = () => null; export const setResponseHeader = () => {}; export const getRequestHeader = () => null; export const getCookie = () => null;
