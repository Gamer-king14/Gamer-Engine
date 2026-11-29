// James AI backend: Supabase Edge Function
// Required secret: OPENAI_API_KEY (set in Supabase Function Secrets)
// Optional: OPENAI_MODEL (defaults to gpt-4o-mini)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  try {
    const { messages } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) {
      return new Response(JSON.stringify({ error: "Bitte sende 1 bis 20 Nachrichten." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const clean = messages.filter((m) => ["user", "assistant"].includes(m?.role) && typeof m?.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) return new Response(JSON.stringify({ error: "KI-Backend noch nicht konfiguriert: OPENAI_API_KEY fehlt." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: "Du bist James, ein freundlicher, hilfreicher KI-Assistent. Antworte auf Deutsch, klar und kurz. Du kannst nur auf den aktuellen Chatverlauf zugreifen und hast keine dauerhaften Erinnerungen." }, ...clean], temperature: 0.7 }),
    });
    const data = await upstream.json();
    if (!upstream.ok) return new Response(JSON.stringify({ error: data?.error?.message || "KI-Anbieter meldet einen Fehler." }), { status: upstream.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ reply: data?.choices?.[0]?.message?.content || "Ich konnte gerade keine Antwort erzeugen." }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch {
    return new Response(JSON.stringify({ error: "Ungültige Anfrage oder Netzwerkfehler." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
