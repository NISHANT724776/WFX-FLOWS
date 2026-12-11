"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/display";
import { useToast } from "@/components/ui/toast";
import { ApiError, rawFetch } from "@/lib/api";

const TYPES = "image/png,image/jpeg,image/webp,image/gif";

/** A person's or a customer's picture. With canEdit, clicking it uploads a new one (PNG, JPG, WEBP or GIF up to 2 MB); a small button removes it. */
export default function PhotoEdit<T extends { photo_url?: string | null }>({ name, src, path, canEdit, size = "lg", onChange }: {
  name: string; src?: string | null; path: string; canEdit: boolean; size?: "sm" | "md" | "lg" | "xl"; onChange?: (row: T) => void;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function send(method: "PUT" | "DELETE", file?: File) {
    setBusy(true);
    try {
      let body: FormData | undefined;
      if (file) { body = new FormData(); body.append("file", file); }
      const res = await rawFetch(path, { method, body });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(res.status, typeof data?.detail === "string" ? data.detail : "Could not change the picture");
      onChange?.(data as T);
      toast.success(file ? "Picture updated" : "Picture removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the picture");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  if (!canEdit) return <Avatar name={name} src={src} size={size} />;
  return (
    <span className="group relative inline-flex shrink-0">
      <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label={src ? `Change the picture of ${name}` : `Add a picture of ${name}`} title={src ? "Change picture" : "Add picture"}
        className="relative rounded-full focus-visible:outline-none focus-visible:shadow-glow disabled:opacity-60">
        <Avatar name={name} src={src} size={size} />
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <Camera className={size === "sm" || size === "md" ? "size-3.5" : "size-5"} />
        </span>
      </button>
      {src && size !== "sm" && (
        <button type="button" disabled={busy} onClick={() => void send("DELETE")} aria-label={`Remove the picture of ${name}`} title="Remove picture"
          className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border border-line bg-surface text-fg-muted opacity-0 shadow-soft transition-opacity hover:text-danger focus-visible:opacity-100 focus-visible:outline-none focus-visible:shadow-glow group-hover:opacity-100">
          <Trash2 className="size-3" aria-hidden="true" />
        </button>
      )}
      <input ref={input} type="file" accept={TYPES} className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 2 * 1024 * 1024) { toast.error("The picture is larger than 2 MB"); e.target.value = ""; return; } void send("PUT", f); }} />
    </span>
  );
}
