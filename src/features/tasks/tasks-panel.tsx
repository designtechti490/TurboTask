import {
  Component,
  useEffect,
  useState,
  useRef,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Download,
  GripVertical,
  Heading1,
  Italic,
  ImagePlus,
  Link,
  ZoomIn,
  X,
  List,
  ListOrdered,
  Paperclip,
  Pencil,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createPlateEditor,
  Plate,
  PlateContainer,
  PlateContent,
} from "platejs/react";
import { BaseParagraphPlugin } from "platejs";
import type { Descendant, TElement } from "platejs";
import {
  BlockquotePlugin,
  HeadingPlugin,
  BasicMarksPlugin,
} from "@platejs/basic-nodes/react";
import { TextAlignPlugin } from "@platejs/basic-styles/react";
import { ListPlugin } from "@platejs/list/react";
import { LinkPlugin } from "@platejs/link/react";
import { Image, ImagePlugin } from "@platejs/media/react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import type { Task, TaskFilter } from "@/features/tasks/types";

interface TasksPanelProps {
  userId: string;
  workspaceId: string | null;
}

type DatedTask = Task & { dueAt: string | null };

type StorageRef = {
  bucket: string;
  path: string;
};

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hora por sessão, renovado sob demanda
const ATTACHMENT_PATTERN = /(!?\[([^\]]+)\]\(((?:https?:\/\/|storage:\/\/)[^)\s]+)\))/g;

const signedUrlCache = new Map<
  string,
  { url: string; expiresAt: number }
>();

function toStorageUri(bucket: string, path: string): string {
  return `storage://${bucket}/${path.replace(/^\/+/, "")}`;
}

function parseStorageRef(target: string): StorageRef | null {
  const trimmed = target.trim();

  if (trimmed.startsWith("storage://")) {
    const withoutScheme = trimmed.slice("storage://".length);
    const slashIndex = withoutScheme.indexOf("/");
    if (slashIndex <= 0) return null;
    return {
      bucket: withoutScheme.slice(0, slashIndex),
      path: withoutScheme.slice(slashIndex + 1),
    };
  }

  // Compatibilidade retroativa com URLs assinadas ou públicas antigas salvas no banco
  const match = trimmed.match(
    /\/storage\/v1\/object\/(?:sign|public|authenticated)\/([^/]+)\/([^?#]+)/,
  );
  if (match) {
    return {
      bucket: decodeURIComponent(match[1]),
      path: decodeURIComponent(match[2]),
    };
  }

  return null;
}

async function resolveStorageRefs(
  refs: StorageRef[],
): Promise<Map<string, string>> {
  const now = Date.now();
  const resolved = new Map<string, string>();
  const groupedMissing = new Map<string, Set<string>>();

  for (const ref of refs) {
    const key = `${ref.bucket}/${ref.path}`;
    const cached = signedUrlCache.get(key);
    if (cached && cached.expiresAt > now + 30_000) {
      resolved.set(key, cached.url);
      continue;
    }
    const bucketPaths = groupedMissing.get(ref.bucket) ?? new Set<string>();
    bucketPaths.add(ref.path);
    groupedMissing.set(ref.bucket, bucketPaths);
  }

  await Promise.all(
    Array.from(groupedMissing.entries()).map(async ([bucket, pathSet]) => {
      const paths = Array.from(pathSet);
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);

      if (error || !data) {
        return;
      }

      for (const item of data) {
        const path = item.path;
        if (!path || !item.signedUrl) continue;
        const key = `${bucket}/${path}`;
        signedUrlCache.set(key, {
          url: item.signedUrl,
          expiresAt: now + SIGNED_URL_TTL_SECONDS * 1000,
        });
        resolved.set(key, item.signedUrl);
      }
    }),
  );

  return resolved;
}

function collectStorageRefsFromValue(value: unknown, refs: StorageRef[]) {
  if (!value) return;
  if (Array.isArray(value)) {
    for (const item of value) collectStorageRefsFromValue(item, refs);
    return;
  }
  if (typeof value !== "object") return;

  const node = value as Record<string, unknown>;
  if (typeof node.storagePath === "string" && node.storagePath) {
    refs.push({
      bucket:
        typeof node.bucket === "string" && node.bucket
          ? node.bucket
          : "task-attachments",
      path: node.storagePath,
    });
  } else if (typeof node.url === "string") {
    const ref = parseStorageRef(node.url);
    if (ref) refs.push(ref);
  }

  if (typeof node.text === "string") {
    for (const match of node.text.matchAll(ATTACHMENT_PATTERN)) {
      const ref = parseStorageRef(match[3]);
      if (ref) refs.push(ref);
    }
  }

  if (Array.isArray(node.children)) {
    collectStorageRefsFromValue(node.children, refs);
  }
}

function collectStorageRefsFromText(text: string): StorageRef[] {
  const refs: StorageRef[] = [];
  if (isSerializedPlateValue(text)) {
    collectStorageRefsFromValue(textToValue(text), refs);
    return refs;
  }

  for (const match of text.matchAll(ATTACHMENT_PATTERN)) {
    const ref = parseStorageRef(match[3]);
    if (ref) refs.push(ref);
  }
  return refs;
}

// O input datetime-local usa o horário local; o banco guarda em UTC.
function toInputValue(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fromInputValue(value: string) {
  return value ? new Date(value).toISOString() : null;
}

function DueInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-blue-200">
      Data e hora
      <input
        type="datetime-local"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-md border border-white/20 bg-blue-900 px-2 py-1 text-white scheme-dark"
      />
    </label>
  );
}

