import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminCard } from "@/components/admin/admin-card";
import { ImportSyncButton } from "@/components/admin/import-sync-button";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireAuth } from "@/server/auth";
import { getImportOverview, listDraftsAction } from "@/server/import/actions";
import {
  FolderSync,
  Files,
  FileCheck2,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  ArrowRight,
  HardDrive,
  Clock,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Kenesis Import | Painel Administrativo",
};

export default async function ImportOverviewPage({
  searchParams,
}: {
  searchParams: { connected?: string; error?: string };
}) {
  const user = await requireAuth();
  if (!user.isMaster && !user.permissions.includes("import.read") && user.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const overview = await getImportOverview();
  const recentDrafts = await listDraftsAction();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kenesis Import"
        description="Integração inteligente com Google Drive, extração de materiais e preparação de imóveis."
        action={<ImportSyncButton isConnected={overview.connection.connected} />}
      />

      {/* Alertas de URL (retorno de autenticação OAuth) */}
      {searchParams.connected && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800">
          <CheckCircle size={18} className="text-green-600" />
          <span>Conta do Google Drive conectada com sucesso via OAuth 2.0!</span>
        </div>
      )}

      {searchParams.error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          <AlertCircle size={18} className="text-red-600" />
          <span>Erro na conexão com o Google Drive: {searchParams.error}</span>
        </div>
      )}

      {/* Card de Conexão com o Google Drive */}
      <AdminCard className="p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <div
              className={`rounded-xl p-3 ${
                overview.connection.connected
                  ? "bg-green-100 text-green-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              <HardDrive size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-gray-900">Google Drive Kenesis</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    overview.connection.connected
                      ? "bg-green-100 text-green-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {overview.connection.connected ? "Conectado" : "Desconectado"}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                {overview.connection.connected
                  ? `Conta conectada: ${overview.connection.email}`
                  : "Nenhuma conta autenticada. Conecte com sua conta Google para ler os materiais."}
              </p>
              <p className="mt-0.5 text-xs text-gray-400">
                Pasta Autorizada:{" "}
                <a
                  href={`https://drive.google.com/drive/folders/${overview.connection.rootFolderId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-kenesis-green hover:underline"
                >
                  {overview.connection.rootFolderId} <ExternalLink size={10} />
                </a>
              </p>
            </div>
          </div>

          <div>
            {!overview.connection.connected ? (
              <a
                href="/api/auth/google/login"
                className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-kenesis-greenDark"
              >
                <FolderSync size={16} />
                Conectar Google Drive
              </a>
            ) : (
              <div className="flex items-center gap-3">
                <a
                  href="/api/auth/google/login"
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Reconectar Conta
                </a>
              </div>
            )}
          </div>
        </div>
      </AdminCard>

      {/* Grid de Métricas */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-xs font-medium uppercase tracking-wider">Total Arquivos</span>
            <Files size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{overview.metrics.totalFiles}</p>
          <span className="mt-1 text-[11px] text-gray-400">
            {overview.metrics.newFiles} novos / não processados
          </span>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-xs font-medium uppercase tracking-wider">Processados</span>
            <FileCheck2 size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {overview.metrics.processedFiles}
          </p>
          <span className="mt-1 text-[11px] text-green-600 font-medium">Extração realizada</span>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-xs font-medium uppercase tracking-wider">Aguardando Revisão</span>
            <Clock size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-600">
            {overview.metrics.draftsPendingReview}
          </p>
          <Link
            href="/admin/import/rascunhos?status=aguardando_revisao"
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
          >
            Ver rascunhos prontos <ArrowRight size={10} />
          </Link>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-xs font-medium uppercase tracking-wider">Com Pendências</span>
            <AlertCircle size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {overview.metrics.draftsWithIssues}
          </p>
          <Link
            href="/admin/import/rascunhos?status=com_pendencias"
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 hover:underline"
          >
            Com dados ausentes <ArrowRight size={10} />
          </Link>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-xs font-medium uppercase tracking-wider">Importados</span>
            <CheckCircle size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-green-700">
            {overview.metrics.draftsImported}
          </p>
          <span className="mt-1 text-[11px] text-gray-400">Cadastrados no catálogo oficial</span>
        </div>
      </div>

      {/* Ações e Navegação Rápida */}
      <div className="grid gap-6 md:grid-cols-2">
        <Link
          href="/admin/import/rascunhos"
          className="group flex items-center justify-between rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:border-kenesis-green hover:shadow-md"
        >
          <div>
            <h4 className="text-base font-semibold text-gray-900 group-hover:text-kenesis-green">
              Rascunhos de Imóveis &rarr;
            </h4>
            <p className="mt-1 text-xs text-gray-500">
              Revise informações extraídas, selecione fotos de capa e aprove para inclusão no
              catálogo oficial.
            </p>
          </div>
          <span className="rounded-lg bg-gray-50 p-3 text-gray-600 group-hover:bg-kenesis-green/10 group-hover:text-kenesis-green">
            <FileText size={24} />
          </span>
        </Link>

        <Link
          href="/admin/import/arquivos"
          className="group flex items-center justify-between rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:border-kenesis-green hover:shadow-md"
        >
          <div>
            <h4 className="text-base font-semibold text-gray-900 group-hover:text-kenesis-green">
              Explorador de Arquivos do Drive &rarr;
            </h4>
            <p className="mt-1 text-xs text-gray-500">
              Visualize a árvore de arquivos, PDFs, planilhas e imagens encontradas na pasta da
              Kenesis.
            </p>
          </div>
          <span className="rounded-lg bg-gray-50 p-3 text-gray-600 group-hover:bg-kenesis-green/10 group-hover:text-kenesis-green">
            <Files size={24} />
          </span>
        </Link>
      </div>

      {/* Rascunhos Recentes */}
      <AdminCard className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">Rascunhos Recentes para Revisão</h3>
          <Link
            href="/admin/import/rascunhos"
            className="text-xs font-semibold text-kenesis-green hover:underline"
          >
            Ver todos ({recentDrafts.length}) &rarr;
          </Link>
        </div>

        {recentDrafts.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-500">
            Nenhum rascunho encontrado. Conecte sua conta do Google Drive e clique em{" "}
            <strong>Sincronizar Pasta do Drive</strong> acima.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-100 bg-gray-50/50 text-gray-600">
                <tr>
                  <th className="p-3 font-semibold">Imóvel / Pasta</th>
                  <th className="p-3 font-semibold">Tipo</th>
                  <th className="p-3 font-semibold">Bairro</th>
                  <th className="p-3 font-semibold">Preço Estimado</th>
                  <th className="p-3 font-semibold">Imagens</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 text-right font-semibold">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentDrafts.slice(0, 5).map((draft) => (
                  <tr key={draft.id} className="hover:bg-gray-50/80">
                    <td className="p-3 font-medium text-gray-900">
                      <div>{draft.title}</div>
                      <div className="font-mono text-[10px] text-gray-400">{draft.suggestedSlug}</div>
                    </td>
                    <td className="p-3 capitalize text-gray-600">{draft.propertyType}</td>
                    <td className="p-3 text-gray-600">{draft.neighborhood || "—"}</td>
                    <td className="p-3 text-gray-900 font-medium">
                      {draft.priceLabel ||
                        (draft.priceCents
                          ? (draft.priceCents / 100).toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })
                          : "Consulte")}
                    </td>
                    <td className="p-3 text-gray-600">{draft.imagesCount} fotos</td>
                    <td className="p-3">
                      <StatusBadge status={draft.status} />
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/import/rascunhos/${draft.id}`}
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
