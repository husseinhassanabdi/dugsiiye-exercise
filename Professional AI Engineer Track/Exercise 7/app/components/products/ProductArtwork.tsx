import { Box, CupSoda, Droplets, Package } from "lucide-react";
import Image from "next/image";
import type { ProductRecord } from "@/app/lib/products";

const icons = {
  bottle: Package,
  jar: Droplets,
  box: Box,
  tube: CupSoda,
};

export default function ProductArtwork({
  product,
  compact = false,
}: {
  product: Pick<ProductRecord, "icon" | "color"> & Partial<Pick<ProductRecord, "imageUrl">>;
  compact?: boolean;
}) {
  const Icon = icons[product.icon];
  const imageUrl = product.imageUrl?.includes("res.cloudinary.com/")
    ? product.imageUrl.replace("/upload/", "/upload/c_fill,w_560,h_420,f_auto,q_auto/")
    : product.imageUrl;
  return (
    <span className={`product-art ${product.color}${compact ? " compact" : ""}`} aria-hidden="true">
      {imageUrl ? (
        <Image
          alt=""
          className="product-art-image"
          fill
          sizes={compact ? "40px" : "(max-width: 700px) 100vw, 25vw"}
          src={imageUrl}
          unoptimized
        />
      ) : (
        <Icon size={compact ? 24 : 30} strokeWidth={1.55} />
      )}
    </span>
  );
}
