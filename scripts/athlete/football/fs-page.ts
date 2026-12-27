/** For pages of this bench that use a script which reads the players' file from disk: the page has fetched it (see brought.ts). */
export const readFileSync = () => (globalThis as unknown as { __FILE: string }).__FILE;
