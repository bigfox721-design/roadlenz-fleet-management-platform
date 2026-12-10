import { useEffect, useState } from "react";
import { Check, Circle, Loader2, TriangleAlert, Video } from "lucide-react";
import type { Vehicle } from "@/types/fleet";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";

/* ---------- Live video / playback (demo interface) ---------- */

type Channel = "ALL" | "CH1" | "CH2";

function VideoTile({ channel, mode, vehicle, clip }: { channel: "CH1" | "CH2"; mode: "live" | "playback"; vehicle: Vehicle; clip?: string }) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-md border border-navy-800 bg-navy-950">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-navy-400">
        <Video className="size-7 opacity-50" />
        <span className="text-[11px] font-semibold tracking-[0.2em]">NO STREAM · SIMULATED</span>
        <span className="text-[10px] text-navy-500">Connect RL-MDVR {channel} to enable {mode === "live" ? "live video" : "playback"}</span>
      </div>
      <div className="absolute left-2 top-2 rounded-sm bg-navy-900/85 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white">
        {channel} · {mode === "live" ? "LIVE" : "PLAYBACK"}
      </div>
      <div className="absolute bottom-2 left-2 right-2 flex justify-between text-[10px] tabular-nums text-navy-300">
        <span>{vehicle.plate}</span>
        <span>{mode === "playback" && clip ? clip : fmtDateTime(vehicle.gpsTime)}</span>
      </div>
    </div>
  );
}

export function LiveVideoDialog({
  open,
  onOpenChange,
  vehicle,
  mode,
  clip,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: Vehicle;
  mode: "live" | "playback";
  clip?: string;
}) {
  const [channel, setChannel] = useState<Channel>("ALL");
  const channels: ("CH1" | "CH2")[] = channel === "ALL" ? ["CH1", "CH2"] : [channel];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[820px]">
        <DialogHeader>
          <DialogTitle>
            {mode === "live" ? "Live Video" : "Recorded Playback"} · {vehicle.plate}
          </DialogTitle>
          <DialogDescription>
            Demo interface. No MDVR or dashcam stream is connected to this preview, so the frames are placeholders.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="inline-flex rounded-md border border-navy-200 p-0.5">
              {(["ALL", "CH1", "CH2"] as Channel[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChannel(c)}
                  className={cn("h-6 rounded-sm px-2.5 text-[11px] font-medium", channel === c ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50")}
                >
                  {c === "ALL" ? "Split view" : c}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-navy-500">{mode === "live" ? "Source: simulated RL-MDVR gateway" : `Clip: ${clip ?? "—"}`}</span>
          </div>

          <div className={cn("grid gap-2", channels.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
            {channels.map((ch) => (
              <VideoTile key={ch} channel={ch} mode={mode} vehicle={vehicle} clip={clip} />
            ))}
          </div>

          <p className="flex gap-2 rounded border border-orange-200 bg-orange-50 px-2.5 py-2 text-[11px] leading-snug text-orange-800">
            <TriangleAlert className="mt-px size-3.5 shrink-0" />
            Real-time video needs an RL-MDVR or dashcam connected to the RoadLenz video gateway (RTSP / WebRTC). Until that hardware is linked, this view cannot show real footage.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Send command (simulated dispatch) ---------- */

const COMMANDS = [
  { id: "location", label: "Request location update", destructive: false },
  { id: "interval", label: "Set reporting interval to 30 s", destructive: false },
  { id: "restart-mdvr", label: "Restart MDVR device", destructive: false },
  { id: "restart-ch1", label: "Restart camera CH1", destructive: false },
  { id: "format-sd", label: "Format SD card (erases recordings)", destructive: true },
];

const DISPATCH_STEPS = ["Queued in command service", "Sent to device gateway", "Awaiting device acknowledgement", "Demo complete · no hardware response"];

export function SendCommandDialog({ open, onOpenChange, vehicle }: { open: boolean; onOpenChange: (open: boolean) => void; vehicle: Vehicle }) {
  const [commandId, setCommandId] = useState(COMMANDS[0].id);
  const [confirmed, setConfirmed] = useState(false);
  const [stage, setStage] = useState(-1);
  const command = COMMANDS.find((c) => c.id === commandId) ?? COMMANDS[0];
  const running = stage >= 0 && stage < DISPATCH_STEPS.length - 1;
  const finished = stage === DISPATCH_STEPS.length - 1;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setStage((s) => s + 1), 900);
    return () => window.clearTimeout(t);
  }, [running, stage]);

  useEffect(() => {
    if (!open) {
      setStage(-1);
      setConfirmed(false);
    }
  }, [open]);

  const canSend = stage === -1 && (!command.destructive || confirmed);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Send Command · {vehicle.plate}</DialogTitle>
          <DialogDescription>Commands are queued through the RoadLenz command service. This preview does not transmit to hardware.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 p-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">Command</span>
            <Select value={commandId} onChange={(e) => setCommandId(e.target.value)} disabled={stage !== -1} className="w-full">
              {COMMANDS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </label>

          {command.destructive && (
            <label className="flex items-start gap-2 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-800">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={stage !== -1} className="mt-0.5" />
              I understand this permanently erases recordings on {vehicle.plate}.
            </label>
          )}

          {stage >= 0 && (
            <ol className="space-y-2 rounded border border-navy-200 bg-navy-50 p-3">
              {DISPATCH_STEPS.map((step, i) => {
                const done = i < stage || (finished && i === stage);
                const current = i === stage && !finished;
                return (
                  <li key={step} className="flex items-center gap-2 text-xs">
                    {done ? (
                      <Check className="size-3.5 text-st-online" />
                    ) : current ? (
                      <Loader2 className="size-3.5 animate-spin text-electric-600" />
                    ) : (
                      <Circle className="size-3.5 text-navy-300" />
                    )}
                    <span className={cn(done || current ? "text-navy-900" : "text-navy-400")}>{step}</span>
                  </li>
                );
              })}
            </ol>
          )}

          {finished && (
            <p className="rounded border border-orange-200 bg-orange-50 px-2.5 py-2 text-[11px] leading-snug text-orange-800">
              Demo only: “{command.label}” was not transmitted to {vehicle.plate}. Live dispatch requires the device gateway to be connected.
            </p>
          )}
        </div>

        <DialogFooter>
          {finished ? (
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={() => setStage(0)} disabled={!canSend}>
                Queue command
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
