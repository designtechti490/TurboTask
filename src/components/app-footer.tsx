import {
  Check,
  CircleHelp,
  CreditCard,
  Download,
  ListChecks,
  Settings,
  UserRound,
} from "lucide-react";

const links = [
  { href: "#como-funciona", label: "Como funciona", icon: ListChecks },
  { href: "#downloads", label: "Downloads", icon: Download },
  { href: "#planos", label: "Planos", icon: CreditCard },
];

const accountLinks = [
  { label: "Perfil", icon: UserRound },
  { label: "Configurações", icon: Settings },
];

interface AppFooterProps {
  onAccountClick: (target: "profile" | "settings") => void;
}

function ComingSoonLink({
  icon: Icon,
  label,
}: {
  icon: typeof UserRound;
  label: string;
}) {
  return (
    <span
      aria-disabled="true"
      className="inline-flex items-center gap-2 text-sm text-slate-500"
      title="Disponível em breve"
    >
      <Icon aria-hidden="true" className="size-4" />
      {label}
      <span className="text-[10px] uppercase tracking-wider">Em breve</span>
    </span>
  );
}

export function AppFooter({ onAccountClick }: AppFooterProps) {
  return (
    <footer className="mt-12 w-full border-y border-white/10 bg-slate-900/70 shadow-2xl shadow-blue-950/20 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
          <div>
            <a
              href="#inicio"
              className="inline-flex items-center gap-2 text-lg font-black tracking-tight"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-emerald-300 to-green-700 text-white shadow-lg shadow-green-600/20 ring-1 ring-white/15">
                <Check className="size-5 stroke-3" />
              </span>
              <span className="bg-linear-to-r from-blue-300 to-violet-300 bg-clip-text text-transparent">
                TurboTask
              </span>
            </a>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-400">
              Organize tarefas e acompanhe chamados em um só lugar.
            </p>
          </div>

          <nav aria-label="Informações do TurboTask">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Navegação
            </h2>
            <ul className="mt-3 space-y-3">
              {links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-4 text-blue-300"
                    />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Minha conta">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Minha conta
            </h2>
            <ul className="mt-3 space-y-3">
              {accountLinks.map(({ label, icon: Icon }, index) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() =>
                      onAccountClick(index === 0 ? "profile" : "settings")
                    }
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-4 text-blue-300"
                    />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Ajuda e suporte">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ajuda
            </h2>
            <ul className="mt-3 space-y-3">
              <li>
                <ComingSoonLink
                  icon={CircleHelp}
                  label="Central de ajuda / FAQ"
                />
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500 sm:flex sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} TurboTask</p>
          <p className="mt-2 sm:mt-0">
            Desenvolvido com 💜 por{" "}
            <a
              href="https://devlinks-react-self.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 underline decoration-slate-600 underline-offset-2 transition-colors hover:text-white"
            >
              @designtechti.dev
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
