import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/tmp-regrade")({
  server: { handlers: { GET: async ({ request }) => {
    if (new URL(request.url).searchParams.get("k") !== "x9f2kq7") return new Response("no", { status: 401 });
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.from("leagues").select("id,name").ilike("name", "%big balls%").limit(1);
      const { regradeTradeNews } = await import("@/lib/trade-news.server");
      return Response.json(await regradeTradeNews(data![0]!.id));
    } catch (e) { return new Response(String(e), { status: 500 }); }
  } } },
});
