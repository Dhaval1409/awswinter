import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Mic,
  MicOff,
  Pencil,
  Phone,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "../components/common/LanguageContext.tsx";
import { useRouter } from "../components/common/RouterContext.tsx";
import { ReliefLeafletMap } from "../components/map/ReliefLeafletMap.tsx";
import { Chip } from "../components/ui/MidnightUI.tsx";
import { ExtractedPhotoPayload, processSpotPhotoFile } from "../lib/exif.ts";
import { haversineKm } from "../lib/geo.ts";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import {
  AiSpotVerificationResult,
  ItemCategory,
  Report,
} from "../types/index.ts";

const ITEM_OPTIONS: { value: ItemCategory; label: string }[] = [
  { value: "blanket", label: "Blankets" },
  { value: "jacket", label: "Jackets" },
  { value: "sweater", label: "Sweaters" },
  { value: "shawl", label: "Shawls" },
  { value: "socks", label: "Warm Socks" },
];

const SLOT_HINTS = [
  "Angle 1: Person",
  "Angle 2: Street",
  "Angle 3: Landmark",
];

export function ReportFormPage() {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const {
    role,
    currentUserId,
    setRole,
    reports,
    userCoords,
    syncGlobalLocation,
    addReport,
    queueOfflineReport,
  } = useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>(
    () => userCoords || { lat: 23.0285, lng: 72.589 }
  );
  const [detectedArea, setDetectedArea] = useState<string>("");
  const [manualAreaOverride, setManualAreaOverride] = useState<boolean>(false);
  const [peopleCount, setPeopleCount] = useState(2);
  const [hasChildOrElderly, setHasChildOrElderly] = useState(false);
  const [needsMedicalHelp, setNeedsMedicalHelp] = useState(false);
  const [selectedNeeds, setSelectedNeeds] = useState<ItemCategory[]>(["blanket"]);
  const [note, setNote] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");

  const [photos, setPhotos] = useState<ExtractedPhotoPayload[]>([]);
  const [checkingAi, setCheckingAi] = useState(false);
  const [aiResult, setAiResult] = useState<AiSpotVerificationResult | null>(
    null
  );

  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<Report | null>(null);
  const [confirmTel, setConfirmTel] = useState<string | null>(null);

  const nearbyDuplicate = useMemo(() => {
    return reports.find(
      (r) =>
        r.status !== "resolved" &&
        haversineKm(pinCoords.lat, pinCoords.lng, r.lat, r.lng) <= 0.1
    );
  }, [reports, pinCoords]);

  const runAiVerification = async (
    targetPhotos: ExtractedPhotoPayload[] = photos,
    coordsOverride?: { lat: number; lng: number },
    areaOverride?: string
  ): Promise<AiSpotVerificationResult | null> => {
    const activeCoords = coordsOverride || pinCoords;
    const exifFromPhotos = targetPhotos.find((p) => p.exifCoords)?.exifCoords;

    setCheckingAi(true);
    try {
      const res = await reliefApi.verifyReportWithAi(
        {
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          approxArea: areaOverride ?? (manualAreaOverride ? detectedArea : undefined),
          note: note.trim() || undefined,
          peopleCount,
          needs: selectedNeeds,
          exifCoords: exifFromPhotos,
          images: targetPhotos.map((p) => ({
            imageBase64: p.base64,
            mimeType: p.mimeType,
            width: p.width,
            height: p.height,
            exifCoords: p.exifCoords,
          })),
        },
        role
      );

      setAiResult(res);
      if (res.detectedLat && res.detectedLng) {
        setPinCoords({ lat: res.detectedLat, lng: res.detectedLng });
      }
      if (res.suggestedAreaName && !manualAreaOverride) {
        setDetectedArea(res.suggestedAreaName);
      }

      if (res.markAsHelpNeededArea) {
        toast.success(
          `Location auto-detected (${res.suggestedAreaName}) & verified!`
        );
      } else {
        toast.error(res.reason || "Could not verify spot photos.");
      }
      return res;
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "AWS AI check could not run right now."
      );
      return null;
    } finally {
      setCheckingAi(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.info("Tap anywhere on the map to adjust the pin.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          lat: Math.round(pos.coords.latitude * 100000) / 100000,
          lng: Math.round(pos.coords.longitude * 100000) / 100000,
        };
        setPinCoords(nextCoords);
        setAiResult(null);
        void syncGlobalLocation(nextCoords);
        toast.success("Pin moved to your GPS location.");
        if (photos.length >= 2) {
          void runAiVerification(photos, nextCoords);
        }
      },
      () => {
        toast.info("Tap anywhere on the map to adjust the pin.");
      }
    );
  };

  const handleMultiPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = "";
    if (fileList.length === 0) return;

    const remainingSlots = 3 - photos.length;
    if (remainingSlots <= 0) {
      toast.info("Maximum 3 photos allowed. Remove one to replace it.");
      return;
    }

    const picked = fileList.slice(0, remainingSlots);
    const oversized = picked.find((f) => f.size > 12 * 1024 * 1024);
    if (oversized) {
      toast.error("Each photo must be under 12 MB.");
      return;
    }

    try {
      const processed = await Promise.all(picked.map(processSpotPhotoFile));
      const nextPhotos = [...photos, ...processed].slice(0, 3);
      setPhotos(nextPhotos);
      setAiResult(null);

      const exif = nextPhotos.find((p) => p.exifCoords)?.exifCoords;
      const nextCoords = exif || pinCoords;
      if (exif) {
        setPinCoords(exif);
        toast.success("GPS coordinates auto-detected from photo!");
      }

      if (nextPhotos.length >= 2) {
        await runAiVerification(nextPhotos, nextCoords);
      } else {
        toast.info("Add 1 more angle (2–3 photos total) to auto-verify.");
      }
    } catch {
      toast.error("Could not read one of the selected photos.");
    }
  };

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setAiResult(null);
  };

  const toggleNeed = (cat: ItemCategory) => {
    setSelectedNeeds((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photos.length < 2) {
      toast.error(
        "Please upload 2–3 photos showing the person needing help and street surroundings."
      );
      setStep(1);
      return;
    }
    if (selectedNeeds.length === 0) {
      toast.error("Please choose at least one item needed.");
      setStep(2);
      return;
    }

    setSubmitting(true);
    try {
      let verification = aiResult;
      if (!verification) {
        verification = await runAiVerification(photos, pinCoords);
      }

      if (!verification || !verification.markAsHelpNeededArea) {
        toast.error(
          verification?.reason ||
            "Not marked as Help Needed Area because AWS AI could not verify a genuine street need."
        );
        setSubmitting(false);
        return;
      }

      let reporter = currentUserId;
      if (role === "visitor") {
        await setRole("donor", "u_donor_riya");
        reporter = "u_donor_riya";
      }

      const finalArea =
        (manualAreaOverride && detectedArea.trim()) ||
        verification.suggestedAreaName ||
        detectedArea.trim() ||
        "Detected Street Zone";

      const payload = {
        lat: verification.detectedLat ?? pinCoords.lat,
        lng: verification.detectedLng ?? pinCoords.lng,
        approxArea: finalArea,
        peopleCount,
        hasChildOrElderly,
        needsMedicalHelp,
        needs: selectedNeeds,
        note: note.trim() || undefined,
        reportedBy: reporter,
        aiVerified: true,
        aiFlaggedHelpNeededArea: true,
        aiReason: verification.reason,
        aiConfidence: verification.confidence,
        photoDataUrl: photos[0]?.dataUrl,
        photoDataUrls: photos.map((p) => p.dataUrl),
        locationDetectionSource: verification.locationDetectionSource,
      };

      try {
        const created = await addReport(payload);
        if (created) {
          setSubmittedReport(created);
          toast.success("Area flagged as AI-Verified Help Needed Area!");
        }
      } catch {
        queueOfflineReport(payload);
        toast.info(t("reportOfflineQueued"));
        navigate("/");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyVoiceTextToForm = async (spokenText: string) => {
    setVoiceTranscript(spokenText);
    try {
      const parsed = await reliefApi.parseVoiceReport(spokenText, role);
      setPeopleCount(parsed.peopleCount);
      setHasChildOrElderly(parsed.hasChildOrElderly);
      setNeedsMedicalHelp(parsed.needsMedicalHelp);
      if (parsed.needs.length > 0) setSelectedNeeds(parsed.needs);
      if (parsed.detectedAreaHint && !manualAreaOverride) {
        setDetectedArea(parsed.detectedAreaHint);
      }
      if (!note.trim()) {
        setNote(spokenText);
      }
      toast.success(
        `Strands Voice Agent filled: ${parsed.peopleCount} people · ${parsed.needs.join(", ")}`
      );
    } catch {
      setNote(spokenText);
    }
  };

  const handleVoiceMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      toast.info(
        "Voice mic not supported in this browser — type a Hindi/Gujarati/English sentence below & tap Auto-Fill."
      );
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = lang === "hi" ? "hi-IN" : lang === "gu" ? "gu-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setVoiceListening(true);

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        void applyVoiceTextToForm(transcript);
      }
    };
    rec.onerror = () => {
      setVoiceListening(false);
      toast.error("Could not hear speech. Please try again or type below.");
    };
    rec.onend = () => {
      setVoiceListening(false);
    };
    rec.start();
  };

  if (submittedReport) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="midnight-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#16A34A] dark:text-[#4ADE80]">
            <CheckCircle2 className="w-7 h-7 shrink-0" strokeWidth={1.75} />
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink)]">
                Marked as Help Needed Area
              </h1>
              <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                {submittedReport.approxArea} · Live for volunteers on the map.
              </p>
            </div>
          </div>

          {submittedReport.aiReason && (
            <div className="p-4 bg-[var(--success-soft)] rounded-2xl text-xs space-y-1">
              <div className="font-bold text-[#16A34A] dark:text-[#4ADE80]">
                AWS AI Verification ({submittedReport.aiConfidence ?? 92}%)
              </div>
              <p className="text-[var(--ink)]">{submittedReport.aiReason}</p>
            </div>
          )}

          <div className="p-5 bg-[var(--danger-soft)] rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#E5484D] dark:text-[#FF6369]">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              Emergency? Call 108 or 112 right away
            </div>
            {confirmTel ? (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${confirmTel}`}
                  onClick={() => setConfirmTel(null)}
                  className="px-5 min-h-[44px] inline-flex items-center text-xs font-bold text-white bg-[#E5484D] rounded-full"
                >
                  Confirm Call {confirmTel}
                </a>
                <button
                  type="button"
                  onClick={() => setConfirmTel(null)}
                  className="px-5 min-h-[44px] text-xs font-semibold bg-[var(--surface)] rounded-full"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmTel("108")}
                  className="inline-flex items-center gap-1.5 px-5 min-h-[44px] text-xs font-bold text-white bg-[#E5484D] rounded-full"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call 108
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmTel("112")}
                  className="inline-flex items-center gap-1.5 px-5 min-h-[44px] text-xs font-bold bg-[var(--surface)] border border-[var(--line)] rounded-full"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call 112
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate("/map")}
              className="px-6 min-h-[46px] text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full"
            >
              See on Map
            </button>
            <button
              type="button"
              onClick={() => navigate("/reports")}
              className="px-6 min-h-[46px] text-xs font-semibold border border-[var(--line)] rounded-full"
            >
              Street Reports
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-3.5">
      {/* Header + 3-Step Progress Dots */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">Spot &amp; Pin</h1>
          <p className="text-xs text-[var(--ink-soft)]">
            Step {step}/3 ·{" "}
            {step === 1
              ? "Add 2–3 photos & auto-detect spot"
              : step === 2
              ? "Who needs help?"
              : "Review & alert volunteers"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {[1, 2, 3].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(s as 1 | 2 | 3)}
              aria-label={`Step ${s}`}
              className={`h-2 rounded-full transition-all ${
                s === step
                  ? "w-7 bg-[#111113] dark:bg-white"
                  : s < step
                  ? "w-3.5 bg-[var(--accent)]"
                  : "w-3.5 bg-[var(--line)]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Emergency Soft Red Strip */}
      <div className="px-3 py-2 rounded-xl bg-[var(--danger-soft)] border border-[#E5484D]/30 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#E5484D] dark:text-[#FF6369] inline-flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          Unconscious or hypothermia?
        </span>
        <a
          href="tel:108"
          className="px-3 py-1 rounded-full bg-[#E5484D] text-white font-bold whitespace-nowrap text-[11px]"
        >
          Call 108
        </a>
      </div>

      {/* STEP 1: Multi-Photo & Auto-Location + Map */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="midnight-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                  Upload 2–3 Outdoor Photos ({photos.length}/3)
                </div>
                <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                  Show the person needing help and street surroundings — not an indoor home.
                </p>
              </div>
              {photos.length < 3 && (
                <label className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  Add Photos
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    capture="environment"
                    onChange={handleMultiPhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((slotIdx) => {
                const photo = photos[slotIdx];
                if (photo) {
                  return (
                    <div
                      key={photo.id}
                      className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--line)] bg-[var(--surface-subtle)]"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={`Spot angle ${slotIdx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label={`Remove photo ${slotIdx + 1}`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      {photo.exifCoords && (
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 text-[10px] font-bold bg-[#16A34A] text-white rounded-full">
                          GPS
                        </span>
                      )}
                    </div>
                  );
                }

                return (
                  <label
                    key={slotIdx}
                    className="aspect-[4/3] rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface-subtle)] hover:opacity-85 cursor-pointer flex flex-col items-center justify-center p-2 text-center gap-1"
                  >
                    <Camera className="w-4 h-4 text-[var(--ink-soft)]" />
                    <span className="text-[11px] font-medium text-[var(--ink-soft)]">
                      {SLOT_HINTS[slotIdx]}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      capture="environment"
                      onChange={handleMultiPhotoChange}
                      className="hidden"
                    />
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void runAiVerification(photos, pinCoords)}
              disabled={checkingAi}
              className="w-full min-h-[46px] rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {checkingAi
                ? "AWS AI Auto-Detecting Location & Checking..."
                : "Auto-Detect Location & Verify Photos"}
            </button>

            {aiResult && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-2 ${
                  aiResult.markAsHelpNeededArea
                    ? "bg-[var(--success-soft)] border-[#16A34A]/35"
                    : "bg-[var(--danger-soft)] border-[#E5484D]/35"
                }`}
              >
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>
                    {aiResult.markAsHelpNeededArea
                      ? "Verified — Real Outdoor Need"
                      : aiResult.isStagedOrRichHome
                      ? "Rejected — Indoor / Staged Setting"
                      : "Needs 2–3 Valid Outdoor Photos"}
                  </span>
                  <span className="font-mono">{aiResult.confidence}%</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[var(--ink-soft)]">
                  <div>Photos: {aiResult.imageCount}/3</div>
                  <div>
                    Person visible: {aiResult.personVisible ? "Yes" : "No"}
                  </div>
                  <div>
                    Location: {aiResult.locationGenuine ? "Auto-detected" : "Outside zone"}
                  </div>
                  <div>
                    Street vs Home:{" "}
                    {aiResult.isStagedOrRichHome
                      ? "Indoor/Rich Home"
                      : aiResult.genuineStreetNeed
                      ? "Outdoor Need"
                      : "Unverified"}
                  </div>
                </div>
                <p className="text-[var(--ink)]">{aiResult.reason}</p>
                {aiResult.engineUsed && (
                  <div className="text-[11px] text-[var(--ink-soft)]">
                    Checked by {aiResult.engineUsed}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Map Pin + GPS Button */}
          <div className="midnight-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[var(--accent)]" />
                {detectedArea || "Tap map or use photo GPS"}
              </div>
              <button
                type="button"
                onClick={handleUseMyLocation}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full bg-[var(--surface-subtle)] text-xs font-semibold"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[var(--accent)]" />
                Use My GPS
              </button>
            </div>
            <ReliefLeafletMap
              center={pinCoords}
              zoom={14}
              heightClass="h-[260px]"
              pickerCoords={pinCoords}
              onPickCoords={(coords) => {
                setPinCoords(coords);
                setAiResult(null);
              }}
            />
          </div>

          {nearbyDuplicate && (
            <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />
              <div>
                <strong>Already reported nearby:</strong> {nearbyDuplicate.approxArea} (
                {nearbyDuplicate.peopleCount} people).
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (photos.length < 2) {
                toast.error("Please add at least 2 photos first.");
                return;
              }
              setStep(2);
            }}
            className="w-full min-h-[48px] rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            Next: Who Needs Help
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 2: Who Needs Help */}
      {step === 2 && (
        <div className="midnight-card p-4 sm:p-6 space-y-4">
          {/* Voice-to-Pin ("Bolo to Pin") Assistant */}
          <div className="p-3 rounded-[16px] bg-[var(--accent-soft)]/60 border border-[var(--accent)]/35 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--accent-ink)]">
                Bolo-to-Pin (Voice Auto-Fill · EN / हिं / ગુ)
              </span>
              <button
                type="button"
                onClick={handleVoiceMic}
                className={`px-3 h-8 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
                  voiceListening
                    ? "bg-[#E5484D] text-white"
                    : "bg-[#111113] dark:bg-white text-white dark:text-zinc-950"
                }`}
              >
                {voiceListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    {t("listening")}
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    {t("speakHelp")}
                  </>
                )}
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder='e.g. "Kalupur gate par 4 log aur 2 bachche hain, 4 kambal chahiye"'
                className="flex-1 min-w-0 px-3 h-9 text-xs border border-[var(--line)] rounded-xl bg-[var(--surface)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (voiceTranscript.trim()) {
                    void applyVoiceTextToForm(voiceTranscript);
                  }
                }}
                className="px-3 h-9 rounded-xl bg-[var(--accent)] text-zinc-950 text-[11px] font-bold whitespace-nowrap"
              >
                Auto-Fill
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-[var(--ink-soft)]">
              How many people need clothes or blankets?
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
                className="w-11 h-11 rounded-full border border-[var(--line)] text-base font-bold bg-[var(--surface-subtle)]"
              >
                -
              </button>
              <span className="w-10 text-center font-mono text-xl font-bold tabular-nums">
                {peopleCount}
              </span>
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.min(50, c + 1))}
                className="w-11 h-11 rounded-full border border-[var(--line)] text-base font-bold bg-[var(--surface-subtle)]"
              >
                +
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3.5 p-4 border border-[var(--line)] rounded-2xl cursor-pointer bg-[var(--bg)]">
              <input
                type="checkbox"
                checked={hasChildOrElderly}
                onChange={(e) => setHasChildOrElderly(e.target.checked)}
                className="w-5 h-5 accent-[#F59E0B]"
              />
              <div>
                <div className="text-sm font-bold">Child or elderly person is there</div>
                <div className="text-xs text-[var(--ink-soft)]">
                  Moves this spot higher in the volunteer queue
                </div>
              </div>
            </label>

            <label className="flex items-center gap-3.5 p-4 border border-[#E5484D]/35 rounded-2xl cursor-pointer bg-[var(--danger-soft)]">
              <input
                type="checkbox"
                checked={needsMedicalHelp}
                onChange={(e) => setNeedsMedicalHelp(e.target.checked)}
                className="w-5 h-5 accent-[#E5484D]"
              />
              <div>
                <div className="text-sm font-bold text-[#E5484D] dark:text-[#FF6369]">
                  Shivering badly / looks unwell
                </div>
                <div className="text-xs text-[var(--ink-soft)]">
                  Flags urgent medical attention (hypothermia risk)
                </div>
              </div>
            </label>
          </div>

          <div className="space-y-2.5">
            <span className="text-xs font-bold text-[var(--ink-soft)]">
              What do they need?
            </span>
            <div className="flex flex-wrap gap-2">
              {ITEM_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  active={selectedNeeds.includes(opt.value)}
                  onClick={() => toggleNeed(opt.value)}
                >
                  {opt.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-note" className="text-xs font-bold text-[var(--ink-soft)]">
              Quick Note (Optional)
            </label>
            <input
              id="report-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Sitting near tea stall opposite gate"
              className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)]"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-6 min-h-[48px] rounded-full border border-[var(--line)] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 min-h-[48px] rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              Review Report
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Review & Submit */}
      {step === 3 && (
        <form onSubmit={handleSubmit} className="midnight-card p-6 space-y-5">
          <div className="p-4 bg-[var(--surface-subtle)] rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--ink-soft)]">
                Auto-Detected Landmark
              </span>
              <button
                type="button"
                onClick={() => setManualAreaOverride((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-ink)]"
              >
                <Pencil className="w-3 h-3" />
                {manualAreaOverride ? "Lock Auto Name" : "Edit"}
              </button>
            </div>
            {manualAreaOverride ? (
              <input
                type="text"
                value={detectedArea}
                onChange={(e) => setDetectedArea(e.target.value)}
                className="w-full px-3.5 min-h-[42px] text-sm bg-[var(--surface)] border border-[var(--line)] rounded-xl"
              />
            ) : (
              <div className="text-base font-bold">
                {detectedArea || aiResult?.suggestedAreaName || "Detected Street Zone"}
              </div>
            )}
            <div className="text-[11px] font-mono text-[var(--ink-soft)]">
              {pinCoords.lat.toFixed(4)}, {pinCoords.lng.toFixed(4)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {photos.map((p, i) => (
              <img
                key={p.id}
                src={p.dataUrl}
                alt={`Review spot ${i + 1}`}
                className="aspect-[4/3] w-full object-cover rounded-2xl border border-[var(--line)]"
              />
            ))}
          </div>

          <div className="text-xs space-y-1 text-[var(--ink-soft)]">
            <div>
              People: <strong className="text-[var(--ink)]">{peopleCount}</strong> ·
              Needs:{" "}
              <strong className="text-[var(--ink)] capitalize">
                {selectedNeeds.join(", ")}
              </strong>
            </div>
            <div>
              Priority flags:{" "}
              <strong className="text-[var(--ink)]">
                {[
                  hasChildOrElderly && "Child/Elderly",
                  needsMedicalHelp && "Urgent Medical",
                ]
                  .filter(Boolean)
                  .join(", ") || "Standard cold need"}
              </strong>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-6 min-h-[48px] rounded-full border border-[var(--line)] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="submit"
              disabled={submitting || checkingAi}
              className="flex-1 min-h-[48px] rounded-full bg-[#111113] dark:bg-white text-white dark:text-zinc-950 text-sm font-bold disabled:opacity-50"
            >
              {submitting || checkingAi
                ? "Verifying & Marking..."
                : "Mark Help Needed Area"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
