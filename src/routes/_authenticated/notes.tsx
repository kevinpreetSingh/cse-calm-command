import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { NoteRow, ResourceType } from "@/lib/academics";
import { deleteNote, fetchNotes, fetchSubjects, saveNote } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/notes")({
  head: () => ({
    meta: [
      { title: "Notes — Semester 3" },
      { name: "description", content: "Resource library of notes, PDFs and assignments." },
      { property: "og:title", content: "Notes — Semester 3" },
      { property: "og:description", content: "Resource library of notes, PDFs and assignments." },
    ],
  }),
  component: NotesPage,
});

const RESOURCE_TYPES: ResourceType[] = [
  "PDF",
  "Class Notes",
  "Handwritten",
  "Assignment",
  "Reference",
];

function NotesPage() {
  const qc = useQueryClient();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const notes = useQuery({ queryKey: ["notes"], queryFn: fetchNotes });

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>("Class Notes");
  const [fileUrl, setFileUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: (note: Omit<NoteRow, "id">) => saveNote(note),
    onSuccess: () => {
      setTitle("");
      setTopic("");
      setFileUrl("");
      setDescription("");
      setError(null);
      qc.invalidateQueries({ queryKey: ["notes"] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteNote,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notes"] }),
    onError: (e: Error) => setError(e.message),
  });

  const subjectName = (id: string | null) =>
    subjects.data?.find((s) => s.id === id)?.code ?? "General";

  return (
    <>
      <PageHeader title="Notes" back="/academics" />
      <PageBody>
        <form
          className="mb-6 space-y-3 rounded-xl border border-border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            create.mutate({
              title: title.trim(),
              subject_id: subjectId || null,
              topic: topic.trim() || null,
              resource_type: resourceType,
              file_url: fileUrl.trim() || null,
              description: description.trim() || null,
            });
          }}
        >
          <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">General</option>
              {(subjects.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code}
                </option>
              ))}
            </select>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <Input
            placeholder="Topic (optional)"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <Input
            placeholder="Link (optional)"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
          />
          <Textarea
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={create.isPending}>
            Add note
          </Button>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </form>

        {notes.isLoading ? (
          <LoadingBlock />
        ) : (notes.data ?? []).length === 0 ? (
          <EmptyState>No notes yet. Add your first resource above.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {(notes.data ?? []).map((n) => (
              <li
                key={n.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {subjectName(n.subject_id)} · {n.resource_type}
                    {n.topic ? ` · ${n.topic}` : ""}
                  </p>
                  {n.description ? (
                    <p className="mt-1 text-xs text-muted-foreground">{n.description}</p>
                  ) : null}
                  {n.file_url ? (
                    <a
                      href={n.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs text-primary underline"
                    >
                      Open link
                    </a>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${n.title}`}
                  onClick={() => remove.mutate(n.id)}
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PageBody>
    </>
  );
}
