import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, NotebookPen, Paperclip, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteClassNoteAttachment,
  fetchClassNote,
  saveClassNote,
  signedPhotoUrl,
  workLabel,
  workPlaceholder,
  type ClassNoteAttachment,
  type WorkType,
} from "@/lib/class-notes";
import { cn } from "@/lib/utils";

type Props = {
  attendanceId: string;
  classScheduleId: string;
  subjectId: string;
  date: string;
  workType: WorkType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ClassNoteEditor(props: Props) {
  const { attendanceId, workType, open, onOpenChange } = props;
  const queryClient = useQueryClient();
  const noteKey = ["class-note", attendanceId];

  const note = useQuery({
    queryKey: noteKey,
    queryFn: () => fetchClassNote(attendanceId),
    enabled: open,
  });

  const [content, setContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<File[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty && note.data) setContent(note.data.content ?? "");
  }, [note.data, dirty]);

  const pendingUrls = useMemo(() => pending.map((f) => URL.createObjectURL(f)), [pending]);
  useEffect(() => () => pendingUrls.forEach((u) => URL.revokeObjectURL(u)), [pendingUrls]);

  const save = useMutation({
    mutationFn: () =>
      saveClassNote({
        attendanceId,
        classScheduleId: props.classScheduleId,
        subjectId: props.subjectId,
        date: props.date,
        workType,
        content,
        newFiles: pending,
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(noteKey, saved);
      void queryClient.invalidateQueries({ queryKey: ["class-note-flags"] });
      setPending([]);
      setDirty(false);
      toast.success("Saved");
      onOpenChange(false);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not save. Please try again."),
  });

  const removeSaved = useMutation({
    mutationFn: (a: ClassNoteAttachment) => deleteClassNoteAttachment(a.id, a.file_url),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: noteKey });
      void queryClient.invalidateQueries({ queryKey: ["class-note-flags"] });
    },
    onError: () => toast.error("Could not remove that photo."),
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="mt-3 flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
      >
        <NotebookPen className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{workLabel(workType)}</span>
      </button>
    );
  }

  const saved = note.data?.class_note_attachments ?? [];

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-border bg-muted/40 p-3">
      <div className="space-y-1.5">
        <Label htmlFor={`note-${attendanceId}`}>{workLabel(workType)}</Label>
        <Textarea
          id={`note-${attendanceId}`}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setDirty(true);
          }}
          placeholder={workPlaceholder(workType)}
          rows={3}
          className="resize-y bg-background"
        />
      </div>

      <div className="space-y-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) setPending((prev) => [...prev, ...files]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
        >
          <ImagePlus className="size-4" aria-hidden />
          Add Photos
        </button>

        {saved.length + pending.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {saved.map((a) => (
              <SavedThumb
                key={a.id}
                attachment={a}
                onPreview={setPreview}
                onRemove={() => removeSaved.mutate(a)}
              />
            ))}
            {pending.map((file, i) => (
              <Thumb
                key={`${file.name}-${i}`}
                src={pendingUrls[i] ?? ""}
                alt={file.name}
                onPreview={setPreview}
                onRemove={() => setPending((prev) => prev.filter((_, idx) => idx !== i))}
              />
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="min-h-[44px] flex-1"
        >
          {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Save
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => onOpenChange(false)}
          className="min-h-[44px]"
        >
          Close
        </Button>
      </div>

      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-[92vw] p-2 sm:max-w-lg">
          <DialogTitle className="sr-only">Photo preview</DialogTitle>
          {preview ? (
            <img
              src={preview}
              alt="Class work photo"
              className="max-h-[75vh] w-full object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SavedThumb({
  attachment,
  onPreview,
  onRemove,
}: {
  attachment: ClassNoteAttachment;
  onPreview: (url: string) => void;
  onRemove: () => void;
}) {
  const url = useQuery({
    queryKey: ["class-note-photo", attachment.id],
    queryFn: () => signedPhotoUrl(attachment.file_url),
    staleTime: 30 * 60 * 1000,
  });

  if (!url.data) {
    return (
      <li className="flex size-16 items-center justify-center rounded-lg border border-border bg-background">
        <Paperclip className="size-4 text-muted-foreground" aria-hidden />
      </li>
    );
  }
  return (
    <Thumb src={url.data} alt={attachment.file_name} onPreview={onPreview} onRemove={onRemove} />
  );
}

function Thumb({
  src,
  alt,
  onPreview,
  onRemove,
}: {
  src: string;
  alt: string;
  onPreview: (url: string) => void;
  onRemove: () => void;
}) {
  return (
    <li className="relative">
      <button
        type="button"
        onClick={() => onPreview(src)}
        className={cn(
          "block size-16 overflow-hidden rounded-lg border border-border bg-background",
        )}
      >
        <img src={src} alt={alt} className="size-full object-cover" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${alt}`}
        className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </li>
  );
}
