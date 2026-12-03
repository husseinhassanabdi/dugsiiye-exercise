"use client";

import { useState, Children, isValidElement } from "react";
import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

type ChatMessageProps = {
  role: "user" | "assistant";
  content: string;
};

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(extractText).join("");
  }

  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }

  return "";
}

function CodeBlock({
  language,
  code,
  children,
}: {
  language: string;
  code: string;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  }

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-gray-200 bg-[#f6f8fa]">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
        <span className="text-xs font-medium text-gray-600">
          {language}
        </span>

        <button
          onClick={copyCode}
          className="text-xs text-gray-600 hover:text-gray-950"
        >
          {copied ? "Copied!" : "Copy code"}
        </button>
      </div>

      <pre className="overflow-x-auto p-4 text-sm leading-6 text-gray-800">
        {children}
      </pre>
    </div>
  );
}

export default function ChatMessage({
  role,
  content,
}: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`w-fit max-w-[90%] rounded-xl px-4 py-3 text-sm ${
          isUser
            ? "bg-pink-600 text-white"
            : "bg-gray-100 text-gray-800"
        }`}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap">{content}</div>
        ) : (
          <div className="markdown-content min-w-0 leading-7">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={{
                h1: ({ children }) => (
                  <h1 className="mb-4 mt-6 text-2xl font-bold text-gray-900">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mb-3 mt-6 text-xl font-bold text-gray-900">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mb-2 mt-5 text-lg font-semibold text-gray-900">
                    {children}
                  </h3>
                ),
                p: ({ children }) => (
                  <p className="mb-4 leading-7">{children}</p>
                ),
                strong: ({ children }) => (
                  <strong className="font-bold text-gray-900">
                    {children}
                  </strong>
                ),
                ul: ({ children }) => (
                  <ul className="mb-4 ml-6 list-disc space-y-2">
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol className="mb-4 ml-6 list-decimal space-y-2">
                    {children}
                  </ol>
                ),
                li: ({ children }) => (
                  <li className="pl-1">{children}</li>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="my-4 border-l-4 border-pink-400 pl-4 italic text-gray-600">
                    {children}
                  </blockquote>
                ),
                table: ({ children }) => (
                  <div className="my-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      {children}
                    </table>
                  </div>
                ),
                th: ({ children }) => (
                  <th className="border border-gray-300 bg-gray-200 px-3 py-2 font-semibold">
                    {children}
                  </th>
                ),
                td: ({ children }) => (
                  <td className="border border-gray-300 px-3 py-2">
                    {children}
                  </td>
                ),
                pre: ({ children }) => {
                  const child = Children.toArray(children)[0];

                  if (
                    isValidElement<{
                      className?: string;
                      children?: ReactNode;
                    }>(child)
                  ) {
                    const className = child.props.className || "";
                    const language =
                      /language-(\w+)/.exec(className)?.[1] || "code";

                    const code = extractText(
                      child.props.children
                    ).replace(/\n$/, "");

                    return (
                      <CodeBlock language={language} code={code}>
                        {child}
                      </CodeBlock>
                    );
                  }

                  return <pre>{children}</pre>;
                },
                code: ({ className, children }) => (
                  <code
                    className={
                      className ||
                      "rounded bg-gray-200 px-1.5 py-0.5 font-mono text-sm"
                    }
                  >
                    {children}
                  </code>
                ),
                hr: () => (
                  <hr className="my-6 border-gray-300" />
                ),
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}