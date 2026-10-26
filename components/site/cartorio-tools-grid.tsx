"use client";

import { Reveal } from "@/components/site/reveal";
import { ArrowUpRight, MapPin } from "lucide-react";
import type { CartorioSistema, CartorioMapa } from "@/lib/content/cartorio";

/* ---------- Tool card ---------- */

function ToolCard({ sistema, index }: { sistema: CartorioSistema; index: number }) {
  return (
    <Reveal delay={index * 60}>
      <a
        href={sistema.url}
        target="_blank"
        rel="noreferrer"
        className="group flex h-full gap-4 rounded-2xl border border-transparent bg-kenesis-cream p-6 transition-all duration-300 hover:border-kenesis-green/20 hover:shadow-lg hover:shadow-kenesis-green/5"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-sm">
          {sistema.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[14px] font-semibold leading-snug text-kenesis-greenDark">
              {sistema.name}
            </h3>
            <ArrowUpRight
              size={14}
              className="mt-0.5 shrink-0 text-kenesis-green opacity-0 transition-opacity group-hover:opacity-100"
            />
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-neutral-500">
            {sistema.desc}
          </p>
          <span className="mt-2 inline-block text-[11px] font-medium text-kenesis-green">
            Acessar ↗
          </span>
        </div>
      </a>
    </Reveal>
  );
}

/* ---------- Map card ---------- */

function MapCard({ mapa, index }: { mapa: CartorioMapa; index: number }) {
  return (
    <Reveal delay={index * 80}>
      <a
        href={mapa.url}
        target="_blank"
        rel="noreferrer"
        className="group flex flex-col items-center gap-4 rounded-2xl border border-transparent bg-kenesis-cream p-8 text-center transition-all duration-300 hover:border-kenesis-green/20 hover:shadow-lg hover:shadow-kenesis-green/5"
      >
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full text-3xl"
          style={{
            background: `${mapa.color}18`,
            border: `2px solid ${mapa.color}30`,
          }}
        >
          {mapa.icon}
        </div>
        <div>
          <div className="text-lg font-bold" style={{ color: mapa.color }}>
            {mapa.name}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">
            {mapa.desc}
          </p>
          <span
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-semibold"
            style={{
              background: `${mapa.color}18`,
              color: mapa.color,
            }}
          >
            <MapPin size={12} />
            Ver no mapa
          </span>
        </div>
      </a>
    </Reveal>
  );
}

/* ---------- Exported grids ---------- */

export function CartorioToolsGrid({ sistemas }: { sistemas: CartorioSistema[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {sistemas.map((s, i) => (
        <ToolCard key={s.name} sistema={s} index={i} />
      ))}
    </div>
  );
}

export function CartorioMapsGrid({ mapas }: { mapas: CartorioMapa[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {mapas.map((m, i) => (
        <MapCard key={m.name} mapa={m} index={i} />
      ))}
    </div>
  );
}
