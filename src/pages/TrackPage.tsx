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
} from "lucide-react";
import type { Map as LeafletMap } from "leaflet";
import { useFleet } from "@/context/FleetContext";
import { buildTrackHistory, type GpsRecord } from "@/data/trackHistory";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { TrackSidebar } from "@/components/track/TrackSidebar";
import { TrackRouteMap, type MapType, routeEndpoints } from "@/components/track/TrackRouteMap";
import { PlaybackBar, type PlaybackSpeed } from "@/components/track/PlaybackBar";
import { TrackTabs, fmtDuration } from "@/components/track/TrackTabs";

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
    <div className="flex items-center gap-2.5 rounded-md border border-navy-200 bg-white px-3 py-2">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-electric-50 text-electric-600">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold leading-5 tabular-nums text-navy-900">{value}</div>
        <div className="truncate text-[10px] text-navy-500">{label}</div>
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
  
  /* Loaded history — only replaced when the operator presses Load Route. */
  const [history, setHistory] = useState(() => buildTrackHistory(vehicles.find((v) => v.plate === plate) ?? vehicles[0]));

  const [from, setFrom] = useState(() => toLocalInput(history.startMs - 3_600_000));
  const [to, setTo] = useState(() => toLocalInput(history.endMs + 3_600_000));

  /* Playback */
  const [index, setIndex] = useState(history.records.length - 1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const mapRef = useRef<LeafletMap | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [fitKey, setFitKey] = useState(0);

  const vehicle = vehicles.find((v) => v.plate === plate) ?? vehicles[0];
  const cursor: GpsRecord | null = history.records[Math.min(index, history.records.length - 1)] ?? null;
  const { start, end } = routeEndpoints(history);

  const loadRoute = useCallback(
    (nextPlate = plate) => {
      const v = vehicles.find((x) => x.plate === nextPlate) ?? vehicles[0];
      const next = buildTrackHistory(v);
      setHistory(next);
      setIndex(next.records.length - 1);
      setPlaying(false);
      setFitKey((k) => k + 1);
    },
    [plate, vehicles]
  );

  /* Selecting a vehicle in the sidebar loads its route immediately. */
  const handleSelectVehicle = (nextPlate: string) => {
    setPlate(nextPlate);
    selectVehicle(nextPlate);
    loadRoute(nextPlate);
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

  const applyPreset = (preset: "today" | "yesterday" | "24h" | "7d") => {
    const endMs = history.endMs + 3_600_000;
    const startMs = history.startMs - 3_600_000;
    if (preset === "24h") {
      setFrom(toLocalInput(endMs - 24 * 3_600_000));
      setTo(toLocalInput(endMs));
    } else if (preset === "7d") {
      setFrom(toLocalInput(endMs - 7 * 24 * 3_600_000));
      setTo(toLocalInput(endMs));
    } else if (preset === "today") {
      setFrom(toLocalInput(startMs));
      setTo(toLocalInput(endMs));
    } else {
      setFrom(toLocalInput(startMs - 24 * 3_600_000));
      setTo(toLocalInput(startMs));
    }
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
    <div className="flex h-full min-h-0">
      <TrackSidebar
        vehicles={vehicles}
        selectedPlate={plate}
        onSelect={handleSelectVehicle}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
      />

      <section className="flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto scroll-thin bg-page p-2">
        {/* Tracking toolbar */}
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-navy-200 bg-white px-2 py-1.5">
          <div className="flex rounded-md border border-navy-200 p-0.5">
            {(["history", "live"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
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

          <Button size="sm" onClick={() => loadRoute()} className="ml-auto">
            <Play /> Load Route
          </Button>
        </div>

        {/* Route analytics */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {metrics.map((m) => (
            <MetricCard key={m.label} icon={m.icon} value={m.value} label={m.label} />
          ))}
        </div>

        {/* Map + playback */}
        <div ref={wrapperRef} className="flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <div className="relative min-h-0 flex-1">
            <TrackRouteMap
              history={history}
              mapType={mapType}
              fitKey={fitKey}
              follow={follow}
              cursor={cursor}
              mapRef={mapRef}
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
              <div className="rounded-md border border-navy-200 bg-white/95 px-2.5 py-1.5 text-[10px] leading-4 text-navy-700 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="flex size-3.5 items-center justify-center rounded-full bg-st-online text-[8px] font-bold text-white">S</span> Start
                  <span className="flex size-3.5 items-center justify-center rounded-full bg-st-alarm text-[8px] font-bold text-white">E</span> End
                  <span className="flex size-3.5 items-center justify-center rounded-sm bg-electric-500 text-[8px] font-bold text-white">P</span> Parking / Stop
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-electric-500" /> Travelled route
                  <span className="ml-1 flex size-3 items-center justify-center rounded-full bg-st-parked text-[8px] font-bold text-white">!</span> GPS gap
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
              <Button
                variant="outline"
                size="sm"
                className="bg-white shadow-sm"
                onClick={() => setMapType((t) => (t === "map" ? "satellite" : "map"))}
                title="Switch map layer"
              >
                <Layers /> Layers
              </Button>
            </div>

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

        {/* Bottom information tabs */}
        <div className="flex h-[196px] shrink-0 flex-col overflow-hidden rounded-md border border-navy-200 bg-white">
          <TrackTabs history={history} />
        </div>

        <p className="pb-1 text-[10px] leading-4 text-navy-400">
          Route records are generated locally for demonstration ({history.records.length} fixes across {history.journeys.length} journeys) because no
          historical GPS store is connected. Start and end markers are taken from the first and last records chronologically. Connect{" "}
          <code className="font-mono">GET /api/v1/vehicles/{"{plate}"}/track</code> to show real history.
        </p>
      </section>
    </div>
  );
}
