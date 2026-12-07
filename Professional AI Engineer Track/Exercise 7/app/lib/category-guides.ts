export type CategoryGuide = {
  id: string;
  name: string;
  description: string;
};

export const DEFAULT_CATEGORY_GUIDES: CategoryGuide[] = [
  {
    id: "food-beverages",
    name: "Food & Beverages",
    description: "Food and drinks, ingredients, nutrition, allergens, storage, and food safety.",
  },
  {
    id: "skincare-beauty",
    name: "Skincare & Beauty",
    description: "Skin, hair, and beauty products, ingredients, use, warnings, and care.",
  },
  {
    id: "electronics",
    name: "Electronics",
    description: "Electronic devices, components, specifications, power, compatibility, and safe use.",
  },
  {
    id: "household-products",
    name: "Household Products",
    description: "Cleaning and household products, materials, directions, storage, and safety.",
  },
  {
    id: "health-personal-care",
    name: "Health & Personal Care",
    description: "Personal hygiene and care products, ingredients, directions, and precautions.",
  },
  {
    id: "clothing-accessories",
    name: "Clothing & Accessories",
    description: "Clothing and accessories, materials, fit, construction, and care instructions.",
  },
  {
    id: "other-products",
    name: "Other Products",
    description: "General product identification, materials, purpose, instructions, and safety.",
  },
];

export function getDefaultCategoryGuide(name: string) {
  return DEFAULT_CATEGORY_GUIDES.find(
    (category) => category.name.toLowerCase() === name.trim().toLowerCase(),
  );
}
