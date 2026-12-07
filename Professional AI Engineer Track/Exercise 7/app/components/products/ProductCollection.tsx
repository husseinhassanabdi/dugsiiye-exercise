"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  FolderOpen,
  HeartPulse,
  House,
  Laptop,
  Package,
  Search,
  Shirt,
  Sparkles,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import ProductArtwork from "./ProductArtwork";
import { useProductLibrary } from "@/app/lib/product-store";
import type { ProductCategory, ProductRecord, ProductScan } from "@/app/lib/products";
import { idSchema } from "@/app/lib/validations";

type CollectionEntry = {
  key: string;
  product: ProductRecord;
  scannedAt: string;
  imageUrls: string[];
  analysis?: ProductScan["analysis"];
};

const historyDateGroups = ["Today", "Yesterday", "Previous 7 Days", "Older"] as const;
type HistoryDateGroup = (typeof historyDateGroups)[number];

const originalCategoryOrder = [
  "Skincare & Beauty",
  "Food & Beverages",
  "Electronics",
  "Household Products",
  "Health & Personal Care",
  "Clothing & Accessories",
  "Other Products",
];

function distinctProductCount(category: ProductCategory, products: ProductRecord[]) {
  return new Set(
    products
      .filter((product) => product.categoryId === category.id)
      .map((product) => product.id),
  ).size;
}

function getCategoryIcon(name: string): LucideIcon {
  switch (name.toLowerCase()) {
    case "skincare & beauty":
      return Sparkles;
    case "food & beverages":
      return Utensils;
    case "electronics":
      return Laptop;
    case "household products":
      return House;
    case "health & personal care":
      return HeartPulse;
    case "clothing & accessories":
      return Shirt;
    case "other products":
      return Package;
    default:
      return FolderOpen;
  }
}

function getHistoryDateGroup(scannedAt: string, now: Date): HistoryDateGroup {
  const relativeDate = scannedAt.trim().toLowerCase();
  if (relativeDate === "today") return "Today";
  if (relativeDate === "yesterday") return "Yesterday";

  const scanDate = new Date(scannedAt);
  if (!Number.isFinite(scanDate.getTime())) return "Older";

  const scanDay = Date.UTC(scanDate.getFullYear(), scanDate.getMonth(), scanDate.getDate());
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysSinceScan = Math.floor((today - scanDay) / 86_400_000);
  if (daysSinceScan <= 0) return "Today";
  if (daysSinceScan === 1) return "Yesterday";
  if (daysSinceScan <= 7) return "Previous 7 Days";
  return "Older";
}

function formatScanDate(scannedAt: string): string {
  const relativeDate = scannedAt.trim().toLowerCase();
  if (relativeDate === "today") return "Today";
  if (relativeDate === "yesterday") return "Yesterday";

  const date = new Date(scannedAt);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date)
    : scannedAt;
}

function getScanDescription(product: ProductRecord, analysis?: ProductScan["analysis"]): string {
  return (
    [product.description, product.purpose, analysis?.overview]
      .find((value) => typeof value === "string" && value.trim().length > 0)
      ?.trim() ?? "No product description available yet."
  );
}

