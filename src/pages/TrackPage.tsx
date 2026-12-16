import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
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
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TrackSidebar } from "@/components/track/TrackSidebar";
import { TrackRouteMap, type MapType } from "@/components/track/TrackRouteMap";
import { PlaybackBar, type PlaybackSpeed } from "@/components/track/PlaybackBar";
import { TrackTabs, fmtDuration } from "@/components/track/TrackTabs";
import { TrackMapOverlay } from "@/components/track/TrackMapOverlay";
import { MapProviderSelector } from "@/components/map/MapProviderSelector";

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

function MetricCard({ icon: Icon, value, label }: { icon: typeof MapPin; value: string; label: string }) {
  return <div className="flex min-w-0 items-center gap-2 border-r border-navy-200 px-3 py-1.5 last:border-r-0">
    <Icon className="size-4 shrink-0 text-electric-600" />
    <div className="min-w-0"><div className="truncate text-sm font-semibold leading-4 tabular-nums text-navy-900">{value}</div><div className="truncate text-[10px] leading-4 text-navy-500">{label}</div></div>
  </div>;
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [mapType, setMapType] = useState<MapType>("osm");
  const [follow, setFollow] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showStops, setShowStops] = useState(true);
  const [showGaps, setShowGaps] = useState(true);
  const [showArrows, setShowArrows] = useState(true);
  const [selectedStop, setSelectedStop] = useState<number | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(true);
  const [popupPosition, setPopupPosition] = useState<{ left: number; top: number } | null>(null);

  /* On short screens tighten gutters first, so the map keeps its height. */
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerHeight <= 700
  );
  useEffect(() => {
    const onResize = () => { setCompact(window.innerHeight <= 700); if (window.innerWidth < 768) setSidebarCollapsed(true); };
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

  /* Keep the vehicle card beside the route's midpoint, clamped inside the map. */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const syncPosition = () => {
      const mid = history.records[Math.floor((history.records.length - 1) / 2)];
      if (!mid) return;
      const size = map.getSize();
      const point = map.latLngToContainerPoint([mid.lat, mid.lng]);
      const cardWidth = Math.min(350, Math.max(180, size.x - 80));
      const cardHeight = 168;
      const safeRight = size.x - 58;
      let left = point.x + 16;
      if (left + cardWidth > safeRight) left = point.x - cardWidth - 16;
      left = Math.max(12, Math.min(left, safeRight - cardWidth));
      const top = Math.max(44, Math.min(point.y - cardHeight / 2, size.y - cardHeight - 12));
      setPopupPosition({ left, top });
    };
    const frame = window.requestAnimationFrame(syncPosition);
    map.on("moveend zoomend resize", syncPosition);
    const resizeObserver = new ResizeObserver(syncPosition);
    resizeObserver.observe(map.getContainer());
    return () => {
      window.cancelAnimationFrame(frame);
      map.off("moveend zoomend resize", syncPosition);
      resizeObserver.disconnect();
    };
  }, [history, fitKey]);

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
          setOverlayOpen(true);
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

      <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-page", compact ? "gap-1 p-1" : "gap-1 p-1.5")}>
        <header className="flex shrink-0 items-center justify-between px-1"><h1 className="text-sm font-semibold text-navy-900">Track / History</h1><span className="text-[10px] text-navy-500">Route playback & trip details</span></header>
        {/* Tracking toolbar */}
        <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-md border border-navy-200 bg-white px-1.5 py-1 xl:flex-nowrap">
          <div className="flex rounded-md border border-navy-200 p-0.5">
            {(["history", "live"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "h-6 rounded-sm px-2 text-[11px] font-semibold capitalize",
                  mode === m ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <Select value={plate} onChange={(e) => handleSelectVehicle(e.target.value)} aria-label="Vehicle" className="h-7 w-40 text-[11px]">
            {vehicles.map((v) => (
              <option key={v.plate} value={v.plate}>
                {v.plate} · {v.company}
              </option>
            ))}
          </Select>

          <label className="flex shrink-0 items-center gap-1">
            <span className="text-[10px] font-medium uppercase tracking-wide text-navy-500">From</span>
            <Input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} className="h-7 w-[148px] px-1.5 text-[11px]" aria-label="From date and time" />
          </label>
          <label className="flex shrink-0 items-center gap-1">
            <span className="text-[10px] font-medium uppercase tracking-wide text-navy-500">To</span>
            <Input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} className="h-7 w-[148px] px-1.5 text-[11px]" aria-label="To date and time" />
          </label>

          <div className="flex shrink-0 items-center gap-0.5">
            {(["today", "yesterday", "24h", "7d"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className="h-6 rounded border border-navy-200 px-1.5 text-[10px] font-medium text-navy-700 hover:border-navy-300 hover:bg-navy-50"
              >
                {p === "today" ? "Today" : p === "yesterday" ? "Yesterday" : p === "24h" ? "24h" : "7d"}
              </button>
            ))}
          </div>

          <Button size="sm" onClick={onLoadRoute} disabled={loading} className="ml-auto h-7 shrink-0 px-2 text-[11px]">
            {loading ? <Loader2 className="animate-spin" /> : <Play />} {loading ? "Loading" : "Load Route"}
          </Button>
        </div>

        {/* Route analytics */}
        <div className="grid shrink-0 grid-cols-2 gap-0 rounded-md border border-navy-200 bg-white md:grid-cols-3 xl:grid-cols-6">
          {metrics.map((m) => (
            <MetricCard key={m.label} icon={m.icon} value={m.value} label={m.label} />
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-md border border-st-alarm/30 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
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
              onSelectRoute={() => setOverlayOpen(true)}
            />

            {/* Route details overlay, anchored beside the midpoint and kept above Leaflet markers. */}
            {overlayOpen && <div className="pointer-events-none absolute z-[750]" style={{ left: popupPosition?.left ?? "40%", top: popupPosition?.top ?? "18%" }}>
              <TrackMapOverlay history={history} vehicle={vehicle} mode={mode} onClose={() => setOverlayOpen(false)} />
            </div>}

            {/* Shared Live Fleet map-provider selector and map actions */}
            <div className="absolute right-3 top-3 z-[500] flex max-w-[calc(100%-24px)] items-center gap-1.5">
              <MapProviderSelector value={mapType} onChange={setMapType} compact />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 bg-white px-2 shadow-sm" title="Show or hide map layers"><Layers className="size-3.5"/><span className="text-xs">Layers</span></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Map controls</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => setFitKey((k) => k + 1)}>Fit route to view</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Route layers</DropdownMenuLabel>
                  <DropdownMenuCheckboxItem checked={showStops} onCheckedChange={setShowStops} onSelect={(e) => e.preventDefault()}>Stop markers</DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={showGaps} onCheckedChange={setShowGaps} onSelect={(e) => e.preventDefault()}>GPS gaps</DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={showArrows} onCheckedChange={setShowArrows} onSelect={(e) => e.preventDefault()}>Direction arrows</DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="icon" className="size-7 bg-white shadow-sm" onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen">
                {isFullscreen ? <Minimize2 /> : <Maximize2 />}
              </Button>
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
              <div className="h-px bg-navy-200" />
              <button type="button" onClick={() => setFollow((current) => !current)} aria-pressed={follow} className={cn("flex size-8 items-center justify-center hover:bg-navy-50", follow ? "bg-electric-50 text-electric-700" : "text-navy-700")} aria-label={follow ? "Stop following route playback" : "Follow route playback"} title={follow ? "Following route playback" : "Follow route playback"}>
                <Crosshair className="size-4" />
              </button>
            </div>

            {/* Selected stop details */}
            {selectedStop !== null && history.stops[selectedStop] && (
              <div className="absolute bottom-3 left-3 z-[600] w-[208px] rounded-md border border-navy-200 bg-white/95 px-2.5 py-2 text-xs leading-4 shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-navy-900">{history.stops[selectedStop].location}</span>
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
        <div className="flex h-[clamp(116px,15vh,148px)] shrink-0 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <TrackTabs history={history} vehicle={vehicle} />
        </div>


      </section>
    </div>
  );
}
