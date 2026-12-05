// 하람 퀘스트 알림 보내기 (Supabase Edge Function)
// - action "key"    : 알림 공개키 돌려주기 (처음 부를 때 서버가 키를 만들어 hq_secret에 보관. 비밀키는 서버 밖으로 안 나감)
// - action "notify" : 방금 보낸 채팅을 다른 가족 기기에 알림으로 보내기
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Keys = { publicKey: string; privateKey: string };
let cached: Keys | null = null;
async function vapid(): Promise<Keys> {
  if (cached) return cached;
  const { data } = await sb.from("hq_secret").select("value").eq("name", "vapid").maybeSingle();
  if (data?.value) return (cached = data.value as Keys);
  const k = webpush.generateVAPIDKeys();
  await sb.from("hq_secret").upsert({ name: "vapid", value: k }, { onConflict: "name", ignoreDuplicates: true });
  const again = await sb.from("hq_secret").select("value").eq("name", "vapid").single();
  return (cached = again.data!.value as Keys);
}

const WHO: Record<string, string> = { mom: "👩 엄마", dad: "👨 아빠", bom: "👧 봄" };
const preview = (b: string) =>
  b.startsWith("📍위치|") ? "📍 지금 위치를 보냈어요" : b.startsWith("📍요청|") ? "📍 지금 어디야?" : b.slice(0, 120);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { action, code, sender, only } = await req.json();
    const keys = await vapid();
    if (action === "key") return json({ publicKey: keys.publicKey });
    if (action !== "notify" || typeof code !== "string" || !["kid", "mom", "dad", "bom"].includes(sender)) {
      return json({ error: "bad request" }, 400);
    }
    const { data: fam } = await sb.from("hq_family").select("id, kid_name").eq("code", code).maybeSingle();
    if (!fam) return json({ error: "family" }, 404);

    // 방금(1분 안) 보낸, 아직 알림 안 보낸 메시지만 — 한 메시지에 알림은 한 번만
    const since = new Date(Date.now() - 60_000).toISOString();
    const { data: msgs } = await sb.from("hq_message").update({ pushed: true })
      .eq("family_id", fam.id).eq("sender", sender).eq("pushed", false).gte("created_at", since)
      .select("id, body").order("id", { ascending: false });
    if (!msgs || !msgs.length) return json({ sent: 0 });

    // only 를 주면 그 역할 기기에만 (예: 자동 공부 알림은 하람이 기기에만)
    let q = sb.from("hq_push").select("id, endpoint, p256dh, auth").eq("family_id", fam.id).neq("role", sender);
    if (["kid", "mom", "dad", "bom"].includes(only)) q = q.eq("role", only);
    const { data: subs } = await q;
    if (!subs || !subs.length) return json({ sent: 0 });

    webpush.setVapidDetails("https://zoro32345-dev.github.io/haram-quest/", keys.publicKey, keys.privateKey);
    const title = sender === "kid" ? `🧒 ${fam.kid_name}` : WHO[sender];
    const body = msgs.length > 1 ? `${preview(msgs[0].body)} (새 메시지 ${msgs.length}개)` : preview(msgs[0].body);
    const payload = JSON.stringify({ title: `${title} · 가족방`, body, tag: "hq-chat" });

    let sent = 0;
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
          { TTL: 6 * 3600, urgency: "high" });
        sent++;
      } catch (e) {
        const st = (e as { statusCode?: number }).statusCode;
        if (st === 404 || st === 410) await sb.from("hq_push").delete().eq("id", s.id); // 지워진 기기
      }
    }));
    return json({ sent });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
