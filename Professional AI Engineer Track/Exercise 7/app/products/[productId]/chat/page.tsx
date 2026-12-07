import Navbar from "@/app/components/layout/Navbar";
import ChatWorkspace from "@/app/components/chat/ChatWorkspace";

export default async function ProductChatPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return (
    <div className="app-shell">
      <Navbar />
      <ChatWorkspace entityId={productId} kind="product" />
    </div>
  );
}
