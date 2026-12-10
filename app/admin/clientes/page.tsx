import { findClients } from "@/server/crm/actions";
import { ClientsView } from "@/components/admin/clients-view";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const clients = await findClients();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
        <p className="text-sm text-gray-500">
          Cadastro centralizado de clientes com detecção de duplicidades.
        </p>
      </div>
      <ClientsView initialClients={clients} />
    </div>
  );
}
