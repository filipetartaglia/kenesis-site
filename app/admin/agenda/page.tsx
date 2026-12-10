import { findActivities } from "@/server/crm/actions";
import { AgendaView } from "@/components/admin/agenda-view";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const activities = await findActivities();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Agenda e Atividades</h1>
        <p className="text-sm text-gray-500">
          Gerencie retornos de leads, ligações, reuniões, visitas e pendências.
        </p>
      </div>
      <AgendaView initialActivities={activities} />
    </div>
  );
}
