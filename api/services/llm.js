import OpenAI from "openai";

let client;
const getClient = () =>
  (client ??= new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
  }));

const MODEL = process.env.LLM_MODEL || "openai/gpt-oss-120b";

export async function askJSON(system, user, schema) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await getClient().chat.completions.create({
        model: MODEL,
        max_tokens: 3000, // reasoning models spend part of this thinking
        ...(MODEL.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
        messages: [
          { role: "system", content: system + "\nRespond with ONLY valid JSON, no markdown, no commentary." },
          { role: "user", content: user },
        ],
      });
      const text = res.choices[0]?.message?.content || "";
      const json = JSON.parse(text.replace(/```json|```/g, "").trim());
      return schema.parse(json);
    } catch (err) {
      lastError = err;
      console.error(`LLM attempt ${attempt + 1} failed:`, err.message);
      if (err.status) throw err; // API errors (billing, 429, auth): retrying only wastes your daily quota
    }
  }
  throw lastError;
}