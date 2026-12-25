import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { sendEmail, generateReceiptHTML } from "../_shared/email.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { type, data } = await req.json();

    if (type === "receipt") {
      const { paymentId } = data;

      // Get payment details
      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .select(`
          *,
          lease:leases(
            *,
            tenant:profiles!tenant_id(*),
            unit:units(
              *,
              property:properties(*)
            )
          )
        `)
        .eq("id", paymentId)
        .single();

      if (paymentError) throw paymentError;

      // Get settings
      const { data: settings } = await supabase
        .from("settings")
        .select("*")
        .single();

      const emailHTML = generateReceiptHTML({
        companyName: settings.company_name,
        companyEmail: settings.company_email,
        tenantName: payment.lease.tenant.full_name,
        propertyName: payment.lease.unit.property.name,
        unitNumber: payment.lease.unit.unit_number,
        amount: payment.amount,
        paymentDate: new Date(payment.payment_date).toLocaleDateString(),
        paymentMethod: payment.payment_method,
        referenceNumber: payment.reference_number || payment.id,
      });

      await sendEmail(
        payment.lease.tenant.raw_user_meta_data?.email || payment.lease.tenant.email,
        `Rent Payment Receipt - ${settings.company_name}`,
        emailHTML
      );

      return new Response(
        JSON.stringify({ success: true, message: "Receipt email sent" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    throw new Error("Invalid email type");
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});