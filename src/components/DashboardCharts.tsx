"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import type { CampaignStats, DashboardSummary } from "@/lib/types";

export function DeliveryActivityChart({
  data,
}: {
  data: DashboardSummary["dailySeries"];
}) {
  return (
    <div className="h-[270px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="sentGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="delivGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.24} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="readGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#64748b", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "#64748b", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "none",
              borderRadius: "10px",
              color: "#fff",
              fontSize: "12px",
            }}
          />
          <Area
            type="monotone"
            dataKey="sent"
            name="Sent"
            stroke="#0ea5e9"
            strokeWidth={2}
            fill="url(#sentGrad)"
          />
          <Area
            type="monotone"
            dataKey="delivered"
            name="Delivered"
            stroke="#10b981"
            strokeWidth={2}
            fill="url(#delivGrad)"
          />
          <Area
            type="monotone"
            dataKey="read"
            name="Read"
            stroke="#2563eb"
            strokeWidth={2}
            fill="url(#readGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrackingFunnelChart({ stats }: { stats: CampaignStats }) {
  const funnelData = [
    { name: "Sent", value: stats.sent, color: "#0ea5e9" },
    { name: "Delivered", value: stats.delivered, color: "#10b981" },
    { name: "Read", value: stats.read, color: "#2563eb" },
    { name: "Clicked", value: stats.clicked, color: "#8b5cf6" },
    { name: "Replied", value: stats.replied, color: "#f59e0b" },
    { name: "Failed", value: stats.failed, color: "#ef4444" },
  ];

  return (
    <div className="h-[270px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={funnelData}
          layout="vertical"
          margin={{ top: 6, right: 20, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: "#64748b", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            dataKey="name"
            type="category"
            width={70}
            tick={{ fill: "#334155", fontSize: 12, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "none",
              borderRadius: "10px",
              color: "#fff",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={24}>
            {funnelData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
