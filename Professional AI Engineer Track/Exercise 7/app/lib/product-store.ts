"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import {
  categoryApiRecordSchema,
  productApiRecordSchema,
  scanApiRecordSchema,
} from "@/app/lib/validations";
import {
  initialProductLibrary,
  type ProductCategory,
  type ProductLibraryData,
  type ProductRecord,
  type ProductScan,
} from "@/app/lib/products";
import type { ProductAnalysisResult } from "@/app/types/product";

const storageKey = "productiq-library-v1";
const responseErrorSchema = z.object({ error: z.object({ message: z.string() }) });

type ApiCategory = z.infer<typeof categoryApiRecordSchema>;
type ApiProduct = z.infer<typeof productApiRecordSchema>;
type ApiScan = z.infer<typeof scanApiRecordSchema>;

function isProductLibraryData(value: unknown): value is ProductLibraryData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return (
    Array.isArray(data.categories) &&
    data.categories.every(
      (category) =>
        category &&
        typeof category.id === "string" &&
        typeof category.name === "string",
    ) &&
    Array.isArray(data.products) &&
    data.products.every(
      (product) =>
        product &&
        typeof product.id === "string" &&
        typeof product.name === "string" &&
        typeof product.categoryId === "string" &&
        typeof product.saved === "boolean",
    ) &&
    Array.isArray(data.scans) &&
    data.scans.every(
      (scan) =>
        scan &&
        typeof scan.id === "string" &&
        typeof scan.productId === "string" &&
        typeof scan.scannedAt === "string",
    )
  );
}

function readProductLibrary(): ProductLibraryData {
  const stored = window.localStorage.getItem(storageKey);
  if (!stored) return initialProductLibrary;
  const parsed: unknown = JSON.parse(stored);
  if (!isProductLibraryData(parsed)) {
    throw new Error("Saved product library data has an invalid format.");
  }
  return parsed;
}

export function persistProductLibrary(data: ProductLibraryData) {
  window.localStorage.setItem(storageKey, JSON.stringify(data));
}

