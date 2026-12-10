"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { PIPELINE_STAGES } from "@/server/crm/constants";
import { FunnelLead, updateLeadPipelineStage } from "@/server/crm/actions";
import { AlertCircle, Calendar, ExternalLink, Phone, Search, User } from "lucide-react";

type Props = {
  initialLeads: FunnelLead[];
};

export function FunnelBoard({ initialLeads }: Props) {
  const [leads, setLeads] = useState<FunnelLead[]>(initialLeads);
  const [search, setSearch] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [lossModal, setLossModal] = useState<{ leadId: string; stage: string } | null>(null);
  const [lossReason, setLossReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const now = new Date();

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      !search.trim() ||
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      (lead.propertyTitle && lead.propertyTitle.toLowerCase().includes(search.toLowerCase())) ||
      (lead.phone && lead.phone.includes(search));

    const isOverdue = lead.nextActionAt ? new Date(lead.nextActionAt) < now : false;
    if (onlyOverdue && !isOverdue) return false;

    return matchesSearch;
  });

  const handleDrop = (targetStage: string) => {
    if (!draggedLeadId) return;
    const lead = leads.find((l) => l.id === draggedLeadId);
    if (!lead || lead.pipelineStage === targetStage) {
      setDraggedLeadId(null);
      return;
    }

    if (targetStage === "perdido") {
      setLossModal({ leadId: draggedLeadId, stage: targetStage });
      setDraggedLeadId(null);
      return;
    }

    moveLead(draggedLeadId, targetStage);
    setDraggedLeadId(null);
  };

  const moveLead = (leadId: string, targetStage: string, reason?: string) => {
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? { ...l, pipelineStage: targetStage, lossReason: reason ?? l.lossReason }
          : l
      )
    );

    startTransition(async () => {
      const res = await updateLeadPipelineStage(leadId, targetStage, reason);
      if (res.error) {
        setLeads(initialLeads);
        alert(res.error);
      }
    });
  };

  const confirmLoss = () => {
    if (!lossModal) return;
    moveLead(lossModal.leadId, lossModal.stage, lossReason);
    setLossModal(null);
    setLossReason("");
  };

  return (
    <div className="space-y-4">
      {/* Barra de filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por nome, telefone ou imóvel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-kenesis-green focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={onlyOverdue}
              onChange={(e) => setOnlyOverdue(e.target.checked)}
              className="rounded border-gray-300 text-kenesis-green focus:ring-kenesis-green"
            />
            Apenas retornos vencidos
          </label>
          <span className="text-xs text-gray-500">
            {filteredLeads.length} oportunidade(s)
            {isPending ? " · Salvando..." : ""}
          </span>
        </div>
      </div>

      {/* Colunas Kanban */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const stageLeads = filteredLeads.filter(
            (l) => (l.pipelineStage || "novo_lead") === stage.id
          );

          return (
            <div
              key={stage.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(stage.id)}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-gray-200 bg-gray-100/70"
            >
              <div className={`flex items-center justify-between rounded-t-xl border-b px-3 py-2.5 ${stage.color}`}>
                <span className="text-xs font-semibold uppercase tracking-wide">
                  {stage.label}
                </span>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold">
                  {stageLeads.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5 p-2.5 min-h-[220px]">
                {stageLeads.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-gray-300 p-4 text-center text-xs text-gray-400">
                    Arraste um lead para cá
                  </div>
                ) : (
                  stageLeads.map((lead) => {
                    const isOverdue = lead.nextActionAt
                      ? new Date(lead.nextActionAt) < now
                      : false;

                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={() => setDraggedLeadId(lead.id)}
                        className="cursor-grab rounded-lg border border-gray-200 bg-white p-3 shadow-sm transition hover:border-kenesis-green/50 hover:shadow active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/admin/leads/${lead.id}`}
                            className="font-medium text-sm text-gray-900 hover:text-kenesis-green line-clamp-1"
                          >
                            {lead.name}
                          </Link>
                          <Link
                            href={`/admin/leads/${lead.id}`}
                            className="text-gray-400 hover:text-kenesis-green shrink-0"
                            title="Abrir detalhes"
                          >
                            <ExternalLink size={14} />
                          </Link>
                        </div>

                        {lead.propertyTitle && (
                          <p className="mt-1 text-xs text-gray-600 line-clamp-1">
                            {lead.propertyTitle}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                          {(lead.whatsapp || lead.phone) && (
                            <span className="flex items-center gap-1">
                              <Phone size={11} />
                              {lead.whatsapp || lead.phone}
                            </span>
                          )}
                          {lead.handlerName && (
                            <span className="flex items-center gap-1">
                              <User size={11} />
                              {lead.handlerName.split(" ")[0]}
                            </span>
                          )}
                        </div>

                        {lead.nextActionAt && (
                          <div
                            className={`mt-2 flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              isOverdue
                                ? "bg-red-50 text-red-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {isOverdue ? <AlertCircle size={11} /> : <Calendar size={11} />}
                            Retorno: {new Date(lead.nextActionAt).toLocaleDateString("pt-BR")}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal de motivo de perda */}
      {lossModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              Registrar motivo da perda
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Informe por que este lead foi marcado como perdido.
            </p>
            <textarea
              rows={3}
              value={lossReason}
              onChange={(e) => setLossReason(e.target.value)}
              placeholder="Ex: Sem orçamento, comprou com outra imobiliária, desistiu..."
              className="mt-3 w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-kenesis-green focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLossModal(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmLoss}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Confirmar perda
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
