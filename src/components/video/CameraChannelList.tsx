import { Camera, CameraOff } from "lucide-react";
import { cn } from "@/utils/cn";
import { CHANNEL_HEALTH_META, type CameraChannel, type CameraId } from "@/data/videoCameras";

/*
 * CAMERA CHANNEL LIST
 *
 * The third level of the navigator: the channels a single vehicle actually
 * exposes. Counts vary per vehicle (2–7 in the current data), so this renders
 * exactly the channels handed to it — it never assumes a fixed 8-channel rig.
 * A channel that is not reporting is shown but not selectable.
 */

export function CameraChannelList({
  plate,
  channels,
  selectedChannel,
  onWall,
  onSelect,
}: {
  plate: string;
  channels: CameraChannel[];
  selectedChannel: CameraId | null;
  /** Keys ("plate:channel") already assigned to a panel. */
  onWall: Set<string>;
  onSelect: (plate: string, channel: CameraId) => void;
}) {
  return (
    <div className="pb-1" data-channel-list={plate}>
      {channels.map((c) => (
        <ChannelRow
          key={c.id}
          channel={c.id}
          label={c.label}
          health={c.health}
          selected={selectedChannel === c.id}
          onWall={onWall.has(`${plate}:${c.id}`)}
          onSelect={() => onSelect(plate, c.id)}
        />
      ))}
    </div>
  );
}

function ChannelRow({
  channel,
  label,
  health,
  selected,
  onWall,
  onSelect,
}: {
  channel: CameraId;
  label: string;
  health: "online" | "disconnected" | "no-signal";
  selected: boolean;
  onWall: boolean;
  onSelect: () => void;
}) {
  const meta = CHANNEL_HEALTH_META[health];
  const disabled = health !== "online";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      data-channel={channel}
      aria-label={`${channel} – ${label}`}
      title={disabled ? `${label} — ${meta.label}` : `${label} — assign to a panel`}
      className={cn(
        "flex w-full items-center gap-1.5 py-[5px] pl-[46px] pr-3 text-left text-[11px] transition-colors",
        disabled ? "cursor-not-allowed opacity-45" : "hover:bg-navy-50",
        selected && "bg-electric-50/80"
      )}
    >
      {disabled ? <CameraOff className="size-3.5 shrink-0 text-navy-400" /> : <Camera className="size-3.5 shrink-0 text-electric-500" />}
      <span className={cn("w-[26px] shrink-0 font-semibold tabular-nums", selected ? "text-electric-700" : "text-navy-700")}>
        {channel}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", selected ? "text-electric-700" : "text-navy-600")}>– {label}</span>
      {onWall && !disabled && (
        <span className="shrink-0 rounded-sm bg-electric-500 px-1 text-[8px] font-bold text-white">ON WALL</span>
      )}
      {!onWall && <span className={cn("flex size-1.5 shrink-0 rounded-full", meta.dot)} title={meta.label} />}
    </button>
  );
}
