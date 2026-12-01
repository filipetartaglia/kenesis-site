import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ImportDraftReview } from "@/components/admin/import-draft-review";
import { requireAuth } from "@/server/auth";
import { getDraftDetailAction } from "@/server/import/actions";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const metadata = {
  title: "Revisão de Rascunho | Kenesis Import",
};

export default async function DraftDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await requireAuth();
  if (!user.isMaster && !user.permissions.includes("import.read") && user.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const detail = await getDraftDetailAction(params.id);
  if (!detail || !detail.draft) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/import/rascunhos"
          className="rounded-lg border border-gray-200 bg-white p-2 text-gray-600 shadow-sm hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
        </Link>
        <AdminPageHeader
          title={`Revisão: ${detail.draft.title}`}
          description="Verifique as informações extraídas, resolva pendências e aprove para envio ao cadastro oficial."
        />
      </div>

      <ImportDraftReview
        data={detail}
        supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
      />
    </div>
  );
}
