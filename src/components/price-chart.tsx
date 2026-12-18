"use client";

import { useMemo, useState } from "react";
import { formatTL } from "@/lib/price";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ChartPoint {
  t: number; // ms
  price: number;
  list: number | null;
}

const PRICE = "#2f5bd3";
const LIST = "#a0499b";
const REF = "#8a6400";

// Tablo, ipucu ve referans etiketi sitenin geri kalanıyla aynı biçimi kullanır (₺1.699,95).
const tl = (n: number) => formatTL(n);
const day = (t: number) => new Date(t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short" });

/**
 * Fiyat geçmişi grafiği.
 * - Satış fiyatı: basamaklı çizgi (fiyatlar sıçrayarak değişir)
 * - Üstü çizili fiyat: kesikli çizgi
 * - Sarı alan: yasal 10 günlük pencere; sarı yatay çizgi: yasal referans fiyat
 */
export function PriceChart({
  points,
  windowStart,
  windowEnd,
  referencePrice,
}: {
  points: ChartPoint[];
  windowStart: number | null;
  windowEnd: number | null;
  referencePrice: number | null;
}) {
  const [range, setRange] = useState<30 | 90 | 365>(90);
  const data = useMemo(() => {
    const end = points.length ? points[points.length - 1].t : 0;
    return points.filter((p) => p.t >= end - range * 86400000);
  }, [points, range]);
  const hasList = data.some((p) => p.list !== null);
  const values = data.flatMap((p) => (p.list ? [p.price, p.list] : [p.price]));
  if (referencePrice) values.push(referencePrice);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.12 || max * 0.1;
  // Eksen çizgileri yuvarlak tutarlara denk gelsin (ör. 370.000, 380.000), 393.018 gibi değerlere değil.
  const rawStep = (max - min + 2 * pad) / 4;
  const mag = 10 ** Math.floor(Math.log10(rawStep || 1));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= rawStep) ?? 10) * mag;
  const lo = Math.max(0, Math.floor((min - pad) / step) * step);
  const hi = Math.ceil((max + pad) / step) * step;
  const yTicks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) yTicks.push(Math.round(v * 100) / 100);

  return (
    <figure>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-3">
        <figcaption className="font-display text-lg font-bold mr-auto">Fiyat geçmişi</figcaption>
        <div className="flex items-center gap-4 text-sm text-ink-2" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 h-[3px] rounded" style={{ background: PRICE }} /> Satış fiyatı
          </span>
          {hasList ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-[3px] border-dashed" style={{ borderColor: LIST }} /> Üstü çizili fiyat
            </span>
          ) : null}
          {referencePrice ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 h-3 rounded-sm bg-tag/60" /> Yasal 10 gün
            </span>
          ) : null}
        </div>
        <div className="inline-flex rounded-lg border border-line p-0.5 text-sm" role="group" aria-label="Zaman aralığı">
          {([30, 90, 365] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`px-2.5 h-7 rounded-md ${range === r ? "bg-ink text-white" : "text-ink-2 hover:bg-line-soft"}`}
            >
              {r === 365 ? "1 yıl" : `${r} gün`}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[300px] -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 8 }}>
            <CartesianGrid stroke="#e6e9ef" vertical={false} />
            {windowStart && windowEnd ? (
              <ReferenceArea x1={windowStart} x2={windowEnd} fill="#ffc93c" fillOpacity={0.22} stroke="none" ifOverflow="hidden" />
            ) : null}
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={day}
              tick={{ fill: "#5b6478", fontSize: 12 }}
              axisLine={{ stroke: "#d6dbe4" }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              domain={[lo, hi]}
              ticks={yTicks}
              tickFormatter={(v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}
              tick={{ fill: "#5b6478", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            {referencePrice ? (
              <ReferenceLine
                y={referencePrice}
                stroke={REF}
                strokeWidth={1.5}
                label={{ value: `Yasal referans ${tl(referencePrice)}`, position: "insideBottomLeft", fill: REF, fontSize: 12 }}
              />
            ) : null}
            {hasList ? (
              <Line type="stepAfter" dataKey="list" stroke={LIST} strokeWidth={2} strokeDasharray="6 4" dot={false} connectNulls={false} isAnimationActive={false} />
            ) : null}
            <Line type="stepAfter" dataKey="price" stroke={PRICE} strokeWidth={2.25} dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
            <Tooltip content={(props) => <ChartTooltip active={props.active} payload={props.payload as unknown as TooltipItem[] | undefined} />} cursor={{ stroke: "#14213d", strokeOpacity: 0.25 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm text-muted">
        <summary className="cursor-pointer hover:text-ink">Tablo olarak göster</summary>
        <div className="max-h-64 overflow-auto mt-2 border border-line-soft rounded-lg">
          <table className="w-full text-left num">
            <thead className="bg-paper sticky top-0">
              <tr>
                <th className="px-3 py-1.5 font-medium">Tarih</th>
                <th className="px-3 py-1.5 font-medium">Satış fiyatı</th>
                <th className="px-3 py-1.5 font-medium">Üstü çizili</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((p) => (
                <tr key={p.t} className="border-t border-line-soft">
                  <td className="px-3 py-1">{new Date(p.t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="px-3 py-1 text-ink">{tl(p.price)}</td>
                  <td className="px-3 py-1">{p.list ? tl(p.list) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

type TooltipItem = { payload?: unknown };

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipItem[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ChartPoint;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-md text-sm num">
      <p className="text-muted">{new Date(p.t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" })}</p>
      <p className="font-semibold">{tl(p.price)}</p>
      {p.list ? <p className="text-ink-2">Üstü çizili: {tl(p.list)}</p> : null}
    </div>
  );
}
