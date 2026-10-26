import type { Metadata } from "next";
import { Reveal } from "@/components/site/reveal";
import { CartorioToolsGrid, CartorioMapsGrid } from "@/components/site/cartorio-tools-grid";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { cartorioSistemas, cartorioMapas } from "@/lib/content/cartorio";
import { siteConfig } from "@/lib/config";
import { MessageCircle, Lightbulb } from "lucide-react";

export const metadata: Metadata = {
  title: "Cartório Online | Kenesis Imobiliária",
  description:
    "Acesso rápido a sistemas cartoriais, registro de imóveis, certidões e mapas de cartórios do Rio de Janeiro.",
};

export default function CartorioPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 pb-28 pt-36 lg:px-10">
      {/* ── Page header ── */}
      <Reveal>
        <span className="text-[12px] font-medium uppercase tracking-[0.3em] text-kenesis-green">
          Para profissionais e clientes
        </span>
        <h1 className="font-display mt-4 text-4xl text-kenesis-greenDark lg:text-5xl">
          Serviços de Cartório Online
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
          Acesso rápido a todos os sistemas e plataformas utilizados no trabalho
          cartorial — registro de imóveis, certidões, atos notariais e muito mais.
        </p>
      </Reveal>

      {/* ── Sistemas cartoriais ── */}
      <div className="mt-14">
        <CartorioToolsGrid sistemas={cartorioSistemas} />
      </div>

      {/* ── Mapas de cartórios do RJ ── */}
      <div className="mt-20">
        <Reveal>
          <h2 className="font-display text-3xl text-kenesis-greenDark lg:text-4xl">
            Mapas de cartórios — Rio de Janeiro
          </h2>
          <p className="mt-3 text-[14px] text-neutral-500">
            Localize os cartórios por tipo em todo o Estado do Rio de Janeiro
          </p>
        </Reveal>
        <div className="mt-8">
          <CartorioMapsGrid mapas={cartorioMapas} />
        </div>
      </div>

      {/* ── CTA WhatsApp — Assessoria documental ── */}
      <Reveal>
        <div className="mt-20 overflow-hidden rounded-2xl bg-kenesis-green p-8 md:p-12">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-lg">
              <div className="flex items-center gap-2 text-kenesis-lime">
                <MessageCircle size={18} />
                <span className="text-[12px] font-semibold uppercase tracking-[0.2em]">
                  Assessoria documental
                </span>
              </div>
              <h3 className="font-display mt-4 text-2xl text-white lg:text-3xl">
                Precisa de ajuda com documentação?
              </h3>
              <p className="mt-3 text-[14px] leading-relaxed text-white/70">
                Certidão de ônus reais, matrícula atualizada, escritura, registro
                de imóvel e despachantoria imobiliária — a equipe Kenesis cuida de
                tudo para você.
              </p>
            </div>
            <InteractiveHoverButton
              text="Falar com a Kenesis"
              href={siteConfig.links.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="w-fit shrink-0 border-white/30 bg-white/10 text-white"
            />
          </div>
        </div>
      </Reveal>

      {/* ── Sugerir novo link ── */}
      <Reveal>
        <div className="mt-8 flex flex-wrap items-start gap-4 rounded-2xl border border-kenesis-green/10 bg-kenesis-cream p-6 md:p-8">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-sm">
            <Lightbulb size={20} className="text-kenesis-green" />
          </span>
          <div>
            <h4 className="text-[14px] font-semibold text-kenesis-greenDark">
              Sugerir novo link ou serviço
            </h4>
            <p className="mt-1 text-[13px] text-neutral-600">
              Conhece algum sistema cartorial que ainda não está aqui?{" "}
              <a
                href={siteConfig.links.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-kenesis-green underline decoration-kenesis-green/30 underline-offset-2 hover:decoration-kenesis-green"
              >
                Entre em contato
              </a>{" "}
              para adicionarmos.
            </p>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
