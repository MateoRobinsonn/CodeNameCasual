import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CheckoutForm } from "@/components/checkout-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Finalizar compra · Íntimo y Casual",
  robots: { index: false },
};

export default async function CheckoutPage() {
  let rates: { department: string; rate_cop_minor: number }[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("shipping_rates")
      .select("department, rate_cop_minor");
    rates = data ?? [];
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">
          Finalizar compra
        </h1>
        <CheckoutForm rates={rates} />
      </main>
      <SiteFooter />
    </>
  );
}
