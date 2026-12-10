import { findCaptures } from "@/server/portfolio/actions";
import { CapturesView } from "@/components/admin/portfolio-views";

export const dynamic = "force-dynamic";

export default async function CaptacoesPage() {
  const captures = await findCaptures();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Captações</h1>
        <p className="text-sm text-gray-500">Fluxo de captação de imóveis da oportunidade até a disponibilidade no portfólio.</p>
      </div>
      <CapturesView initialCaptures={captures} />
    </div>
  );
}
