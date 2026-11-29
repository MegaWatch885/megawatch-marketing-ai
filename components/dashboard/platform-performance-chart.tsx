
"use client";

import type { ReactNode } from "react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

export interface PerformancePoint {
  date: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

interface DailyInsight {
  end_time: string;
  value: number;
}

interface FacebookChartPoint {
  date: string;
  views: number | null;
  engagements: number | null;
}

interface PlatformPerformanceChartProps {
  activePlatform: "Instagram" | "Facebook" | "Pinterest" | "Snapchat";
  instagramData: PerformancePoint[];
  facebookViews: DailyInsight[];
  facebookEngagements: DailyInsight[];
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h3 className="text-lg font-semibold text-slate-900">
          {title}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      </div>

      {children}
    </section>
  );
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en-IN", {
    notation: "compact",
  }).format(value);
}

function InstagramChart({
  data,
}: {
  data: PerformancePoint[];
}) {
  const chartData = data.map((item) => ({
    ...item,
    date: formatDate(item.date),
  }));

  return (
    <ChartCard
      title="Instagram Performance Trend"
      description="Daily views and reach from saved Instagram snapshots"
    >
      {chartData.length === 0 ? (
        <div className="flex min-h-64 items-center justify-center text-center text-sm text-slate-500">
          No performance history available yet. Sync Instagram to collect data.
        </div>
      ) : (
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{
                top: 10,
                right: 20,
                left: 10,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                vertical={false}
              />

              <XAxis
                dataKey="date"
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
              />

              <YAxis
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatCompactNumber}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                }}
                formatter={(value, name) => [
                  formatNumber(Number(value ?? 0)),
                  String(name),
                ]}
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="views"
                name="Views"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
              />

              <Line
                type="monotone"
                dataKey="reach"
                name="Reach"
                stroke="#16a34a"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function FacebookChart({
  views,
  engagements,
}: {
  views: DailyInsight[];
  engagements: DailyInsight[];
}) {
  const dailyData = new Map<
    string,
    { views: number | null; engagements: number | null }
  >();

  views.forEach((item) => {
    const date = item.end_time.slice(0, 10);

    const existing = dailyData.get(date) ?? {
      views: null,
      engagements: null,
    };

    existing.views = item.value;
    dailyData.set(date, existing);
  });

  engagements.forEach((item) => {
    const date = item.end_time.slice(0, 10);

    const existing = dailyData.get(date) ?? {
      views: null,
      engagements: null,
    };

    existing.engagements = item.value;
    dailyData.set(date, existing);
  });

  const chartData: FacebookChartPoint[] = Array.from(
    dailyData.entries()
  )
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, values]) => ({
      date: formatDate(date),
      views: values.views,
      engagements: values.engagements,
    }));

  return (
    <ChartCard
      title="Facebook Performance Trend"
      description="Daily views and engagements from Facebook Insights"
    >
      {chartData.length === 0 ? (
        <div className="flex min-h-64 items-center justify-center text-center text-sm text-slate-500">
          No performance history available yet. Sync Facebook to collect data.
        </div>
      ) : (
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{
                top: 10,
                right: 20,
                left: 10,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                vertical={false}
              />

              <XAxis
                dataKey="date"
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
              />

              <YAxis
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatCompactNumber}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                }}
                formatter={(value, name) => [
                  formatNumber(Number(value ?? 0)),
                  String(name),
                ]}
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="views"
                name="Views"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />

              <Line
                type="monotone"
                dataKey="engagements"
                name="Engagements"
                stroke="#9333ea"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export default function PlatformPerformanceChart({
  activePlatform,
  instagramData,
  facebookViews,
  facebookEngagements,
}: PlatformPerformanceChartProps) {
  if (activePlatform === "Instagram") {
    return <InstagramChart data={instagramData} />;
  }

  if (activePlatform === "Facebook") {
    return (
      <FacebookChart
        views={facebookViews}
        engagements={facebookEngagements}
      />
    );
  }

  return null;
}
