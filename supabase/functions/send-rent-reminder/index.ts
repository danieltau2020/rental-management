import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { sendEmail, generateReminderHTML } from "../_shared/email.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { addDays, format, isBefore, isAfter } from "https://esm.sh/date-fns@3";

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

    // Get settings
    const { data: settings } = await supabase
      .from("settings")
      .select("*")
      .single();

    const gracePeriod = settings.grace_period_days || 5;
    const today = new Date();
    const reminderDate = addDays(today, gracePeriod);

    // Get active leases with rent due soon
    const { data: leases, error } = await supabase
      .from("leases")
      .select(`
        *,
        tenant:profiles!tenant_id(*),
        unit:units(
          *,
          property:properties(*)
        ),
        payments(
          payment_date,
          amount
        )
      `)
      .eq("status", "active");

    if (error) throw error;

    const remindersSent = [];

    for (const lease of leases) {
      // Calculate next rent due date (1st of each month)
      const nextDueDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
      
      // Check if payment already made for this month
      const thisMonth = today.getMonth();
      const thisYear = today.getFullYear();
      const paymentThisMonth = lease.payments?.some((p: any) => {
        const paymentDate = new Date(p.payment_date);
        return paymentDate.getMonth() === thisMonth && paymentDate.getFullYear() === thisYear;
      });

      if (!paymentThisMonth && isBefore(today, nextDueDate) && isAfter(nextDueDate, addDays(today, -gracePeriod))) {
        const emailHTML = generateReminderHTML({
          companyName: settings.company_name,
          tenantName: lease.tenant.full_name,
          propertyName: lease.unit.property.name,
          unitNumber: lease.unit.unit_number,
          amount: lease.monthly_rent,
          dueDate: format(nextDueDate, "MMMM d, yyyy"),
        });

        await sendEmail(
          lease.tenant.raw_user_meta_data?.email || lease.tenant.email,
          `Rent Payment Reminder - ${settings.company_name}`,
          emailHTML
        );

        remindersSent.push({
          tenant: lease.tenant.full_name,
          property: lease.unit.property.name,
          unit: lease.unit.unit_number,
        });
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Sent ${remindersSent.length} reminders`,
        reminders: remindersSent 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});