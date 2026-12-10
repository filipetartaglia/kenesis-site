import { findNegotiations } from "@/server/crm/actions";
import { NegotiationsView } from "@/components/admin/negotiations-view";

export const dynamic = "force-dynamic";

export default async function NegociacoesPage() {
  const negotiations = await findNegotiations();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Negociações</h1>
        <p className="text-sm text-gray-500">
          Acompanhamento de propostas, contrapropostas, análise documental e fechamentos.
        </p>
      </div>
      <NegotiationsView initialNegotiations={negotiations} />
    </div>
  );
}
