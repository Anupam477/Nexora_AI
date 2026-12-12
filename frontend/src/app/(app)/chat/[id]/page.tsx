"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";

import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { LoadingState } from "@/components/ui/state-views";

function ChatThreadInner() {
  const params = useParams<{ id: string }>();
  return <ChatWorkspace initialConversationId={params.id} />;
}

export default function ChatDetailPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading conversation..." rows={4} />}>
      <ChatThreadInner />
    </Suspense>
  );
}
