import { useEffect } from "react";
import { toast, Toaster } from "sonner";
import { LanguageProvider } from "./components/common/LanguageContext.tsx";
import { RouterProvider, useRouter } from "./components/common/RouterContext.tsx";
import { ThemeProvider, useTheme } from "./components/common/ThemeContext.tsx";
import { MidnightShell } from "./components/layout/MidnightShell.tsx";
import { AdminPanelPage } from "./pages/AdminPanelPage.tsx";
import { AwsStackPage } from "./pages/AwsStackPage.tsx";
import { BundlesPage } from "./pages/BundlesPage.tsx";
import { ColdAlertsPage } from "./pages/ColdAlertsPage.tsx";
import { DonatePage } from "./pages/DonatePage.tsx";
import { LandingPage } from "./pages/LandingPage.tsx";
import { MapExplorerPage } from "./pages/MapExplorerPage.tsx";
import { MyClaimsPage } from "./pages/MyClaimsPage.tsx";
import { NeedsBoardPage } from "./pages/NeedsBoardPage.tsx";
import { NgoDashboardPage } from "./pages/NgoDashboardPage.tsx";
import { PlaceDetailsPage } from "./pages/PlaceDetailsPage.tsx";
import { ReportFormPage } from "./pages/ReportFormPage.tsx";
import { ReportsBoardPage } from "./pages/ReportsBoardPage.tsx";
import { useAppStore } from "./store/useAppStore.ts";

function AppShell() {
  const { pathname } = useRouter();
  const { theme } = useTheme();
  const refreshState = useAppStore((s) => s.refreshState);
  const tickExpiry = useAppStore((s) => s.tickExpiry);
  const syncOfflineReports = useAppStore((s) => s.syncOfflineReports);
  const syncGlobalLocation = useAppStore((s) => s.syncGlobalLocation);

  useEffect(() => {
    refreshState();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void syncGlobalLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          // User denied or unavailable; keep default/stored center
        },
        { timeout: 6000, maximumAge: 5 * 60 * 1000 }
      );
    }
    if (navigator.onLine) {
      void syncOfflineReports().then((count) => {
        if (count > 0) {
          toast.success(`Synced ${count} offline Spot & Pin report(s).`);
        }
      });
    }
    const onOnline = () => {
      void syncOfflineReports().then((count) => {
        if (count > 0) {
          toast.success(`Back online: synced ${count} queued report(s).`);
        }
      });
    };
    window.addEventListener("online", onOnline);
    const interval = setInterval(() => {
      tickExpiry(0);
    }, 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", onOnline);
    };
  }, [refreshState, tickExpiry, syncOfflineReports]);

  const renderPage = () => {
    if (pathname === "/") return <LandingPage />;
    if (pathname === "/map") return <MapExplorerPage />;
    if (pathname.startsWith("/places/")) {
      const id = pathname.replace("/places/", "").split("/")[0];
      return <PlaceDetailsPage placeId={id} />;
    }
    if (pathname === "/needs") return <NeedsBoardPage />;
    if (pathname === "/donate") return <DonatePage />;
    if (pathname === "/bundles") return <BundlesPage />;
    if (pathname === "/my-claims") return <MyClaimsPage />;
    if (pathname === "/ngo") return <NgoDashboardPage />;
    if (pathname === "/admin") return <AdminPanelPage />;
    if (pathname === "/report") return <ReportFormPage />;
    if (pathname === "/reports") return <ReportsBoardPage />;
    if (pathname === "/alerts") return <ColdAlertsPage />;
    if (pathname === "/aws") return <AwsStackPage />;
    return <LandingPage />;
  };

  return (
    <MidnightShell>
      {renderPage()}
      <Toaster
        position="bottom-center"
        theme={theme}
        richColors
        closeButton
        offset={{ bottom: 92 }}
      />
    </MidnightShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
