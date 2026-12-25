import { defineHandler } from "nitro";
import { getOfflineGksAnswer } from "../../src/lib/gks-offline.js";
import { K_STUDIES_SYSTEM_PROMPT } from "../../server/k-studies-system.js";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;
const VERCEL_AI_GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
const DEFAULT_AI_GATEWAY_MODEL = "nvidia/nemotron-3.5-lightning-free";

const isChatMessage = (message: unknown): message is ChatMessage => {
  if (!message || typeof message !== "object") return false;
  const candidate = message as Record<string, unknown>;
  return (
    (candidate.role === "user" || candidate.role === "assistant") &&
    typeof candidate.content === "string" &&
    candidate.content.trim().length > 0 &&
    candidate.content.length <= MAX_MESSAGE_LENGTH
  );
};

export default defineHandler(async (event) => {
  if (event.req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const gatewayToken = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  const model = process.env.AI_GATEWAY_MODEL || DEFAULT_AI_GATEWAY_MODEL;

  let body: unknown;
  try {
    body = await event.req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages =
    body && typeof body === "object" && Array.isArray((body as Record<string, unknown>).messages)
      ? (body as { messages: unknown[] }).messages
      : [];
  if (messages.length === 0 || messages.length > MAX_MESSAGES || !messages.every(isChatMessage)) {
    return Response.json({ error: "Please provide a valid conversation." }, { status: 400 });
  }

  if (!gatewayToken) {
    return Response.json({ answer: getOfflineGksAnswer(messages as ChatMessage[]), source: "offline" });
  }

  try {
    const response = await fetch(VERCEL_AI_GATEWAY_URL, {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: `Bearer ${gatewayToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: K_STUDIES_SYSTEM_PROMPT }, ...messages],
        temperature: 0.2,
        max_tokens: 900,
      }),
    });

    if (!response.ok) {
      return Response.json({ answer: getOfflineGksAnswer(messages as ChatMessage[]), source: "offline" });
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      return Response.json({ answer: getOfflineGksAnswer(messages as ChatMessage[]), source: "offline" });
    }

    return Response.json({ answer: answer.trim(), source: "vercel-ai-gateway" });
  } catch {
    return Response.json({ answer: getOfflineGksAnswer(messages as ChatMessage[]), source: "offline" });
  }
});
