"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Clock3, MessageCircle, Plus, Sparkles } from "lucide-react";
import type { ChatSummary, PomaaConversation } from "../lib/pomaa-chat";
import { AlertMessage } from "./site-alert";
import "./pomaa-chat.css";

const starters = [
  "Explain how colour affects a design",
  "Brainstorm a team outing",
  "Help me write a thank-you message",
];

async function requestChat<T>(path = "", body?: { prompt: string; chatId?: string }, signal?: AbortSignal) {
  const response = await fetch(`/api/ai/chats${path}`, {
    cache: "no-store",
    signal,
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Could not reach Pomaa.");
  return data;
}

export default function PomaaChat() {
  const [recent, setRecent] = useState<ChatSummary[]>([]);
  const [chat, setChat] = useState<PomaaConversation | null>(null);
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState("");
  const [opening, setOpening] = useState(false);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [error, setError] = useState("");
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const requestInFlight = useRef(false);

  async function loadRecent(signal?: AbortSignal) {
    setLoadingRecent(true);
    setRecentError("");
    try {
      const data = await requestChat<{ chats: ChatSummary[] }>("", undefined, signal);
      if (!signal?.aborted) {
        setRecent(current => {
          const byId = new Map(data.chats.map(item => [item.id, item]));
          for (const item of current) {
            if (item.updated_at > (byId.get(item.id)?.updated_at ?? 0)) byId.set(item.id, item);
          }
          return Array.from(byId.values()).sort((a, b) => b.updated_at - a.updated_at).slice(0, 30);
        });
      }
    } catch (cause) {
      if (!signal?.aborted) setRecentError(cause instanceof Error ? cause.message : "Could not load recent chats.");
    } finally {
      if (!signal?.aborted) setLoadingRecent(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadRecent(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const panel = transcript.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [chat, pending]);

  function newChat() {
    if (requestInFlight.current) return;
    setChat(null);
    setPrompt("");
    setError("");
    composer.current?.focus();
  }

  async function openChat(id: string) {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setOpening(true);
    setError("");
    try {
      const data = await requestChat<{ chat: PomaaConversation }>(`?id=${encodeURIComponent(id)}`);
      setChat(data.chat);
      setPrompt("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this chat.");
    } finally {
      requestInFlight.current = false;
      setOpening(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || requestInFlight.current) return;
    requestInFlight.current = true;
    setPending(question);
    setPrompt("");
    setError("");
    try {
      const { chat: saved } = await requestChat<{ chat: PomaaConversation }>("", { prompt: question, chatId: chat?.id });
      setChat(saved);
      const { id, title, updated_at } = saved;
      setRecent(current => [{ id, title, updated_at }, ...current.filter(item => item.id !== id)].slice(0, 30));
    } catch (cause) {
      setPrompt(question);
      setError(cause instanceof Error ? cause.message : "Could not complete your request.");
    } finally {
      requestInFlight.current = false;
      setPending("");
      requestAnimationFrame(() => composer.current?.focus());
    }
  }

  const busy = Boolean(pending) || opening;
  return <div className="pomaa-chat-layout">
    <aside className="pomaa-history" aria-label="Recent chats">
      <button type="button" className="primary-button pomaa-new" onClick={newChat} disabled={busy}><Plus size={18}/> New chat</button>
      <h3><Clock3 size={16}/> Recent chats</h3>
      {recentError && <AlertMessage message={recentError} onRetry={() => void loadRecent()}/>}
      {loadingRecent && <p role="status">Loading chats…</p>}
      {!loadingRecent && !recentError && !recent.length && <p>Your conversations will appear here.</p>}
      <ul>{recent.map(item => <li key={item.id}>
        <button type="button" disabled={busy} aria-current={chat?.id === item.id ? "true" : undefined} title={item.title} onClick={() => void openChat(item.id)}>
          <MessageCircle size={16}/><span>{item.title}</span>
        </button>
      </li>)}</ul>
    </aside>
    <section className="pomaa-conversation" aria-label="Pomaa chat">
      <header className="pomaa-chat-header"><span aria-hidden="true"><Sparkles size={19}/></span><h3>{chat?.title || "General chat"}</h3></header>
      <div ref={transcript} className="pomaa-transcript" role="log" aria-label="Conversation">
        {!chat && !pending && <div className="pomaa-welcome">
          <span className="pomaa-welcome-icon" aria-hidden="true"><Sparkles size={28}/></span>
          <h2>What’s on your mind?</h2>
          <p>Ask a question, try an idea, or get help putting something into words.</p>
          <div className="pomaa-starters">{starters.map(starter => <button type="button" key={starter} disabled={busy} onClick={() => { setPrompt(starter); composer.current?.focus(); }}>{starter}</button>)}</div>
        </div>}
        {chat?.messages.map((message, index) => <div key={index} className={`pomaa-message pomaa-message-${message.role}`}><strong>{message.role === "user" ? "You" : "Pomaa"}</strong><p>{message.content}</p></div>)}
        {pending && <><div className="pomaa-message pomaa-message-user"><strong>You</strong><p>{pending}</p></div><p className="pomaa-status" role="status">Pomaa is thinking…</p></>}
        {opening && <p className="pomaa-status" role="status">Opening chat…</p>}
      </div>
      <form className="pomaa-composer" onSubmit={send}>
        {error && <AlertMessage message={error}/>}
        <div className="pomaa-composer-row">
          <textarea ref={composer} aria-label="Message Pomaa" placeholder="Ask Pomaa anything…" value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={2000} rows={2} required disabled={busy}/>
          <button type="submit" aria-label="Send message" disabled={busy || !prompt.trim()}><ArrowUp size={20}/></button>
        </div>
      </form>
    </section>
  </div>;
}
