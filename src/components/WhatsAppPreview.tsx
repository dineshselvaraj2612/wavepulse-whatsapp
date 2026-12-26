import { BadgeCheck, ExternalLink, Phone, Reply, CheckCheck } from "lucide-react";
import type { TemplateButton } from "@/lib/types";

interface WhatsAppPreviewProps {
  businessName?: string;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: TemplateButton[];
}

export function WhatsAppPreview({
  businessName = "Your Business",
  headerText,
  bodyText,
  footerText,
  buttons = [],
}: WhatsAppPreviewProps) {
  return (
    <div className="mx-auto w-full max-w-[300px] rounded-[28px] border-[6px] border-slate-900 bg-slate-900 shadow-xl overflow-hidden">
      {/* Top phone notch header */}
      <div className="bg-[#075e54] px-3.5 py-2.5 flex items-center gap-2.5 text-white">
        <div className="w-8 h-8 rounded-full bg-emerald-500/30 border border-emerald-300/40 flex items-center justify-center text-xs font-bold">
          {businessName.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[13px] font-semibold truncate">
            <span className="truncate">{businessName}</span>
            <BadgeCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          </div>
          <p className="text-[10px] text-emerald-100/80">Official Business Account</p>
        </div>
      </div>

      {/* Chat area */}
      <div className="wa-chat-bg min-h-[260px] p-3 flex flex-col justify-start">
        <div className="self-center mb-2.5 px-2.5 py-0.5 rounded-full bg-white/80 text-[10px] text-slate-600 shadow-sm">
          TODAY
        </div>

        <div className="w-full max-w-[95%] rounded-lg rounded-tl-none bg-white shadow-sm border border-black/5 overflow-hidden">
          <div className="p-2.5 space-y-1.5">
            {headerText && (
              <p className="text-[12.5px] font-bold text-slate-900 leading-snug">
                {headerText}
              </p>
            )}
            <p className="text-[12px] text-slate-800 whitespace-pre-wrap leading-relaxed">
              {bodyText || "Your message template preview will appear here..."}
            </p>
            {footerText && (
              <p className="text-[10.5px] text-slate-500 pt-0.5">{footerText}</p>
            )}
            <div className="flex items-center justify-end gap-1 pt-0.5">
              <span className="text-[9.5px] text-slate-400">11:42 AM</span>
              <CheckCheck className="w-3 h-3 text-blue-500" />
            </div>
          </div>

          {buttons.length > 0 && (
            <div className="border-t border-slate-100 divide-y divide-slate-100">
              {buttons.map((b, i) => (
                <div
                  key={`${b.text}-${i}`}
                  className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#027eb5]"
                >
                  {b.type === "URL" ? (
                    <ExternalLink className="w-3 h-3" />
                  ) : b.type === "PHONE_NUMBER" ? (
                    <Phone className="w-3 h-3" />
                  ) : (
                    <Reply className="w-3 h-3" />
                  )}
                  <span className="truncate">{b.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
