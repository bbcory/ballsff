// A database client that answers "nothing" to everything, for the rig.
const nothing: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === "then" ? (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null, count: 0 }).then(ok) : nothing),
  apply: () => nothing,
});
export const supabase = nothing as never;
