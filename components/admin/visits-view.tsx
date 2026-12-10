"use client";

import { useState, useTransition } from "react";
import { createVisit, updateVisitStatus } from "@/server/crm/actions";
import { VISIT_STATUSES } from "@/server/crm/constants";
import { Calendar, Plus } from "lucide-react";

type VisitRow = {
  id: string;
  scheduledAt: Date;
  status: string;
  confirmed: boolean;
  addressNote: string | null;
  notes: string | null;
  outcome: string | null;
  leadName: string | null;
  clientName: string | null;
  propertyTitle: string | null;
  brokerName: string | null;
};

export function VisitsView({ initialVisits }: { initialVisits: VisitRow[] }) {
  const [showForm, setShowForm] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [addressNote, setAddressNote] = useState("");
  const [notes, setNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [isPending, startTransition] = useTransition();

  const filtered = initialVisits.filter(
    (v) => statusFilter === "todos" || v.status === statusFilter
  );

  const handleCreate = () => {
    if (!scheduledAt) return;
    startTransition(async () => {
      await createVisit({ scheduledAt, addressNote, notes });
      setShowForm(false);
      setScheduledAt("");
      setAddressNote("");
      setNotes("");
    });
  };

  const handleStatusChange = (id: string, status: any) => {
    startTransition(async () => {
      await updateVisitStatus(id, status);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("todos")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              statusFilter === "todos"
                ? "bg-kenesis-green text-white"
                : "bg-white border border-gray-300 text-gray-700"
            }`}
          >
            Todas ({initialVisits.length})
          </button>
          {VISIT_STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                statusFilter === s.id
                  ? "bg-kenesis-green text-white"
                  : "bg-white border border-gray-300 text-gray-700"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark"
        >
          <Plus size={16} />
          Agendar Visita
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Nova Visita</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Data e horário *
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Endereço / Ponto de encontro
              </label>
              <input
                type="text"
                placeholder="Ex: Portaria do edifício..."
                value={addressNote}
                onChange={(e) => setAddressNote(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Observações
              </label>
              <input
                type="text"
                placeholder="Detalhes da visita"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
              disabled={isPending || !scheduledAt}
              onClick={handleCreate}
              className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark disabled:opacity-50"
            >
              {isPending ? "Salvando..." : "Confirmar Agendamento"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Data / Hora</th>
              <th className="px-4 py-3">Cliente / Lead</th>
              <th className="px-4 py-3">Imóvel</th>
              <th className="px-4 py-3">Corretor</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Nenhuma visita registrada.
                </td>
              </tr>
            ) : (
              filtered.map((v) => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-gray-400" />
                      {new Date(v.scheduledAt).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {v.clientName || v.leadName || "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {v.propertyTitle || v.addressNote || "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{v.brokerName || "—"}</td>
                  <td className="px-4 py-3">
                    <select
                      value={v.status}
                      onChange={(e) => handleStatusChange(v.id, e.target.value)}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      {VISIT_STATUSES.map((s) => (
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
