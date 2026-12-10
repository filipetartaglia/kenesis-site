export type PipelineStage = {
  id: string;
  label: string;
  color: string;
  requiresNextAction?: boolean;
};

export const PIPELINE_STAGES: PipelineStage[] = [
  { id: "novo_lead", label: "Novo lead", color: "bg-slate-100 text-slate-800 border-slate-300" },
  { id: "aguardando_atendimento", label: "Aguardando atendimento", color: "bg-amber-50 text-amber-800 border-amber-300" },
  { id: "primeiro_contato", label: "Primeiro contato realizado", color: "bg-sky-50 text-sky-800 border-sky-300", requiresNextAction: true },
  { id: "em_qualificacao", label: "Em qualificação", color: "bg-blue-50 text-blue-800 border-blue-300", requiresNextAction: true },
  { id: "qualificado", label: "Qualificado", color: "bg-indigo-50 text-indigo-800 border-indigo-300", requiresNextAction: true },
  { id: "imovel_apresentado", label: "Imóvel apresentado", color: "bg-violet-50 text-violet-800 border-violet-300", requiresNextAction: true },
  { id: "visita_agendada", label: "Visita agendada", color: "bg-purple-50 text-purple-800 border-purple-300" },
  { id: "visita_realizada", label: "Visita realizada", color: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-300", requiresNextAction: true },
  { id: "proposta_enviada", label: "Proposta enviada", color: "bg-orange-50 text-orange-800 border-orange-300", requiresNextAction: true },
  { id: "em_negociacao", label: "Em negociação", color: "bg-yellow-50 text-yellow-800 border-yellow-300", requiresNextAction: true },
  { id: "fechado", label: "Fechado", color: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  { id: "perdido", label: "Perdido", color: "bg-red-50 text-red-800 border-red-300" },
  { id: "nutricao", label: "Nutrição e acompanhamento", color: "bg-teal-50 text-teal-800 border-teal-300" },
];

export const INTERACTION_TYPES = [
  { id: "ligacao", label: "Ligação" },
  { id: "mensagem", label: "Mensagem / WhatsApp" },
  { id: "reuniao", label: "Reunião" },
  { id: "visita", label: "Visita" },
  { id: "proposta", label: "Proposta" },
  { id: "anotacao", label: "Anotação" },
  { id: "tarefa", label: "Tarefa concluída" },
] as const;

export const VISIT_STATUSES = [
  { id: "solicitada", label: "Solicitada", color: "bg-slate-100 text-slate-700" },
  { id: "agendada", label: "Agendada", color: "bg-blue-100 text-blue-700" },
  { id: "confirmada", label: "Confirmada", color: "bg-indigo-100 text-indigo-700" },
  { id: "realizada", label: "Realizada", color: "bg-emerald-100 text-emerald-700" },
  { id: "cancelada", label: "Cancelada", color: "bg-red-100 text-red-700" },
  { id: "nao_compareceu", label: "Não compareceu", color: "bg-amber-100 text-amber-700" },
] as const;

export const NEGOTIATION_STATUSES = [
  { id: "em_andamento", label: "Em andamento", color: "bg-blue-100 text-blue-700" },
  { id: "proposta_enviada", label: "Proposta enviada", color: "bg-orange-100 text-orange-700" },
  { id: "contraproposta", label: "Contraproposta", color: "bg-amber-100 text-amber-700" },
  { id: "analise_documental", label: "Em análise documental", color: "bg-purple-100 text-purple-700" },
  { id: "aguardando_financiamento", label: "Aguardando financiamento", color: "bg-indigo-100 text-indigo-700" },
  { id: "fechada", label: "Fechada", color: "bg-emerald-100 text-emerald-700" },
  { id: "cancelada", label: "Cancelada", color: "bg-slate-100 text-slate-700" },
  { id: "perdida", label: "Perdida", color: "bg-red-100 text-red-700" },
] as const;

export const ACTIVITY_TYPES = [
  { id: "retorno_lead", label: "Retorno de lead" },
  { id: "ligacao", label: "Ligação" },
  { id: "reuniao", label: "Reunião" },
  { id: "visita", label: "Visita" },
  { id: "captacao", label: "Captação" },
  { id: "envio_proposta", label: "Envio de proposta" },
  { id: "cobranca", label: "Cobrança" },
  { id: "renovacao_contrato", label: "Renovação de contrato" },
  { id: "pendencia_documental", label: "Pendência documental" },
  { id: "administrativa", label: "Atividade administrativa" },
] as const;
