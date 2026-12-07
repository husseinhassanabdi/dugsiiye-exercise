"use client";

import { useEffect, useState } from "react";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
};

export type ChatThread = {
  id: string;
  scopeKey: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};

const storageKey = "productiq-chat-threads-v1";

function isChatThread(value: unknown): value is ChatThread {
  if (!value || typeof value !== "object") return false;
  const thread = value as Record<string, unknown>;
  return (
    typeof thread.id === "string" &&
    typeof thread.scopeKey === "string" &&
    typeof thread.title === "string" &&
    typeof thread.createdAt === "string" &&
    typeof thread.updatedAt === "string" &&
    Array.isArray(thread.messages) &&
    thread.messages.every(
      (message) =>
        message &&
        typeof message.id === "string" &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.text === "string" &&
        typeof message.createdAt === "string",
    )
  );
}

function readChatThreads(): ChatThread[] {
  const stored = window.localStorage.getItem(storageKey);
  if (!stored) return [];
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(isChatThread)) {
    throw new Error("Saved conversations have an invalid format.");
  }
  return parsed;
}

export function useChatThreads(scopeKey: string) {
  const [allThreads, setAllThreads] = useState<ChatThread[]>([]);
  const [ready, setReady] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setAllThreads(readChatThreads());
      setCanPersist(true);
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "Conversation storage is unavailable.",
      );
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready || !canPersist) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(allThreads));
      setStorageError(null);
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "Could not save conversation changes.",
      );
    }
  }, [allThreads, canPersist, ready]);

  return {
    threads: allThreads.filter((thread) => thread.scopeKey === scopeKey),
    setAllThreads,
    ready,
    storageError,
  };
}
