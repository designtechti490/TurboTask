import { useEffect, useState } from "react";
import { X } from "lucide-react";

interface MacWindowFrameProps {
  src: string;
  alt: string;
  title?: string;
  url?: string;
  caption?: string;
  className?: string;
}

export function MacWindowFrame({
  src,
  alt,
  title = "TurboTask",
  url = "turbo-task-mu.vercel.app",
  caption,
  className = "",
}: MacWindowFrameProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  return (
    <>
      <figure className={`w-full ${className}`}>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_30px_90px_-35px_rgba(15,23,42,0.35)]">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex gap-2" aria-hidden="true">
              <span className="size-3 rounded-full bg-[#ff5f56]" />
              <span className="size-3 rounded-full bg-[#ffbd2e]" />
              <span className="size-3 rounded-full bg-[#27c93f]" />
            </div>
            <div className="mx-auto max-w-md truncate rounded-md bg-white px-4 py-1 text-center text-xs font-medium text-slate-500 ring-1 ring-slate-200">
              {url || title}
            </div>
            <span className="w-9 text-right text-xs text-slate-400">⌘</span>
          </div>
          <button
            type="button"
            className="group/image relative block w-full cursor-zoom-in bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
            onClick={() => setIsOpen(true)}
            aria-label={`Ampliar imagem: ${alt}`}
          >
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="block h-auto w-full transition-transform duration-300 group-hover/image:scale-[1.01]"
            />
            <span className="absolute bottom-4 right-4 rounded-full bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-white opacity-0 transition-opacity group-hover/image:opacity-100 group-focus-visible/image:opacity-100">
              Clique para ampliar
            </span>
          </button>
        </div>
        {caption && (
          <figcaption className="mx-auto mt-3 max-w-lg px-4 text-balance text-center text-sm leading-5 text-slate-400 sm:mt-4">
            {caption}
          </figcaption>
        )}
      </figure>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={alt}
        >
          <div
            className="w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-sm text-slate-200">
              <div className="flex min-w-0 items-center gap-2">
                <span className="size-3 shrink-0 rounded-full bg-[#ff5f56]" />
                <span className="size-3 shrink-0 rounded-full bg-[#ffbd2e]" />
                <span className="size-3 shrink-0 rounded-full bg-[#27c93f]" />
                <span className="ml-2 truncate font-medium">{title}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ml-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                autoFocus
              >
                <X className="size-4" />
                Fechar
              </button>
            </div>
            <img
              src={src}
              alt={alt}
              className="max-h-[82vh] w-full bg-slate-950 object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
