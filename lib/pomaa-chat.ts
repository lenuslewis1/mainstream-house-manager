export type ChatMessage = { role: "user" | "assistant"; content: string };
export type ChatSummary = { id: string; title: string; updated_at: number };
export type PomaaConversation = ChatSummary & { messages: ChatMessage[] };
