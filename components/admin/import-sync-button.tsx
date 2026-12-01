"use client";

import { useState, useTransition } from "react";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { syncDriveFolderAction } from "@/server/import/actions";
import { useRouter } from "next/navigation";

export function ImportSyncButton({ isConnected }: { isConnected: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );
  const router = useRouter();

  const handleSync = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await syncDriveFolderAction();
      if (res.success) {
        setFeedback({ type: "success", message: res.message });
        router.refresh();
      } else {
        setFeedback({ type: "error", message: res.message });
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        onClick={handleSync}
        disabled={!isConnected || isPending}
        className="flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-kenesis-greenDark disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw size={16} className={isPending ? "animate-spin" : ""} />
        {isPending ? "Sincronizando..." : "Sincronizar Pasta do Drive"}
      </button>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium shadow-sm transition-all ${
            feedback.type === "success"
              ? "border border-green-200 bg-green-50 text-green-800"
              : "border border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={14} className="text-green-600" />
          ) : (
            <AlertCircle size={14} className="text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </div>
  );
}
