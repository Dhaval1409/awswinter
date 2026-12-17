import { useEffect } from "react";
import { Toaster } from "sonner";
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

  useEffect(() => {
    refreshState();
    const interval = setInterval(() => {
      tickExpiry(0);
    }, 30000);
    return () => clearInterval(interval);
  }, [refreshState, tickExpiry]);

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
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </ThemeProvider>
  );
}
