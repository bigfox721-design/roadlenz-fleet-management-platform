import { useMemo, useRef, useState, useEffect } from "react";
import {
  Building2,
  CalendarClock,
  ChevronDown,
  Database,
  HardDrive,
  ListFilter,
  Search,
  Truck,
  Check,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { CompanyName, Vehicle } from "@/types/fleet";
import { COMPANIES } from "@/data/vehicles";
import {
  DEVICE_STATE_META,
  PRESETS,
  SOURCES,
  deviceSerial,
  deviceState,
  fromInputs,
  presetWindow,
  toDateInput,
  toTimeInput,
  type RecordingSource,
  type TimePreset,
} from "@/data/playback";

/*
 * RECORDING SEARCH — the retrieval form.
 *
 * Every control feeds the query that `fetchRecordingIndex` receives; nothing here
 * is decorative. The form is independently scrollable and the search button is
 * pinned to the bottom, so it stays reachable on a short viewport.
 */

export interface SearchForm {
  company: CompanyName | "all";
  plate: string;
  source: RecordingSource;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
}

interface Props {
  vehicles: Vehicle[];
  form: SearchForm;
  onChange: (next: SearchForm) => void;
  onSearch: () => void;
  searching: boolean;
  /** Set once at least one search ran, so the button can say "Search". */
  searched: boolean;
  /** Validation message shown above the button. */
  error: string | null;
  width?: number;
}

type Scope = "vehicle" | "company";

export function RecordingSearchSidebar({ vehicles, form, onChange, onSearch, searching, searched, error, width = 280 }: Props) {
  const [scope, setScope] = useState<Scope>("vehicle");

  const vehicle = vehicles.find((v) => v.plate === form.plate) ?? null;
  const companyCount = form.company === "all" ? vehicles.length : vehicles.filter((v) => v.company === form.company).length;

  const patch = (p: Partial<SearchForm>) => onChange({ ...form, ...p });

  const applyPreset = (preset: TimePreset["key"]) => {
    if (preset === "custom") return;
    const w = presetWindow(preset);
    patch({
      fromDate: toDateInput(w.fromMs),
      fromTime: toTimeInput(w.fromMs),
      toDate: toDateInput(w.toMs),
      toTime: toTimeInput(w.toMs),
    });
  };

  const fromMs = fromInputs(form.fromDate, form.fromTime);
  const toMs = fromInputs(form.toDate, form.toTime);
  const windowInvalid = !(fromMs < toMs);

  return (
    <aside
      className="flex shrink-0 flex-col border-r border-navy-200 bg-white"
      style={{ width }}
      aria-label="Recording search"
    >
      {/* Header */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-navy-200 px-3">
        <Search className="size-3.5 text-electric-600" />
        <h2 className="text-base font-semibold text-navy-900">Recording Search</h2>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        {/* Scope switch */}
        <div className="flex gap-1.5 px-3 pt-2.5">
          {(
            [
              { key: "vehicle", label: "Vehicle", icon: Truck },
              { key: "company", label: "Company", icon: Building2 },
            ] as const
          ).map((s) => {
            const Icon = s.icon;
            const active = scope === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setScope(s.key)}
                aria-pressed={active}
                className={cn(
                  "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold transition-colors [&_svg]:size-3.5",
                  active
                    ? "border-electric-500 bg-electric-500 text-white"
                    : "border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
                )}
              >
                <Icon />
                {s.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5 px-3 py-2.5">
          {scope === "vehicle" ? (
            <>
              <VehiclePicker
                vehicles={vehicles}
                plate={form.plate}
                onPick={(plate) => patch({ plate })}
              />

              {/* Compact selected-vehicle details */}
              <div className="rounded-md border border-electric-100 bg-electric-50 px-2 py-1.5">
                <div className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-electric-800">
                  <Truck className="size-3.5 text-electric-600" /> Vehicle Details
                </div>
                <div className="truncate pl-5 text-xs font-semibold text-navy-900">{vehicle?.plate ?? "Choose a vehicle"} · {vehicle?.company ?? ""}</div>
                {vehicle && <div className="mt-0.5 flex items-center gap-1.5 pl-5 text-xs text-navy-600"><span className={cn("size-1.5 rounded-full", vehicle.status === "offline" ? "bg-slate-400" : "bg-green-500")} />{vehicle.status === "offline" ? "Offline" : "Online"}</div>}
              </div>
            </>
          ) : (
            <CompanyPicker
              company={form.company}
              count={companyCount}
              onPick={(company) => {
                patch({ company });
                /* Keep the current plate if it still belongs to the company. */
                if (company !== "all" && vehicle && vehicle.company !== company) {
                  const first = vehicles.find((v) => v.company === company);
                  if (first) patch({ company, plate: first.plate });
                }
              }}
            />
          )}

          <Field icon={HardDrive} label="Recording Source">
            <SelectBox
              ariaLabel="Recording source"
              value={form.source}
              onChange={(v) => patch({ source: v as RecordingSource })}
              options={SOURCES.map((s) => ({
                value: s.id,
                label: s.label,
                disabled: !s.available,
                hint: s.available ? undefined : "Not available",
              }))}
            />
          </Field>

          <Field icon={Database} label="Device Information">
            <div className="flex items-center gap-1.5 rounded-md border border-navy-200 bg-navy-50 px-2 py-1.5">
              <span className="shrink-0 text-xs text-navy-500">MDVR - SN:</span>
              <span className="font-mono text-xs font-semibold tabular-nums text-navy-800">
                {vehicle ? deviceSerial(vehicle) : "—"}
              </span>
              {vehicle && (
                <span
                  className={cn(
                    "ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold",
                    DEVICE_STATE_META[deviceState(vehicle)].text
                  )}
                  title={`Device reports ${DEVICE_STATE_META[deviceState(vehicle)].label.toLowerCase()}`}
                >
                  <span className={cn("size-1.5 rounded-full", DEVICE_STATE_META[deviceState(vehicle)].dot)} />
                  {DEVICE_STATE_META[deviceState(vehicle)].label}
                </span>
              )}
            </div>
          </Field>

          <Field icon={CalendarClock} label="Start Date & Time">
            <div className="flex gap-1.5">
              <Input
                type="date"
                aria-label="Start date"
                value={form.fromDate}
                onChange={(e) => patch({ fromDate: e.target.value })}
                className="h-7 flex-1 px-1.5 text-xs"
              />
              <Input
                type="time"
                aria-label="Start time"
                value={form.fromTime}
                onChange={(e) => patch({ fromTime: e.target.value })}
                className="h-7 w-[76px] px-1.5 text-xs tabular-nums"
              />
            </div>
          </Field>

          <Field icon={CalendarClock} label="End Date & Time">
            <div className="flex gap-1.5">
              <Input
                type="date"
                aria-label="End date"
                value={form.toDate}
                onChange={(e) => patch({ toDate: e.target.value })}
                className="h-7 flex-1 px-1.5 text-xs"
              />
              <Input
                type="time"
                aria-label="End time"
                value={form.toTime}
                onChange={(e) => patch({ toTime: e.target.value })}
                className="h-7 w-[76px] px-1.5 text-xs tabular-nums"
              />
            </div>
          </Field>

          {/* Quick presets */}
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p.key)}
                title={
                  p.key === "custom"
                    ? "Type any window with the date and time fields above"
                    : `Set the window to the last ${p.label.toLowerCase()} of the recorded day`
                }
                className={cn(
                  "h-6 rounded-sm border px-1.5 text-xs font-medium transition-colors",
                  p.key === "custom"
                    ? "border-electric-300 bg-white text-electric-700 hover:bg-electric-50"
                    : "border-navy-200 bg-white text-navy-700 hover:border-navy-300 hover:bg-navy-50"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {windowInvalid && (
            <p className="rounded-sm border border-orange-200 bg-orange-50 px-2 py-1 text-xs leading-4 text-orange-700">
              The end of the window must be after its start.
            </p>
          )}
          {error && (
            <p className="rounded-sm border border-red-200 bg-red-50 px-2 py-1 text-xs leading-4 text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>

      {/* Pinned action */}
      <div className="shrink-0 border-t border-navy-200 bg-white p-2.5">
        <Button
          onClick={onSearch}
          disabled={searching || !form.plate || windowInvalid}
          className="h-8 w-full gap-1.5 text-xs"
          title={
            !form.plate
              ? "Select a vehicle first"
              : windowInvalid
                ? "Fix the search window first"
                : "Load the recording index for this vehicle and window"
          }
        >
          <Search className="size-3.5" />
          {searching ? "Searching…" : searched ? "Search Recordings" : "Search Recordings"}
        </Button>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** Labelled section with a leading icon, matching the reference sidebar. */
function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Search;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-800">
        <Icon className="size-3.5 text-navy-500" />
        {label}
      </div>
      {children}
    </div>
  );
}

function SelectBox({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; disabled?: boolean; hint?: string }[];
  ariaLabel: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className="h-7 w-full appearance-none rounded-md border border-navy-200 bg-white pl-2 pr-6 text-xs font-medium text-navy-800 outline-none hover:border-navy-300 focus:border-electric-400"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
            {o.hint ? ` — ${o.hint}` : ""}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 size-3 -translate-y-1/2 text-navy-400" />
    </div>
  );
}

/** Searchable vehicle dropdown: a button that opens a filtered list. */
function VehiclePicker({
  vehicles,
  plate,
  onPick,
}: {
  vehicles: Vehicle[];
  plate: string;
  onPick: (plate: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const selected = vehicles.find((v) => v.plate === plate) ?? null;

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/\s+/g, "");
    if (!q) return vehicles.slice(0, 40);
    return vehicles
      .filter(
        (v) =>
          v.plate.includes(q) ||
          v.deviceNo.includes(q) ||
          v.company.toUpperCase().includes(q)
      )
      .slice(0, 40);
  }, [vehicles, query]);

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Select vehicle for recording search"
        aria-expanded={open}
        className="flex h-7 w-full items-center gap-1.5 rounded-md border border-navy-200 bg-white px-2 text-left text-xs font-semibold text-navy-900 hover:border-navy-300"
      >
        <Truck className="size-3.5 shrink-0 text-navy-500" />
        <span className="min-w-0 flex-1 truncate">
          {selected ? `${selected.plate} · ${selected.company}` : "Select a vehicle"}
        </span>
        <ChevronDown className="size-3 shrink-0 text-navy-400" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-8 z-[900] overflow-hidden rounded-md border border-navy-200 bg-white shadow-lg">
          <div className="border-b border-navy-100 p-1.5">
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search plate, device or company…"
              aria-label="Search vehicles"
              className="h-6 w-full px-1.5 text-xs"
            />
          </div>
          <div className="scroll-thin max-h-56 overflow-y-auto py-0.5">
            {results.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-navy-500">No vehicle matches.</p>
            ) : (
              results.map((v) => (
                <button
                  key={v.plate}
                  type="button"
                  onClick={() => {
                    onPick(v.plate);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full items-center gap-1.5 px-2 py-1 text-left text-xs hover:bg-navy-50",
                    v.plate === plate && "bg-electric-50"
                  )}
                >
                  {v.plate === plate ? (
                    <Check className="size-3 shrink-0 text-electric-600" />
                  ) : (
                    <span className="size-1.5 shrink-0 rounded-full bg-navy-300" />
                  )}
                  <span className="font-semibold text-navy-900">{v.plate}</span>
                  <span className="truncate text-xs text-navy-500">{v.company}</span>
                  <span className="ml-auto shrink-0 text-xs text-navy-400">{v.cameras.length} cam</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CompanyPicker({
  company,
  count,
  onPick,
}: {
  company: CompanyName | "all";
  count: number;
  onPick: (c: CompanyName | "all") => void;
}) {
  return (
    <div className="space-y-1">
      <Field icon={ListFilter} label="Company Filter">
        <SelectBox
          ariaLabel="Company filter"
          value={company}
          onChange={(v) => onPick(v as CompanyName | "all")}
          options={[
            { value: "all", label: "All companies" },
            ...COMPANIES.map((c) => ({ value: c, label: c })),
          ]}
        />
      </Field>
      <p className="flex items-center gap-1 text-xs text-navy-500">
        <Building2 className="size-3" />
        Fleet scope: {count} vehicle{count === 1 ? "" : "s"}
      </p>
    </div>
  );
}