async function fetchRecords<T extends z.ZodType>(
  path: string,
  recordSchema: T,
): Promise<Array<z.infer<T>>> {
  const response = await fetch(path, { cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) {
    const parsedError = responseErrorSchema.safeParse(body);
    throw new Error(
      parsedError.success ? parsedError.data.error.message : "Could not load saved product data.",
    );
  }
  const parsed = z.object({ data: z.array(recordSchema) }).safeParse(body);
  if (!parsed.success) throw new Error("The product service returned invalid library data.");
  return parsed.data.data;
}

function artworkForCategory(categoryName: string | null | undefined) {
  const name = categoryName?.toLowerCase() ?? "";
  if (name.includes("skin") || name.includes("beauty")) return { icon: "jar" as const, color: "lavender" };
  if (name.includes("food") || name.includes("beverage")) return { icon: "box" as const, color: "peach" };
  if (name.includes("health") || name.includes("personal")) return { icon: "tube" as const, color: "blue" };
  if (name.includes("household")) return { icon: "bottle" as const, color: "mint" };
  return { icon: "box" as const, color: "blue" };
}

function mergeCategories(localCategories: ProductCategory[], apiCategories: ApiCategory[]) {
  const savedCategoryIds = new Set(apiCategories.map((category) => category.id));
  const categories = localCategories
    .filter((category) => !category.custom || !category.databaseId || savedCategoryIds.has(category.databaseId))
    .map((category) => ({ ...category }));
  const uiIdByDatabaseId = new Map<string, string>();

  for (const apiCategory of apiCategories) {
    const existingIndex = categories.findIndex(
      (category) =>
        category.databaseId === apiCategory.id ||
        category.id === apiCategory.slug ||
        category.name.toLowerCase() === apiCategory.name.toLowerCase(),
    );
    if (existingIndex >= 0) {
      const current = categories[existingIndex];
      categories[existingIndex] = {
        ...current,
        databaseId: apiCategory.id,
        slug: apiCategory.slug,
        description: apiCategory.description ?? current.description ?? null,
      };
      uiIdByDatabaseId.set(apiCategory.id, current.id);
    } else {
      categories.push({
        id: apiCategory.slug,
        name: apiCategory.name,
        databaseId: apiCategory.id,
        slug: apiCategory.slug,
        description: apiCategory.description,
      });
      uiIdByDatabaseId.set(apiCategory.id, apiCategory.slug);
    }
  }

  return { categories, uiIdByDatabaseId };
}

function mapApiProduct(
  product: ApiProduct,
  categoryId: string,
  latestScan: ApiScan | undefined,
  existing: ProductRecord | undefined,
): ProductRecord {
  return {
    id: product.id,
    name: product.name,
    categoryId,
    ...artworkForCategory(product.category?.name),
    ...(existing ? { icon: existing.icon, color: existing.color } : {}),
    saved: product.isSaved,
    brand: product.brand,
    manufacturer: product.manufacturer,
    purpose: product.purpose,
    description: product.description,
    barcode: product.barcode,
    imageUrl: latestScan?.imageUrls[0] ?? existing?.imageUrl ?? null,
  };
}

function mergeLibrary(
  local: ProductLibraryData,
  apiCategories: ApiCategory[],
  apiProducts: ApiProduct[],
  apiScans: ApiScan[],
): ProductLibraryData {
  const { categories, uiIdByDatabaseId } = mergeCategories(local.categories, apiCategories);
  const sortedApiScans = [...apiScans].sort(
    (first, second) => Date.parse(second.scannedAt) - Date.parse(first.scannedAt),
  );
  const products = [...local.products];

  for (const apiProduct of apiProducts) {
    const categoryId = apiProduct.categoryId
      ? uiIdByDatabaseId.get(apiProduct.categoryId) ??
        apiCategories.find((category) => category.id === apiProduct.categoryId)?.slug ??
        "other-products"
      : "other-products";
    const latestScan = sortedApiScans.find((scan) => scan.productId === apiProduct.id);
    const existingIndex = products.findIndex((product) => product.id === apiProduct.id);
    const mapped = mapApiProduct(
      apiProduct,
      categoryId,
      latestScan,
      existingIndex >= 0 ? products[existingIndex] : undefined,
    );
    if (existingIndex >= 0) products[existingIndex] = mapped;
    else products.push(mapped);
  }

  const scans: ProductScan[] = sortedApiScans.map((scan) => ({
    id: scan.id,
    productId: scan.productId,
    scannedAt: scan.scannedAt,
    imageUrls: scan.imageUrls,
    extractedText: scan.extractedText,
    analysis: scan.analysis,
  }));
  const apiScanIds = new Set(scans.map((scan) => scan.id));
  scans.push(...local.scans.filter((scan) => !apiScanIds.has(scan.id)));

  return { categories, products, scans };
}

export function addAnalysisToLibrary(
  current: ProductLibraryData,
  result: ProductAnalysisResult,
): ProductLibraryData {
  const categoryName = result.product.category?.name ?? "Other Products";
  const matchingCategory = current.categories.find(
    (category) =>
      category.databaseId === result.product.category?.id ||
      category.name.toLowerCase() === categoryName.toLowerCase(),
  );
  const category: ProductCategory = matchingCategory
    ? {
        ...matchingCategory,
        databaseId: result.product.category?.id ?? matchingCategory.databaseId,
        slug: result.product.category?.slug ?? matchingCategory.slug,
        description: result.product.category?.description ?? matchingCategory.description,
      }
    : {
        id: result.product.category?.slug ?? "other-products",
        name: categoryName,
        databaseId: result.product.category?.id,
        slug: result.product.category?.slug,
        description: result.product.category?.description,
      };
  const categories = matchingCategory
    ? current.categories.map((entry) => (entry.id === matchingCategory.id ? category : entry))
    : [...current.categories, category];
  const existingProduct = current.products.find((entry) => entry.id === result.product.id);
  const product: ProductRecord = {
    id: result.product.id,
    name: result.product.name,
    categoryId: category.id,
    ...(existingProduct ?? artworkForCategory(category.name)),
    saved: existingProduct?.saved ?? false,
    brand: result.product.brand,
    manufacturer: result.product.manufacturer,
    purpose: result.product.purpose,
    description: result.product.description,
    barcode: result.product.barcode,
    imageUrl: result.scan.imageUrls[0] ?? null,
  };
  const scan: ProductScan = {
    id: result.scan.id,
    productId: result.product.id,
    scannedAt: result.scan.scannedAt,
    imageUrls: result.scan.imageUrls,
    extractedText: result.scan.extractedText,
    analysis: result.analysis,
  };

  return {
    categories,
    products: existingProduct
      ? current.products.map((entry) => (entry.id === product.id ? product : entry))
      : [...current.products, product],
    scans: [scan, ...current.scans.filter((entry) => entry.id !== scan.id)],
  };
}

export function useProductLibrary() {
  const [data, setData] = useState<ProductLibraryData>(initialProductLibrary);
  const [ready, setReady] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let localData = initialProductLibrary;

    try {
      localData = readProductLibrary();
      if (active) {
        setData(localData);
        setCanPersist(true);
      }
    } catch (error) {
      if (active) {
        setStorageError(
          error instanceof Error ? error.message : "Product library storage is unavailable.",
        );
      }
    }

    async function hydrateFromDatabase() {
      try {
        const [categories, products, scans] = await Promise.all([
          fetchRecords("/api/categories", categoryApiRecordSchema),
          fetchRecords("/api/products", productApiRecordSchema),
          fetchRecords("/api/scans", scanApiRecordSchema),
        ]);
        if (!active) return;
        const merged = mergeLibrary(localData, categories, products, scans);
        setData(merged);
        try {
          persistProductLibrary(merged);
          setCanPersist(true);
          setStorageError(null);
        } catch (error) {
          setStorageError(
            error instanceof Error
              ? error.message
              : "Saved database records could not be cached in this browser.",
          );
        }
      } catch (error) {
        if (active) {
          setStorageError(
            error instanceof Error
              ? `Could not sync saved products: ${error.message}`
              : "Could not sync saved products from the database.",
          );
        }
      } finally {
        if (active) setReady(true);
      }
    }

    void hydrateFromDatabase();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !canPersist) return;
    try {
      persistProductLibrary(data);
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "Could not save product library changes.",
      );
    }
  }, [canPersist, data, ready]);

  return {
    data,
    setData,
    ready,
    storageError,
  };
}
