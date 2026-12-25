import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing authorization");

    // Verify caller is admin
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin" || !profile.is_active) {
      throw new Error("Admin access required");
    }

    // Use service_role to bypass RLS
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { type, data } = await req.json();

    if (type === "create") {
      const { email, password, full_name, phone, role } = data;

      if (!email || !password || !role) {
        throw new Error("Email, password, and role are required");
      }

      const { data: newUser, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
          phone,
          must_change_password: true,
        },
      });

      if (error) throw error;

      // Update the profile role (trigger creates it as 'tenant' by default)
      const { error: updateError } = await adminClient
        .from("profiles")
        .update({ role, is_active: true })
        .eq("id", newUser.user.id);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify({ success: true, user: newUser.user }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (type === "update") {
      const { user_id, full_name, phone, role } = data;

      if (!user_id) throw new Error("user_id is required");

      // Update profile
      const { error } = await adminClient
        .from("profiles")
        .update({ full_name, phone, role })
        .eq("id", user_id);

      if (error) throw error;

      // Update user metadata
      const { error: metaError } = await adminClient.auth.admin.updateUserById(user_id, {
        user_metadata: { full_name, phone },
      });

      if (metaError) throw metaError;

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (type === "reset_password") {
      const { user_id, new_password } = data;

      if (!user_id || !new_password) {
        throw new Error("user_id and new_password are required");
      }

      const { error } = await adminClient.auth.admin.updateUserById(user_id, {
        password: new_password,
      });

      if (error) throw error;

      const { error: metaError } = await adminClient.auth.admin.updateUserById(user_id, {
        user_metadata: { must_change_password: true },
      });

      if (metaError) throw metaError;

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (type === "toggle_active") {
      const { user_id, is_active } = data;

      if (!user_id) throw new Error("user_id is required");

      const { error } = await adminClient
        .from("profiles")
        .update({ is_active })
        .eq("id", user_id);

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (type === "delete") {
      const { user_id } = data;

      if (!user_id) throw new Error("user_id is required");

      const { error } = await adminClient.auth.admin.deleteUser(user_id);
      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    throw new Error("Invalid request type");
  } catch (error) {
    console.error("Edge Function error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});