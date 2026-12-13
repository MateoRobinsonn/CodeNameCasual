"use client";

import { useEffect, useId, useState, type ChangeEvent } from "react";
import { primaryButtonClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

// Mirrors lib/product-images.ts, which is what actually enforces it. Checked
// here too so a wrong file is flagged before a slow upload on mobile data.
const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * A large, obvious "add a photo" area. On phones, tapping it offers the
 * camera or the gallery. Shows a preview of the chosen photo.
 *
 * With `submitLabel`, it also shows a save button once a photo is chosen
 * (used when adding photos to an existing product).
 */
export function PhotoPicker({
  name = "image",
  submitLabel,
}: {
  name?: string;
  submitLabel?: string;
}) {
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError(null);
    setPreview(null);
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      setError("Esa foto no se puede usar. Elige una JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("La foto pesa más de 5 MB. Elige una más liviana.");
      event.target.value = "";
      return;
    }
    setPreview(URL.createObjectURL(file));
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        htmlFor={id}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[1.25rem] border-2 border-dashed p-6 text-center",
          "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
          preview
            ? "border-border bg-card"
            : "border-primary/50 bg-primary/5 hover:bg-primary/10",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimisable
          <img
            src={preview}
            alt="Foto elegida"
            className="h-48 w-auto rounded-xl object-cover"
          />
        ) : (
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="text-primary"
          >
            <path d="M3 8h3l2-3h8l2 3h3v12H3z" />
            <circle cx="12" cy="13.5" r="3.5" />
          </svg>
        )}
        <span className="text-lg font-semibold text-foreground">
          {preview ? "Cambiar foto" : "Toca aquí para agregar una foto"}
        </span>
        <span className="text-base text-muted-foreground">
          Desde la cámara o la galería. JPG, PNG o WebP de máximo 5 MB.
        </span>
        <input
          id={id}
          name={name}
          type="file"
          accept={ACCEPT}
          onChange={onChange}
          className="sr-only"
        />
      </label>
      {error && (
        <p role="alert" className="text-base text-primary">
          {error}
        </p>
      )}
      {submitLabel && preview && (
        <button type="submit" className={primaryButtonClass}>
          {submitLabel}
        </button>
      )}
    </div>
  );
}
