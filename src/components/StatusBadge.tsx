import {
  Check,
  CheckCheck,
  Clock,
  XCircle,
  PauseCircle,
  Send,
  CalendarClock,
  FileEdit,
} from "lucide-react";
import type { CampaignStatus, MessageStatus, TemplateStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MessageStatusBadge({ status }: { status: MessageStatus }) {
  const map: Record<
    MessageStatus,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    queued: {
      label: "Queued",
      cls: "bg-slate-100 text-slate-700 border-slate-200",
      icon: <Clock className="w-3 h-3" />,
    },
    sent: {
      label: "Sent",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
      icon: <Check className="w-3.5 h-3.5" />,
    },
    delivered: {
      label: "Delivered",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      icon: <CheckCheck className="w-3.5 h-3.5 text-slate-500" />,
    },
    read: {
      label: "Read",
      cls: "bg-blue-50 text-blue-700 border-blue-200",
      icon: <CheckCheck className="w-3.5 h-3.5 text-blue-600" />,
    },
    failed: {
      label: "Failed",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
      icon: <XCircle className="w-3 h-3" />,
    },
  };
  const item = map[status] || map.queued;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border",
        item.cls
      )}
    >
      {item.icon}
      {item.label}
    </span>
  );
}

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const map: Record<
    CampaignStatus,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    draft: {
      label: "Draft",
      cls: "bg-slate-100 text-slate-700 border-slate-200",
      icon: <FileEdit className="w-3 h-3" />,
    },
    scheduled: {
      label: "Scheduled",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
      icon: <CalendarClock className="w-3 h-3" />,
    },
    sending: {
      label: "Sending",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 animate-pulse",
      icon: <Send className="w-3 h-3" />,
    },
    completed: {
      label: "Completed",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      icon: <CheckCheck className="w-3.5 h-3.5" />,
    },
    paused: {
      label: "Paused",
      cls: "bg-orange-50 text-orange-700 border-orange-200",
      icon: <PauseCircle className="w-3 h-3" />,
    },
    failed: {
      label: "Failed",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
      icon: <XCircle className="w-3 h-3" />,
    },
  };
  const item = map[status] || map.draft;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border",
        item.cls
      )}
    >
      {item.icon}
      {item.label}
    </span>
  );
}

export function TemplateStatusBadge({ status }: { status: TemplateStatus }) {
  const map: Record<TemplateStatus, string> = {
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    PENDING: "bg-amber-50 text-amber-700 border-amber-200",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
    PAUSED: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border",
        map[status] || map.PENDING
      )}
    >
      {status}
    </span>
  );
}

export function QualityBadge({ rating }: { rating?: string }) {
  const r = (rating || "UNKNOWN").toUpperCase();
  const cls =
    r === "GREEN"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : r === "YELLOW"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : r === "RED"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : "bg-slate-100 text-slate-600 border-slate-200";
  const dot =
    r === "GREEN"
      ? "bg-emerald-500"
      : r === "YELLOW"
      ? "bg-amber-500"
      : r === "RED"
      ? "bg-rose-500"
      : "bg-slate-400";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
        cls
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", dot)} />
      Quality: {r}
    </span>
  );
}
