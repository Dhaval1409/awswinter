import { AnimatePresence, motion } from "framer-motion";
import {
  BedDouble,
  Bell,
  BellRing,
  Check,
  Cloud,
  Globe,
  HandHeart,
  Home,
  LayoutDashboard,
  ListChecks,
  Lock,
  Map as MapIcon,
  MapPinPlus,
  Moon,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Truck,
  User,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { DEMO_USERS } from "../../data/seed.ts";
import { formatRelativeTime } from "../../lib/time.ts";
import { useAppStore } from "../../store/useAppStore.ts";
import { AppLang, useLanguage } from "../common/LanguageContext.tsx";
import { useRouter } from "../common/RouterContext.tsx";
import { SosModal } from "../common/SosModal.tsx";
import { useTheme } from "../common/ThemeContext.tsx";
import { BottomSheet, BrandMark } from "../ui/MidnightUI.tsx";

const ROLE_LABELS: Record<string, string> = {
  visitor: "Citizen",
  donor: "Donor",
  volunteer: "Volunteer",
  ngo: "NGO",
  admin: "Admin",
};

const ROUTE_TITLES: Record<string, string> = {
  "/": "Home",
  "/map": "Explore",
  "/needs": "Urgent Needs",
  "/bundles": "Pickups",
  "/report": "Spot & Pin",
  "/alerts": "Cold Alerts",
  "/donate": "Donate",
  "/my-claims": "My Claims",
  "/reports": "Street Reports",
  "/ngo": "NGO Console",
  "/admin": "Admin Queue",
  "/aws": "AWS Stack",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export function MidnightShell({ children }: { children: React.ReactNode }) {
  const { pathname, navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang } = useLanguage();
  const {
    currentUserId,
    currentUserName,
    role,
    authStatus,
    offlineReports,
    liveWeather,
    setRole,
    elevateRole,
    bootstrapAdminPasscode,
    notifications,
    markNotificationsRead,
    resetDemoData,
  } = useAppStore();

  const [quickOpen, setQuickOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customSignInName, setCustomSignInName] = useState("");
  const [pendingElevatedTarget, setPendingElevatedTarget] = useState<{
    role: "ngo" | "admin";
    userId: string;
    name: string;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [setupPasscodeInput, setSetupPasscodeInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentUser =
    DEMO_USERS.find((u) => u.id === currentUserId) || DEMO_USERS[0];
  const activeDisplayName = currentUserName || currentUser.name;
  const isMapFullBleed = pathname === "/map";
  const pageTitle = pathname.startsWith("/places/")
    ? "Shelter Details"
    : ROUTE_TITLES[pathname] || "";

  const sidebarItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/map", label: "Explore Map", icon: MapIcon },
    { href: "/needs", label: "Urgent Needs", icon: ListChecks },
    { href: "/bundles", label: "Volunteer Pickups", icon: PackageCheck },
    { href: "/report", label: "Spot & Pin", icon: MapPinPlus },
    { href: "/alerts", label: "Cold Alerts", icon: BellRing },
    { href: "/donate", label: "Donate Warmth", icon: HandHeart },
  ];

  const workspaceItems = [
    { href: "/my-claims", label: "My Pickups", icon: Truck },
    { href: "/reports", label: "Street Reports", icon: MapPinPlus },
    { href: "/ngo", label: "NGO Console", icon: LayoutDashboard },
    { href: "/admin", label: "Admin Approvals", icon: ShieldCheck },
    { href: "/aws", label: "AWS Stack", icon: Cloud },
  ];

  const handleSelectUser = async (userId: string) => {
    const user = DEMO_USERS.find((u) => u.id === userId);
    if (!user) return;
    if (user.role === "ngo" || user.role === "admin") {
      setPendingElevatedTarget({
        role: user.role,
        userId: user.id,
        name: user.name,
      });
      setPasscodeInput("");
      return;
    }
    setPendingElevatedTarget(null);
    const res = await setRole(user.role, user.id);
    if (res.ok) {
      toast.success(`Signed in as ${user.name} (${ROLE_LABELS[user.role]})`);
    } else {
      toast.error(res.reason || "Sign-in failed.");
    }
  };

  const handleCustomPublicSignIn = async (targetRole: "donor" | "volunteer") => {
    const clean = customSignInName.trim();
    if (!clean) {
      toast.error("Enter your name to sign in.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await setRole(targetRole, "", clean);
      if (res.ok) {
        toast.success(`Signed in as ${clean} (${ROLE_LABELS[targetRole]})`);
        setCustomSignInName("");
      } else {
        toast.error(res.reason || "Sign-in failed.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleBootstrapPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupPasscodeInput.trim().length < 4) {
      toast.error("Passcode must be at least 4 characters.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await bootstrapAdminPasscode(setupPasscodeInput.trim());
      if (res.ok) {
        toast.success("Admin/NGO passcode saved! Enter it below to unlock.");
        setPasscodeInput(setupPasscodeInput.trim());
        setSetupPasscodeInput("");
      } else {
        toast.error(res.reason || "Could not set passcode.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleElevateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingElevatedTarget) return;
    setAuthBusy(true);
    try {
      const res = await elevateRole(
        pendingElevatedTarget.role,
        passcodeInput,
        pendingElevatedTarget.userId
      );
      if (res.ok) {
        toast.success(
          `Verified ${pendingElevatedTarget.name} (${ROLE_LABELS[pendingElevatedTarget.role]})`
        );
        setPendingElevatedTarget(null);
        setPasscodeInput("");
      } else {
        toast.error(res.reason || "Passcode rejected.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Slim Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 sticky top-0 h-screen border-r border-[var(--line)] bg-[var(--surface)] px-3.5 py-4 justify-between z-30">
        <div className="space-y-4 overflow-y-auto no-scrollbar">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2.5 px-1.5 text-left w-full"
          >
            <BrandMark size={32} />
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight truncate">
                Blanket Connect
              </div>
              <div className="text-[11px] text-[var(--ink-soft)] truncate">
                {liveWeather?.city ? `${liveWeather.city} Relief` : "Global Relief"}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="w-full h-10 px-4 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            New Action
          </button>

          <nav className="space-y-0.5" aria-label="Primary desktop navigation">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className={`w-full flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#111113] dark:bg-white text-white dark:text-zinc-950"
                      : "text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-2.5 border-t border-[var(--line)] space-y-0.5">
            <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--ink-soft)]">
              Workspaces
            </div>
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className={`w-full flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold"
                      : "text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[var(--line)] space-y-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light and Dark Mode"
              className="flex-1 flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold hover:opacity-85"
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              ) : (
                <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button
              type="button"
              onClick={async () => {
                await resetDemoData();
                toast.success("Demo data reset.");
              }}
              aria-label="Reset Demo Data"
              className="h-9 px-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              Reset
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMeOpen(true)}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:opacity-90 text-left"
          >
            <div className="w-8 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-[11px] font-bold flex items-center justify-center shrink-0">
              {getInitials(activeDisplayName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">{activeDisplayName}</div>
              <div className="text-[11px] text-[var(--ink-soft)] truncate">
                {ROLE_LABELS[role]} · Switch
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Viewport Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact 52px Single-Line Header */}
        <header className="sticky top-0 z-30 h-[52px] px-3.5 sm:px-5 backdrop-blur-md bg-[var(--bg)]/88 border-b border-[var(--line)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-label="Blanket Connect Home"
            className="hit-44 flex items-center gap-2 min-w-0 text-left lg:hidden"
          >
            <BrandMark size={28} />
            {scrolled && pageTitle && (
              <span className="text-xs font-bold tracking-tight text-[var(--ink)] truncate">
                {pageTitle}
              </span>
            )}
          </button>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--ink-soft)]">
            <span className="font-semibold text-[var(--ink)]">
              {liveWeather?.city ? `${liveWeather.city} Winter Relief` : "Global Winter Relief"}
            </span>
            <span aria-hidden="true">·</span>
            <span>Nearby network</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="hit-44 relative w-9 h-9 rounded-full flex items-center justify-center bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] hover:opacity-85"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[var(--accent)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSosOpen(true)}
              aria-label="Emergency SOS 108 or 112"
              className="hit-44 h-[30px] px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-bold text-[#E5484D] dark:text-[#FF6369] bg-[var(--danger-soft)] border border-[#E5484D]/35 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              SOS
            </button>

            <button
              type="button"
              onClick={() => setMeOpen(true)}
              aria-label="Open profile and role switcher"
              className="hit-44 w-[30px] h-[30px] rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-[11px] font-bold flex items-center justify-center shrink-0 lg:hidden"
            >
              {getInitials(activeDisplayName)}
            </button>
          </div>
        </header>

        {/* Page Content with Exact Safe Bottom Clearance */}
        <main
          className={`flex-1 w-full ${
            isMapFullBleed
              ? "p-0"
              : "max-w-[1200px] mx-auto px-3.5 sm:px-5 pt-3 pb-[calc(56px+48px+env(safe-area-inset-bottom))] lg:pb-10"
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className={isMapFullBleed ? "h-full" : ""}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Compact 56px Floating Bottom Tab Bar (Mobile < 1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-[10px] inset-x-[14px] z-40 max-w-md mx-auto rounded-[24px] bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--line)] shadow-[0_10px_28px_rgba(0,0,0,0.14)] px-1.5 h-[56px] grid grid-cols-5 items-center"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Slot 1: Home */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="relative flex flex-col items-center justify-center min-h-[44px] gap-0.5"
        >
          <Home
            className={`w-[22px] h-[22px] ${
              pathname === "/"
                ? "text-[var(--ink)]"
                : "text-[var(--ink-soft)]"
            }`}
            strokeWidth={pathname === "/" ? 2.15 : 1.75}
          />
          {pathname === "/" && (
            <span className="text-[11px] font-bold leading-none text-[var(--ink)]">
              Home
            </span>
          )}
        </button>

        {/* Slot 2: Explore */}
        <button
          type="button"
          onClick={() => navigate("/map")}
          className="relative flex flex-col items-center justify-center min-h-[44px] gap-0.5"
        >
          <MapIcon
            className={`w-[22px] h-[22px] ${
              pathname === "/map" || pathname.startsWith("/places/")
                ? "text-[var(--ink)]"
                : "text-[var(--ink-soft)]"
            }`}
            strokeWidth={
              pathname === "/map" || pathname.startsWith("/places/") ? 2.15 : 1.75
            }
          />
          {(pathname === "/map" || pathname.startsWith("/places/")) && (
            <span className="text-[11px] font-bold leading-none text-[var(--ink)]">
              Explore
            </span>
          )}
        </button>

        {/* Slot 3: Center Quick Actions (+) 48px raised 8px */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            aria-label="Quick actions menu"
            className="-mt-3 w-12 h-12 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 shadow-lg flex items-center justify-center border-[3px] border-[var(--bg)] active:scale-95 transition-transform"
          >
            <Plus className="w-[22px] h-[22px]" strokeWidth={2.2} />
          </button>
        </div>

        {/* Slot 4: Alerts */}
        <button
          type="button"
          onClick={() => navigate("/alerts")}
          className="relative flex flex-col items-center justify-center min-h-[44px] gap-0.5"
        >
          <BellRing
            className={`w-[22px] h-[22px] ${
              pathname === "/alerts"
                ? "text-[var(--ink)]"
                : "text-[var(--ink-soft)]"
            }`}
            strokeWidth={pathname === "/alerts" ? 2.15 : 1.75}
          />
          {pathname === "/alerts" && (
            <span className="text-[11px] font-bold leading-none text-[var(--ink)]">
              Alerts
            </span>
          )}
        </button>

        {/* Slot 5: Me */}
        <button
          type="button"
          onClick={() => setMeOpen(true)}
          className="relative flex flex-col items-center justify-center min-h-[44px] gap-0.5"
        >
          <User
            className={`w-[22px] h-[22px] ${
              meOpen ? "text-[var(--ink)]" : "text-[var(--ink-soft)]"
            }`}
            strokeWidth={meOpen ? 2.15 : 1.75}
          />
          {meOpen && (
            <span className="text-[11px] font-bold leading-none text-[var(--ink)]">
              Me
            </span>
          )}
        </button>
      </nav>

      {/* Center Quick Actions Sheet (Compact 2x2 Grid + 44px SOS Row) */}
      <BottomSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title="Quick Actions"
      >
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                navigate("/report");
              }}
              className="h-[72px] p-3 rounded-[16px] bg-[#111113] dark:bg-[#222228] text-white flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <MapPinPlus className="w-5 h-5 text-[var(--accent)]" strokeWidth={1.75} />
              <span className="text-[13px] font-semibold leading-tight">
                Report Cold Spot
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                navigate("/donate");
              }}
              className="h-[72px] p-3 rounded-[16px] bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--ink)] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <HandHeart className="w-5 h-5 text-[var(--accent-ink)]" strokeWidth={1.75} />
              <span className="text-[13px] font-semibold leading-tight">
                Donate Blankets
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                navigate("/bundles");
              }}
              className="h-[72px] p-3 rounded-[16px] bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--ink)] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <PackageCheck className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[13px] font-semibold leading-tight">
                Claim Pickup
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                navigate("/needs");
              }}
              className="h-[72px] p-3 rounded-[16px] bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--ink)] flex flex-col justify-between text-left active:scale-[0.98] transition-transform"
            >
              <ListChecks className="w-5 h-5 text-[var(--accent-ink)]" strokeWidth={1.75} />
              <span className="text-[13px] font-semibold leading-tight">
                Urgent Needs
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setQuickOpen(false);
              setSosOpen(true);
            }}
            className="w-full px-3.5 min-h-[44px] rounded-[14px] bg-[var(--danger-soft)] border border-[#E5484D]/35 flex items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-[#E5484D] dark:text-[#FF6369]">
              <ShieldAlert className="w-4 h-4" strokeWidth={2} />
              Emergency SOS (108 / 112)
            </span>
            <span className="text-xs font-semibold text-[#E5484D] dark:text-[#FF6369]">
              Call Help →
            </span>
          </button>
        </div>
      </BottomSheet>

      {/* Me / Profile & Role Switcher Sheet */}
      <BottomSheet
        open={meOpen}
        onClose={() => setMeOpen(false)}
        title="Profile & Workspaces"
      >
        <div className="space-y-3.5">
          {/* Theme + Language compact controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex items-center justify-between p-2.5 rounded-[14px] bg-[var(--surface-subtle)]">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {theme === "dark" ? (
                  <Moon className="w-4 h-4 text-[var(--accent)]" />
                ) : (
                  <Sun className="w-4 h-4 text-[var(--accent)]" />
                )}
                <span>{theme === "dark" ? "Dark" : "Light"}</span>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3 h-8 rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
              >
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-[14px] bg-[var(--surface-subtle)]">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Globe className="w-4 h-4 text-[var(--accent)]" />
                <span>Language</span>
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "en", label: "EN" },
                    { id: "hi", label: "हिं" },
                    { id: "gu", label: "ગુ" },
                  ] as { id: AppLang; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLang(item.id)}
                    className={`px-2.5 h-7 rounded-full text-[11px] font-bold transition-colors ${
                      lang === item.id
                        ? "bg-[#111113] dark:bg-white text-white dark:text-zinc-950"
                        : "bg-[var(--surface)] text-[var(--ink-soft)] border border-[var(--line)]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {offlineReports.length > 0 && (
            <div className="p-2.5 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent)]/35 text-xs font-medium text-[var(--accent-ink)]">
              {offlineReports.length} offline report(s) queued — will auto-sync when online.
            </div>
          )}

          {/* Sign in with your own name */}
          <div className="p-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] space-y-2">
            <div className="text-[11px] font-bold text-[var(--ink-soft)]">
              Sign in as Citizen / Volunteer (Signed Session)
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customSignInName}
                onChange={(e) => setCustomSignInName(e.target.value)}
                placeholder="Your name..."
                className="flex-1 min-w-0 px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--bg)]"
              />
              <button
                type="button"
                disabled={authBusy}
                onClick={() => handleCustomPublicSignIn("donor")}
                className="px-3 h-9 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold whitespace-nowrap"
              >
                Donor
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => handleCustomPublicSignIn("volunteer")}
                className="px-3 h-9 rounded-xl bg-[var(--accent)] text-zinc-950 text-[11px] font-bold whitespace-nowrap"
              >
                Volunteer
              </button>
            </div>
          </div>

          {/* Demo Role Switcher */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-soft)]">
              <span>Quick Accounts &amp; Protected Consoles</span>
              <span className="inline-flex items-center gap-1 font-normal">
                <Lock className="w-3 h-3" /> NGO/Admin gated
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_USERS.map((u) => {
                const selected = u.id === currentUserId && role === u.role;
                const isProtected = u.role === "ngo" || u.role === "admin";
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelectUser(u.id)}
                    className={`w-full px-3 min-h-[44px] rounded-[14px] border flex items-center justify-between text-left transition-colors ${
                      selected
                        ? "bg-[#111113] dark:bg-white text-white dark:text-zinc-950 border-transparent"
                        : "bg-[var(--surface)] border-[var(--line)] hover:bg-[var(--surface-subtle)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center ${
                          selected
                            ? "bg-[var(--accent)] text-zinc-950"
                            : "bg-[var(--surface-subtle)] text-[var(--ink)]"
                        }`}
                      >
                        {getInitials(u.name)}
                      </span>
                      <div>
                        <div className="text-xs font-bold leading-tight">{u.name}</div>
                        <div
                          className={`text-[11px] ${
                            selected ? "opacity-75" : "text-[var(--ink-soft)]"
                          }`}
                        >
                          {ROLE_LABELS[u.role]}
                        </div>
                      </div>
                    </div>
                    {selected ? (
                      <Check className="w-4 h-4" strokeWidth={2} />
                    ) : isProtected ? (
                      <Lock className="w-3.5 h-3.5 text-[var(--ink-soft)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Protected Role Passcode Prompt / First-Run Setup */}
          {pendingElevatedTarget && (
            <div className="p-3 rounded-[14px] border border-[var(--accent)]/45 bg-[var(--accent-soft)]/55 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  Unlock {pendingElevatedTarget.name} ({ROLE_LABELS[pendingElevatedTarget.role]})
                </span>
                <button
                  type="button"
                  onClick={() => setPendingElevatedTarget(null)}
                  className="text-[11px] text-[var(--ink-soft)] font-semibold"
                >
                  Cancel
                </button>
              </div>

              {!authStatus.passcodeConfigured && (
                <form onSubmit={handleBootstrapPasscode} className="space-y-1.5 pb-2 border-b border-[var(--line)]">
                  <div className="text-[11px] text-[var(--ink-soft)]">
                    First-time setup: create the server Admin/NGO access passcode (hashed on server).
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={setupPasscodeInput}
                      onChange={(e) => setSetupPasscodeInput(e.target.value)}
                      placeholder="Set 4+ char passcode..."
                      className="flex-1 px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)]"
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="px-3 h-9 rounded-xl bg-[var(--accent)] text-zinc-950 text-xs font-bold whitespace-nowrap"
                    >
                      Save Passcode
                    </button>
                  </div>
                </form>
              )}

              {authStatus.passcodeConfigured && (
                <form onSubmit={handleElevateSubmit} className="flex gap-1.5">
                  <input
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter Admin/NGO passcode..."
                    className="flex-1 px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)]"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="px-3.5 h-9 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold whitespace-nowrap"
                  >
                    Verify
                  </button>
                </form>
              )}
            </div>
          )}

          {/* All Pages & Workspaces */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[var(--ink-soft)]">
              Pages &amp; Consoles
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/needs", label: "Urgent Needs", icon: ListChecks },
                { href: "/bundles", label: "Pickups & Race", icon: PackageCheck },
                { href: "/my-claims", label: "My Pickups", icon: Truck },
                { href: "/reports", label: "Street Reports", icon: MapPinPlus },
                { href: "/ngo", label: "NGO Console", icon: BedDouble },
                { href: "/admin", label: "Admin Queue", icon: ShieldCheck },
                { href: "/aws", label: "AWS Architecture", icon: Cloud },
              ].map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.href}
                    type="button"
                    onClick={() => {
                      navigate(link.href);
                      setMeOpen(false);
                    }}
                    className="px-3 min-h-[40px] rounded-[14px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] flex items-center gap-2 text-xs font-semibold text-left"
                  >
                    <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{link.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await resetDemoData();
              toast.success("Demo data reset.");
              setMeOpen(false);
            }}
            className="w-full min-h-[40px] rounded-full border border-[var(--line)] text-xs font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)] flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </BottomSheet>

      {/* Notifications Sheet */}
      <BottomSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title={`Live Updates (${unreadCount} unread)`}
      >
        <div className="space-y-2.5">
          {notifications.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => markNotificationsRead()}
                className="text-xs font-semibold text-[var(--accent-ink)] inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Mark all read
              </button>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--ink-soft)]">
              No updates yet.
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-[14px] border text-xs space-y-1 ${
                    n.read
                      ? "bg-[var(--surface)] border-[var(--line)] text-[var(--ink-soft)]"
                      : "bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--ink)]"
                  }`}
                >
                  <p className="leading-snug font-medium">{n.message}</p>
                  <div className="text-[11px] opacity-70">
                    {formatRelativeTime(n.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      <SosModal open={sosOpen} onClose={() => setSosOpen(false)} />
    </div>
  );
}
