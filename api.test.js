import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/analyze.js";
const data = {
  question: "Какой бюджет?",
  facts: ["Всего 200 заявок."],
  columns: ["Город", "Заявки"],
  lines: ["Москва|120", "Казань|80"],
};
async function run(t, reply, status = 200, task = "ask") {
  const before = process.env.AI_GATEWAY_API_KEY;
  process.env.AI_GATEWAY_API_KEY = "mock";
  t.after(() => {
    if (before) process.env.AI_GATEWAY_API_KEY = before;
    else delete process.env.AI_GATEWAY_API_KEY;
  });
  t.mock.method(globalThis, "fetch", async () => ({
    ok: status === 200,
    status,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify(reply) } }],
    }),
  }));
  const res = {
    code: 200,
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: { task, data },
    },
    res,
  );
  return res;
}
test("Чат отклоняет выдуманную цитату", async (t) =>
  assert.equal((await run(t, { quote: "Бюджет 200" })).body.quote, ""));
test("Цитата присутствует в источнике", async (t) =>
  assert.equal((await run(t, { quote: "Казань|80" })).body.quote, "Казань|80"));
test("Возвращает только код отказа провайдера", async (t) =>
  assert.deepEqual((await run(t, {}, 403)).body, { upstream: 403 }));
test("Не принимает постороннюю задачу", async (t) =>
  assert.equal((await run(t, {}, 200, "custom")).code, 400));
test("Ключ Groq выбирает GPT-OSS без переключения при отказе", async (t) => {
  const previous = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "mock-groq";
  t.after(() => {
    if (previous) process.env.GROQ_API_KEY = previous;
    else delete process.env.GROQ_API_KEY;
  });
  await run(t, {}, 429);
  const calls = globalThis.fetch.mock.calls;
  assert.equal(calls.length, 1);
  const [url, options] = calls[0].arguments;
  assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(JSON.parse(options.body).model, "openai/gpt-oss-120b");
  assert.equal(options.headers.Authorization, "Bearer mock-groq");
});
test("OpenRouter Free без платного резерва", async (t) => {
  const previous = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "mock-or";
  t.after(() => {
    if (previous) process.env.OPENROUTER_API_KEY = previous;
    else delete process.env.OPENROUTER_API_KEY;
  });
  await run(t, {}, 429);
  const calls = globalThis.fetch.mock.calls;
  assert.equal(calls.length, 1);
  const [url, options] = calls[0].arguments;
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(JSON.parse(options.body).model, "openrouter/free");
  assert.equal(options.headers.Authorization, "Bearer mock-or");
});
