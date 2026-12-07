"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowRightLeft, MessageSquare, Plus, Send } from "lucide-react";
import ProductArtwork from "@/app/components/products/ProductArtwork";
import { categoryApiRecordSchema, chatResponseSchema, idSchema } from "@/app/lib/validations";
import { useChatThreads, type ChatThread } from "@/app/lib/chat-store";
import { useProductLibrary } from "@/app/lib/product-store";
import type { ProductCategory, ProductRecord, ProductScan } from "@/app/lib/products";

type ChatWorkspaceProps =
  | { kind: "category"; entityId: string; initialScanId?: string }
  | { kind: "product"; entityId: string };

function threadTitle(thread: ChatThread) {
  return thread.messages[0]?.text.slice(0, 34) || "New conversation";
}

function apiErrorMessage(body: unknown) {
  if (
    body &&
    typeof body === "object" &&
    "error" in body &&
    body.error &&
    typeof body.error === "object" &&
    "message" in body.error &&
    typeof body.error.message === "string"
  ) {
    return body.error.message;
  }
  return "The AI assistant could not answer. Please try again.";
}

function analysisFields(
  scan: ProductScan | undefined,
  product?: ProductRecord,
  categoryName?: string,
) {
  const analysis = scan?.analysis;
  if (!analysis) return [];
  return [
    ["Brand", product?.brand],
    ["Manufacturer", product?.manufacturer],
    ["Purpose", product?.purpose],
    ["Category", categoryName],
    ["Overview", analysis.overview],
    ["Packaging", analysis.packagingInfo],
    ["Ingredients", analysis.ingredients],
    ["Allergens", analysis.allergens],
    ["Warnings", analysis.warnings],
    ["Usage instructions", analysis.usageInstructions],
    ["Storage instructions", analysis.storageInstructions],
    ["Nutrition", analysis.nutritionalInfo],
    ["Materials", analysis.materials],
    ["Specifications", analysis.specifications],
    ["Manufacturing date", analysis.manufacturingDate?.slice(0, 10)],
    ["Expiry date", analysis.expiryDate?.slice(0, 10)],
    ["Shelf life", analysis.shelfLifeInfo],
    ["Uncertainty notes", analysis.uncertaintyNotes],
  ].filter((field): field is [string, string] => Boolean(field[1]));
}

async function ensureDatabaseCategory(category: ProductCategory) {
  if (category.databaseId) {
    return {
      id: category.databaseId,
      name: category.name,
      slug: category.slug ?? category.id,
      description: category.description ?? null,
    };
  }
  const response = await fetch("/api/categories", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: category.name,
      slug: category.slug ?? category.id,
      description: category.description ?? null,
    }),
  });
  const body: unknown = await response.json();
  if (response.ok) {
    const dataValue = body && typeof body === "object" && "data" in body ? body.data : null;
    const parsed = categoryApiRecordSchema.safeParse(dataValue);
    if (!parsed.success) throw new Error("The category service returned invalid data.");
    return parsed.data;
  }
  if (response.status !== 409) throw new Error(apiErrorMessage(body));

  const categoriesResponse = await fetch("/api/categories", { cache: "no-store" });
  const categoriesBody: unknown = await categoriesResponse.json();
  if (!categoriesResponse.ok) throw new Error(apiErrorMessage(categoriesBody));
  const categoriesData =
    categoriesBody && typeof categoriesBody === "object" && "data" in categoriesBody
      ? categoriesBody.data
      : null;
  const parsedCategories = categoryApiRecordSchema.array().safeParse(categoriesData);
  if (!parsedCategories.success) throw new Error("Could not resolve the saved category.");
  const existing = parsedCategories.data.find(
    (entry) =>
      entry.slug === (category.slug ?? category.id) ||
      entry.name.toLowerCase() === category.name.toLowerCase(),
  );
  if (!existing) throw new Error("Could not resolve the saved category.");
  return existing;
}

