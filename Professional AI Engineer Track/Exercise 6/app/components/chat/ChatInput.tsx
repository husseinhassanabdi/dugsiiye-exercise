"use client";

import { useState, FormEvent } from "react";

type ChatInputProps = {
  onSend: (message: string) => void;
  onCreateImage: () => void;
  onGenerateImage?: (prompt: string) => void;
  onCancelImage?: () => void;
  imageMode?: boolean;
  disabled?: boolean;
};

export default function ChatInput({
  onSend,
  onCreateImage,
  onGenerateImage,
  onCancelImage,
  imageMode = false,
  disabled = false,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const prompt = message.trim();

    if (!prompt || disabled) return;

    if (imageMode) {
      onGenerateImage?.(prompt);
    } else {
      onSend(prompt);
    }

    setMessage("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative mx-auto w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-3 shadow-sm transition"
    >
      {/* Image mode indicator */}
      {imageMode && (
        <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-medium text-purple-700">
            <span>🎨</span>
            <span>Create image</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setMessage("");
              onCancelImage?.();
            }}
            className="rounded-lg px-3 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            Cancel
          </button>
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* Plus menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-700 transition hover:bg-gray-200"
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            +
          </button>

          {menuOpen && (
            <div className="absolute bottom-14 left-0 z-50 w-52 rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCreateImage();
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-gray-800 transition hover:bg-gray-100"
              >
                <span className="text-xl">🎨</span>
                <span className="font-medium">Create image</span>
              </button>
            </div>
          )}
        </div>

        {/* Prompt input */}
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            imageMode
              ? "Describe the image you want to create..."
              : "Message AI Workspace..."
          }
          disabled={disabled}
          className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />

        {/* Send / Generate button */}
        <button
          type="submit"
          disabled={disabled || !message.trim()}
          className={`shrink-0 rounded-full px-5 py-3 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
            imageMode
              ? "bg-purple-600 hover:bg-purple-700"
              : "bg-gray-900 hover:bg-gray-700"
          }`}
        >
        Send
        </button>
      </div>
    </form>
  );
}