function textToValue(text: string): TElement[] {
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed as TElement[];
  } catch {
    // Texto legado salvo antes da persistência rica.
  }

  return (text.split(/\n/).length ? text.split(/\n/) : [""]).map(
    (paragraph) => {
      const imageMatch = paragraph.match(/^!\[(.*?)\]\((.+)\)$/);
      if (imageMatch) {
        const rawTarget = imageMatch[2];
        const parsedRef = parseStorageRef(rawTarget);
        return {
          type: "img",
          url: parsedRef
            ? toStorageUri(parsedRef.bucket, parsedRef.path)
            : rawTarget,
          bucket: parsedRef?.bucket ?? "task-attachments",
          storagePath: parsedRef?.path,
          alt: imageMatch[1] || "Imagem da tarefa",
          children: [{ text: "" }],
        };
      }
      return {
        type: "p",
        children: [{ text: paragraph }],
      };
    },
  );
}

function serializePlateValue(value: Descendant[]): string {
  return JSON.stringify(value);
}

function plateValueToText(value: Descendant[]): string {
  const readNode = (node: Descendant): string => {
    if ("text" in node && typeof node.text === "string") return node.text;
    if (
      ("storagePath" in node && typeof node.storagePath === "string") ||
      ("url" in node && typeof node.url === "string")
    ) {
      return "[Imagem]";
    }
    if ("children" in node && Array.isArray(node.children)) {
      return (node.children as Descendant[])
        .map((child) => readNode(child))
        .join("");
    }
    return "";
  };

  return value
    .map((node) => readNode(node))
    .join("\n")
    .trim();
}

function isSerializedPlateValue(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text));
  } catch {
    return false;
  }
}

function createAttachmentId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function getDocumentMimeType(fileName: string, mimeType: string) {
  if (mimeType) return mimeType;
  const extension = fileName.split(".").pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    txt: "text/plain",
    csv: "text/csv",
    md: "text/markdown",
  };
  return extension
    ? (mimeTypes[extension] ?? "application/octet-stream")
    : "application/octet-stream";
}

function getImageMimeType(fileName: string, mimeType: string) {
  if (mimeType.startsWith("image/")) return mimeType;
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return "image/jpeg";
}

function valueToText(value: Descendant[]): string {
  const readNode = (node: Descendant): string => {
    if ("text" in node && typeof node.text === "string") return node.text;
    if ("storagePath" in node && typeof node.storagePath === "string") {
      const bucket =
        "bucket" in node && typeof node.bucket === "string"
          ? node.bucket
          : "task-attachments";
      return `![Imagem](${toStorageUri(bucket, node.storagePath)})`;
    }
    if ("url" in node && typeof node.url === "string") {
      return `![Imagem](${node.url})`;
    }
    if ("children" in node && Array.isArray(node.children)) {
      return node.children
        .map((child) => readNode(child as Descendant))
        .join("");
    }
    return "";
  };

  return value
    .map((node) => readNode(node))
    .join("\n")
    .trim();
}

