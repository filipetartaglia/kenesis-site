"use client";

import { useState, useTransition } from "react";
import { createClientAction } from "@/server/crm/actions";
import { AlertTriangle, Plus, Search, User } from "lucide-react";

type ClientRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  origin: string | null;
  assignedName: string | null;
  createdAt: Date;
};

export function ClientsView({ initialClients }: { initialClients: ClientRow[] }) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [origin, setOrigin] = useState("site");
  const [notes, setNotes] = useState("");
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = initialClients.filter(
    (c) =>
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(search.toLowerCase())) ||
      (c.phone && c.phone.includes(search))
  );

  const handleSubmit = (forceCreate = false) => {
    setError(null);
    startTransition(async () => {
      const res = await createClientAction({
        name,
        email,
        phone,
        whatsapp,
        origin,
        notes,
        forceCreate,
      });

      if (res.duplicateWarning) {
        setDupWarning(res.duplicateWarning);
        return;
      }
      if (res.error) {
        setError(res.error);
        return;
      }

      setDupWarning(null);
      setShowForm(false);
      setName("");
      setEmail("");
      setPhone("");
      setWhatsapp("");
      setNotes("");
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar cliente por nome, e-mail ou telefone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-kenesis-green focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark"
        >
          <Plus size={16} />
          Novo Cliente
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Cadastrar Cliente</h3>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {dupWarning && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium">{dupWarning}</p>
                <p className="text-xs mt-1">Deseja cadastrar mesmo assim?</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleSubmit(true)}
                    className="rounded bg-amber-700 px-3 py-1 text-xs font-medium text-white hover:bg-amber-800"
                  >
                    Sim, cadastrar mesmo assim
                  </button>
                  <button
                    type="button"
                    onClick={() => setDupWarning(null)}
                    className="rounded border border-amber-400 px-3 py-1 text-xs text-amber-800"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <input
              type="text"
              placeholder="Nome completo *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="E-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Telefone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="WhatsApp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="site">Site</option>
              <option value="instagram">Instagram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="indicacao">Indicação</option>
              <option value="outros">Outros</option>
            </select>
            <input
              type="text"
              placeholder="Observações"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              disabled={isPending}
              onClick={() => handleSubmit(false)}
              className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white hover:bg-kenesis-greenDark disabled:opacity-50"
            >
              {isPending ? "Salvando..." : "Salvar Cliente"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Contato</th>
              <th className="px-4 py-3">Origem</th>
              <th className="px-4 py-3">Responsável</th>
              <th className="px-4 py-3">Cadastro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Nenhum cliente encontrado.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    <div className="flex items-center gap-2">
                      <User size={15} className="text-gray-400" />
                      {c.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{c.whatsapp || c.phone || "—"}</div>
                    {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{c.origin || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{c.assignedName || "—"}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(c.createdAt).toLocaleDateString("pt-BR")}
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
