import { findDevelopments } from "@/server/portfolio/actions";
import { DevelopmentsView } from "@/components/admin/portfolio-views";

export const dynamic = "force-dynamic";

export default async function EmpreendimentosPage() {
  const developments = await findDevelopments();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Empreendimentos</h1>
        <p className="text-sm text-gray-500">Gestão de lançamentos, incorporadoras e unidades relacionadas.</p>
      </div>
      <DevelopmentsView initialDevelopments={developments} />
    </div>
  );
}