function TaskContent({
  text,
  completed = false,
}: {
  text: string;
  completed?: boolean;
}) {
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [resolvedUrls, setResolvedUrls] = useState<Map<string, string>>(
    () => new Map(),
  );

  useEffect(() => {
    const refs = collectStorageRefsFromText(text);
    if (refs.length === 0) {
      setResolvedUrls(new Map());
      return;
    }

    let active = true;
    void resolveStorageRefs(refs).then((map) => {
      if (active) setResolvedUrls(map);
    });

    return () => {
      active = false;
    };
  }, [text]);

  useEffect(() => {
    if (!previewImage) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewImage(null);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewImage]);

  const getUrlForTarget = (
    target: string,
    explicitBucket?: unknown,
    explicitPath?: unknown,
  ): string => {
    if (typeof explicitPath === "string" && explicitPath) {
      const bucket =
        typeof explicitBucket === "string" && explicitBucket
          ? explicitBucket
          : "task-attachments";
      return resolvedUrls.get(`${bucket}/${explicitPath}`) ?? "";
    }

    const ref = parseStorageRef(target);
    if (ref) {
      return resolvedUrls.get(`${ref.bucket}/${ref.path}`) ?? target;
    }
    return target;
  };

  const lines = text.split(/\n/);

  const getDocumentType = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toUpperCase();
    return extension || "ARQUIVO";
  };

  const downloadDocument = async (url: string, fileName: string) => {
    try {
      const ref = parseStorageRef(url);
      let finalUrl = url;
      if (ref) {
        const fresh = await resolveStorageRefs([ref]);
        finalUrl = fresh.get(`${ref.bucket}/${ref.path}`) ?? url;
      }

      const response = await fetch(finalUrl);
      if (!response.ok) {
        throw new Error(
          `Não foi possível baixar o arquivo (${response.status}).`,
        );
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      toast("Não foi possível iniciar o download", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
        style: { background: "#7f1d1d", color: "white" },
      });
    }
  };

  if (isSerializedPlateValue(text)) {
    const richValue = textToValue(text);

    const renderText = (
      node: Record<string, unknown>,
      key: string,
    ): ReactNode => {
      const textValue = typeof node.text === "string" ? node.text : "";
      const markClass = [
        node.bold ? "font-bold" : "",
        node.italic ? "italic" : "",
        node.underline ? "underline" : "",
        node.strikethrough ? "line-through" : "",
        node.code ? "rounded bg-slate-950/40 px-1 font-mono text-[0.9em]" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const attachmentMatches = [
        ...textValue.matchAll(ATTACHMENT_PATTERN),
      ];

      if (attachmentMatches.length > 0) {
        const parts: ReactNode[] = [];
        let lastIndex = 0;

        for (const match of attachmentMatches) {
          const matchIndex = match.index ?? 0;
          if (matchIndex > lastIndex) {
            parts.push(
              <span
                key={`${key}-text-${lastIndex}`}
                className={`${markClass} ${completed ? "opacity-60" : ""}`}
              >
                {textValue.slice(lastIndex, matchIndex)}
              </span>,
            );
          }

          const fullMatch = match[1];
          const name = match[2];
          const rawUrl = match[3];
          const url = getUrlForTarget(rawUrl);

          if (!fullMatch.startsWith("!")) {
            const documentType = getDocumentType(name);
            parts.push(
              <span
                key={`${key}-document-${matchIndex}`}
                className="inline-flex max-w-full flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-3 text-left text-white shadow-sm"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-500/20 text-blue-200 ring-1 ring-white/10">
                  {documentType === "PDF" ? (
                    <FileText className="size-5" />
                  ) : (
                    <Paperclip className="size-5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block max-w-64 truncate text-sm font-semibold">
                    {name}
                  </span>
                  <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-blue-200">
                    {documentType} anexado
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <a
                    href={url || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Abrir ${name} no navegador`}
                    aria-label={`Abrir documento ${name} no navegador`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-blue-100 transition hover:bg-white/10 hover:text-white"
                  >
                    <ExternalLink className="size-3.5" />
                    Abrir
                  </a>
                  <button
                    type="button"
                    onClick={() => void downloadDocument(rawUrl, name)}
                    title={`Baixar ${name} para escolher um aplicativo`}
                    aria-label={`Baixar documento ${name}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-blue-100 transition hover:bg-white/10 hover:text-white"
                  >
                    <Download className="size-3.5" />
                    Baixar
                  </button>
                </span>
              </span>,
            );
          } else {
            parts.push(
              <button
                key={`${key}-image-${matchIndex}`}
                type="button"
                onClick={() => url && setPreviewImage({ url, name })}
                title="Ampliar imagem"
                aria-label={`Ampliar imagem ${name || "da tarefa"}`}
                className="relative overflow-hidden rounded-lg ring-1 ring-white/10 transition hover:ring-blue-300/60"
              >
                {url ? (
                  <img
                    src={url}
                    alt={name || "Imagem da tarefa"}
                    className="max-h-30 max-w-full object-contain"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-24 w-36 items-center justify-center bg-slate-900/60 text-xs text-blue-200">
                    Carregando...
                  </div>
                )}
                <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-slate-950/80 text-white shadow-lg">
                  <ZoomIn className="size-4" />
                </span>
              </button>,
            );
          }

          lastIndex = matchIndex + fullMatch.length;
        }

        if (lastIndex < textValue.length) {
          parts.push(
            <span
              key={`${key}-text-${lastIndex}`}
              className={`${markClass} ${completed ? "opacity-60" : ""}`}
            >
              {textValue.slice(lastIndex)}
            </span>,
          );
        }

        return (
          <span key={key} className="flex min-w-0 flex-wrap items-center gap-2">
            {parts}
          </span>
        );
      }

      return (
        <span
          key={key}
          className={`${markClass} ${completed ? "opacity-60" : ""}`}
        >
          {textValue}
        </span>
      );
    };

    const renderNode = (node: Descendant, key: string): ReactNode => {
      const richNode = node as unknown as Record<string, unknown>;

      if (typeof richNode.text === "string") {
        return renderText(richNode, key);
      }

      if (
        richNode.type === "img" &&
        (typeof richNode.storagePath === "string" ||
          typeof richNode.url === "string")
      ) {
        const rawTarget =
          typeof richNode.url === "string" ? richNode.url : "";
        const imageUrl = getUrlForTarget(
          rawTarget,
          richNode.bucket,
          richNode.storagePath,
        );
        const imageName =
          typeof richNode.alt === "string" && richNode.alt
            ? richNode.alt
            : "Imagem da tarefa";
        return (
          <button
            key={key}
            type="button"
            onClick={() =>
              imageUrl &&
              setPreviewImage({
                url: imageUrl,
                name: imageName,
              })
            }
            title="Ampliar imagem"
            aria-label="Ampliar imagem da tarefa"
            className="relative overflow-hidden rounded-lg ring-1 ring-white/10 transition hover:ring-blue-300/60"
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={imageName}
                className="max-h-30 max-w-full object-contain"
                loading="lazy"
              />
            ) : (
              <div className="flex h-24 w-36 items-center justify-center bg-slate-900/60 text-xs text-blue-200">
                Carregando...
              </div>
            )}
            <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-slate-950/80 text-white shadow-lg">
              <ZoomIn className="size-4" />
            </span>
          </button>
        );
      }

      const children = Array.isArray(richNode.children)
        ? (richNode.children as Descendant[])
        : [];
      const renderedChildren = children.map((child, index) =>
        renderNode(child, `${key}-${index}`),
      );

      if (richNode.type === "h1") {
        return (
          <h1 key={key} className="w-full text-2xl font-bold">
            {renderedChildren}
          </h1>
        );
      }
      if (richNode.type === "blockquote") {
        return (
          <blockquote
            key={key}
            className="w-full border-l-4 border-blue-300/60 pl-3 italic"
          >
            {renderedChildren}
          </blockquote>
        );
      }
      if (richNode.type === "bulleted") {
        return (
          <ul key={key} className="w-full list-disc pl-5">
            {children.map((child, index) => (
              <li key={`${key}-${index}`}>
                {renderNode(child, `${key}-li-${index}`)}
              </li>
            ))}
          </ul>
        );
      }
      if (richNode.type === "numbered") {
        return (
          <ol key={key} className="w-full list-decimal pl-5">
            {children.map((child, index) => (
              <li key={`${key}-${index}`}>
                {renderNode(child, `${key}-li-${index}`)}
              </li>
            ))}
          </ol>
        );
      }

      const alignClass =
        richNode.align === "center"
          ? "justify-center text-center"
          : richNode.align === "right"
            ? "justify-end text-right"
            : "justify-start text-left";

      return (
        <span key={key} className={`flex w-full flex-wrap gap-1 ${alignClass}`}>
          {renderedChildren}
        </span>
      );
    };

    return (
      <>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-2">
          {richValue.map((node, index) =>
            renderNode(node as Descendant, `rich-${index}`),
          )}
        </span>
        {previewImage &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Imagem ampliada: ${previewImage.name}`}
              className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6"
              onClick={() => setPreviewImage(null)}
            >
              <div
                className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex min-h-12 shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="size-3 shrink-0 rounded-full bg-[#ff5f56]" />
                    <span className="size-3 shrink-0 rounded-full bg-[#ffbd2e]" />
                    <span className="size-3 shrink-0 rounded-full bg-[#27c93f]" />
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar imagem ampliada"
                    onClick={() => setPreviewImage(null)}
                    autoFocus
                    className="ml-4 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-auto bg-slate-950 p-3 sm:p-5">
                  <img
                    src={previewImage.url}
                    alt={previewImage.name}
                    className="mx-auto block max-h-[calc(100vh-8rem)] max-w-full object-contain"
                  />
                </div>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-3">
        {lines.map((line, index) => {
          if (!line) return null;

          const parts: ReactNode[] = [];
          let lastIndex = 0;

          for (const match of line.matchAll(ATTACHMENT_PATTERN)) {
            const matchIndex = match.index ?? 0;
            if (matchIndex > lastIndex) {
              parts.push(
                <span
                  key={`text-${index}-${lastIndex}`}
                  className={`wrap-break-word ${completed ? "line-through" : ""}`}
                >
                  {line.slice(lastIndex, matchIndex)}
                </span>,
              );
            }

            const fullMatch = match[1];
            const name = match[2];
            const rawUrl = match[3];
            const url = getUrlForTarget(rawUrl);
            const isImage = fullMatch.startsWith("!");

            if (isImage) {
              parts.push(
                <button
                  key={`image-${index}-${matchIndex}`}
                  type="button"
                  onClick={() => url && setPreviewImage({ url, name })}
                  title="Ampliar imagem"
                  aria-label={`Ampliar imagem ${name || "da tarefa"}`}
                  className="relative self-start overflow-hidden rounded-lg ring-1 ring-white/10 transition hover:ring-blue-300/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
                >
                  {url ? (
                    <img
                      src={url}
                      alt={name || "Imagem da tarefa"}
                      className="max-h-30 max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-24 w-36 items-center justify-center bg-slate-900/60 text-xs text-blue-200">
                      Carregando...
                    </div>
                  )}
                  <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-slate-950/80 text-white shadow-lg">
                    <ZoomIn className="size-4" />
                  </span>
                </button>,
              );
            } else {
              const documentType = getDocumentType(name);
              parts.push(
                <span
                  key={`document-${index}-${matchIndex}`}
                  className="inline-flex max-w-full flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-3 text-left text-white shadow-sm"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-500/20 text-blue-200 ring-1 ring-white/10">
                    {documentType === "PDF" ? (
                      <FileText className="size-5" />
                    ) : (
                      <Paperclip className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block max-w-64 truncate text-sm font-semibold">
                      {name}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-blue-200">
                      {documentType} anexado
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <a
                      href={url || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Abrir ${name} no navegador`}
                      aria-label={`Abrir documento ${name} no navegador`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-blue-100 transition hover:bg-white/10 hover:text-white"
                    >
                      <ExternalLink className="size-3.5" />
                      Abrir
                    </a>
                    <button
                      type="button"
                      onClick={() => void downloadDocument(rawUrl, name)}
                      title={`Baixar ${name} para escolher um aplicativo`}
                      aria-label={`Baixar documento ${name}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-blue-100 transition hover:bg-white/10 hover:text-white"
                    >
                      <Download className="size-3.5" />
                      Baixar
                    </button>
                  </span>
                </span>,
              );
            }

            lastIndex = matchIndex + fullMatch.length;
          }

          if (lastIndex < line.length) {
            parts.push(
              <span
                key={`text-${index}-${lastIndex}`}
                className={`wrap-break-word ${completed ? "line-through" : ""}`}
              >
                {line.slice(lastIndex)}
              </span>,
            );
          }

          if (parts.length === 0) {
            parts.push(
              <span
                key={`text-${index}-fallback`}
                className={completed ? "line-through" : ""}
              >
                {line}
              </span>,
            );
          }

          return (
            <span
              key={`${index}-${line}`}
              className="flex min-w-0 flex-wrap items-start gap-2"
            >
              {parts}
            </span>
          );
        })}
      </span>
      {previewImage &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Imagem ampliada: ${previewImage.name}`}
            className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => setPreviewImage(null)}
          >
            <div
              className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex min-h-12 shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full bg-[#ff5f56]" />
                  <span className="size-3 shrink-0 rounded-full bg-[#ffbd2e]" />
                  <span className="size-3 shrink-0 rounded-full bg-[#27c93f]" />
                  <span className="ml-2 max-w-[40vw] truncate text-sm font-medium text-slate-200">
                    {previewImage.name || "Imagem da tarefa"}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Fechar imagem ampliada"
                  onClick={() => setPreviewImage(null)}
                  autoFocus
                  className="ml-4 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto bg-slate-950 p-3 sm:p-5">
                <img
                  src={previewImage.url}
                  alt={previewImage.name || "Imagem ampliada da tarefa"}
                  className="mx-auto block max-h-[calc(100vh-8rem)] max-w-full object-contain"
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

interface TaskTextEditorProps {
  userId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  className?: string;
}

class TaskEditorErrorBoundary extends Component<
  { children: ReactNode; value: string; onChange: (value: string) => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erro no editor de tarefas:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <textarea
          value={this.props.value}
          onChange={(event) => this.props.onChange(event.target.value)}
          className="min-h-16 w-full rounded-md border border-blue-800 bg-transparent px-3 py-2 text-base text-white outline-none"
        />
      );
    }
    return this.props.children;
  }
}

function TaskTextEditor({
  userId,
  value,
  onChange,
  placeholder,
  autoFocus,
  className,
}: TaskTextEditorProps) {
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [editor] = useState(() =>
    createPlateEditor({
      plugins: [
        BaseParagraphPlugin,
        BasicMarksPlugin,
        HeadingPlugin,
        BlockquotePlugin,
        ListPlugin,
        LinkPlugin,
        TextAlignPlugin,
        ImagePlugin.withComponent(Image),
      ],
      value: textToValue(value),
    }),
  );

  useEffect(() => {
    if (
      !isSerializedPlateValue(value) &&
      valueToText(editor.children as Descendant[]) !== value
    ) {
      editor.tf.setValue(textToValue(value));
    }
  }, [editor, value]);

  const attachImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast("Formato inválido", {
        description: "Selecione um arquivo de imagem.",
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast("Imagem muito grande", {
        description: "O tamanho máximo é 5 MB.",
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setUploadingImage(true);
    const extension = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${userId}/tasks/${createAttachmentId()}.${extension}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("task-attachments")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: getImageMimeType(file.name, file.type),
          upsert: false,
        });

      if (uploadError) {
        toast("Não foi possível anexar a imagem", {
          description: uploadError.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      const storageUri = toStorageUri("task-attachments", path);
      const { data: signedData } = await supabase.storage
        .from("task-attachments")
        .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

      if (signedData?.signedUrl) {
        signedUrlCache.set(`task-attachments/${path}`, {
          url: signedData.signedUrl,
          expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
        });
      }

      editor.tf.insertNodes({
        type: "img",
        url: storageUri,
        bucket: "task-attachments",
        storagePath: path,
        alt: file.name || "Imagem da tarefa",
        children: [{ text: "" }],
      });
    } catch (error) {
      toast("Não foi possível anexar a imagem", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
        style: { background: "#7f1d1d", color: "white" },
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const attachDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
      "text/csv",
      "text/markdown",
      "text/x-markdown",
    ];
    const allowedExtensions = [
      "pdf",
      "doc",
      "docx",
      "xls",
      "xlsx",
      "ppt",
      "pptx",
      "txt",
      "csv",
      "md",
    ];
    const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";

    if (
      !allowedTypes.includes(file.type) &&
      !allowedExtensions.includes(extension)
    ) {
      toast("Formato inválido", {
        description:
          "Selecione PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV ou MD.",
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast("Documento muito grande", {
        description: "O tamanho máximo é 10 MB.",
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setUploadingDocument(true);
    const path = `${userId}/tasks/documents/${createAttachmentId()}.${extension}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("task-documents")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: getDocumentMimeType(file.name, file.type),
          upsert: false,
        });

      if (uploadError) {
        toast("Não foi possível anexar o documento", {
          description: uploadError.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      const storageUri = toStorageUri("task-documents", path);
      const { data: signedData } = await supabase.storage
        .from("task-documents")
        .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

      if (signedData?.signedUrl) {
        signedUrlCache.set(`task-documents/${path}`, {
          url: signedData.signedUrl,
          expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
        });
      }

      editor.tf.insertText(`[${file.name}](${storageUri})`);
      toast("Documento anexado", {
        description: file.name,
      });
    } catch (error) {
      toast("Não foi possível anexar o documento", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
        style: { background: "#7f1d1d", color: "white" },
      });
    } finally {
      setUploadingDocument(false);
    }
  };

  const toolbarButton = (
    label: string,
    Icon: typeof Bold,
    action: () => void,
  ) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
      className="grid size-8 shrink-0 place-items-center rounded-md text-blue-100 transition hover:bg-white/10 hover:text-white"
    >
      <Icon className="size-4" />
    </button>
  );

  return (
    <TaskEditorErrorBoundary value={value} onChange={onChange}>
      <Plate
        editor={editor}
        onChange={({ value: nextValue }) =>
          onChange(serializePlateValue(nextValue as Descendant[]))
        }
      >
        <div
          className={`overflow-hidden rounded-md border border-blue-800 bg-transparent ${className ?? ""}`}
        >
          <div className="flex flex-wrap gap-0.5 border-b border-blue-800/70 bg-blue-950/40 px-2 py-1.5">
            {toolbarButton("Desfazer", Undo2, () => editor.undo())}
            {toolbarButton("Refazer", Redo2, () => editor.redo())}
            {toolbarButton("Negrito", Bold, () => editor.tf.toggleMark("bold"))}
            {toolbarButton("Italico", Italic, () =>
              editor.tf.toggleMark("italic"),
            )}
            {toolbarButton("Sublinhado", Underline, () =>
              editor.tf.toggleMark("underline"),
            )}
            {toolbarButton("Tachado", Strikethrough, () =>
              editor.tf.toggleMark("strikethrough"),
            )}
            {toolbarButton("Codigo", Code2, () => editor.tf.toggleMark("code"))}
            {toolbarButton("Titulo", Heading1, () =>
              editor.tf.toggleBlock("h1"),
            )}
            {toolbarButton("Citacao", Quote, () =>
              editor.tf.toggleBlock("blockquote"),
            )}
            {toolbarButton("Lista", List, () =>
              editor.tf.toggleBlock("bulleted"),
            )}
            {toolbarButton("Lista numerada", ListOrdered, () =>
              editor.tf.toggleBlock("numbered"),
            )}
            {toolbarButton("Alinhar a esquerda", AlignLeft, () =>
              editor.tf.setNodes({ align: "left" }),
            )}
            {toolbarButton("Centralizar", AlignCenter, () =>
              editor.tf.setNodes({ align: "center" }),
            )}
            {toolbarButton("Alinhar a direita", AlignRight, () =>
              editor.tf.setNodes({ align: "right" }),
            )}
            {toolbarButton("Inserir link", Link, () => {
              const url = window.prompt("Cole o endereco do link:");
              if (url) {
                editor.tf.insertText(url);
              }
            })}
            <label
              aria-label="Anexar imagem"
              title="Anexar imagem"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-blue-100 transition hover:bg-white/10 hover:text-white"
            >
              <ImagePlus
                className={`size-4 ${uploadingImage ? "animate-pulse" : ""}`}
              />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={uploadingImage}
                onChange={attachImage}
              />
            </label>
            <label
              aria-label="Anexar documento"
              title="Anexar documento"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-blue-100 transition hover:bg-white/10 hover:text-white"
            >
              <Paperclip
                className={`size-4 ${uploadingDocument ? "animate-pulse" : ""}`}
              />
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv,text/markdown,text/x-markdown"
                className="sr-only"
                disabled={uploadingDocument}
                onChange={attachDocument}
              />
            </label>
          </div>
          <PlateContainer className="h-full min-h-16">
            <PlateContent
              placeholder={placeholder}
              autoFocus={autoFocus}
              className="min-h-16 px-3 py-2 text-base text-white outline-none"
            />
          </PlateContainer>
        </div>
      </Plate>
    </TaskEditorErrorBoundary>
  );
}

export function TasksPanel({ userId, workspaceId }: TasksPanelProps) {
  const [tasks, setTasks] = useState<DatedTask[]>([]);
  const [dueAt, setDueAt] = useState("");
  const [editDueAt, setEditDueAt] = useState("");
  const [taskText, setTaskText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [filter, setFilter] = useState<TaskFilter>("todas");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const draggedTaskIdRef = useRef<string | null>(null);

  useEffect(() => {
    const fetchTasks = async () => {
      let tasksQuery = supabase.from("tasks").select("*").eq("user_id", userId);

      tasksQuery = workspaceId
        ? tasksQuery.eq("workspace_id", workspaceId)
        : tasksQuery.is("workspace_id", null);

      const { data, error } = await tasksQuery
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        toast("Erro ao buscar tarefas", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      setTasks(
        (data ?? []).map((task) => ({
          id: task.id,
          text: task.title,
          completed: task.is_completed,
          sortOrder: task.sort_order ?? 0,
          dueAt: task.due_at ?? null,
        })),
      );
    };

    fetchTasks();
  }, [userId, workspaceId]);

  const persistTaskOrder = async (orderedTasks: DatedTask[]) => {
    const updates = orderedTasks.map((task, index) =>
      supabase
        .from("tasks")
        .update({ sort_order: index })
        .eq("id", task.id)
        .eq("user_id", userId),
    );

    const results = await Promise.all(updates);
    const failedUpdate = results.find((result) => result.error);

    if (failedUpdate?.error) {
      toast("Erro ao salvar a prioridade", {
        description: failedUpdate.error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
    }
  };

  const moveTask = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;

    setTasks((previous) => {
      const sourceIndex = previous.findIndex((task) => task.id === sourceId);
      const targetIndex = previous.findIndex((task) => task.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return previous;

      const reordered = [...previous];
      const [movedTask] = reordered.splice(sourceIndex, 1);
      reordered.splice(targetIndex, 0, movedTask);
      return reordered.map((task, index) => ({
        ...task,
        sortOrder: index,
      }));
    });
  };

  const addTask = async () => {
    const title = plateValueToText(textToValue(taskText) as Descendant[]);
    if (!title) return;
    const richTitle = isSerializedPlateValue(taskText)
      ? taskText
      : serializePlateValue(textToValue(taskText) as Descendant[]);

    const { data, error } = await supabase
      .from("tasks")
      .insert([
        {
          user_id: userId,
          title: richTitle,
          is_completed: false,
          sort_order: 0,
          workspace_id: workspaceId,
          due_at: fromInputValue(dueAt),
        },
      ])
      .select()
      .single();

    if (error) {
      toast("Erro ao criar tarefa", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    const normalizedTasks = [
      {
        id: data.id,
        text: data.title,
        completed: data.is_completed,
        sortOrder: 0,
        dueAt: data.due_at,
      },
      ...tasks.map((task, index) => ({
        ...task,
        sortOrder: index + 1,
      })),
    ];
    setTasks(normalizedTasks);
    void persistTaskOrder(normalizedTasks);
    setTaskText("");
    setDueAt("");
    toast("Tarefa criada", {
      description: "Sua tarefa foi adicionada à lista.",
    });
  };

  const toggleTask = async (id: string) => {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;

    const completed = !task.completed;
    const { error } = await supabase
      .from("tasks")
      .update({ is_completed: completed })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      toast("Erro ao atualizar tarefa", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTasks((previous) =>
      previous.map((item) => (item.id === id ? { ...item, completed } : item)),
    );
  };

  const saveEdit = async (id: string) => {
    const title = plateValueToText(textToValue(editText) as Descendant[]);
    if (!title) return;
    const richTitle = isSerializedPlateValue(editText)
      ? editText
      : serializePlateValue(textToValue(editText) as Descendant[]);

    const { error } = await supabase
      .from("tasks")
      .update({ title: richTitle, due_at: fromInputValue(editDueAt) })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      toast("Erro ao atualizar tarefa", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTasks((previous) =>
      previous.map((task) =>
        task.id === id
          ? { ...task, text: richTitle, dueAt: fromInputValue(editDueAt) }
          : task,
      ),
    );
    setEditingId(null);
    toast("Tarefa atualizada", {
      description: "O texto da tarefa foi alterado.",
    });
  };

  const deleteTask = async (id: string) => {
    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      toast("Erro ao excluir tarefa", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTasks((previous) => previous.filter((item) => item.id !== id));
    toast("Tarefa excluída", {
      description: "A tarefa foi removida da lista.",
      style: { background: "#7f1d1d", color: "white" },
    });
  };

  const completedTasks = tasks.filter((task) => task.completed).length;
  const visibleTasks = tasks.filter((task) => {
    if (filter === "pendentes") return !task.completed;
    if (filter === "concluidas") return task.completed;
    return true;
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Card className="flex flex-col gap-4 rounded-2xl border-none bg-blue-950 p-6 shadow-2xl">
        <label className="text-lg font-bold text-white">
          Digite o nome da sua tarefa:
        </label>
        <TaskTextEditor
          userId={userId}
          value={taskText}
          onChange={setTaskText}
          placeholder="Ler, Estudar, Tomar remédios..."
          className="border-blue-800 bg-transparent text-white placeholder:text-blue-300/50"
        />
        <DueInput value={dueAt} onChange={setDueAt} />
        <Button
          onClick={addTask}
          className="bg-white font-bold text-black transition-colors hover:bg-blue-100"
        >
          <Plus className="mr-2 h-4 w-4" /> Criar
        </Button>
      </Card>

      <div className="flex flex-col gap-4">
        <div className="flex justify-between px-1 text-sm font-bold">
          <p className="text-blue-200">Tarefas criadas: {tasks.length}</p>
          <p className="text-purple-200">
            Concluídas: {completedTasks} de {tasks.length}
          </p>
        </div>
        <div className="flex gap-2">
          {(["todas", "pendentes", "concluidas"] as TaskFilter[]).map(
            (taskFilter) => (
              <button
                key={taskFilter}
                onClick={() => setFilter(taskFilter)}
                className={`flex-1 rounded-md py-1 text-xs font-bold uppercase transition-all ${
                  filter === taskFilter
                    ? "scale-105 bg-white text-blue-950"
                    : "bg-blue-950/40 text-white/60"
                }`}
              >
                {taskFilter}
              </button>
            ),
          )}
        </div>
      </div>

      {visibleTasks.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-12 text-center"
        >
          <div className="mb-4 rounded-full bg-white/10 p-4">
            <span className="text-4xl">🚀</span>
          </div>
          <h3 className="text-lg font-semibold">Sua lista está limpa!</h3>
          <p className="text-sm text-white/50">
            Que tal adicionar uma nova tarefa para turbinar seu dia?
          </p>
        </motion.div>
      )}

      <div className="flex flex-col gap-3">
        <AnimatePresence>
          {visibleTasks.map((task) => (
            <motion.div
              key={task.id}
              data-task-id={task.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              layout
              className={`group flex items-center justify-between rounded-xl border p-4 backdrop-blur-md transition-colors ${
                draggedId === task.id
                  ? "border-blue-300/70 bg-blue-500/20"
                  : "border-white/20 bg-white/10"
              }`}
            >
              <button
                type="button"
                onPointerDown={(
                  event: ReactPointerEvent<HTMLButtonElement>,
                ) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  draggedTaskIdRef.current = task.id;
                  setDraggedId(task.id);
                }}
                onPointerMove={(
                  event: ReactPointerEvent<HTMLButtonElement>,
                ) => {
                  if (!draggedTaskIdRef.current) return;
                  const target = document
                    .elementFromPoint(event.clientX, event.clientY)
                    ?.closest<HTMLElement>("[data-task-id]");
                  const targetId = target?.dataset.taskId;
                  if (targetId) {
                    moveTask(draggedTaskIdRef.current, targetId);
                  }
                }}
                onPointerUp={(event: ReactPointerEvent<HTMLButtonElement>) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                  draggedTaskIdRef.current = null;
                  setDraggedId(null);
                  setTasks((current) => {
                    void persistTaskOrder(current);
                    return current;
                  });
                }}
                onPointerCancel={() => {
                  draggedTaskIdRef.current = null;
                  setDraggedId(null);
                  setTasks((current) => {
                    void persistTaskOrder(current);
                    return current;
                  });
                }}
                aria-label={`Reordenar ${task.text}`}
                title="Arrastar para alterar a prioridade"
                className="mr-3 inline-flex size-11 shrink-0 touch-none cursor-grab select-none items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white active:cursor-grabbing"
              >
                <GripVertical className="size-5" />
              </button>

              {editingId === task.id ? (
                <div className="mr-2 flex min-w-0 flex-1 flex-col gap-2">
                  <TaskTextEditor
                    key={task.id}
                    userId={userId}
                    value={editText}
                    onChange={setEditText}
                    placeholder="Digite o novo texto da tarefa"
                    className="border-white/20 bg-blue-900"
                    autoFocus
                  />
                  <DueInput value={editDueAt} onChange={setEditDueAt} />
                  <Button size="sm" onClick={() => saveEdit(task.id)}>
                    Salvar
                  </Button>
                </div>
              ) : (
                <div
                  className={`flex min-w-0 flex-1 flex-col ${task.completed ? "text-white/50" : ""}`}
                  onDoubleClick={() => {
                    setEditingId(task.id);
                    setEditText(task.text);
                    setEditDueAt(toInputValue(task.dueAt));
                  }}
                >
                  <TaskContent text={task.text} completed={task.completed} />
                  {task.dueAt && (
                    <time
                      dateTime={task.dueAt}
                      className="mt-1 text-xs text-blue-200"
                    >
                      {new Date(task.dueAt).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </time>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditingId(task.id);
                    setEditText(task.text);
                    setEditDueAt(toInputValue(task.dueAt));
                  }}
                  aria-label={`Editar ${task.text}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => toggleTask(task.id)}
                  className="transition-colors hover:text-green-400"
                  aria-label={`Alternar conclusão de ${task.text}`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                </button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      className="transition-colors hover:text-red-400"
                      aria-label={`Excluir ${task.text}`}
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="border border-white/20 bg-blue-950 text-white">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir tarefa?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Essa ação não pode ser desfeita. Tem certeza que deseja
                        excluir esta tarefa?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="text-black">
                        Cancelar
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-red-600 hover:bg-red-700"
                        onClick={() => deleteTask(task.id)}
                      >
                        Excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
