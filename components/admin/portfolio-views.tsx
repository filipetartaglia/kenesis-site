"use client";

import { useState, useTransition } from "react";
import {
  createCapture,
  createDevelopment,
  createOwner,
  createPartner,
  updateCaptureStage,
} from "@/server/portfolio/actions";
import { CAPTURE_STAGES } from "@/server/portfolio/constants";
import { Plus } from "lucide-react";

export function OwnersView({ initialOwners }: { initialOwners: any[] }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [commercialConditions, setCommercialConditions] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    if (!name.trim()) return;
    startTransition(async () => {
      await createOwner({ name, phone, email, commercialConditions });
      setShowForm(false);
      setName("");
      setPhone("");
      setEmail("");
      setCommercialConditions("");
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
          Novo Proprietário
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Cadastrar Proprietário</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Telefone" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Condições comerciais" value={commercialConditions} onChange={(e) => setCommercialConditions(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancelar</button>
            <button type="button" disabled={isPending || !name.trim()} onClick={handleCreate} className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Contato</th>
              <th className="px-4 py-3">Condições</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {initialOwners.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-400">Nenhum proprietário cadastrado.</td></tr>
            ) : (
              initialOwners.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{o.name}</td>
                  <td className="px-4 py-3 text-gray-600">{o.phone || o.email || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{o.commercialConditions || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PartnersView({ initialPartners }: { initialPartners: any[] }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("corretor");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    if (!name.trim()) return;
    startTransition(async () => {
      await createPartner({ name, type, company, phone });
      setShowForm(false);
      setName("");
      setCompany("");
      setPhone("");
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
          Novo Parceiro
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Cadastrar Parceiro</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
              <option value="corretor">Corretor</option>
              <option value="imobiliaria">Imobiliária parceira</option>
              <option value="indicador">Indicador</option>
              <option value="captador">Captador</option>
              <option value="incorporadora">Incorporadora</option>
              <option value="gerente_comercial">Gerente comercial</option>
              <option value="prestador_servico">Prestador de serviço</option>
            </select>
            <input type="text" placeholder="Empresa" value={company} onChange={(e) => setCompany(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Telefone" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancelar</button>
            <button type="button" disabled={isPending || !name.trim()} onClick={handleCreate} className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Empresa</th>
              <th className="px-4 py-3">Contato</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {initialPartners.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Nenhum parceiro cadastrado.</td></tr>
            ) : (
              initialPartners.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{p.type.replace("_", " ")}</td>
                  <td className="px-4 py-3 text-gray-600">{p.company || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{p.phone || p.email || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DevelopmentsView({ initialDevelopments }: { initialDevelopments: any[] }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [developer, setDeveloper] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("lancamento");
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    if (!name.trim()) return;
    startTransition(async () => {
      await createDevelopment({ name, developer, location, status });
      setShowForm(false);
      setName("");
      setDeveloper("");
      setLocation("");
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
          Novo Empreendimento
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Cadastrar Empreendimento</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Incorporadora" value={developer} onChange={(e) => setDeveloper(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Localização" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
              <option value="lancamento">Lançamento</option>
              <option value="em_obras">Em obras</option>
              <option value="pronto">Pronto</option>
              <option value="esgotado">Esgotado</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancelar</button>
            <button type="button" disabled={isPending || !name.trim()} onClick={handleCreate} className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Empreendimento</th>
              <th className="px-4 py-3">Incorporadora</th>
              <th className="px-4 py-3">Localização</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {initialDevelopments.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Nenhum empreendimento cadastrado.</td></tr>
            ) : (
              initialDevelopments.map((d) => (
                <tr key={d.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{d.name}</td>
                  <td className="px-4 py-3 text-gray-600">{d.developer || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{d.location || "—"}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{d.status.replace("_", " ")}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CapturesView({ initialCaptures }: { initialCaptures: any[] }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [address, setAddress] = useState("");
  const [pendencies, setPendencies] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleCreate = () => {
    if (!title.trim()) return;
    startTransition(async () => {
      await createCapture({ title, address, pendencies });
      setShowForm(false);
      setTitle("");
      setAddress("");
      setPendencies("");
    });
  };

  const handleStageChange = (id: string, stage: string) => {
    startTransition(async () => {
      await updateCaptureStage(id, stage);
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
          Nova Captação
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-gray-900">Registrar Captação</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <input type="text" placeholder="Título do imóvel / oportunidade *" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Endereço / Bairro" value={address} onChange={(e) => setAddress(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Pendências iniciais" value={pendencies} onChange={(e) => setPendencies(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancelar</button>
            <button type="button" disabled={isPending || !title.trim()} onClick={handleCreate} className="rounded-lg bg-kenesis-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Imóvel / Oportunidade</th>
              <th className="px-4 py-3">Endereço</th>
              <th className="px-4 py-3">Captador</th>
              <th className="px-4 py-3">Etapa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {initialCaptures.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Nenhuma captação registrada.</td></tr>
            ) : (
              initialCaptures.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{c.title}</td>
                  <td className="px-4 py-3 text-gray-600">{c.address || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{c.capturerName || "—"}</td>
                  <td className="px-4 py-3">
                    <select
                      value={c.stage}
                      onChange={(e) => handleStageChange(c.id, e.target.value)}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      {CAPTURE_STAGES.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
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
