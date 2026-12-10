"use client";

import { useState, useTransition } from "react";
import { completeActivity, createActivity } from "@/server/crm/actions";
import { ACTIVITY_TYPES } from "@/server/crm/constants";
import { CheckCircle2, Clock, Plus } from "lucide-react";

type ActivityRow = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  priority: string;
  status: string;
  dueAt: Date | null;
  assignedName: string | null;
  leadName: string | null;
  propertyTitle: string | null;
};

export function AgendaView({ initialActivities }: { initialActivities: ActivityRow[] }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("retorno_lead");
  const [priority, setPriority] = useState<"baixa" | "media" | "alta" | "urgente">("media");
  const [dueAt, setDueAt] = useState("");
  const [filter, setFilter] = useState<"todas" | "pendentes" | "atrasadas" | "concluidas">("pendentes");
  const [isPending, startTransition] = useTransition();

  const now = new Date();

  const filtered = initialActivities.filter((a) => {
    if (filter === "pendentes") return a.status === "pendente" || a.status === "em_andamento";
    if (filter === "atrasadas") {
      return (a.status === "pendente" || a.status === "em_andamento") && a.dueAt && new Date(a.dueAt) < now;
    }
    if (filter === "concluidas") return a.status === "concluida";
    return true;
  });

  const handleCreate = () => {
    if (!title.trim()) return;
    startTransition(async () => {
      await createActivity({ title, type, priority, dueAt: dueAt || undefined });
      setShowForm(false);
      setTitle("");
      setDueAt("");
    });
  };

  const handleComplete = (id: string) => {
    startTransition(async () => {
      await completeActivity(id);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["pendentes", "atrasadas", "concluidas", "todas"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                filter === f
                  ? "bg-kenesis-green text-white"
                  : "bg-white border border-gray-300 text-gray-700"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark"
        >
          <Plus size={16} />
          Nova Atividade
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Agendar Atividade</h3>
          <div className="grid gap-4 sm:grid-cols-4">
            <input
              type="text"
              placeholder="Título da atividade *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="baixa">Prioridade Baixa</option>
              <option value="media">Prioridade Média</option>
              <option value="alta">Prioridade Alta</option>
              <option value="urgente">Urgente</option>
            </select>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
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
              disabled={isPending || !title.trim()}
              onClick={handleCreate}
              className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark disabled:opacity-50"
            >
              {isPending ? "Salvando..." : "Criar Atividade"}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-400">
            Nenhuma atividade encontrada para este filtro.
          </div>
        ) : (
          filtered.map((a) => {
            const isOverdue =
              a.status !== "concluida" && a.dueAt && new Date(a.dueAt) < now;

            return (
              <div
                key={a.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-medium text-sm ${
                        a.status === "concluida" ? "line-through text-gray-400" : "text-gray-900"
                      }`}
                    >
                      {a.title}
                    </span>
                    <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">
                      {ACTIVITY_TYPES.find((t) => t.id === a.type)?.label || a.type}
                    </span>
                    {isOverdue && (
                      <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                        Atrasada
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    {a.dueAt && (
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {new Date(a.dueAt).toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    )}
                    {a.assignedName && <span>Responsável: {a.assignedName}</span>}
                    {a.leadName && <span>Lead: {a.leadName}</span>}
                  </div>
                </div>

                {a.status !== "concluida" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleComplete(a.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <CheckCircle2 size={14} />
                    Concluir
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
