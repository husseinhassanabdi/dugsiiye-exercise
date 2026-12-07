import { z } from "zod";

const uuidSchema = z.string().uuid();
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const idSchema = uuidSchema;

export const productCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: optionalText(160),
  manufacturer: optionalText(200),
  purpose: optionalText(1000),
  barcode: z.string().trim().regex(/^\d{8,14}$/).nullable().optional(),
  description: optionalText(5000),
  isSaved: z.boolean().optional(),
  categoryId: uuidSchema.nullable().optional(),
});

export const productUpdateSchema = productCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens."),
  description: optionalText(1000),
});

export const categoryUpdateSchema = categoryCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const scanCreateSchema = z.object({
  productId: uuidSchema,
  imageUrls: z.array(z.string().trim().min(1).max(2048)).max(10).default([]),
  extractedText: optionalText(20000),
});

export const conversationCreateSchema = z
  .object({
    type: z.enum(["product", "category"]),
    title: z.string().trim().min(1).max(200).optional(),
    productId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
  })
  .refine(
    (value) =>
      (value.type === "product" && Boolean(value.productId) && !value.categoryId) ||
      (value.type === "category" && Boolean(value.categoryId) && !value.productId),
    "A conversation must reference exactly one matching product or category.",
  );

export const messageCreateSchema = z.object({
  conversationId: uuidSchema,
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().trim().min(1).max(20000),
});

export const chatRequestSchema = z.object({
  scope: z.enum(["product", "category"]),
  scopeName: z.string().trim().min(1).max(200),
  scopeId: z.string().trim().min(1).max(128),
  localScopeId: z.string().trim().min(1).max(128),
  categoryDescription: z.string().trim().max(1000).nullable().optional(),
  products: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(128),
        name: z.string().trim().min(1).max(200),
        categoryId: z.string().trim().min(1).max(128),
        categoryName: z.string().trim().max(100).nullable().optional(),
      }),
    )
    .max(40),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .max(8),
  message: z.string().trim().min(1).max(4000),
});

export const chatResponseSchema = z.object({
  reply: z.string().trim().min(1).max(12000),
});

export const barcodeLookupSchema = z.object({
  code: z.string().trim().min(1).max(128),
});

export const productImageSchema = z
  .instanceof(File)
  .refine((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type), {
    message: "Only JPEG, PNG, and WebP images are supported.",
  })
  .refine((file) => file.size > 0 && file.size <= 8 * 1024 * 1024, {
    message: "Each image must be smaller than 8 MB.",
  });

export const productHintSchema = z.string().trim().max(200);

export const analysisResponseSchema = z.object({
  product: z.object({
    id: uuidSchema,
    name: z.string(),
    brand: z.string().nullable(),
    manufacturer: z.string().nullable(),
    purpose: z.string().nullable(),
    barcode: z.string().nullable(),
    description: z.string().nullable(),
    category: z
      .object({
        id: uuidSchema,
        name: z.string(),
        slug: z.string(),
        description: z.string().nullable().optional(),
      })
      .nullable(),
  }),
  scan: z.object({
    id: uuidSchema,
    imageUrls: z.array(z.string()),
    extractedText: z.string().nullable(),
    scannedAt: z.string(),
  }),
  analysis: z.object({
    overview: z.string().nullable(),
    packagingInfo: z.string().nullable(),
    ingredients: z.string().nullable(),
    allergens: z.string().nullable(),
    warnings: z.string().nullable(),
    usageInstructions: z.string().nullable(),
    storageInstructions: z.string().nullable(),
    nutritionalInfo: z.string().nullable(),
    materials: z.string().nullable(),
    specifications: z.string().nullable(),
    manufacturingDate: z.string().nullable(),
    expiryDate: z.string().nullable(),
    shelfLifeInfo: z.string().nullable(),
    uncertaintyNotes: z.string().nullable(),
  }),
});

const analysisRecordSchema = z.object({
  overview: z.string().nullable(),
  packagingInfo: z.string().nullable(),
  ingredients: z.string().nullable(),
  allergens: z.string().nullable(),
  warnings: z.string().nullable(),
  usageInstructions: z.string().nullable(),
  storageInstructions: z.string().nullable(),
  nutritionalInfo: z.string().nullable(),
  materials: z.string().nullable(),
  specifications: z.string().nullable(),
  manufacturingDate: z.string().nullable(),
  expiryDate: z.string().nullable(),
  shelfLifeInfo: z.string().nullable(),
  uncertaintyNotes: z.string().nullable(),
});

export const categoryApiRecordSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
});

export const productApiRecordSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  brand: z.string().nullable(),
  manufacturer: z.string().nullable(),
  purpose: z.string().nullable(),
  barcode: z.string().nullable(),
  description: z.string().nullable(),
  isSaved: z.boolean(),
  categoryId: uuidSchema.nullable(),
  category: categoryApiRecordSchema.nullable(),
});

export const scanApiRecordSchema = z.object({
  id: uuidSchema,
  productId: uuidSchema,
  imageUrls: z.array(z.string()),
  extractedText: z.string().nullable(),
  scannedAt: z.string(),
  analysis: analysisRecordSchema.nullable(),
  product: z.object({
    id: uuidSchema,
    name: z.string(),
    brand: z.string().nullable(),
  }),
});

export const barcodeLookupResponseSchema = z.object({
  found: z.boolean(),
  code: z.string(),
  message: z.string().optional(),
  result: analysisResponseSchema.optional(),
});