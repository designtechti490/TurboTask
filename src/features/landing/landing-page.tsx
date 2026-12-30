import {
  ArrowDown,
  ArrowRight,
  Check,
  CircleCheck,
  Download,
  Globe2,
  Inbox,
  ListChecks,
  Monitor,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import previewGif from "../../../github/preview.gif";
import { Button } from "@/components/ui/button";
import { AppFooter } from "@/components/app-footer";
import { FaqPanel } from "@/components/faq-panel";
import { MacWindowFrame } from "@/features/landing/mac-window-frame";

interface LandingPageProps {
  onEnter: () => void;
  onAccountEnter: (target: "profile" | "settings") => void;
}

const steps = [
  {
    number: "01",
    icon: ListChecks,
    title: "Anote o que precisa fazer",
    description:
      "Crie tarefas em segundos e mantenha tudo o que importa em uma lista só.",
  },
  {
    number: "02",
    icon: CircleCheck,
    title: "Acompanhe seu progresso",
    description:
      "Organize por pendências e concluídas para saber sempre qual é o próximo passo.",
  },
  {
    number: "03",
    icon: Inbox,
    title: "Resolva solicitações",
    description:
      "Abra chamados e acompanhe o andamento das solicitações em um espaço dedicado.",
  },
];

const plans = [
  {
    name: "Free",
    description: "Para organizar sua rotina pessoal com tarefas e foco.",
    price: "Grátis",
    priceNote: "sem mensalidade",
    highlighted: false,
    features: [
      { label: "Tarefas ilimitadas com Drag & Drop", included: true },
      { label: "Pomodoro completo", included: true },
      { label: "Web + Mobile Android", included: true },
      { label: "Workspace pessoal (1 usuário)", included: true },
      { label: "Notificações push básicas", included: true },
      { label: "Chamados (Tickets)", included: false },
      { label: "Anexos (imagens e documentos)", included: false },
      { label: "Setores e gestão de equipe", included: false },
    ],
  },
  {
    name: "Pro",
    description: "Para profissionais e pequenas equipes com operação ativa.",
    price: "R$ 29",
    priceNote: "/ mês (ou R$ 290/ano)",
    highlighted: true,
    features: [
      { label: "Tarefas ilimitadas com Drag & Drop", included: true },
      { label: "Pessoal + até 1 workspace empresarial", included: true },
      { label: "Até 5 membros por workspace", included: true },
      { label: "Até 3 setores personalizados", included: true },
      { label: "Papéis owner e member", included: true },
      { label: "Chamados ilimitados com prioridade", included: true },
      { label: "Anexos (imagens e docs até 10 MB)", included: true },
      { label: "Web, Desktop e celular", included: true },
      { label: "1 integração / MCP", included: true },
    ],
  },
  {
    name: "Business",
    description: "Governança completa para empresas com múltiplos setores.",
    price: "R$ 79",
    priceNote: "/ mês base (ou R$ 790/ano)",
    highlighted: false,
    features: [
      { label: "Workspaces ilimitados", included: true },
      { label: "Até 20 membros (+R$ 9/membro extra)", included: true },
      { label: "Setores ilimitados (exclusivo do owner)", included: true },
      { label: "Papéis completos (owner, admin e member)", included: true },
      { label: "Chamados ilimitados com fila por setor", included: true },
      { label: "Anexos com maior cota de storage", included: true },
      { label: "Web, desktop (.NET) e celular", included: true },
      { label: "Prioridade em integrações / MCP", included: true },
    ],
  },
];

export function LandingPage({ onEnter, onAccountEnter }: LandingPageProps) {
  return (
    <main className="min-h-screen overflow-hidden bg-[#080d18] text-slate-100">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <a
          href="#inicio"
          className="inline-flex items-center gap-2 text-xl font-black tracking-tight text-white"
          aria-label="TurboTask, início"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-emerald-300 to-green-700 text-white shadow-lg shadow-green-600/20 ring-1 ring-white/15">
            <Check className="size-5 stroke-3" />
          </span>
          TurboTask
        </a>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
          <a className="transition hover:text-blue-300" href="#como-funciona">
            Como funciona
          </a>
          <a className="transition hover:text-blue-300" href="#downloads">
            Downloads
          </a>
          <a className="transition hover:text-blue-300" href="#planos">
            Planos
          </a>
          <a className="transition hover:text-blue-300" href="#faq">
            FAQ
          </a>
        </nav>
        <Button
          type="button"
          onClick={onEnter}
          className="h-10 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-5 font-semibold text-white shadow-lg shadow-blue-950/30 hover:from-blue-500 hover:to-violet-500"
        >
          Entrar
          <ArrowRight className="size-4" />
        </Button>
      </header>

      <section
        id="inicio"
        className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-[0.86fr_1.14fr] lg:gap-8 lg:px-12 lg:pb-32 lg:pt-20"
      >
        <div className="relative z-10 max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/10 px-3.5 py-2 text-xs font-bold tracking-wide text-blue-200">
            <Sparkles className="size-4 text-violet-300" />
            MAIS CLAREZA PARA O SEU DIA
          </div>
          <h1 className="text-5xl font-black leading-[1.05] tracking-[-0.055em] sm:text-6xl lg:text-[4.25rem]">
            Menos correria.
            <span className="mt-1 block bg-linear-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
              Mais coisas feitas.
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
            Organize tarefas, acompanhe seu progresso e resolva solicitações com
            tudo em um só lugar.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={onEnter}
              className="h-12 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-6 text-base font-bold text-white shadow-lg shadow-blue-600/20 hover:from-blue-500 hover:to-violet-500"
            >
              Acessar versão web
              <ArrowRight className="size-4" />
            </Button>
            <a
              href="#como-funciona"
              className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-bold text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              Conhecer o TurboTask
              <ArrowDown className="size-4" />
            </a>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-400">
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-emerald-500" />
              Simples de usar
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-emerald-500" />
              Acesse pela web
            </span>
          </div>
        </div>

        <div className="relative lg:ml-4">
          <div className="absolute -inset-8 rounded-[3rem] bg-linear-to-br from-blue-500/20 via-violet-500/15 to-transparent blur-2xl" />
          <div className="relative">
            <MacWindowFrame
              src={previewGif}
              alt="Tela do TurboTask exibindo criação e organização de tarefas"
              caption="Sua lista de tarefas, clara e sempre à mão."
              className="relative"
            />
            <div className="absolute bottom-12 left-3 z-10 hidden w-fit max-w-[90%] items-center gap-2.5 rounded-2xl border border-white/10 bg-slate-900/95 p-3 shadow-xl sm:flex sm:bottom-14 sm:left-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <CircleCheck className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-100 sm:text-sm">
                  Um passo de cada vez
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-400 sm:text-xs">
                  Veja seu progresso com facilidade
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        id="como-funciona"
        className="scroll-mt-8 border-y border-white/5 bg-[#0c1321] px-5 py-20 sm:px-8 sm:py-24 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-300">
              Como funciona
            </p>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-100 sm:text-4xl">
              Seu dia organizado em{" "}
              <span className="bg-linear-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">
                três passos
              </span>
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              Uma experiência direta para você se concentrar no que precisa ser
              feito.
            </p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map(({ number, icon: Icon, title, description }) => (
              <article
                key={number}
                className="rounded-3xl border border-white/10 bg-slate-900/70 p-7 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-blue-400/30 hover:shadow-lg hover:shadow-blue-950/30"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-blue-400/10 text-blue-300">
                    <Icon className="size-6" />
                  </span>
                  <span className="text-sm font-bold tracking-widest text-slate-600">
                    {number}
                  </span>
                </div>
                <h3 className="mt-6 text-lg font-bold text-slate-100">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="downloads"
        className="scroll-mt-8 px-5 py-20 sm:px-8 sm:py-24 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-300">
                Onde você estiver
              </p>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-100 sm:text-4xl">
                Seu TurboTask,{" "}
                <span className="bg-linear-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">
                  do seu jeito
                </span>
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-400">
                As versões web e mobile já estão disponíveis. Aplicativo para
                computador somente nos planos pagos.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm font-bold text-emerald-300">
                <span className="size-2 rounded-full bg-emerald-400" />
                Web disponível
              </span>
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm font-bold text-emerald-300">
                <span className="size-2 rounded-full bg-emerald-400" />
                Android disponível
              </span>
            </div>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <article className="flex flex-col rounded-3xl border border-blue-400/20 bg-linear-to-br from-blue-500/10 to-violet-500/10 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-blue-400/10 text-blue-300 shadow-sm">
                <Globe2 className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold text-slate-100">
                Versão web
              </h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate-400">
                Acesse suas tarefas e chamados direto pelo navegador.
              </p>
              <Button
                type="button"
                onClick={onEnter}
                className="mt-6 h-11 w-full rounded-xl bg-linear-to-r from-blue-600 to-violet-600 font-bold text-white hover:from-blue-500 hover:to-violet-500"
              >
                Acessar agora
                <ArrowRight className="size-4" />
              </Button>
            </article>
            <DownloadCard
              icon={Monitor}
              title="Aplicativo para desktop"
              description="Previsto para os planos Pro e Business."
            />
            <DownloadCard
              icon={Smartphone}
              title="Aplicativo para celular"
              description="Disponível para todos os planos (Android)."
            />
          </div>
        </div>
      </section>

      <section
        id="planos"
        className="scroll-mt-8 border-y border-white/5 bg-[#0c1321] px-5 py-20 text-white sm:px-8 sm:py-24 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-300">
              Acesso ao produto
            </p>
            <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
              Planos que acompanham{" "}
              <span className="bg-linear-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">
                seu ritmo
              </span>
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-300">
              Comece grátis com tarefas ilimitadas e evolua quando sua empresa
              precisar de workspaces, setores e chamados.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-6xl gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`relative flex flex-col rounded-3xl border p-6 ${
                  plan.highlighted
                    ? "border-blue-400/50 bg-linear-to-b from-blue-500/15 to-violet-500/10 shadow-xl shadow-blue-950/30"
                    : "border-white/10 bg-white/4"
                }`}
              >
                {plan.highlighted && (
                  <span className="absolute -top-3 right-5 rounded-full bg-linear-to-r from-blue-500 to-violet-500 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    Mais popular
                  </span>
                )}
                <h3 className="text-xl font-bold text-slate-100">
                  {plan.name}
                </h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-300">
                  {plan.description}
                </p>
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="text-3xl font-black text-white">{plan.price}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {plan.priceNote}
                  </p>
                </div>
                <ul className="mt-6 space-y-4 border-t border-white/10 pt-5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature.label}
                      className="flex items-start gap-2.5 text-sm leading-5"
                    >
                      <span
                        className={
                          feature.included
                            ? "mt-0.5 text-emerald-300"
                            : "mt-0.5 text-slate-500"
                        }
                      >
                        {feature.included ? (
                          <Check aria-hidden="true" className="size-4" />
                        ) : (
                          <X aria-hidden="true" className="size-4" />
                        )}
                      </span>
                      <span
                        className={
                          feature.included ? "text-slate-200" : "text-slate-500"
                        }
                      >
                        {feature.label}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="mt-auto pt-7 text-xs font-semibold uppercase tracking-wide text-blue-200">
                  Disponível em breve
                </span>
              </article>
            ))}
          </div>
          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            Esta é uma proposta ilustrativa: preços, limites, quantidade de
            usuários e acesso aos apps podem mudar. Os planos ainda não estão
            disponíveis e essas regras não são aplicadas no app.
          </p>
        </div>
      </section>

      <section
        id="faq"
        className="scroll-mt-8 px-5 py-20 sm:px-8 sm:py-24 lg:px-12"
      >
        <FaqPanel />
      </section>

      <AppFooter onAccountClick={onAccountEnter} />
    </main>
  );
}

interface DownloadCardProps {
  icon: typeof Monitor;
  title: string;
  description: string;
}

function DownloadCard({ icon: Icon, title, description }: DownloadCardProps) {
  return (
    <article className="flex flex-col rounded-3xl border border-white/10 bg-slate-900/50 p-6">
      <span className="grid size-12 place-items-center rounded-2xl bg-slate-800 text-slate-400">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-5 text-lg font-bold text-slate-100">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-6 text-slate-400">
        {description}
      </p>
      <span className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-800 px-4 text-sm font-semibold text-slate-400">
        <Download className="size-4" />
        Em breve
      </span>
    </article>
  );
}
