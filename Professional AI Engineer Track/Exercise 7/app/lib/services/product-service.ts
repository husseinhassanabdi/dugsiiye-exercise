import { randomUUID } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";

export async function findOrCreateCategory(
  transaction: Prisma.TransactionClient,
  name: string,
  description?: string | null,
) {
  const categoryName = name.trim().slice(0, 100);
  if (!categoryName) return null;

  const existing = await transaction.category.findFirst({
    where: { name: { equals: categoryName, mode: "insensitive" } },
    select: { id: true, description: true },
  });
  const categoryDescription = description?.trim().slice(0, 1000) || null;
  if (existing) {
    if (!existing.description && categoryDescription) {
      await transaction.category.update({
        where: { id: existing.id },
        data: { description: categoryDescription },
      });
    }
    return existing.id;
  }

  const baseSlug =
    categoryName
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "category";
  const slugExists = await transaction.category.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });
  const slug = slugExists ? `${baseSlug}-${randomUUID().slice(0, 8)}` : baseSlug;
  const category = await transaction.category.create({
    data: { name: categoryName, slug, description: categoryDescription },
    select: { id: true },
  });

  return category.id;
}