const GROQ_MODELS = new Set([
  "openai/gpt-oss-120b",
  "qwen/qwen3-32b",
  "openai/gpt-oss-20b",
]);
const MAX_BODY_BYTES = 64 * 1024;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
});

async function handleGroq(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.GROQ_API_KEY) return json({ error: "AI service is not configured" }, 503);

  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) return json({ error: "Request is too large" }, 413);

  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: "Request is too large" }, 413);
    }
    input = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  if (!GROQ_MODELS.has(input?.model)) return json({ error: "Model is not allowed" }, 400);
  if (!Array.isArray(input?.messages) || input.messages.length < 1 || input.messages.length > 4) {
    return json({ error: "Invalid messages" }, 400);
  }
  const validMessages = input.messages.every((message) =>
    message &&
    ["system", "user", "assistant"].includes(message.role) &&
    typeof message.content === "string" &&
    message.content.length <= MAX_BODY_BYTES
  );
  if (!validMessages) return json({ error: "Invalid message content" }, 400);

  const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: input.model,
      messages: input.messages,
      temperature: 0.4,
      max_tokens: Math.min(Number(input.max_tokens) || 2500, 4096),
    }),
  });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function handleCurrents(request, env) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (!env.CURRENTS_API_KEY) return json({ news: [] }, 200);

  const incoming = new URL(request.url);
  const keywords = (incoming.searchParams.get("keywords") || "").trim().slice(0, 200);
  if (!keywords) return json({ news: [] });

  const target = new URL("https://api.currentsapi.services/v1/search");
  target.searchParams.set("keywords", keywords);
  target.searchParams.set("language", "en");
  target.searchParams.set("page_size", "8");

  const upstream = await fetch(target, {
    headers: { Authorization: `Bearer ${env.CURRENTS_API_KEY}` },
  });
  if (!upstream.ok) return json({ news: [] }, upstream.status === 429 ? 429 : 502);

  const data = await upstream.json();
  return json({ news: Array.isArray(data.news) ? data.news : [] });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/groq") {
      try {
        return await handleGroq(request, env);
      } catch {
        return json({ error: "AI provider is temporarily unavailable" }, 502);
      }
    }

    if (url.pathname === "/api/currents") {
      try {
        return await handleCurrents(request, env);
      } catch {
        return json({ news: [] }, 502);
      }
    }

    if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);

    return env.ASSETS.fetch(request);
  },
};