export default function ProductCollection({
  savedOnly = false,
  showCategories = false,
}: {
  savedOnly?: boolean;
  showCategories?: boolean;
}) {
  const { data, setData, ready, storageError } = useProductLibrary();
  const [query, setQuery] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const categoryNames = new Map(data.categories.map((category) => [category.id, category.name]));
  const standardCategoryNames = new Set(originalCategoryOrder.map((name) => name.toLowerCase()));
  const displayedCategories = [
    ...originalCategoryOrder.flatMap((name) => {
      const category = data.categories.find(
        (entry) => entry.name.toLowerCase() === name.toLowerCase(),
      );
      return category ? [category] : [];
    }),
    ...data.categories.filter(
      (category) => !standardCategoryNames.has(category.name.toLowerCase()),
    ),
  ];
  const entries = useMemo<CollectionEntry[]>(() => {
    if (savedOnly) {
      return data.products
        .filter((product) => product.saved)
        .map((product) => {
          const scan = data.scans.find((entry) => entry.productId === product.id);
          return {
            key: `saved-${product.id}`,
            product,
            scannedAt: scan?.scannedAt ?? "Not scanned yet",
            imageUrls: scan?.imageUrls ?? (product.imageUrl ? [product.imageUrl] : []),
            analysis: scan?.analysis,
          };
        });
    }

    return data.scans.flatMap((scan) => {
      const product = data.products.find((entry) => entry.id === scan.productId);
      return product
        ? [{
            key: scan.id,
            product,
            scannedAt: scan.scannedAt,
            imageUrls: scan.imageUrls ?? [],
            analysis: scan.analysis,
          }]
        : [];
    });
  }, [data.products, data.scans, savedOnly]);
  const visibleEntries = entries.filter(({ product, analysis }) => {
    const categoryName = categoryNames.get(product.categoryId) ?? "Other Products";
    const searchableText = showCategories
      ? [
          product.name,
          product.brand,
          categoryName,
          product.description,
          product.purpose,
          analysis?.overview,
        ].join(" ")
      : `${product.name} ${categoryName}`;
    const normalizedQuery = showCategories ? query.trim().toLowerCase() : query.toLowerCase();
    return searchableText.toLowerCase().includes(normalizedQuery);
  });
  const currentDate = new Date();

  async function toggleSaved(productId: string) {
    const product = data.products.find((entry) => entry.id === productId);
    if (!product) return;
    const isSaved = !product.saved;
    setSaveError(null);
    if (idSchema.safeParse(productId).success) {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ isSaved }),
        });
        if (!response.ok) {
          const body: unknown = await response.json();
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            body.error &&
            typeof body.error === "object" &&
            "message" in body.error &&
            typeof body.error.message === "string"
              ? body.error.message
              : "Could not update the saved product.";
          throw new Error(message);
        }
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Could not update the saved product.");
        return;
      }
    }
    setData((current) => ({
      ...current,
      products: current.products.map((product) =>
        product.id === productId ? { ...product, saved: isSaved } : product,
      ),
    }));
  }

  return (
    <main className="collection-page">
      {showCategories && (
        <section className="mb-10" aria-labelledby="product-categories-heading">
          <h1
            className="mb-4 text-2xl font-semibold tracking-tight text-[var(--ink)]"
            id="product-categories-heading"
          >
            Product Categories
          </h1>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedCategories.map((category) => {
              const CategoryIcon = getCategoryIcon(category.name);
              const productCount = distinctProductCount(category, data.products);
              return (
                <article
                  className="rounded-lg border border-[var(--border)] bg-white px-3 py-2.5 transition hover:border-blue-200"
                  key={category.id}
                >
                  <Link
                    className="group flex min-h-9 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                    href={`/categories/${encodeURIComponent(category.id)}`}
                    title={`Open ${category.name} workspace`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-50 text-[#55749f]">
                      <CategoryIcon aria-hidden="true" size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-[#334159] group-hover:text-blue-700">
                        {category.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#8993a2]">
                        {productCount} {productCount === 1 ? "product" : "products"}
                      </span>
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="shrink-0 text-[#98a3b2] transition group-hover:text-blue-600"
                      size={14}
                    />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <div className="collection-heading">
        <div>
          <p className="eyebrow">{savedOnly ? "YOUR BOOKMARKS" : "YOUR PRODUCT HISTORY"}</p>
          {showCategories ? (
            <h2 className="m-0 text-2xl font-semibold tracking-tight text-[var(--ink)]">Scan History</h2>
          ) : (
            <h1>{savedOnly ? "Saved products" : "Product history"}</h1>
          )}
          <p className="page-description">
            {savedOnly
              ? "Products you’ve bookmarked to come back to."
              : "Every recorded scan appears here, including repeat scans."}
          </p>
        </div>
        <label className="collection-search">
          <Search size={17} />
          <input
            aria-label="Search products"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products"
            value={query}
          />
        </label>
      </div>
      <p className="collection-sample-note">
        {ready
          ? "Saved products and scan images are synced with your ProductIQ library."
          : "Loading saved product records…"}
      </p>
      {storageError && <p className="storage-error" role="alert">{storageError}</p>}
      {saveError && <p className="storage-error" role="alert">{saveError}</p>}
      {visibleEntries.length > 0 ? (
        showCategories ? (
          <div className="space-y-5">
            {historyDateGroups.map((groupName) => {
              const groupEntries = visibleEntries.filter(
                (entry) => getHistoryDateGroup(entry.scannedAt, currentDate) === groupName,
              );
              if (groupEntries.length === 0) return null;

              return (
                <section aria-label={`${groupName} scans`} className="space-y-2" key={groupName}>
                  <h3 className="text-sm font-semibold text-[#526178]">{groupName}</h3>
                  <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-white">
                    {groupEntries.map(({ key, product, scannedAt, imageUrls, analysis }) => {
                      const categoryName = categoryNames.get(product.categoryId) ?? "Other Products";
                      const description = getScanDescription(product, analysis);
                      const parsedScanDate = new Date(scannedAt);
                      return (
                        <article
                          className="grid grid-cols-[39px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-[#edf0f4] px-3 py-3 last:border-b-0 sm:grid-cols-[39px_minmax(0,1fr)_auto] sm:gap-4 sm:px-4"
                          key={key}
                        >
                          <Link
                            aria-label={`Open ${product.name} product details and chat`}
                            className="group col-span-2 flex min-w-0 items-center gap-3 sm:col-span-2"
                            href={`/products/${encodeURIComponent(product.id)}/chat`}
                            title={`Open ${product.name} product details`}
                          >
                            <ProductArtwork
                              compact
                              product={{
                                ...product,
                                imageUrl: imageUrls[0] ?? product.imageUrl,
                              }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-[#334159] group-hover:text-blue-700">
                                {categoryName}
                              </span>
                              <span className="mt-0.5 block truncate text-xs font-medium text-[#59677b]">
                                {product.name}
                                {product.brand ? ` · ${product.brand}` : ""}
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[#778397]">
                                {description}
                              </span>
                            </span>
                          </Link>
                          <div className="col-span-2 flex items-center justify-between gap-3 pl-[51px] sm:col-span-1 sm:flex-col sm:items-end sm:justify-center sm:gap-2 sm:pl-0">
                            <time
                              className="text-[11px] text-[#8993a2]"
                              dateTime={
                                Number.isFinite(parsedScanDate.getTime())
                                  ? parsedScanDate.toISOString()
                                  : undefined
                              }
                            >
                              {formatScanDate(scannedAt)}
                            </time>
                            <span className="flex items-center gap-3">
                              <Link
                                className="text-xs font-semibold text-[#2862c2] hover:text-[#174b9f]"
                                href={`/products/${encodeURIComponent(product.id)}/chat`}
                              >
                                Open chat
                              </Link>
                              <button
                                aria-label={
                                  product.saved
                                    ? `Remove ${product.name} from saved`
                                    : `Save ${product.name}`
                                }
                                className={`bookmark-button${product.saved ? " is-saved" : ""}`}
                                onClick={() => toggleSaved(product.id)}
                                type="button"
                              >
                                {product.saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                              </button>
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="product-grid">
            {visibleEntries.map(({ key, product, scannedAt, imageUrls }) => (
              <article className="product-card" key={key}>
                {imageUrls.length > 1 ? (
                  <div className="product-card-gallery" aria-label={`${imageUrls.length} saved scan images`}>
                    {imageUrls.slice(0, 3).map((imageUrl, index) => (
                      <ProductArtwork
                        key={`${key}-${index}`}
                        product={{ ...product, imageUrl }}
                      />
                    ))}
                  </div>
                ) : (
                  <ProductArtwork
                    product={{ ...product, imageUrl: imageUrls[0] ?? product.imageUrl }}
                  />
                )}
                <span className="product-card-category">{categoryNames.get(product.categoryId) ?? "Other Products"}</span>
                <Link className="product-card-name" href={`/products/${encodeURIComponent(product.id)}/chat`}>
                  {product.name}
                </Link>
                {showCategories && product.brand && (
                  <span className="mt-1 text-xs text-[#6f7a8b]">{product.brand}</span>
                )}
                <span className="product-card-date">{savedOnly ? "Last scanned" : "Scanned"} {scannedAt}</span>
                <div className="product-card-actions">
                  <Link className="product-chat-link" href={`/products/${encodeURIComponent(product.id)}/chat`}>
                    Open product chat
                  </Link>
                  <button
                    aria-label={product.saved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
                    className={`bookmark-button${product.saved ? " is-saved" : ""}`}
                    onClick={() => toggleSaved(product.id)}
                    type="button"
                  >
                    {product.saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <div className="empty-state">
          <Search size={22} />
          <h2>{query ? "No products found" : savedOnly ? "No saved products yet" : "No scans yet"}</h2>
          <p>{query ? "Try a different search." : "Products appear here after they are added to your library."}</p>
          {!query && <Link className="product-chat-link" href="/">Go to scanner</Link>}
        </div>
      )}
    </main>
  );
}