export default function ChatWorkspace(props: ChatWorkspaceProps) {
  const { kind, entityId } = props;
  const initialScanId = props.kind === "category" ? props.initialScanId : undefined;
  const scopeKey = `${kind}:${entityId}`;
  const { data, setData, ready: libraryReady, storageError: libraryError } = useProductLibrary();
  const { threads, setAllThreads, ready: chatsReady, storageError: chatStorageError } =
    useChatThreads(scopeKey);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [productMoveError, setProductMoveError] = useState<string | null>(null);

  const category = data.categories.find((entry) => entry.id === entityId);
  const product = data.products.find((entry) => entry.id === entityId);
  const initialScan = initialScanId
    ? data.scans.find((entry) => entry.id === initialScanId)
    : undefined;
  const foundScanProduct = initialScan
    ? data.products.find((entry) => entry.id === initialScan.productId)
    : undefined;
  const initialScanProduct =
    foundScanProduct?.categoryId === entityId ? foundScanProduct : undefined;
  const initialScanCategoryName = data.categories.find(
    (entry) => entry.id === initialScanProduct?.categoryId,
  )?.name;
  const categoryProducts = useMemo(
    () => data.products.filter((entry) => entry.categoryId === entityId),
    [data.products, entityId],
  );
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? null;
  const displayName = kind === "category" ? category?.name : product?.name;
  const activeProducts = kind === "category" ? categoryProducts : product ? [product] : [];

  useEffect(() => {
    if (!chatsReady || threads.length > 0) return;
    const now = new Date().toISOString();
    const newThread: ChatThread = {
      id: crypto.randomUUID(),
      scopeKey,
      title: "New conversation",
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    setAllThreads((current) => [...current, newThread]);
    setActiveThreadId(newThread.id);
  }, [chatsReady, scopeKey, setAllThreads, threads.length]);

  useEffect(() => {
    if (threads.length > 0 && !threads.some((thread) => thread.id === activeThreadId)) {
      setActiveThreadId(
        [...threads].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].id,
      );
    }
  }, [activeThreadId, threads]);

  function createNewChat() {
    const now = new Date().toISOString();
    const newThread: ChatThread = {
      id: crypto.randomUUID(),
      scopeKey,
      title: "New conversation",
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    setAllThreads((current) => [...current, newThread]);
    setActiveThreadId(newThread.id);
    setQuestion("");
  }

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || !activeThread || isSending) return;
    const message = {
      id: crypto.randomUUID(),
      role: "user" as const,
      text,
      createdAt: new Date().toISOString(),
    };
    setAllThreads((current) =>
      current.map((thread) =>
        thread.id === activeThread.id
          ? {
              ...thread,
              title: thread.messages.length === 0 ? text.slice(0, 48) : thread.title,
              updatedAt: message.createdAt,
              messages: [...thread.messages, message],
            }
          : thread,
      ),
    );
    setQuestion("");
    setAssistantError(null);
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope: kind,
          scopeName: displayName,
          scopeId:
            kind === "category"
              ? category?.databaseId ?? category?.slug ?? entityId
              : product?.id ?? entityId,
          localScopeId: entityId,
          categoryDescription: category?.description ?? null,
          products: activeProducts
            .filter((entry) => !idSchema.safeParse(entry.id).success)
            .map((entry) => ({
            id: entry.id,
            name: entry.name,
            categoryId: entry.categoryId,
            categoryName: data.categories.find((item) => item.id === entry.categoryId)?.name ?? null,
            })),
          history: activeThread.messages.slice(-8).map((entry) => ({
            role: entry.role,
            content: entry.text.slice(0, 2000),
          })),
          message: text,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(apiErrorMessage(body));
      const parsed = chatResponseSchema.safeParse(
        body && typeof body === "object" && "data" in body ? body.data : null,
      );
      if (!parsed.success) throw new Error("The AI assistant returned an invalid response.");

      const assistantMessage = {
        id: crypto.randomUUID(),
        role: "assistant" as const,
        text: parsed.data.reply,
        createdAt: new Date().toISOString(),
      };
      setAllThreads((current) =>
        current.map((thread) =>
          thread.id === activeThread.id
            ? {
                ...thread,
                updatedAt: assistantMessage.createdAt,
                messages: [...thread.messages, assistantMessage],
              }
            : thread,
        ),
      );
    } catch (error) {
      setAssistantError(
        error instanceof Error ? error.message : "The AI assistant could not answer. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  }

  async function moveProduct(productId: string, categoryId: string) {
    const movingProduct = data.products.find((entry) => entry.id === productId);
    const targetCategory = data.categories.find((entry) => entry.id === categoryId);
    if (!movingProduct || !targetCategory) return;
    setProductMoveError(null);
    let updatedCategory = targetCategory;

    try {
      if (idSchema.safeParse(productId).success) {
        const savedCategory = await ensureDatabaseCategory(targetCategory);
        updatedCategory = {
          ...targetCategory,
          databaseId: savedCategory.id,
          slug: savedCategory.slug,
          description: savedCategory.description ?? targetCategory.description,
        };
        const response = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ categoryId: savedCategory.id }),
        });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(apiErrorMessage(body));
      }

      setData((current) => ({
        ...current,
        categories: current.categories.map((entry) =>
          entry.id === updatedCategory.id ? updatedCategory : entry,
        ),
        products: current.products.map((entry) =>
          entry.id === productId ? { ...entry, categoryId } : entry,
        ),
      }));
    } catch (error) {
      setProductMoveError(error instanceof Error ? error.message : "Could not move the product.");
    }
  }

  if (!libraryReady || !chatsReady) {
    return (
      <div className="app-shell">
        <main className="chat-loading" aria-live="polite">Loading saved workspace…</main>
      </div>
    );
  }

  if (!displayName) {
    return (
      <div className="app-shell">
        <main className="chat-loading">
          <h1>Workspace not found</h1>
          <p>This category or product is no longer in your local library.</p>
          <Link className="library-link" href="/">Return to scanner <ArrowRight size={15} /></Link>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <main className="chat-workspace">
        <header className="chat-workspace-header">
          <Link className="back-link" href={kind === "category" ? "/" : `/categories/${encodeURIComponent(product?.categoryId ?? "")}`}>
            <ArrowLeft size={16} /> Product Library
          </Link>
          <div className="chat-workspace-title">
            <p className="eyebrow">{kind === "category" ? "CATEGORY WORKSPACE" : "PRODUCT WORKSPACE"}</p>
            <h1>{displayName}</h1>
            <p>
              {kind === "category"
                ? `${categoryProducts.length} ${categoryProducts.length === 1 ? "product" : "products"} in this category`
                : category?.name ?? data.categories.find((entry) => entry.id === product?.categoryId)?.name}
            </p>
          </div>
        </header>

        <div className="chat-workspace-grid">
          <aside className="chat-history-panel">
            <button className="button button-primary new-chat-button" onClick={createNewChat} type="button">
              <Plus size={16} /> New Chat
            </button>
            <p className="chat-history-label">SAVED CONVERSATIONS</p>
            {threads.length > 0 ? (
              <div className="chat-thread-list">
                {[...threads]
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                  .map((thread) => (
                    <button
                      aria-current={thread.id === activeThreadId ? "page" : undefined}
                      className={`chat-thread${thread.id === activeThreadId ? " active" : ""}`}
                      key={thread.id}
                      onClick={() => setActiveThreadId(thread.id)}
                      type="button"
                    >
                      <MessageSquare size={15} />
                      <span>
                        <strong>{threadTitle(thread)}</strong>
                        <small>
                          {thread.messages.filter((message) => message.role === "user").length}{" "}
                          {thread.messages.filter((message) => message.role === "user").length === 1
                            ? "question"
                            : "questions"}
                        </small>
                      </span>
                    </button>
                  ))}
              </div>
            ) : (
              <p className="chat-history-empty">Your saved conversations will appear here.</p>
            )}
          </aside>

          <section className="chat-conversation" aria-label={`${displayName} chat`}>
            <div className="chat-conversation-top">
              <div>
                <h2>{activeThread?.title === "New conversation" ? "New Chat" : activeThread?.title}</h2>
                <p>{kind === "category" ? "Ask about products in this category." : "Ask about this product."}</p>
              </div>
              <span className="chat-saved-label">Saved locally</span>
            </div>

            <div className="chat-context">
              <div className="chat-context-heading">
                <span>PRODUCT CONTEXT</span>
                <span>{activeProducts.length}</span>
              </div>
              {activeProducts.length > 0 ? (
                <div className="chat-product-list">
                  {activeProducts.map((entry) => (
                    <ChatProductRow
                      categories={data.categories.map((item) => ({ id: item.id, name: item.name }))}
                      key={entry.id}
                      kind={kind}
                      onMove={moveProduct}
                      product={entry}
                    />
                  ))}
                </div>
              ) : (
                <p className="chat-no-products">No products have been added to this category.</p>
              )}
              {productMoveError && <p className="form-error" role="alert">{productMoveError}</p>}
              {initialScan &&
                initialScanProduct &&
                analysisFields(initialScan, initialScanProduct, initialScanCategoryName).length > 0 && (
                <details className="category-scan-analysis" open>
                  <summary>
                    <ProductArtwork
                      compact
                      product={{ ...initialScanProduct, imageUrl: initialScan.imageUrls[0] }}
                    />
                    <span>
                      <strong>{initialScanProduct.name}</strong>
                      <small>Product analysis · {new Date(initialScan.scannedAt).toLocaleDateString()}</small>
                    </span>
                  </summary>
                  <dl className="analysis-fields">
                    {analysisFields(initialScan, initialScanProduct, initialScanCategoryName).map(([label, value]) => (
                      <div className="analysis-field" key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </div>

            <div className="chat-message-list" aria-live="polite">
              {activeThread?.messages.length ? (
                activeThread.messages.map((message) => (
                  <article
                    className={`chat-message ${message.role === "user" ? "user-message" : "assistant-message"}`}
                    key={message.id}
                  >
                    <span className="message-author">
                      {message.role === "user" ? "You" : "ProductIQ"}
                    </span>
                    <p>{message.text}</p>
                  </article>
                ))
              ) : (
                <div className="chat-empty-state">
                  <MessageSquare size={22} />
                  <h2>Start a conversation</h2>
                  <p>
                    Ask a question, compare products, or follow up in this {kind === "category" ? "category" : "product"} chat.
                  </p>
                </div>
              )}
            </div>

            {isSending && <p className="scan-progress" role="status">ProductIQ is preparing a response…</p>}
            {assistantError && <p className="form-error" role="alert">{assistantError}</p>}
            {(chatStorageError || libraryError) && (
              <p className="storage-error" role="alert">{chatStorageError ?? libraryError}</p>
            )}
            <form className="chat-composer" onSubmit={sendQuestion}>
              <label className="visually-hidden" htmlFor="chat-question">Message</label>
              <textarea
                id="chat-question"
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask a question or compare products…"
                rows={2}
                value={question}
              />
              <button className="button button-primary" disabled={!question.trim() || !activeThread || isSending} type="submit">
                {isSending ? "Sending…" : "Send"} <Send size={15} />
              </button>
            </form>
            <p className="chat-data-footnote">Enter to send · Shift + Enter for a new line</p>
          </section>
        </div>
        {kind === "product" && product && (
          <Link className="product-category-link" href={`/categories/${encodeURIComponent(product.categoryId)}`}>
            Open {data.categories.find((entry) => entry.id === product.categoryId)?.name} chat
            <ArrowRightLeft size={15} />
          </Link>
        )}
      </main>
    </div>
  );
}

function ChatProductRow({
  product,
  categories,
  kind,
  onMove,
}: {
  product: ProductRecord;
  categories: { id: string; name: string }[];
  kind: "category" | "product";
  onMove: (productId: string, categoryId: string) => void;
}) {
  const productCategory = categories.find((category) => category.id === product.categoryId);
  return (
    <div className="chat-product-row">
      <Link className="chat-product-link" href={`/products/${encodeURIComponent(product.id)}/chat`}>
        <ProductArtwork product={product} compact />
        <span>
          <strong>{product.name}</strong>
          <small>{productCategory?.name ?? "Uncategorized"} · product chat</small>
        </span>
      </Link>
      {kind === "category" && (
        <label className="move-product-control">
          <span className="visually-hidden">Move {product.name} to category</span>
          <select
            aria-label={`Move ${product.name} to category`}
            onChange={(event) => onMove(product.id, event.target.value)}
            value={product.categoryId}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
