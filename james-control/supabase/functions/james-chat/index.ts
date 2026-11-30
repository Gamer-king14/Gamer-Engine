// Supabase Edge Function: james-chat
// Deploy with Supabase CLI. Set OPENAI_API_KEY as a Function secret, never in the browser.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://gamer-king14.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Best-effort rate limit per Edge Function instance. Use a durable limiter for production.
const rateBuckets = new Map<string, number[]>();
const RATE_LIMIT = 8;
const WINDOW_MS = 60_000;
function limited(ip: string) {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return true;
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return false;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const origin = req.headers.get("origin");
  if (origin && origin !== "https://gamer-king14.github.io") return new Response(JSON.stringify({ error: "Origin nicht erlaubt." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return new Response(JSON.stringify({ error: "Zu viele Anfragen. Bitte warte eine Minute." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "OPENAI_API_KEY fehlt als Supabase Function Secret." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const clean = messages.slice(-12).filter((m) => ["user", "assistant"].includes(m?.role) && typeof m?.content === "string").map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (!clean.length || clean.at(-1)?.role !== "user") return new Response(JSON.stringify({ error: "Eine User-Nachricht wird benötigt." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "system", content: "Du bist James, ein hilfreicher, freundlicher, humorvoller KI-Assistent. Antworte natürlich, klar und in der Sprache des Nutzers. Sei ehrlich über Grenzen und erfinde keine Fakten. Halte Antworten bei einfachen Fragen kurz; erkläre komplexe Dinge verständlich." }, ...clean],
        max_tokens: 700,
      }),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return new Response(JSON.stringify({ error: data?.error?.message || "KI-Anbieter meldet einen Fehler." }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return new Response(JSON.stringify({ error: "Leere KI-Antwort." }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch {
    return new Response(JSON.stringify({ error: "Ungültige Anfrage." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
