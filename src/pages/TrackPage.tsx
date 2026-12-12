import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Expand,
  Gauge,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  PauseCircle,
  Play,
  Plus,
  Route as RouteIcon,
  SignalHigh,
  Crosshair,
  Layers,
  Loader2,
  AlertTriangle,
  Check,
  Map as MapIcon,
  Satellite,
  Grid3x3,
  ArrowRight,
} from "lucide-react";
import type { Map as LeafletMap } from "leaflet";
import { useFleet } from "@/context/FleetContext";
import { buildLiveTrack, buildTrackHistory, type GpsRecord, type TrackHistory } from "@/data/trackHistory";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TrackSidebar } from "@/components/track/TrackSidebar";
import { TrackRouteMap, type MapType, routeEndpoints } from "@/components/track/TrackRouteMap";
import { PlaybackBar, type PlaybackSpeed } from "@/components/track/PlaybackBar";
import { TrackTabs, fmtDuration } from "@/components/track/TrackTabs";

/** Local midnight today, epoch ms. */
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function MetricCard({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof MapPin;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-navy-200 bg-white px-2.5 py-1">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-electric-50 text-electric-600">
        <Icon className="size-3" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-[14px] font-semibold leading-4 tabular-nums text-navy-900">{value}</div>
        <div className="truncate text-[9.5px] leading-3 text-navy-500">{label}</div>
      </div>
    </div>
  );
}

/**
 * Track module: History / Live mode, route analytics, the recorded route on the
 * map with S/E/P markers, a playback timeline and the trip information tabs.
 *
 * The GPS records come from `buildTrackHistory()`, which currently synthesises a
 * deterministic journey per vehicle because no historical GPS store is
 * connected. Replace that function with the tracking API and this page needs no
 * further changes.
 */
