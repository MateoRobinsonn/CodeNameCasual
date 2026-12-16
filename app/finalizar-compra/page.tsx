import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CheckoutForm } from "@/components/checkout-form";
import { PageMain, pageTitle } from "@/components/ui";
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
      <PageMain>
        <h1 className={pageTitle}>Finalizar compra</h1>
        <CheckoutForm rates={rates} />
      </PageMain>
      <SiteFooter />
    </>
  );
}
