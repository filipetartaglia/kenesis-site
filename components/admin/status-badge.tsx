import { cn } from "@/lib/utils";

type BadgeProps = {
  status: string;
  className?: string;
};

export function StatusBadge({ status, className }: BadgeProps) {
  const getColors = () => {
    switch (status.toLowerCase()) {
      case "ativo":
      case "publicado":
      case "novo":
      case "importado":
        return "bg-green-100 text-green-700";
      case "aprovado":
        return "bg-emerald-100 text-emerald-700";
      case "rascunho":
      case "aguardando_revisao":
      case "aguardando revisão":
        return "bg-blue-100 text-blue-700";
      case "com_pendencias":
      case "com pendências":
        return "bg-amber-100 text-amber-700";
      case "processando":
        return "bg-purple-100 text-purple-700";
      case "reservado":
        return "bg-blue-100 text-blue-700";
      case "inativo":
      case "arquivado":
      case "rejeitado":
        return "bg-red-100 text-red-700";
      case "vendido":
      case "finalizado":
        return "bg-gray-100 text-gray-700";
      case "em atendimento":
        return "bg-blue-100 text-blue-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", getColors(), className)}>
      {status}
    </span>
  );
}
