"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type P = { id: string; code: string; name: string };

/**
 * Delete a project for good: its plan, trackers, files and history go with it. Because nothing brings it back, the person types the project code to confirm.
 * Shown only to people who may create projects (the same right the server asks for).
 */
export default function DeleteProjectButton({ project, onDeleted, variant = "link" }: { project: P; onDeleted: () => void; variant?: "link" | "button" | "icon" }) {
  const { can } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  if (!can("projects:create")) return null;
  const ok = typed.trim().toUpperCase() === project.code.toUpperCase();

  async function go() {
    setBusy(true);
    try {
      await api(`/projects/${project.id}`, { method: "DELETE" });
      toast.success(`${project.code} deleted`);
      setOpen(false);
      onDeleted();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete the project"); }
    finally { setBusy(false); }
  }

  const trigger = variant === "button"
    ? <Button variant="ghost" className="text-danger" onClick={() => { setTyped(""); setOpen(true); }}><Trash2 className="size-4" aria-hidden="true" />Delete</Button>
    : <button type="button" onClick={(e) => { e.stopPropagation(); setTyped(""); setOpen(true); }} aria-label={`Delete ${project.code}`} title="Delete this project"
        className="inline-flex items-center gap-1 text-small font-medium text-danger hover:underline focus-visible:outline-none focus-visible:underline"><Trash2 className="size-3.5" aria-hidden="true" />{variant === "link" && "Delete"}</button>;

  return (
    <>
      {trigger}
      {open && (
        <Dialog open onOpenChange={(o) => { if (!o && !busy) setOpen(false); }}>
          <DialogContent title={`Delete ${project.code}?`} description="This deletes the project for good, with its plan, trackers, files, chat and history. It cannot be undone." className="max-w-md">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) void go(); }}>
              <div className="rounded-ctl border border-danger-line bg-danger-soft px-3 py-2 text-small text-danger"><b>{project.name}</b> and everything in it will be removed. Copies made from it stay.</div>
              <label className="block text-small text-fg-muted">Type <b className="font-mono text-fg">{project.code}</b> to confirm
                <Input className="mt-1" autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Project code to confirm" />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" variant="danger" disabled={!ok} loading={busy}><Trash2 className="size-4" aria-hidden="true" />Delete project</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
