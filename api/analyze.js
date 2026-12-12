import { getVercelOidcToken } from "@vercel/oidc";
import { messages, prompts } from "../src/prompts.js";
const requests = new Map();
function limited(ip) {
  const minute = Math.floor(Date.now() / 60000);
  if (requests.size > 4096) requests.clear();
  const entry = requests.get(ip);
  if (!entry || entry.minute !== minute) requests.set(ip, { minute, count: 1 });
  else if (++entry.count > 15) return true;
  return false;
}
function valid(task, data) {
  if (
    typeof task !== "string" ||
    !Object.hasOwn(prompts, task) ||
    !data ||
    JSON.stringify(data).length > 24000
  )
    return false;
  if (task === "extract")
    return typeof data === "string" && data.length <= 10000;
  if (
    !Array.isArray(data.facts) ||
    !data.facts.every((x) => typeof x === "string")
  )
    return false;
  if (task === "story")
    return (
      Array.isArray(data.charts) &&
      data.charts.length === 2 &&
      data.charts.every(
        (c) =>
          Array.isArray(c?.types) &&
          c.types.every((t) => ["line", "bar", "pie"].includes(t)),
      )
    );
  return (
    typeof data.question === "string" &&
    data.question.length <= 400 &&
    Array.isArray(data.lines) &&
    data.lines.length <= 80 &&
    Array.isArray(data.columns)
  );
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const router = process.env.OPENROUTER_API_KEY?.trim();
  const groq = router ? null : process.env.GROQ_API_KEY?.trim();
  const gateway =
    router || groq
      ? null
      : process.env.AI_GATEWAY_API_KEY ||
        (await getVercelOidcToken().catch(() => null));
  const token = router || groq || gateway || process.env.OPENAI_API_KEY;
  const model = router
    ? "openrouter/free"
    : groq
      ? "openai/gpt-oss-120b"
      : gateway
        ? "openai/gpt-4.1-mini"
        : process.env.OPENAI_MODEL || "gpt-4.1-mini";
  if (req.method === "GET")
    return res.json({ enabled: !!token, model: token ? model : null });
  if (req.method !== "POST" || !token) return res.status(403).json({});
  if (!req.headers["content-type"]?.startsWith("application/json"))
    return res.status(415).json({});
  const { task, data } = req.body || {};
  if (!valid(task, data)) return res.status(400).json({});
  if (limited(req.headers["x-real-ip"] || req.socket?.remoteAddress))
    return res.status(429).json({});
  try {
    const r = await fetch(
      (router
        ? "https://openrouter.ai/api"
        : groq
          ? "https://api.groq.com/openai"
          : gateway
            ? "https://ai-gateway.vercel.sh"
            : "https://api.openai.com") + "/v1/chat/completions",
      {
        method: "POST",
        signal: AbortSignal.timeout(24000),
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: messages(task, data),
          temperature: 0.1,
          ...(router
            ? { max_tokens: task === "extract" ? 1800 : 950 }
            : groq
              ? {
                  reasoning_effort: "low",
                  max_completion_tokens: task === "extract" ? 2000 : 1200,
                }
              : { max_tokens: task === "extract" ? 1200 : 400 }),
          response_format:
            router && task === "extract"
              ? {
                  type: "json_schema",
                  json_schema: {
                    name: "report",
                    strict: true,
                    schema: {
                      type: "object",
                      properties: {
                        rows: {
                          type: "array",
                          items: { type: "array", items: { type: "string" } },
                        },
                      },
                      required: ["rows"],
                      additionalProperties: false,
                    },
                  },
                }
              : { type: "json_object" },
        }),
      },
    );
    if (!r.ok) {
      console.warn("Gateway HTTP", r.status);
      return res.status(502).json({ upstream: r.status });
    }
    const json = JSON.parse((await r.json()).choices[0].message.content);
    if (
      !json ||
      typeof json !== "object" ||
      (task === "extract" && !Array.isArray(json.rows))
    )
      return res.status(502).json({ error: "invalid_output" });
    if (
      task === "ask" &&
      !data.facts.includes(json.quote) &&
      !data.lines.includes(json.quote)
    )
      return res.json({ quote: "" });
    return res.json(json);
  } catch {
    return res.status(502).json({});
  }
}
