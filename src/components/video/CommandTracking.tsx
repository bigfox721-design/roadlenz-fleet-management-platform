import { useState } from "react";
import { Send, Terminal } from "lucide-react";
import { cn } from "@/utils/cn";
import { COMMAND_CATALOGUE, COMMAND_STATUS_META, submitCommand, type CommandId, type CommandRecord } from "@/data/videoDemo";
import { fmtDateTime } from "@/lib/format";
import type { Vehicle } from "@/types/fleet";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/*
 * COMMAND TRACKING TAB
 *
 * Commands can be composed and confirmed, but no device API exists, so every
 * attempt is recorded as "Not sent" with the reason. This is the honest outcome:
 * the interface is complete and the transport is the only missing piece.
 *
 * Nothing is transmitted without the confirmation dialog.
 */

export function CommandTracking({ vehicles, plate }: { vehicles: Vehicle[]; plate: string }) {
  const [target, setTarget] = useState(plate);
  const [command, setCommand] = useState<CommandId>("locate");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [records, setRecords] = useState<CommandRecord[]>([]);

  const vehicle = vehicles.find((v) => v.plate === target) ?? vehicles[0];
  const meta = COMMAND_CATALOGUE.find((c) => c.id === command);

  const confirmSend = () => {
    if (!vehicle) return;
    setRecords((r) => [submitCommand(vehicle, command), ...r]);
    setConfirmOpen(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Compose bar */}
      <div className="flex shrink-0 flex-wrap items-end gap-1.5 border-b border-navy-100 px-2 py-1.5">
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Vehicle</span>
          <Select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            aria-label="Command vehicle"
            className="h-6 w-[122px] text-[10.5px]"
          >
            {vehicles.map((v) => (
              <option key={v.plate} value={v.plate}>
                {v.plate}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Command</span>
          <Select
            value={command}
            onChange={(e) => setCommand(e.target.value as CommandId)}
            aria-label="Command type"
            className="h-6 w-[150px] text-[10.5px]"
          >
            {COMMAND_CATALOGUE.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wide text-navy-500">Device</span>
          <span className="flex h-6 items-center rounded-sm border border-navy-200 bg-navy-50 px-1.5 text-[10.5px] font-medium tabular-nums text-navy-700">
            {vehicle?.deviceNo ?? "—"}
          </span>
        </div>
        <Button size="xs" onClick={() => setConfirmOpen(true)} aria-label="Send device command">
          <Send />
          Send command
        </Button>
        <span className="ml-auto hidden text-[9.5px] text-orange-700 md:inline">
          No device command API connected — requests are recorded, not transmitted.
        </span>
      </div>

      {/* Results */}
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        {records.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
            <Terminal className="size-6 text-navy-300" />
            <p className="text-[11px] font-semibold text-navy-700">No commands issued in this session</p>
            <p className="max-w-[540px] text-[10.5px] leading-4 text-navy-500">
              Commands are dispatched through the device management API. That service is not connected, so any command
              you send here is logged as <span className="font-semibold">Not sent</span> with the reason.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 bg-navy-50">
              <tr className="border-b border-navy-200 text-left text-[9.5px] font-semibold uppercase tracking-wide text-navy-500">
                {["Vehicle", "Device", "Command", "Status", "Requested", "Responded", "Result"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-2 py-1">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {records.map((r) => {
                const sm = COMMAND_STATUS_META[r.status];
                return (
                  <tr key={r.id} className="hover:bg-navy-50">
                    <td className="whitespace-nowrap px-2 py-[3px] font-semibold text-navy-900">{r.plate}</td>
                    <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-600">{r.deviceNo}</td>
                    <td className="whitespace-nowrap px-2 py-[3px] text-navy-700">{r.command}</td>
                    <td className="whitespace-nowrap px-2 py-[3px]">
                      <span className={cn("rounded-sm border px-1.5 py-px text-[9.5px] font-semibold", sm.className)}>{sm.label}</span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-600">
                      {fmtDateTime(new Date(r.requestMs).toISOString())}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[3px] tabular-nums text-navy-500">
                      {r.responseMs ? fmtDateTime(new Date(r.responseMs).toISOString()) : "—"}
                    </td>
                    <td className="px-2 py-[3px] text-navy-600">{r.result}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm device command</DialogTitle>
            <DialogDescription>
              {meta?.label} on {vehicle?.plate}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 px-4 py-3 text-[11px] text-navy-700">
            <p className="text-navy-600">{meta?.description}</p>
            <p className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1.5 text-[10.5px] leading-4 text-orange-800">
              No device management API is connected. Confirming records the request as <b>Not sent</b>; nothing leaves
              the platform and no command reaches the vehicle.
            </p>
          </div>
          <div className="flex justify-end gap-1.5 border-t border-navy-100 px-4 py-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={confirmSend} aria-label="Confirm and record command">
              Record command
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
