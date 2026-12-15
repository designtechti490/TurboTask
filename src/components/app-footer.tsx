import type { ReactNode } from "react";
import {
  CircleHelp,
  Home,
  Inbox,
  Info,
  ListChecks,
  Settings,
  UserRound,
} from "lucide-react";

type AppSection = "tasks" | "tickets";

interface AppFooterProps {
  onNavigate: (section: AppSection) => void;
}

const linkClassName =
  "inline-flex items-center gap-2 text-sm text-white/80 transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

function ComingSoonLink({ children }: { children: ReactNode }) {
  return (
    <span
      aria-disabled="true"
      className="inline-flex items-center gap-2 text-sm text-white/55"
      title="Disponível em breve"
    >
      {children}
      <span className="text-[10px] uppercase tracking-wider">Em breve</span>
    </span>
  );
}

export function AppFooter({ onNavigate }: AppFooterProps) {
  return (
    <footer className="mx-auto mt-12 w-full max-w-5xl rounded-2xl border border-white/10 bg-blue-950/60 px-6 pt-8 pb-4 shadow-xl backdrop-blur-md">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <section id="sobre" className="lg:col-span-1">
          <a
            href="#inicio"
            className="text-lg font-bold italic tracking-tight text-white hover:text-white/80"
            onClick={() => onNavigate("tasks")}
          >
            ✅ TurboTask
          </a>
          <h2 className="mt-3 text-xs font-semibold uppercase tracking-wider text-white/80">
            Sobre
          </h2>
          <p className="mt-2 max-w-xs text-sm text-white/70">
            Organize tarefas e acompanhe chamados em um só lugar.
          </p>
        </section>

        <nav aria-label="Navegação principal">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Navegação
          </h2>
          <ul className="mt-3 space-y-3">
            <li>
              <a
                href="#inicio"
                className={linkClassName}
                onClick={() => onNavigate("tasks")}
              >
                <Home aria-hidden="true" size={16} />
                Início
              </a>
            </li>
            <li>
              <button
                type="button"
                className={linkClassName}
                onClick={() => onNavigate("tasks")}
              >
                <ListChecks aria-hidden="true" size={16} />
                Tarefas
              </button>
            </li>
            <li>
              <button
                type="button"
                className={linkClassName}
                onClick={() => onNavigate("tickets")}
              >
                <Inbox aria-hidden="true" size={16} />
                Chamados
              </button>
            </li>
            <li>
              <a href="#sobre" className={linkClassName}>
                <Info aria-hidden="true" size={16} />
                Sobre
              </a>
            </li>
          </ul>
        </nav>

        <nav aria-label="Menu da conta">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Minha conta
          </h2>
          <ul className="mt-3 space-y-3">
            <li>
              <ComingSoonLink>
                <UserRound aria-hidden="true" size={16} />
                Perfil
              </ComingSoonLink>
            </li>
            <li>
              <ComingSoonLink>
                <Settings aria-hidden="true" size={16} />
                Configurações
              </ComingSoonLink>
            </li>
          </ul>
        </nav>

        <nav aria-label="Ajuda">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Ajuda
          </h2>
          <ul className="mt-3 space-y-3">
            <li>
              <ComingSoonLink>
                <CircleHelp aria-hidden="true" size={16} />
                Central de ajuda
              </ComingSoonLink>
            </li>
          </ul>
        </nav>
      </div>

      <div className="mt-8 border-t border-white/10 pt-4 text-center text-xs text-white/50">
        <p>© {new Date().getFullYear()} TurboTask</p>
        <p className="mt-1">
          Desenvolvido com 💜 por{" "}
          <a
            href="https://devlinks-react-self.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/75 underline decoration-white/40 underline-offset-2 transition-colors hover:text-white"
          >
            @designtechti.dev
          </a>
        </p>
      </div>
    </footer>
  );
}
