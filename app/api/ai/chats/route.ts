import { database as db } from "../../../../db/client";
import { AIServiceError, aiResponse } from "../../../../lib/ai";
import type { ChatMessage, ChatSummary, PomaaConversation } from "../../../../lib/pomaa-chat";
import { getChatGPTUser } from "../../../chatgpt-auth";

export const runtime = "edge";

type ChatRow = ChatSummary & { messages: string };
const recentLimit = 30;
const messageLimit = 100;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "private, no-store" };

function getChat(id: string, ownerId: string) {
  return db.prepare("SELECT id, title, messages, updated_at FROM pomaa_chats WHERE id = $1 AND owner_id = $2")
    .bind(id, ownerId).first<ChatRow>();
}

function conversation(row: ChatRow): PomaaConversation {
  return { ...row, messages: JSON.parse(row.messages) as ChatMessage[] };
}

function failure(error: unknown) {
  if (error instanceof AIServiceError) return Response.json({ error: error.message }, { status: error.status, headers });
  console.error("Pomaa chat request failed", error instanceof Error ? error.name : "Unknown error");
  return Response.json({ error: "Pomaa chats are temporarily unavailable. Please try again." }, { status: 503, headers });
}

export async function GET(request: Request) {
  const user = await getChatGPTUser("finance");
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401, headers });
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (id !== null) {
      const row = uuid.test(id) ? await getChat(id, user.userId) : null;
      return row
        ? Response.json({ chat: conversation(row) }, { headers })
        : Response.json({ error: "Chat not found." }, { status: 404, headers });
    }
    const chats = await db.prepare("SELECT id, title, updated_at FROM pomaa_chats WHERE owner_id = $1 ORDER BY updated_at DESC, id DESC LIMIT $2")
      .bind(user.userId, recentLimit).all<ChatSummary>();
    return Response.json({ chats: chats.results }, { headers });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const user = await getChatGPTUser("finance");
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401, headers });
  const input = await request.json().catch(() => null) as { chatId?: unknown; prompt?: unknown } | null;
  const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
  const id = input?.chatId;
  if (!prompt || prompt.length > 2000 || (id != null && (typeof id !== "string" || !uuid.test(id)))) {
    return Response.json({ error: "Enter a question up to 2,000 characters." }, { status: 400, headers });
  }

  try {
    const row = typeof id === "string" ? await getChat(id, user.userId) : null;
    if (id && !row) return Response.json({ error: "Chat not found." }, { status: 404, headers });
    const previous = row ? conversation(row).messages : [];
    if (previous.length >= messageLimit) {
      return Response.json({ error: "This chat is full. Start a new chat to continue." }, { status: 409, headers });
    }
    const answer = await aiResponse(
      "You are Pomaa, a helpful general-purpose assistant. Answer the user's questions conversationally and use the previous turns as context. State uncertainty when needed. You have no access to workspace records, web browsing or tools in this chat. Never claim to have retrieved records or taken external actions.",
      prompt,
      undefined,
      previous.slice(-12),
    );
    const messages: ChatMessage[] = [...previous, { role: "user", content: prompt }, { role: "assistant", content: answer }];
    const now = Math.max(Date.now(), (row?.updated_at ?? 0) + 1);
    const serialized = JSON.stringify(messages);
    if (row) {
      const saved = await db.prepare("UPDATE pomaa_chats SET messages = $1, updated_at = $2 WHERE id = $3 AND owner_id = $4 AND updated_at = $5 RETURNING id")
        .bind(serialized, now, row.id, user.userId, row.updated_at).first();
      if (!saved) return Response.json({ error: "This chat changed. Reopen it from Recent chats and try again." }, { status: 409, headers });
      return Response.json({ chat: { id: row.id, title: row.title, updated_at: now, messages } }, { headers });
    }
    const chatId = crypto.randomUUID();
    const title = Array.from(prompt.replace(/\s+/g, " ")).slice(0, 64).join("");
    await db.prepare("INSERT INTO pomaa_chats (id, owner_id, title, messages, updated_at) VALUES ($1, $2, $3, $4, $5)")
      .bind(chatId, user.userId, title, serialized, now).run();
    return Response.json({ chat: { id: chatId, title, updated_at: now, messages } }, { status: 201, headers });
  } catch (error) { return failure(error); }
}
