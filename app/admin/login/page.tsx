import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Field, Notice, inputClass, primaryButtonClass } from "@/components/admin/ui";

/**
 * Only same-site admin paths are allowed after sign-in, so a crafted
 * ?next=https://evil.example link can't bounce the seller to another site.
 */
function safeAdminPath(value: FormDataEntryValue | null) {
  const path = typeof value === "string" ? value : "";
  return /^\/admin(?:[/?#]|$)/.test(path) ? path : "/admin";
}

async function signIn(formData: FormData) {
  "use server";

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = safeAdminPath(formData.get("next"));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Supabase's messages are in English; the seller only needs to know it didn't work.
    const message =
      error.code === "invalid_credentials"
        ? "El correo o la contraseña no coinciden. Revísalos e intenta de nuevo."
        : "No se pudo entrar. Intenta de nuevo en un momento.";
    redirect(`/admin/login?error=${encodeURIComponent(message)}`);
  }

  redirect(next);
}

export default async function AdminLoginPage({
  searchParams,
}: PageProps<"/admin/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/admin";
  const error = typeof params.error === "string" ? params.error : null;

  return (
    <div className="mx-auto flex max-w-md flex-col py-8">
      <h1 className="font-display text-3xl text-foreground">Entrar al panel</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Solo la cuenta de la tienda tiene acceso. Si olvidaste tu contraseña,
        pide que te la restablezcan.
      </p>

      <div className="mt-6">
        <Notice error={error} />
      </div>

      <form action={signIn} className="mt-6 flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <Field label="Correo">
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </Field>
        <Field label="Contraseña">
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </Field>
        <button type="submit" className={primaryButtonClass}>
          Entrar
        </button>
      </form>
    </div>
  );
}
