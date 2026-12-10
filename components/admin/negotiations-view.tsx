"use client";

import { useState, useTransition } from "react";
import { createNegotiation, updateNegotiationStatus } from "@/server/crm/actions";
import { NEGOTIATION_STATUSES } from "@/server/crm/constants";
import { Handshake, Plus } from "lucide-react";

type NegotiationRow = {
  id: string;
  status: string;
  listedPriceCents: number | null;
  proposedPriceCents: number | null;
  negotiatedPriceCents: number | null;
  commissionPercent: string | null;
  conditions: string | null;
  leadName: string | null;
  clientName: string | null;
  propertyTitle: string | null;
  brokerName: string | null;
  createdAt: Date;
};

function formatCurrency(cents: number | null) {
  if (cents == null) return "—";
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function NegotiationsView({
  initialNegotiations,
}: {
  initialNegotiations: NegotiationRow[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [proposedValue, setProposedValue] = useState("");
  const [commissionPercent, setCommissionPercent] = useState("6.00");
  const [conditions, setConditions] = useState("");
  const [notes, setNotes] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    const proposedPriceCents = proposedValue
      ? Math.round(parseFloat(proposedValue.replace(",", ".")) * 100)
      : null;

    startTransition(async () => {
      await createNegotiation({
        proposedPriceCents,
        commissionPercent,
        conditions,
        notes,
      });
      setShowForm(false);
      setProposedValue("");
      setConditions("");
      setNotes("");
    });
  };

  const handleStatusChange = (id: string, status: any) => {
    startTransition(async () => {
      await updateNegotiationStatus(id, status);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark"
        >
          <Plus size={16} />
          Nova Negociação
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">
            Registrar Negociação / Proposta
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Valor proposto (R$)
              </label>
              <input
                type="text"
                placeholder="Ex: 850000"
                value={proposedValue}
                onChange={(e) => setProposedValue(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Comissão acordada (%)
              </label>
              <input
                type="text"
                placeholder="6.00"
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Condições de pagamento
              </label>
              <input
                type="text"
                placeholder="Ex: Sinal + financiamento bancário"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleCreate}
              className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark disabled:opacity-50"
            >
              {isPending ? "Salvando..." : "Criar Negociação"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Cliente / Lead</th>
              <th className="px-4 py-3">Imóvel</th>
              <th className="px-4 py-3">Proposta</th>
              <th className="px-4 py-3">Comissão</th>
              <th className="px-4 py-3">Corretor</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {initialNegotiations.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Nenhuma negociação registrada.
                </td>
              </tr>
            ) : (
              initialNegotiations.map((n) => (
                <tr key={n.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    <div className="flex items-center gap-2">
                      <Handshake size={14} className="text-gray-400" />
                      {n.clientName || n.leadName || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{n.propertyTitle || "—"}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {formatCurrency(n.proposedPriceCents)}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {n.commissionPercent ? `${n.commissionPercent}%` : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{n.brokerName || "—"}</td>
                  <td className="px-4 py-3">
                    <select
                      value={n.status}
                      onChange={(e) => handleStatusChange(n.id, e.target.value)}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      {NEGOTIATION_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
