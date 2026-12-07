import Navbar from "@/app/components/layout/Navbar";
import ProductCollection from "@/app/components/products/ProductCollection";

export default function SavedPage() {
  return (
    <div className="app-shell">
      <Navbar />
      <ProductCollection savedOnly />
    </div>
  );
}
