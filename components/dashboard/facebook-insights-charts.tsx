
"use client";

type DailyInsight = {
  end_time: string;
  value: number;
};

type FacebookInsightsChartsProps = {
  views: DailyInsight[];
  engagements: DailyInsight[];
};

function DailyBarChart({
  title,
  data,
}: {
  title: string;
  data: DailyInsight[];
}) {
  const maxValue = Math.max(...data.map((item) => item.value), 1);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">
        Daily data from Facebook Insights
      </p>

      {data.length === 0 ? (
        <p className="mt-6 text-sm text-gray-500">
          No daily data available. Try syncing Facebook.
        </p>
      ) : (
        <>
          <div className="mt-6 flex h-44 items-end gap-2 sm:gap-4">
            {data.map((item) => {
              const height =
                item.value === 0
                  ? 3
                  : Math.max((item.value / maxValue) * 100, 6);

              const date = new Date(item.end_time);
              const label = date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              });

              return (
                <div
                  key={item.end_time}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                  title={`${label}: ${item.value}`}
                >
                  <span className="mb-2 text-xs font-semibold text-gray-700">
                    {item.value.toLocaleString()}
                  </span>

                  <div className="flex h-full w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-blue-500 transition-all"
                      style={{ height: `${height}%` }}
                    />
                  </div>

                  <span className="mt-2 text-center text-[10px] text-gray-500 sm:text-xs">
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export default function FacebookInsightsCharts({
  views,
  engagements,
}: FacebookInsightsChartsProps) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <DailyBarChart title="Daily Views" data={views} />
      <DailyBarChart title="Daily Engagements" data={engagements} />
    </div>
  );
}
