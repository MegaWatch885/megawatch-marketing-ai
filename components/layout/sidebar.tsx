
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { useState } from "react";
import {
  LayoutDashboard,
  Library,
  Sparkles,
  CalendarDays,
  ChartNoAxesCombined,
  LogOut,
  Loader2,
  Clapperboard,
} from "lucide-react";

const navItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Content Library",
    href: "/content-library",
    icon: Library,
  },
  {
    label: "AI Studio",
    href: "/ai-studio",
    icon: Sparkles,
  },
  {
    label: "Calendar",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: ChartNoAxesCombined,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");

    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      );

      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Logout failed. Please try again."
      );
      setLoggingOut(false);
    }
  }

  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white px-4 py-6">

      {/* BRAND */}
      <div className="mb-9 px-2">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg shadow-slate-900/15">
            <Clapperboard size={22} strokeWidth={2} />
          </div>

          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              MegaWatch
            </h2>
            <p className="text-xs font-medium tracking-wide text-slate-500">
              SOCIAL HANDLE
            </p>
          </div>
        </div>
      </div>

      {/* NAVIGATION */}
      <div className="mb-3 px-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          Workspace
        </p>
      </div>

      <nav className="flex flex-col gap-1.5">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`);

          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm transition-all duration-200 ${
                isActive
                  ? "bg-slate-950 font-semibold text-white shadow-md shadow-slate-900/10"
                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon
                size={19}
                strokeWidth={isActive ? 2.3 : 1.9}
                className={`shrink-0 transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-slate-400 group-hover:text-slate-700"
                }`}
              />

              <span>{item.label}</span>

              {isActive && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* BOTTOM SECTION */}
      <div className="mt-auto">

        <div className="mb-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-4">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
            <Sparkles size={17} />
          </div>

          <p className="text-sm font-semibold text-slate-800">
            Create smarter content
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Manage your social media workflow with MegaWatch.
          </p>
        </div>

        {logoutError && (
          <p className="mb-3 break-words rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
            {logoutError}
          </p>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loggingOut ? (
            <Loader2 size={19} className="animate-spin" />
          ) : (
            <LogOut
              size={19}
              className="text-slate-400 transition-colors group-hover:text-red-500"
            />
          )}

          {loggingOut ? "Logging out..." : "Logout"}
        </button>

        <p className="mt-4 text-center text-[10px] font-medium tracking-wide text-slate-400">
          MEGAWATCH SOCIAL HANDLE
        </p>
      </div>
    </aside>
  );
}
