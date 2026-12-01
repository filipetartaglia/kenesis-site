import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminCard } from "@/components/admin/admin-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireAuth } from "@/server/auth";
import { listDraftsAction } from "@/server/import/actions";
import {
  ArrowLeft,
  Search,
  AlertTriangle,
  AlertCircle,
  ImageIcon,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Rascunhos de Imóveis | Kenesis Import",
};

export default async function ImportDraftsListPage({
  searchParams,
}: {
  searchParams: { status?: string; search?: string };
}) {
  const user = await requireAuth();
  if (!user.isMaster && !user.permissions.includes("import.read") && user.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const drafts = await listDraftsAction({
    status: searchParams.status,
    search: searchParams.search,
  });

  const STATUS_TABS = [
    { label: "Todos", value: "" },
    { label: "Aguardando Revisão", value: "aguardando_revisao" },
    { label: "Com Pendências", value: "com_pendencias" },
    { label: "Importados", value: "importado" },
    { label: "Rejeitados", value: "rejeitado" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/import"
          className="rounded-lg border border-gray-200 bg-white p-2 text-gray-600 shadow-sm hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
        </Link>
        <AdminPageHeader
          title="Rascunhos de Imóveis"
          description="Imóveis preparados a partir dos materiais do Drive. Nenhum imóvel é publicado automaticamente."
        />
      </div>

      {/* Tabs de Status */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        {STATUS_TABS.map((tab) => {
          const isActive = (searchParams.status || "") === tab.value;
          return (
            <Link
              key={tab.value}
              href={`/admin/import/rascunhos${tab.value ? `?status=${tab.value}` : ""}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-kenesis-green text-white shadow-sm"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Barra de Busca */}
      <AdminCard className="p-4">
        <form method="GET" className="flex items-center gap-3">
          <input type="hidden" name="status" value={searchParams.status || ""} />
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              name="search"
              defaultValue={searchParams.search || ""}
              placeholder="Buscar por título ou slug do imóvel..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-xs outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-kenesis-green px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-kenesis-greenDark"
          >
            Buscar
          </button>
        </form>
      </AdminCard>

      {/* Lista de Rascunhos */}
      <AdminCard className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            Rascunhos Disponíveis ({drafts.length})
          </h3>
        </div>

        {drafts.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-500">
            Nenhum rascunho encontrado com os filtros atuais.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-100 bg-gray-50/50 text-gray-600">
                <tr>
                  <th className="p-3 font-semibold">Imóvel</th>
                  <th className="p-3 font-semibold">Tipo</th>
                  <th className="p-3 font-semibold">Bairro</th>
                  <th className="p-3 font-semibold">Preço</th>
                  <th className="p-3 font-semibold">Fotos</th>
                  <th className="p-3 font-semibold">Status / Alertas</th>
                  <th className="p-3 text-right font-semibold">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {drafts.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50/80">
                    <td className="p-3 font-medium text-gray-900">
                      <div>{d.title}</div>
                      <div className="font-mono text-[10px] text-gray-400">{d.suggestedSlug}</div>
                      {d.developer && (
                        <span className="text-[10px] text-gray-500">
                          Inc: {d.developer}
                        </span>
                      )}
                    </td>
                    <td className="p-3 capitalize text-gray-600">{d.propertyType}</td>
                    <td className="p-3 text-gray-600">{d.neighborhood || "—"}</td>
                    <td className="p-3 text-gray-900 font-medium">
                      {d.priceLabel ||
                        (d.priceCents
                          ? (d.priceCents / 100).toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })
                          : "Consulte")}
                    </td>
                    <td className="p-3 text-gray-600">
                      <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 font-medium">
                        <ImageIcon size={12} /> {d.imagesCount}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={d.status} />

                        {d.hasDuplicateWarning && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800">
                            <AlertTriangle size={10} /> Possível Duplicidade
                          </span>
                        )}

                        {d.hasConflicts && (
                          <span className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.2 text-[10px] font-semibold text-red-800">
                            <AlertCircle size={10} /> Conflito de Fontes
                          </span>
                        )}

                        {d.missingFieldsCount > 0 && d.status !== "importado" && (
                          <span className="text-[10px] text-amber-600">
                            {d.missingFieldsCount} campos pendentes
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/import/rascunhos/${d.id}`}
                        className="rounded-lg bg-gray-100 px-3 py-1.5 font-semibold text-gray-800 transition-colors hover:bg-kenesis-green hover:text-white"
                      >
                        Revisar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
