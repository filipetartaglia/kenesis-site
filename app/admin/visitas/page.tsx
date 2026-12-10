import { findVisits } from "@/server/crm/actions";
import { VisitsView } from "@/components/admin/visits-view";

export const dynamic = "force-dynamic";

export default async function VisitasPage() {
  const visits = await findVisits();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Visitas</h1>
        <p className="text-sm text-gray-500">
          Controle de visitas solicitadas, agendadas, confirmadas e realizadas.
        </p>
      </div>
      <VisitsView initialVisits={visits} />
    </div>
  );
}
