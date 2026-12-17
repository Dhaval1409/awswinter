import {
  AlertTriangle,
  BedDouble,
  Bot,
  CheckCircle2,
  EyeOff,
  FileWarning,
  Navigation,
  Plus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "../components/common/RouterContext.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import {
  EmptyState,
  HeroWavePattern,
  SegmentedControl,
  StatusStepper,
} from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import {
  AHMEDABAD_CENTER,
  findNearestPlace,
  formatDistance,
  haversineKm,
} from "../lib/geo.ts";
import { formatRelativeTime } from "../lib/time.ts";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { StrandsTriageOutput } from "../types/index.ts";

export function ReportsBoardPage() {
  const { navigate } = useRouter();
  const {
    role,
    currentUserId,
    setRole,
    reports,
    places,
    userCoords,
    acceptReport,
    updateReportStatus,
  } = useAppStore();

  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>(
    {}
  );
  const [triageByReport, setTriageByReport] = useState<
    Record<string, StrandsTriageOutput>
  >({});

  const canSeeExact =
    role === "volunteer" || role === "ngo" || role === "admin";
  const refCoords = userCoords || AHMEDABAD_CENTER;

  const sortedReports = useMemo(() => {
    return [...reports]
      .map((report) => ({
        report,
        distanceKm: haversineKm(
          refCoords.lat,
          refCoords.lng,
          report.lat,
          report.lng
        ),
      }))
      .sort((a, b) => {
        if (a.report.status === "resolved" && b.report.status !== "resolved")
          return 1;
        if (a.report.status !== "resolved" && b.report.status === "resolved")
          return -1;
        if (a.report.needsMedicalHelp !== b.report.needsMedicalHelp) {
          return a.report.needsMedicalHelp ? -1 : 1;
        }
        if (a.report.hasChildOrElderly !== b.report.hasChildOrElderly) {
          return a.report.hasChildOrElderly ? -1 : 1;
        }
        return (
          new Date(b.report.createdAt).getTime() -
          new Date(a.report.createdAt).getTime()
        );
      });
  }, [reports, refCoords]);

  const openSheltersWithBeds = useMemo(
    () =>
      places.filter(
        (p) => p.verified && p.type === "shelter" && (p.bedsAvailable ?? 0) > 0
      ),
    [places]
  );

  const handleAccept = async (reportId: string) => {
    const res = await acceptReport(reportId, currentUserId);
    if (res.ok) {
      toast.success(
        res.suggestedShelter
          ? `Accepted! Nearest shelter with beds: ${res.suggestedShelter.name}.`
          : "Report accepted!"
      );
      try {
        const triage = await reliefApi.triageReport(reportId, role);
        setTriageByReport((prev) => ({ ...prev, [reportId]: triage }));
      } catch {
        // Optional helper
      }
    } else {
      toast.error(res.reason || "Already accepted by another helper.");
    }
  };

  const handleRunTriage = async (reportId: string) => {
    try {
      const triage = await reliefApi.triageReport(reportId, role);
      setTriageByReport((prev) => ({ ...prev, [reportId]: triage }));
    } catch {
      toast.error("Could not generate suggestion.");
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h1 className="text-[22px] font-bold text-[var(--ink)] tracking-tight">
          Street Reports
        </h1>

        <div className="flex items-center gap-2">
          <SegmentedControl
            layoutId="reports-view-mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "list", label: "List" },
              { value: "map", label: "Map" },
            ]}
          />
          <button
            type="button"
            onClick={() => navigate("/report")}
            className="inline-flex items-center gap-1 px-3.5 h-9 text-xs font-semibold text-zinc-950 bg-[var(--accent)] hover:opacity-90 rounded-full whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            Pin Spot
          </button>
        </div>
      </div>

      {!canSeeExact && (
        <div className="rounded-[16px] bg-[var(--accent-soft)] border border-amber-300/60 dark:border-amber-800/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
            <EyeOff
              className="w-4 h-4 shrink-0 text-[var(--accent-ink)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Exact pins &amp; spot photos are visible only to Volunteers &amp; Shelter staff.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRole("volunteer", "u_vol_karan")}
            className="px-3.5 h-9 text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full whitespace-nowrap self-start sm:self-auto"
          >
            Switch to Volunteer
          </button>
        </div>
      )}

      {viewMode === "map" ? (
        <div className="midnight-card overflow-hidden p-1.5">
          <div className="rounded-[12px] overflow-hidden">
            <ReliefLeafletMap
              places={places.filter((p) => p.verified)}
              reports={reports}
              showExactReports={canSeeExact}
              heightClass="h-[480px]"
              onViewPlaceDetails={(id) => navigate(`/places/${id}`)}
            />
          </div>
        </div>
      ) : sortedReports.length === 0 ? (
        <EmptyState
          icon={<FileWarning className="w-5 h-5" strokeWidth={1.75} />}
          title="No street reports yet"
          description="Pin an outdoor cold-exposure spot so a nearby volunteer can respond."
          ctaLabel="Spot & Pin Someone"
          onCta={() => navigate("/report")}
        />
      ) : (
        <div className="space-y-2.5">
          {sortedReports.map(({ report, distanceKm }) => {
            const responder = DEMO_USERS.find((u) => u.id === report.acceptedBy);
            const nearestShelter = findNearestPlace(
              report.lat,
              report.lng,
              openSheltersWithBeds
            );
            const triage = triageByReport[report.id];

            return (
              <div
                key={report.id}
                className="midnight-card p-3 space-y-2.5"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {report.aiFlaggedHelpNeededArea && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success)] font-semibold">
                          <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                          AI-Verified
                        </span>
                      )}
                      {report.needsMedicalHelp && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] font-semibold">
                          <AlertTriangle className="w-3 h-3" strokeWidth={1.75} />
                          Urgent Medical
                        </span>
                      )}
                      {report.hasChildOrElderly && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold">
                          Child/Elderly
                        </span>
                      )}
                      <span className="text-[var(--ink-soft)]">
                        {formatRelativeTime(report.createdAt)}
                      </span>
                      {canSeeExact && (
                        <span className="font-mono text-[var(--ink-soft)] tabular-nums whitespace-nowrap">
                          · {formatDistance(distanceKm)}
                        </span>
                      )}
                    </div>

                    <h2 className="text-[15px] font-semibold text-[var(--ink)] leading-snug">
                      {report.approxArea}
                    </h2>

                    <div className="text-[12px] text-[var(--ink-soft)]">
                      <strong className="text-[var(--ink)]">
                        {report.peopleCount} people
                      </strong>{" "}
                      · Needs:{" "}
                      <span className="capitalize text-[var(--ink)] font-medium">
                        {report.needs.join(", ")}
                      </span>
                    </div>

                    {report.note && (
                      <p className="text-[12.5px] text-[var(--ink)] line-clamp-2 leading-snug">
                        {report.note}
                      </p>
                    )}

                    {report.aiReason && (
                      <p className="text-[11.5px] text-[var(--success)] font-medium line-clamp-2">
                        AWS AI: {report.aiReason}
                      </p>
                    )}

                    {canSeeExact &&
                      (report.photoDataUrls && report.photoDataUrls.length > 0 ? (
                        <div className="pt-1 flex flex-wrap gap-1.5">
                          {report.photoDataUrls.map((src, idx) => (
                            <img
                              key={idx}
                              src={src}
                              alt={`Spot angle ${idx + 1} near ${report.approxArea}`}
                              className="w-24 h-16 object-cover rounded-xl border border-[var(--line)]"
                            />
                          ))}
                        </div>
                      ) : (
                        report.photoDataUrl && (
                          <img
                            src={report.photoDataUrl}
                            alt={`Spot photo near ${report.approxArea}`}
                            className="mt-1 w-32 h-20 object-cover rounded-xl border border-[var(--line)]"
                          />
                        )
                      ))}
                  </div>

                  <div className="w-full md:w-56 shrink-0 bg-[var(--surface-subtle)] rounded-xl p-2.5 border border-[var(--line)]">
                    <StatusStepper status={report.status} />
                  </div>
                </div>

                {canSeeExact && report.status !== "resolved" && nearestShelter && (
                  <div className="p-2.5 bg-[var(--surface-subtle)] border border-[var(--line)] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-[var(--ink)] min-w-0">
                      <BedDouble
                        className="w-3.5 h-3.5 text-[var(--success)] shrink-0"
                        strokeWidth={1.75}
                      />
                      <span className="truncate">
                        Closest: <strong>{nearestShelter.item.name}</strong> (
                        {nearestShelter.item.bedsAvailable} beds)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRunTriage(report.id)}
                      className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] text-[11.5px] font-semibold"
                    >
                      <Bot className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Best Route
                    </button>
                  </div>
                )}

                {triage && (
                  <div className="midnight-dark-card relative overflow-hidden p-3 space-y-1 text-xs">
                    <HeroWavePattern />
                    <div className="relative z-10 font-semibold text-amber-400">
                      {triage.recommendedAction}
                    </div>
                    <ul className="relative z-10 list-disc list-inside space-y-0.5 text-zinc-300 text-[11.5px]">
                      {triage.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {report.resolutionNote && (
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--success)] bg-[var(--success-soft)] p-2.5 rounded-xl">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{report.resolutionNote}</span>
                  </div>
                )}

                {canSeeExact && report.status !== "resolved" && (
                  <div className="pt-2 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[var(--ink-soft)]">
                      {responder ? `Helper: ${responder.name}` : "Needs a helper"}
                    </span>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${report.lat},${report.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-3.5 h-9 text-xs font-semibold text-[var(--ink)] bg-[var(--surface-subtle)] hover:opacity-85 rounded-full"
                      >
                        <Navigation className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Directions
                      </a>

                      {report.status === "open" && (
                        <button
                          type="button"
                          onClick={() => handleAccept(report.id)}
                          className="px-4 h-9 text-xs font-semibold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white hover:opacity-90 rounded-full"
                        >
                          I Will Go Help
                        </button>
                      )}

                      {report.status === "accepted" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await updateReportStatus(report.id, "help_on_the_way");
                            toast.success("Marked: On the way.");
                          }}
                          className="px-4 h-9 text-xs font-semibold text-zinc-950 bg-[var(--accent)] hover:opacity-90 rounded-full"
                        >
                          On My Way
                        </button>
                      )}

                      {(report.status === "accepted" ||
                        report.status === "help_on_the_way") && (
                        <div className="flex items-center gap-1.5 w-full sm:w-auto">
                          <input
                            type="text"
                            placeholder="Help given..."
                            value={resolutionNotes[report.id] || ""}
                            onChange={(e) =>
                              setResolutionNotes((prev) => ({
                                ...prev,
                                [report.id]: e.target.value,
                              }))
                            }
                            className="px-3 h-9 text-xs bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-xl flex-1 sm:w-40"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await updateReportStatus(
                                report.id,
                                "resolved",
                                resolutionNotes[report.id] ||
                                  "Blankets delivered & shelter offered."
                              );
                              toast.success("Marked helped!");
                            }}
                            className="px-4 h-9 text-xs font-semibold text-white bg-[#16A34A] hover:opacity-90 rounded-full shrink-0"
                          >
                            Done
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
