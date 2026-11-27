import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/ecostation/app-shell";
import { NoAccess } from "@/components/ecostation/no-access";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    const list = (roles ?? []).map((r) => r.role);
    return {
      user: { id: data.user.id, email: data.user.email ?? "" },
      roles: list,
      isAdmin: list.includes("admin"),
    };
  },
  component: Layout,
});

function Layout() {
  const { roles } = Route.useRouteContext();
  return <AppShell>{roles.length === 0 ? <NoAccess /> : <Outlet />}</AppShell>;
}
