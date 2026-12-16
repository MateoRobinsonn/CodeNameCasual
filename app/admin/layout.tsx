import Link from "next/link";
import { AdminBottomNav, AdminTopNav } from "@/components/admin/admin-nav";
import { createClient } from "@/lib/supabase/server";

async function signOut() {
  "use server";
  const { redirect } = await import("next/navigation");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl text-foreground">
          Supabase no está configurado
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          Agrega las variables de <code>.env.local</code> descritas en{" "}
          <code>.env.example</code> y corre las migraciones antes de usar el
          panel.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-background text-base">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-6">
            <Link href="/admin" className="shrink-0 whitespace-nowrap font-display text-xl text-foreground">
              Íntimo y Casual
            </Link>
            {user && <AdminTopNav />}
          </div>
          {user && (
            <form action={signOut} className="flex items-center gap-3">
              <span className="hidden text-sm text-muted-foreground xl:inline">{user.email}</span>
              <button
                type="submit"
                className="h-11 rounded-full border border-border px-4 text-base text-foreground hover:bg-secondary"
              >
                Salir
              </button>
            </form>
          )}
        </div>
      </header>
      <main className={user ? "mx-auto max-w-5xl px-4 pt-6 pb-28 lg:pb-12" : "mx-auto max-w-5xl px-4 py-8"}>
        {children}
      </main>
      {user && <AdminBottomNav />}
    </div>
  );
}
