import { findLeadsForFunnel } from "@/server/crm/actions";
import { FunnelBoard } from "@/components/admin/funnel-board";
import Link from "next/link";
import { List } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FunilPage() {
  const leads = await findLeadsForFunnel();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Funil Comercial</h1>
          <p className="text-sm text-gray-500">
            Arraste os leads entre as etapas do atendimento e acompanhe retornos pendentes.
          </p>
        </div>
        <Link
          href="/admin/leads"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <List size={16} />
          Ver em Lista
        </Link>
      </div>

      <FunnelBoard initialLeads={leads} />
    </div>
  );
}
