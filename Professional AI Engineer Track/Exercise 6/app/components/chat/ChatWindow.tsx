
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import JokeCard from "../jokes/JokeCard";
import MovieCard from "../movies/MovieCard";

type Message = {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  joke?: { joke: string; _id: string };
  movies?: {
    _id: string;
    title: string;
    year: number;
    rating?: number;
    poster?: string;
    description?: string;
    director?: string;
    cast?: string[];
    runtime?: string;
  }[];
};

function restoreMessage(message: {
  role: "user" | "assistant";
  content: string;
}): Message {
  const restored: Message = { ...message };

  if (message.role === "assistant") {
    try {
      const result = JSON.parse(message.content);

      if (result?.joke) {
        restored.joke = {
          joke: result.joke,
          _id: result._id,
        };
      } else if (Array.isArray(result)) {
        restored.movies = result;
      }
    } catch {
      // Ordinary text response
    }
  }

  return restored;
}

export default function ChatWindow({
  conversationId,
}: {
  conversationId?: string;
}) {
  const router = useRouter();

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  

  const [imageMode, setImageMode] = useState(false);

function handleCreateImage() {
  setImageMode(true);
}

  // Load messages from an existing conversation
  useEffect(() => {
    let cancelled = false;

    async function loadConversation() {
      if (!conversationId) {
        setMessages([]);
        return;
      }

      try {
        const response = await fetch(
          `/api/auth/conversations/${conversationId}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load chat");
        }

        if (!cancelled) {
          setMessages(data.messages.map(restoreMessage));
        }
      } catch (error) {
        console.error("Load conversation error:", error);
      }
    }

    loadConversation();

    return () => {
      cancelled = true;
    };
  }, [conversationId]);

async function handleGenerateImage(prompt: string) {
  if (!prompt.trim() || loading) return;

  setLoading(true);

  setMessages((previous) => [
    ...previous,
    { role: "user", content: prompt },
  ]);

  try {
    const response = await fetch("/api/auth/images/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Image generation failed");
    }

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: "Here is your generated image.",
        imageUrl: data.image.imageUrl,
      },
    ]);

    setImageMode(false);
  } catch (error) {
    console.error("Image generation error:", error);

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content:
          error instanceof Error
            ? error.message
            : "Image generation failed.",
      },
    ]);
  } finally {
    setLoading(false);
  }
}

async function handleSend(message: string) {
  const prompt = message.trim();

  if (!prompt || loading) return;

  setMessages((previous) => [
    ...previous,
    { role: "user", content: prompt },
  ]);

  setLoading(true);

  try {
    let currentConversationId = conversationId;

    // Create a conversation if this is a new chat.
    if (!currentConversationId) {
      const createResponse = await fetch(
        "/api/auth/conversations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: prompt.slice(0, 50),
          }),
        }
      );

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        throw new Error(
          createData.error || "Failed to create conversation"
        );
      }

      currentConversationId = createData.conversation.id;

      window.dispatchEvent(new Event("conversations-updated"));
    }

    // Send the question to the AI.
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        conversationId: currentConversationId,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong");
    }

    const assistantMessage = restoreMessage({
      role: "assistant",
      content: data.text || JSON.stringify(data.result),
    });

    if (data.joke) {
      assistantMessage.joke = data.joke;
    }

    if (Array.isArray(data.result)) {
      assistantMessage.movies = data.result;
    }

    // Display the assistant response.
    setMessages((previous) => [
      ...previous,
      assistantMessage,
    ]);

    window.dispatchEvent(new Event("conversations-updated"));

    // Navigate after the first response arrives.
    if (!conversationId && currentConversationId) {
      router.replace(`/workspace/chat/${currentConversationId}`);
    }
  } catch (error) {
    console.error("Chat error:", error);

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: "Sorry, something went wrong. Please try again.",
      },
    ]);
  } finally {
    setLoading(false);
  }
}



  return (
    <div className="flex h-screen flex-col bg-[#f7f7f4]">
      <main className="flex flex-1 justify-center overflow-y-auto px-4 py-8">
        <div className="flex w-full max-w-3xl flex-col gap-6">
          {messages.length === 0 && (
            <div className="my-auto text-center">
              <h1 className="text-3xl font-semibold tracking-tight text-gray-900">
                What can I help you with?
              </h1>
            </div>
          )}

         {messages.map((message, index) => (
  <div key={index} className="flex flex-col gap-3">
    {message.role === "assistant" && message.joke ? (
      <JokeCard
        joke={message.joke.joke}
        jokeId={message.joke._id}
      />
    ) : message.role === "assistant" && message.movies?.length ? (
      message.movies.map((movie) => (
        <MovieCard key={movie._id} movie={movie} />
      ))
    ) : message.imageUrl ? (
      <div className="max-w-xl overflow-hidden rounded-xl border border-gray-200 bg-white p-2">
        <img
          src={message.imageUrl}
          alt={message.content}
          className="h-auto w-full rounded-lg"
        />
        <p className="px-2 py-2 text-sm text-gray-600">
          {message.content}
        </p>
      </div>
    ) : (
      <ChatMessage
        role={message.role}
        content={message.content}
      />
    )}
  </div>
))}

          {loading && (
            <p className="text-sm text-gray-400">Thinking...</p>
          )}
        </div>
      </main>

      <footer className="px-4 pb-6 pt-3">
   <ChatInput
  onSend={handleSend}
  onCreateImage={() => setImageMode(true)}
  onGenerateImage={handleGenerateImage}
  onCancelImage={() => setImageMode(false)}
  imageMode={imageMode}
  disabled={loading}
/>

          {imageMode && (
  <div className="mx-auto mb-3 flex w-full max-w-3xl items-center justify-between rounded-xl border border-purple-200 bg-purple-50 px-4 py-3">
    <div className="flex items-center gap-2 text-sm text-purple-800">
      <span>🎨</span>
      <span className="font-medium">Image generation selected</span>
    </div>

    <button
      type="button"
      onClick={() => setImageMode(false)}
      className="text-sm text-purple-600 hover:text-purple-900"
    >
      Cancel
    </button>
  </div>
)}

        <p className="mt-3 text-center text-xs text-gray-400">
          AI can make mistakes. Check important information.
        </p>
      </footer>
    </div>
  );
}
