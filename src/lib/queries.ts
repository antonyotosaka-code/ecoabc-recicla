import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Purchase = Database["public"]["Tables"]["purchases"]["Row"];
export type Business = Database["public"]["Tables"]["businesses"]["Row"];
export type Pickup = Database["public"]["Tables"]["pickup_requests"]["Row"];
export type Notification = Database["public"]["Tables"]["notifications"]["Row"];
export type TeamMember = Database["public"]["Functions"]["list_team"]["Returns"][number];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export const accountQuery = () =>
  queryOptions({
    queryKey: ["account"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) throw new Error("Debes iniciar sesión");
      const [role, profile, business] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("businesses").select("*").eq("id", user.id).maybeSingle(),
      ]);
      if (role.error) throw new Error(role.error.message);
      if (profile.error) throw new Error(profile.error.message);
      if (business.error) throw new Error(business.error.message);
      const rawRole = role.data?.role ?? null;
      return {
        userId: user.id,
        email: user.email ?? "",
        role: rawRole === "collector" || rawRole === "admin" ? ("business" as const) : rawRole,
        /** EcoABC team: collectors and the administrator. */
        collector: rawRole === "collector" || rawRole === "admin",
        admin: rawRole === "admin",
        profile: profile.data,
        business: rawRole === "user" ? null : business.data,
      };
    },
  });

export const purchasesQuery = () =>
  queryOptions({
    queryKey: ["purchases"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("purchases")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw new Error(error.message);
      return data;
    },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const purchaseQuery = (id: string) =>
  queryOptions({
    queryKey: ["purchases", id],
    queryFn: async () => {
      if (!UUID.test(id)) throw notFound();
      const { data, error } = await supabase
        .from("purchases")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw notFound();
      return data;
    },
  });

export const businessesQuery = () =>
  queryOptions({
    queryKey: ["businesses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("businesses")
        .select("id, name, address, district, phone, price_per_kg, price_per_bottle")
        .neq("address", "")
        .order("name")
        .limit(500);
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** Pickup requests the signed-in account may see: its own, the ones assigned to it, or all for the administrator. */
export const pickupsQuery = () =>
  queryOptions({
    queryKey: ["pickups"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pickup_requests")
        .select("*")
        .order("pickup_date", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const notificationsQuery = () =>
  queryOptions({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** Collectors and administrators; only the administrator may read it. */
export const teamQuery = () =>
  queryOptions({
    queryKey: ["team"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_team");
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** Temporary link to a private photo of the bottles. */
export const pickupPhotoQuery = (path: string) =>
  queryOptions({
    queryKey: ["pickup-photo", path],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("pickup-photos")
        .createSignedUrl(path, 3600);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  });
