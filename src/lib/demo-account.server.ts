import { DEMO_USERNAME } from "./account.functions";
import { isShowcase } from "./showcase";

/**
 * The App Store review login has a public password, so it must not be able to
 * delete itself, rename itself or post in chats. Password changes are undone by
 * `ensureDemoAccount`, which resets the password every time the demo link is used.
 */
export async function isDemoUser(userId: string): Promise<boolean> {
  if (isShowcase(userId)) return true;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("username_key")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.username_key === DEMO_USERNAME;
}

export async function assertNotDemo(userId: string, action: string) {
  if (await isDemoUser(userId)) throw new Error(`The demo account can't ${action}.`);
}
