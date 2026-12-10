import { findPartners } from "@/server/portfolio/actions";
import { PartnersView } from "@/components/admin/portfolio-views";

export const dynamic = "force-dynamic";

export default async function ParceirosPage() {
  const partners = await findPartners();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Parceiros</h1>
        <p className="text-sm text-gray-500">Corretores externos, imobiliárias parceiras, indicadores e incorporadoras.</p>
      </div>
      <PartnersView initialPartners={partners} />
    </div>
  );
}