export function TrackPage() {
  const { vehicles, selectedPlate, selectVehicle } = useFleet();

  const [plate, setPlate] = useState(selectedPlate);
  const [mode, setMode] = useState<"history" | "live">("history");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mapType, setMapType] = useState<MapType>("map");
  const [follow, setFollow] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showStops, setShowStops] = useState(true);
  const [showGaps, setShowGaps] = useState(true);
  const [showArrows, setShowArrows] = useState(true);
  const [selectedStop, setSelectedStop] = useState<number | null>(null);

  /* On short screens tighten gutters first, so the map keeps its height. */
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerHeight <= 700
  );
  useEffect(() => {
    const onResize = () => setCompact(window.innerHeight <= 700);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);



  /* The range the operator is composing in the toolbar (not yet applied). */
  const now = Date.now();
  const [from, setFrom] = useState(() => toLocalInput(startOfToday()));
  const [to, setTo] = useState(() => toLocalInput(now));

  /* The range actually loaded. History is only replaced by Load Route, a preset
     or a vehicle change — so the toolbar can be edited without the map jumping. */
  const [loaded, setLoaded] = useState<{ plate: string; windowStartMs: number; windowEndMs: number }>(() => ({
    plate,
    windowStartMs: startOfToday(),
    windowEndMs: now,
  }));

  const [history, setHistory] = useState<TrackHistory>(() =>
    buildTrackHistory(vehicles.find((v) => v.plate === plate) ?? vehicles[0], {
      windowStartMs: startOfToday(),
      windowEndMs: now,
    })
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* Playback */
  const [index, setIndex] = useState(history.records.length - 1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const mapRef = useRef<LeafletMap | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [fitKey, setFitKey] = useState(0);

  /* Guards against a stale response overwriting a newer request. */
  const requestId = useRef(0);

  const vehicle = vehicles.find((v) => v.plate === plate) ?? vehicles[0];
  const cursor: GpsRecord | null = history.records[Math.min(index, history.records.length - 1)] ?? null;
  const { start, end } = routeEndpoints(history);

  /**
   * Fetch and render the route for an explicit range.
   *
   * This is the single code path used by Load Route, every preset button, the
   * vehicle selector and Live mode, so the toolbar, the map, the metrics and the
   * stop markers can never disagree about which range is displayed.
   */
  const loadRoute = useCallback(
    (nextPlate: string, windowStartMs: number, windowEndMs: number, nextMode: "history" | "live" = "history") => {
      const id = ++requestId.current;
      const v = vehicles.find((x) => x.plate === nextPlate) ?? vehicles[0];

      setLoading(true);
      setError(null);

      /* One animation frame keeps the spinner honest without a fake delay; the
         guard below drops the result if a newer request has since started. */
      const run = () => {
        try {
          const next = nextMode === "live" ? buildLiveTrack(v) : buildTrackHistory(v, { windowStartMs, windowEndMs });
          if (id !== requestId.current) return; // stale — a newer request won

          if (nextMode === "history" && (next.records.length === 0 || next.endMs <= next.startMs)) {
            setError("No GPS records were returned for this vehicle and range.");
            setHistory(next);
            setIndex(0);
            return;
          }

          setHistory(next);
          setLoaded({ plate: nextPlate, windowStartMs, windowEndMs });
          setIndex(nextMode === "live" ? 0 : Math.max(0, next.records.length - 1));
          setPlaying(false);
          setSelectedStop(null);
          setFitKey((k) => k + 1);
        } catch (e) {
          if (id !== requestId.current) return;
          setError(e instanceof Error ? e.message : "The route could not be loaded.");
        } finally {
          if (id === requestId.current) setLoading(false);
        }
      };

      if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
      else run();
    },
    [vehicles]
  );

  /* Selecting a vehicle keeps the current mode and range. */
  const handleSelectVehicle = (nextPlate: string) => {
    setPlate(nextPlate);
    selectVehicle(nextPlate);
    setFrom(toLocalInput(loaded.windowStartMs));
    setTo(toLocalInput(loaded.windowEndMs));
    loadRoute(nextPlate, loaded.windowStartMs, loaded.windowEndMs, mode);
  };

  /* History / Live. Switching preserves the vehicle; Live re-centres on the
     vehicle's current fix, History returns to the range in the toolbar. */
  const switchMode = (next: "history" | "live") => {
    setMode(next);
    setPlaying(false);
    if (next === "live") {
      loadRoute(plate, loaded.windowStartMs, loaded.windowEndMs, "live");
    } else {
      loadRoute(plate, loaded.windowStartMs, loaded.windowEndMs, "history");
    }
  };

  /* Playback clock: advances one GPS record at the chosen rate. */
  useEffect(() => {
    if (!playing) return;
    const interval = Math.max(80, 900 / speed);
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i >= history.records.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, interval);
    return () => window.clearInterval(id);
  }, [playing, speed, history]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await wrapperRef.current?.requestFullscreen();
    } catch {
      /* blocked by the embedding context */
    }
  };

  /**
   * Presets are computed from the real clock, not from the loaded data window,
   * and each one immediately loads the route it describes.
   */
  const applyPreset = (preset: "today" | "yesterday" | "24h" | "7d") => {
    const end = Date.now();
    let start: number;

    if (preset === "today") {
      start = startOfToday();
    } else if (preset === "yesterday") {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      y.setHours(0, 0, 0, 0);
      start = y.getTime();
      const endOfYesterday = start + 24 * 60 * 60_000 - 1;
      setFrom(toLocalInput(start));
      setTo(toLocalInput(endOfYesterday));
      setMode("history");
      loadRoute(plate, start, endOfYesterday, "history");
      return;
    } else if (preset === "24h") {
      start = end - 24 * 60 * 60_000;
    } else {
      start = end - 7 * 24 * 60 * 60_000;
    }

    setFrom(toLocalInput(start));
    setTo(toLocalInput(end));
    setMode("history");
    loadRoute(plate, start, end, "history");
  };

  /** Load Route uses exactly what is in the From/To fields. */
  const onLoadRoute = () => {
    const start = new Date(from).getTime();
    const end = new Date(to).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      setError("Enter a valid From and To date and time.");
      return;
    }
    if (end <= start) {
      setError("The To time must be after the From time.");
      return;
    }
    setMode("history");
    loadRoute(plate, start, end, "history");
  };

  const metrics = useMemo(
    () => [
      { icon: RouteIcon, value: `${history.distanceKm} km`, label: "Distance Travelled" },
      { icon: Gauge, value: `${history.maxSpeed} km/h`, label: "Max Speed" },
      { icon: Clock, value: fmtDuration(history.drivingMin), label: "Driving Time" },
      { icon: PauseCircle, value: fmtDuration(history.stoppageMin), label: "Stoppage Time" },
      { icon: MapPin, value: String(history.stops.length), label: "Total Stops" },
      { icon: SignalHigh, value: String(history.gpsGaps), label: "GPS Gaps" },
    ],
    [history]
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-1 overflow-hidden">
      <TrackSidebar
        vehicles={vehicles}
        selectedPlate={plate}
        onSelect={handleSelectVehicle}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
      />

      <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-page", compact ? "gap-1 p-1" : "gap-1.5 p-1.5")}>
        {/* Tracking toolbar */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-md border border-navy-200 bg-white px-2 py-1">
          <div className="flex rounded-md border border-navy-200 p-0.5">
            {(["history", "live"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "h-6 rounded-sm px-2.5 text-[11px] font-semibold capitalize",
                  mode === m ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <Select value={plate} onChange={(e) => handleSelectVehicle(e.target.value)} aria-label="Vehicle" className="w-52">
            {vehicles.map((v) => (
              <option key={v.plate} value={v.plate}>
                {v.plate} · {v.company}
              </option>
            ))}
          </Select>

          <label className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium uppercase tracking-wide text-navy-500">From</span>
            <Input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} className="w-[168px]" aria-label="From date and time" />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium uppercase tracking-wide text-navy-500">To</span>
            <Input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} className="w-[168px]" aria-label="To date and time" />
          </label>

          <div className="flex items-center gap-1">
            {(["today", "yesterday", "24h", "7d"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className="h-7 rounded-md border border-navy-200 px-2 text-[11px] font-medium text-navy-700 hover:border-navy-300 hover:bg-navy-50"
              >
                {p === "today" ? "Today" : p === "yesterday" ? "Yesterday" : p === "24h" ? "24h" : "7d"}
              </button>
            ))}
          </div>

          <Button size="sm" onClick={onLoadRoute} disabled={loading} className="ml-auto">
            {loading ? <Loader2 className="animate-spin" /> : <Play />} {loading ? "Loading" : "Load Route"}
          </Button>
        </div>

        {/* Route analytics */}
        <div className="grid shrink-0 grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {metrics.map((m) => (
            <MetricCard key={m.label} icon={m.icon} value={m.value} label={m.label} />
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-md border border-st-alarm/30 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
            <AlertTriangle className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700" aria-label="Dismiss error">×</button>
          </div>
        )}

        {/* Map + playback */}
        <div ref={wrapperRef} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <div className="relative min-h-0 flex-1">
            <TrackRouteMap
              history={history}
              mapType={mapType}
              fitKey={fitKey}
              follow={follow}
              cursor={cursor}
              mapRef={mapRef}
              showStops={showStops}
              showGaps={showGaps}
              showArrows={showArrows}
              selectedStop={selectedStop}
              onSelectStop={setSelectedStop}
            />

            {/* Top-left: mode + legend */}
            <div className="pointer-events-none absolute left-3 top-3 z-[500] space-y-1.5">
              <div className="flex items-center gap-2 rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                <span
                  className={cn(
                    "rounded-sm px-1 py-0.5 text-[9px] font-bold tracking-wider text-white",
                    history.simulated ? "bg-electric-500" : "bg-st-online"
                  )}
                >
                  {history.simulated ? "SIMULATED" : "LIVE"}
                </span>
                <span className="text-[11px] font-medium text-navy-800">
                  {vehicle.plate} · {mode === "history" ? "History" : "Live"} · Chennai, Tamil Nadu
                </span>
              </div>
              {/* The vehicle's own assigned corridor, so the operator can see that
                  each vehicle runs a distinct origin -> destination. */}
              <div className="rounded-md border border-navy-200 bg-white/95 px-2.5 py-1 text-[10px] leading-4 text-navy-700 shadow-sm">
                <div className="flex items-center gap-1">
                  <span className="size-1.5 shrink-0 rounded-full bg-st-online" />
                  <span className="font-semibold text-navy-900">{history.route.from.name}</span>
                  <ArrowRight className="size-3 text-navy-400" />
                  <span className="size-1.5 shrink-0 rounded-full bg-st-alarm" />
                  <span className="font-semibold text-navy-900">{history.route.to.name}</span>
                </div>
                {history.route.roads.length > 0 && (
                  <div className="truncate text-[9.5px] text-navy-500" title={history.route.roads.join(" · ")}>
                    via {history.route.roads.join(" · ")}
                  </div>
                )}
              </div>
              <div className="rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 text-[10px] leading-4 text-navy-700 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="flex size-3.5 items-center justify-center rounded-full bg-st-online text-[8px] font-bold text-white">S</span> Start
                  <span className="ml-1 flex size-3.5 items-center justify-center rounded-full bg-st-alarm text-[8px] font-bold text-white">E</span> End
                  <span className="ml-1 size-2 rounded-full border border-white bg-electric-500 shadow-sm" /> Recorded point
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-electric-500" /> Route
                  {showGaps && (
                    <>
                      <span className="ml-1 flex size-3 items-center justify-center rounded-full bg-st-parked text-[8px] font-bold text-white">!</span> GPS gap
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Top-right: total distance + map controls */}
            <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5 rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
                <RouteIcon className="size-3.5 text-electric-600" />
                <span className="text-[11px] font-medium text-navy-800">
                  Total Distance: <span className="font-bold tabular-nums">{history.distanceKm} km</span>
                </span>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex rounded-md border border-navy-200 bg-white p-0.5 shadow-sm">
                  {(["map", "satellite"] as MapType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMapType(t)}
                      className={cn(
                        "h-6 rounded-sm px-2 text-[11px] font-medium capitalize",
                        mapType === t ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <Button variant="outline" size="icon" className="size-7 bg-white shadow-sm" onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen">
                  {isFullscreen ? <Minimize2 /> : <Maximize2 />}
                </Button>
              </div>
            </div>

            {/* Right-centre zoom */}
            <div className="absolute right-3 top-1/2 z-[500] flex -translate-y-1/2 flex-col overflow-hidden rounded-md border border-navy-200 bg-white shadow-sm">
              <button type="button" onClick={() => mapRef.current?.zoomIn()} className="flex size-8 items-center justify-center text-navy-700 hover:bg-navy-50" aria-label="Zoom in" title="Zoom in">
                <Plus className="size-4" />
              </button>
              <div className="h-px bg-navy-200" />
              <button type="button" onClick={() => mapRef.current?.zoomOut()} className="flex size-8 items-center justify-center text-navy-700 hover:bg-navy-50" aria-label="Zoom out" title="Zoom out">
                <Minus className="size-4" />
              </button>
            </div>

            {/* Bottom-left: fit / follow / layers */}
            <div className="absolute bottom-3 left-3 z-[500] flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="bg-white shadow-sm"
                onClick={() => setFitKey((k) => k + 1)}
                title="Fit the whole route in view"
              >
                <Expand /> Fit Route
              </Button>
              <Button
                variant={follow ? "default" : "outline"}
                size="sm"
                className={cn("shadow-sm", !follow && "bg-white")}
                onClick={() => setFollow((f) => !f)}
                aria-pressed={follow}
                title="Keep the map centred on the playback position"
              >
                <Crosshair /> {follow ? "Following" : "Follow"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="bg-white shadow-sm" title="Show or hide map layers">
                    <Layers /> Layers
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48">
                  <DropdownMenuLabel>Base map</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => setMapType("map")}>
                    <MapIcon className="size-3.5" /> Map
                    {mapType === "map" && <Check className="ml-auto size-3.5 text-electric-600" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setMapType("satellite")}>
                    <Satellite className="size-3.5" /> Satellite
                    {mapType === "satellite" && <Check className="ml-auto size-3.5 text-electric-600" />}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Overlays</DropdownMenuLabel>
                  <DropdownMenuCheckboxItem checked={showStops} onCheckedChange={setShowStops} onSelect={(e) => e.preventDefault()}>
                    <span className="mr-2 size-2 shrink-0 rounded-full bg-electric-500" /> Stop markers
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={showGaps} onCheckedChange={setShowGaps} onSelect={(e) => e.preventDefault()}>
                    <span className="mr-2 size-2 shrink-0 rounded-full bg-st-parked" /> GPS gaps
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={showArrows} onCheckedChange={setShowArrows} onSelect={(e) => e.preventDefault()}>
                    <Grid3x3 className="mr-2 size-3.5 shrink-0" /> Direction arrows
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Selected stop details */}
            {selectedStop !== null && history.stops[selectedStop] && (
              <div className="absolute bottom-3 left-3 z-[600] w-[208px] rounded-md border border-navy-200 bg-white/95 px-2.5 py-2 text-[10px] leading-4 shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold text-navy-900">{history.stops[selectedStop].location}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedStop(null)}
                    className="text-navy-400 hover:text-navy-700"
                    aria-label="Close stop details"
                  >
                    ×
                  </button>
                </div>
                <div className="mt-1 space-y-0.5 text-navy-600">
                  <div>Arrival <span className="tabular-nums font-medium text-navy-900">{fmtDateTime(new Date(history.stops[selectedStop].arriveMs).toISOString())}</span></div>
                  <div>Departure <span className="tabular-nums font-medium text-navy-900">{fmtDateTime(new Date(history.stops[selectedStop].departMs).toISOString())}</span></div>
                  <div>Duration <span className="font-medium text-navy-900">{fmtDuration(history.stops[selectedStop].durationMin)}</span></div>
                </div>
              </div>
            )}

            {/* Bottom-right: S/E assertion readout */}
            <div className="absolute bottom-3 right-3 z-[500] rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 text-[10px] leading-4 shadow-sm">
              <div className="flex items-center gap-1.5">
                <span className="flex size-3.5 items-center justify-center rounded-full bg-st-online text-[8px] font-bold text-white">S</span>
                <span className="tabular-nums text-navy-700">{start ? fmtDateTime(new Date(start.t).toISOString()) : "—"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="flex size-3.5 items-center justify-center rounded-full bg-st-alarm text-[8px] font-bold text-white">E</span>
                <span className="tabular-nums text-navy-700">{end ? fmtDateTime(new Date(end.t).toISOString()) : "—"}</span>
              </div>
            </div>
          </div>

          <PlaybackBar
            history={history}
            index={index}
            playing={playing}
            speed={speed}
            onTogglePlay={() => {
              if (index >= history.records.length - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
            onStop={() => {
              setPlaying(false);
              setIndex(history.records.length - 1);
            }}
            onSpeed={setSpeed}
            onSeek={(i) => {
              setPlaying(false);
              setIndex(i);
            }}
          />
        </div>

        {/*
         * Bottom information panel. Fixed in place (flex-shrink-0) so it never
         * moves when the map is panned or zoomed. Its height is calculated from
         * the viewport rather than a hard pixel value: ~34% of the available
         * page height, clamped to 168-220px. The previous fixed 168px clipped
         * the Trip Summary rows at 1366x768.
         * Anything taller than the panel scrolls inside its own tab only.
         */}
        <div className="flex h-[clamp(118px,16vh,150px)] shrink-0 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <TrackTabs history={history} />
        </div>

        <p className="shrink-0 pb-0 text-[10px] leading-3 text-navy-400">
          Route records are generated locally for demonstration ({history.records.length} fixes, {history.route.from.name} → {history.route.to.name}, {history.distanceKm} km) because no
          historical GPS store is connected. Start and end markers are taken from the first and last records chronologically. Connect{" "}
          <code className="font-mono">GET /api/v1/vehicles/{"{plate}"}/track</code> to show real history.
        </p>
      </section>
    </div>
  );
}
