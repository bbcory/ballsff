/** Always revalidate site-admin authority on the server; honors grant no permissions. */
export async function checkHonorAdmin(check: () => PromiseLike<{ data: unknown; error: unknown }>) {
  const { data, error } = await check();
  if (error || data !== true) throw new Error("Site admin only.");
}
