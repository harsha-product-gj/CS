import { db } from "@/lib/supabase/server";

// Daily ping (Vercel Cron, see vercel.json) so the free Supabase project never sits idle long enough to pause.
// If CRON_SECRET is set in Vercel, only requests carrying it (Vercel Cron sends it automatically) are served.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { count, error } = await db().from("sla_settings").select("key", { count: "exact", head: true });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, at: new Date().toISOString(), rows: count });
}
