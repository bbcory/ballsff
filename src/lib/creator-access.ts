/** UI affordances and handlers share this rule; database checks remain authoritative. */
export function studioPermission(admin: boolean, creator: boolean) { return admin || creator; }
export function assertStudioAccess(allowed: boolean | null, error?: unknown) {
  if (error || !allowed) throw new Error("Creator Studio access required.");
}