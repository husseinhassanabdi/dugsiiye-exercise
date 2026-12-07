import Navbar from "@/app/components/layout/Navbar";
import ChatWorkspace from "@/app/components/chat/ChatWorkspace";

export default async function CategoryChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ categoryId: string }>;
  searchParams: Promise<{ scanId?: string }>;
}) {
  const [{ categoryId }, { scanId }] = await Promise.all([params, searchParams]);
  return (
    <div className="app-shell">
      <Navbar />
      <ChatWorkspace entityId={categoryId} initialScanId={scanId} kind="category" />
    </div>
  );
}
