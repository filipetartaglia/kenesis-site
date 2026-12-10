import { findOwners } from "@/server/portfolio/actions";
import { OwnersView } from "@/components/admin/portfolio-views";

export const dynamic = "force-dynamic";

export default async function ProprietariosPage() {
  const owners = await findOwners();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Proprietários</h1>
        <p className="text-sm text-gray-500">Cadastro centralizado de proprietários e condições comerciais.</p>
      </div>
      <OwnersView initialOwners={owners} />
    </div>
  );
}
