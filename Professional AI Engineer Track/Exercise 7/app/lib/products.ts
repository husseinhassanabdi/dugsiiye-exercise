import { DEFAULT_CATEGORY_GUIDES } from "@/app/lib/category-guides";

export type ProductCategory = {
  id: string;
  name: string;
  custom?: boolean;
  databaseId?: string;
  slug?: string;
  description?: string | null;
};

export type ProductRecord = {
  id: string;
  name: string;
  categoryId: string;
  icon: "bottle" | "jar" | "box" | "tube";
  color: string;
  saved: boolean;
  brand?: string | null;
  manufacturer?: string | null;
  purpose?: string | null;
  description?: string | null;
  barcode?: string | null;
  imageUrl?: string | null;
};

export type ProductScan = {
  id: string;
  productId: string;
  scannedAt: string;
  imageUrls: string[];
  extractedText?: string | null;
  analysis?: {
    overview: string | null;
    packagingInfo: string | null;
    ingredients: string | null;
    allergens: string | null;
    warnings: string | null;
    usageInstructions: string | null;
    storageInstructions: string | null;
    nutritionalInfo: string | null;
    materials: string | null;
    specifications: string | null;
    manufacturingDate: string | null;
    expiryDate: string | null;
    shelfLifeInfo: string | null;
    uncertaintyNotes: string | null;
  } | null;
};

export const defaultCategories: ProductCategory[] = DEFAULT_CATEGORY_GUIDES.map(
  ({ id, name, description }) => ({ id, name, description }),
);

export const sampleProducts: ProductRecord[] = [
  {
    id: "daily-moisturizer",
    name: "Daily Moisturizer",
    categoryId: "skincare-beauty",
    icon: "jar",
    color: "mint",
    saved: true,
  },
  {
    id: "oat-milk",
    name: "Organic Oat Milk",
    categoryId: "food-beverages",
    icon: "box",
    color: "peach",
    saved: false,
  },
  {
    id: "mineral-sunscreen",
    name: "Mineral Sunscreen SPF 50",
    categoryId: "health-personal-care",
    icon: "tube",
    color: "blue",
    saved: true,
  },
  {
    id: "gentle-cleanser",
    name: "Gentle Facial Cleanser",
    categoryId: "skincare-beauty",
    icon: "bottle",
    color: "lavender",
    saved: false,
  },
];

export type ProductLibraryData = {
  categories: ProductCategory[];
  products: ProductRecord[];
  scans: ProductScan[];
};

export const initialProductLibrary: ProductLibraryData = {
  categories: defaultCategories,
  products: sampleProducts,
  scans: [
    { id: "scan-moisturizer-1", productId: "daily-moisturizer", scannedAt: "Today", imageUrls: [] },
    { id: "scan-oat-milk-1", productId: "oat-milk", scannedAt: "Yesterday", imageUrls: [] },
    { id: "scan-sunscreen-1", productId: "mineral-sunscreen", scannedAt: "Jun 12, 2025", imageUrls: [] },
    { id: "scan-cleanser-1", productId: "gentle-cleanser", scannedAt: "Jun 10, 2025", imageUrls: [] },
  ],
};
