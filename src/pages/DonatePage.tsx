import {
  CheckCircle2,
  HandHeart,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "../components/common/RouterContext.tsx";
import { HeroWavePattern } from "../components/ui/MidnightUI.tsx";
import { DEMO_USERS } from "../data/seed.ts";
import {
  AREA_COORDINATES,
  findNearestPlace,
  formatDistance,
} from "../lib/geo.ts";
import { reliefApi } from "../services/api.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { AgeGroup, Bundle, BundleItem, ItemCategory } from "../types/index.ts";

export function DonatePage() {
  const { search, navigate } = useRouter();
  const { role, currentUserId, setRole, places, needs, addBundle, userCoords } =
    useAppStore();

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const initialCategory = (params.get("category") as ItemCategory) || "blanket";
  const initialAge = (params.get("age") as AgeGroup) || "any";
  const initialNeedId = params.get("needId") || "";

  const currentUser = DEMO_USERS.find((u) => u.id === currentUserId);

  const [donorName, setDonorName] = useState(
    currentUser?.role === "donor" ? currentUser.name : "Riya Shah"
  );
  const [pickupArea, setPickupArea] = useState("Navrangpura");
  const [condition, setCondition] = useState<"new" | "good" | "used">("good");
  const [targetNeedId, setTargetNeedId] = useState(initialNeedId);
  const [note, setNote] = useState("");
  const [smartText, setSmartText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdBundle, setCreatedBundle] = useState<Bundle | null>(null);

  const [items, setItems] = useState<BundleItem[]>([
    { category: initialCategory, ageGroup: initialAge, quantity: 5 },
  ]);

  const collectionHubs = useMemo(
    () =>
      places.filter(
        (p) =>
          p.verified &&
          (p.type === "collection_point" ||
            p.type === "ngo" ||
            p.type === "shelter")
      ),
    [places]
  );

  const areaCenter =
    userCoords || AREA_COORDINATES[pickupArea] || AREA_COORDINATES.Navrangpura;
  const nearestHub = useMemo(
    () => findNearestPlace(areaCenter.lat, areaCenter.lng, collectionHubs),
    [areaCenter, collectionHubs]
  );

  const handleSmartParse = async () => {
    if (!smartText.trim()) return;
    setParsing(true);
    try {
      const res = await reliefApi.parseDonationText(smartText, role);
      if (res.parsedItems.length === 0) {
        toast.info('Try typing like: "5 blankets and 3 kids jackets"');
      } else {
        setItems(res.parsedItems);
        toast.success(`Filled ${res.parsedItems.length} item(s) automatically.`);
      }
    } finally {
      setParsing(false);
    }
  };

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { category: "blanket", ageGroup: "any", quantity: 2 },
    ]);
  };

  const updateItem = (idx: number, patch: Partial<BundleItem>) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nearestHub) return;
    setSubmitting(true);
    try {
      if (role === "visitor") {
        await setRole("donor", "u_donor_riya");
      }
      const created = await addBundle({
        donorName: donorName.trim() || "Riya Shah",
        pickupPlaceId: nearestHub.item.id,
        items,
        condition,
        note: note.trim() || undefined,
        targetNeedId: targetNeedId || undefined,
      });
      if (created) {
        setCreatedBundle(created);
        toast.success("Thank you! Your donation is ready for pickup.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (createdBundle && nearestHub) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="midnight-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#16A34A] dark:text-[#4ADE80]">
            <CheckCircle2 className="w-7 h-7 shrink-0" strokeWidth={1.75} />
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink)]">
                Donation Posted
              </h1>
              <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                Volunteers nearby can now claim and deliver it.
              </p>
            </div>
          </div>

          <div className="p-4 bg-[var(--surface-subtle)] rounded-2xl space-y-1 text-sm">
            <div className="text-xs font-semibold text-[var(--ink-soft)]">
              Closest Drop-Off Hub ({formatDistance(nearestHub.distanceKm)})
            </div>
            <div className="font-bold">{nearestHub.item.name}</div>
            <div className="text-xs text-[var(--ink-soft)]">
              {nearestHub.item.address} · {nearestHub.item.hours}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate("/bundles")}
              className="px-6 min-h-[48px] text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white rounded-full"
            >
              See Pickup Queue
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedBundle(null);
                setSmartText("");
                setNote("");
              }}
              className="px-6 min-h-[48px] text-xs font-semibold border border-[var(--line)] rounded-full"
            >
              Donate More Items
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-3.5">
      {/* Compact Dark Hero Header */}
      <section className="relative overflow-hidden bg-[#111113] dark:bg-[#1F1F23] text-white rounded-[20px] p-3.5 space-y-1">
        <HeroWavePattern />
        <div className="relative z-10 flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
          <HandHeart className="w-3.5 h-3.5" strokeWidth={1.75} />
          Warmth Donation
        </div>
        <h1 className="relative z-10 text-[22px] font-bold tracking-tight leading-tight">
          Donate Blankets &amp; Clothes
        </h1>
        <p className="relative z-10 text-[12px] text-zinc-300">
          Match your warm items to the nearest verified Ahmedabad hub.
        </p>
      </section>

      {/* Strands Smart Parser */}
      <div className="midnight-card p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
          Quick Type Auto-Fill
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={smartText}
            onChange={(e) => setSmartText(e.target.value)}
            placeholder='Try: "5 blankets and 3 kids jackets"'
            className="flex-1 px-3 h-10 text-[13px] border border-[var(--line)] rounded-xl bg-[var(--bg)] text-[var(--ink)] focus:outline-2 focus:outline-[var(--accent)]"
          />
          <button
            type="button"
            onClick={handleSmartParse}
            disabled={parsing || !smartText.trim()}
            className="px-4 h-10 text-xs font-bold text-white dark:text-zinc-950 bg-[#111113] dark:bg-white disabled:opacity-50 rounded-full whitespace-nowrap"
          >
            {parsing ? "Filling..." : "Auto-Fill"}
          </button>
        </div>
      </div>

      {/* Donation Form */}
      <form onSubmit={handleSubmit} className="midnight-card p-3 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="donor-name" className="text-xs font-semibold text-[var(--ink-soft)]">
              Your Name
            </label>
            <input
              id="donor-name"
              type="text"
              required
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pickup-area" className="text-xs font-semibold text-[var(--ink-soft)]">
              Your Area
            </label>
            <select
              id="pickup-area"
              value={pickupArea}
              onChange={(e) => setPickupArea(e.target.value)}
              className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            >
              {Object.keys(AREA_COORDINATES).map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Items */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-soft)]">
              Items to Donate
            </span>
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-ink)]"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              Add item
            </button>
          </div>

          {items.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 gap-2 items-center p-2.5 bg-[var(--surface-subtle)] rounded-2xl"
            >
              <select
                value={item.category}
                onChange={(e) =>
                  updateItem(idx, { category: e.target.value as ItemCategory })
                }
                aria-label="Item type"
                className="col-span-5 sm:col-span-4 px-3 min-h-[40px] text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="blanket">Blankets</option>
                <option value="jacket">Jackets</option>
                <option value="sweater">Sweaters</option>
                <option value="socks">Socks</option>
                <option value="shawl">Shawls</option>
              </select>

              <select
                value={item.ageGroup}
                onChange={(e) =>
                  updateItem(idx, { ageGroup: e.target.value as AgeGroup })
                }
                aria-label="Size group"
                className="col-span-4 sm:col-span-4 px-3 min-h-[40px] text-xs font-medium border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="any">Any Size</option>
                <option value="kids">Kids</option>
                <option value="adult">Adults</option>
              </select>

              <input
                type="number"
                min={1}
                max={500}
                value={item.quantity}
                onChange={(e) =>
                  updateItem(idx, {
                    quantity: Math.max(1, parseInt(e.target.value || "1", 10)),
                  })
                }
                aria-label="Quantity"
                className="col-span-2 sm:col-span-3 px-3 min-h-[40px] text-xs font-semibold border border-[var(--line)] rounded-xl bg-[var(--surface)] text-[var(--ink)] tabular-nums"
              />

              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={items.length <= 1}
                aria-label="Remove item"
                className="col-span-1 flex justify-center text-[var(--ink-soft)] hover:text-[#E5484D] disabled:opacity-30 min-h-[40px] items-center"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="condition" className="text-xs font-semibold text-[var(--ink-soft)]">
              Condition
            </label>
            <select
              id="condition"
              value={condition}
              onChange={(e) =>
                setCondition(e.target.value as "new" | "good" | "used")
              }
              className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="new">New / Unused</option>
              <option value="good">Clean &amp; Gently Used</option>
              <option value="used">Used (Clean &amp; Intact)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="target-need" className="text-xs font-semibold text-[var(--ink-soft)]">
              Target Shelter (Optional)
            </label>
            <select
              id="target-need"
              value={targetNeedId}
              onChange={(e) => setTargetNeedId(e.target.value)}
              className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="">Wherever needed most</option>
              {needs
                .filter((n) => n.quantityFulfilled < n.quantityNeeded)
                .map((n) => {
                  const p = places.find((pl) => pl.id === n.placeId);
                  return (
                    <option key={n.id} value={n.id}>
                      {p?.name} — {n.category} ({n.priority})
                    </option>
                  );
                })}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="donor-note" className="text-xs font-semibold text-[var(--ink-soft)]">
            Note for Volunteer (Optional)
          </label>
          <input
            id="donor-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Packed in 2 bags, available after 6 PM"
            className="w-full px-4 min-h-[46px] text-sm border border-[var(--line)] rounded-2xl bg-[var(--bg)] text-[var(--ink)]"
          />
        </div>

        {nearestHub && (
          <div className="p-4 bg-[var(--accent-soft)] rounded-2xl flex items-start gap-3 text-xs">
            <MapPin className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <div className="font-bold text-[var(--ink)]">
                Closest hub: {nearestHub.item.name} ({formatDistance(nearestHub.distanceKm)})
              </div>
              <div className="text-[var(--ink-soft)] mt-0.5">
                {nearestHub.item.address}
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] text-sm font-bold text-zinc-950 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 rounded-full transition-opacity"
        >
          {submitting ? "Posting Donation..." : "Post Donation"}
        </button>
      </form>
    </div>
  );
}
