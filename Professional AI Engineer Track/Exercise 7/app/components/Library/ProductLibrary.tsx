"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen, Layers3, Plus } from "lucide-react";
import { useProductLibrary } from "@/app/lib/product-store";
import { categoryApiRecordSchema } from "@/app/lib/validations";

export default function ProductLibrary() {
  const { data, setData, storageError } = useProductLibrary();
  const [creating, setCreating] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) {
      setFormError("Enter a category name.");
      return;
    }
    if (data.categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      setFormError("A category with this name already exists.");
      return;
    }
    const slugBase =
      name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") ||
      "custom-category";
    setIsCreating(true);
    setFormError(null);
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
          description: categoryDescription.trim() || null,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          body &&
          typeof body === "object" &&
          "error" in body &&
          body.error &&
          typeof body.error === "object" &&
          "message" in body.error &&
          typeof body.error.message === "string"
            ? body.error.message
            : "Could not create the category.";
        throw new Error(message);
      }
      const dataValue = body && typeof body === "object" && "data" in body ? body.data : null;
      const parsed = categoryApiRecordSchema.safeParse(dataValue);
      if (!parsed.success) throw new Error("The category service returned invalid data.");
      const savedCategory = parsed.data;
      setData((current) => ({
        ...current,
        categories: [
          ...current.categories,
          {
            id: savedCategory.slug,
            name: savedCategory.name,
            custom: true,
            databaseId: savedCategory.id,
            slug: savedCategory.slug,
            description: savedCategory.description,
          },
        ],
      }));
      setCategoryName("");
      setCategoryDescription("");
      setCreating(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not create the category.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <aside className="library-panel" aria-label="Product Library categories">
      <div className="library-heading">
        <div>
          <p className="eyebrow">YOUR COLLECTION</p>
          <h2>Product Library</h2>
        </div>
        <span className="library-count">{data.products.length}</span>
      </div>
      <p className="library-intro">Browse products and conversations by category.</p>
      <div className="library-list category-list">
        {data.categories.map((category, index) => {
          const count = data.products.filter((product) => product.categoryId === category.id).length;
          return (
            <Link
              className="library-item category-item"
              href={`/categories/${encodeURIComponent(category.id)}`}
              key={category.id}
              title={category.description ?? category.name}
            >
              <span className="category-art">
                {index < 6 ? <Layers3 size={18} /> : <FolderOpen size={18} />}
              </span>
              <span className="library-item-copy">
                <span className="library-item-name">{category.name}</span>
                <span className="library-item-date">{count} {count === 1 ? "product" : "products"}</span>
              </span>
              <ArrowRight className="category-arrow" size={15} />
            </Link>
          );
        })}
      </div>
      {creating ? (
        <form className="category-create-form" onSubmit={addCategory}>
          <label className="field-label" htmlFor="new-category">New category</label>
          <input
            autoFocus
            id="new-category"
            maxLength={48}
            onChange={(event) => {
              setCategoryName(event.target.value);
              setFormError(null);
            }}
            placeholder="Category name"
            value={categoryName}
          />
          <label className="field-label" htmlFor="new-category-description">
            What belongs in this category?
          </label>
          <textarea
            id="new-category-description"
            maxLength={1000}
            onChange={(event) => {
              setCategoryDescription(event.target.value);
              setFormError(null);
            }}
            placeholder="Describe the products and questions this category should cover"
            rows={3}
            value={categoryDescription}
          />
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="category-form-actions">
            <button
              className="button button-outline"
              disabled={isCreating}
              onClick={() => setCreating(false)}
              type="button"
            >
              Cancel
            </button>
            <button className="button button-primary" disabled={isCreating} type="submit">
              {isCreating ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      ) : (
        <button className="create-category-button" onClick={() => setCreating(true)} type="button">
          <Plus size={16} /> Create category
        </button>
      )}
      <div className="library-note">
        <span className="note-dot" />
        <span>Categories and descriptions are saved to your library.</span>
      </div>
      {storageError && <p className="storage-error" role="alert">{storageError}</p>}
      <Link className="library-link" href="/history">
        View scan history <ArrowRight size={15} />
      </Link>
      <Link className="library-link library-saved-link" href="/saved">
        View saved products <ArrowRight size={15} />
      </Link>
    </aside>
  );
}
