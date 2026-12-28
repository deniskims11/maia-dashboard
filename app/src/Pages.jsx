import { useMemo, useState } from "react";

// Where the traffic goes. The landing page belongs to each ad, not to the video (one video runs on many
// pages), so this tab adds up single ads instead of rolled-up creatives.

const VIEWS = [["lp", "Landing page"]];
const money = (v) => (v == null ? "—" : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1000 ? `$${(v / 1000).toFixed(v >= 1e5 ? 0 : 1)}K` : `$${Math.round(v)}`);
const x2 = (v) => (v == null ? "—" : `${v.toFixed(2)}x`);
const pct = (v, d = 1) => (v == null ? "—" : `${v.toFixed(d)}%`);
const NONE = "Not in the ad name";

export default function Pages({ attr, days, start, end, ids, baselineNc, baseline }) {
  const [view, setView] = useState("lp");
  const [min, setMin] = useState(1000);
  const [sort, setSort] = useState(["spend", -1]);
  const { rows, total } = useMemo(() => {
    const g = new Map(); let total = 0;
    for (const a of attr?.ads || []) {
      if (ids && !ids.has(String(a[0]))) continue;
      const k = a[8]?.[view] || (view === "lp" ? "Unknown destination" : NONE);
      let t = g.get(k); if (!t) { t = { name: k, ads: 0, spend: 0, rev: 0, orders: 0, imps: 0, clk: 0, nc: 0, nco: 0, nv: 0, vis: 0 }; }
      let own = 0;
      for (const r of a[5]) {
        const d = days[r[0]]; if ((start && d < start) || (end && d > end)) continue;
        own += r[1]; t.spend += r[1]; t.rev += r[2]; t.orders += r[3]; t.imps += r[6]; t.clk += r[7]; t.nc += r[8]; t.nco += r[9]; t.nv += r[14]; t.vis += r[15];
      }
      if (own > 0) { t.ads += 1; total += own; g.set(k, t); }
    }
    const rows = [...g.values()].map(t => ({ ...t, share: total ? (t.spend / total) * 100 : 0, roas: t.spend ? t.rev / t.spend : null, ncroas: t.spend ? t.nc / t.spend : null,
      nccpa: t.nco ? t.spend / t.nco : null, nvp: t.vis ? (t.nv / t.vis) * 100 : null, ctr: t.imps ? (t.clk / t.imps) * 100 : null, cvr: t.clk ? (t.orders / t.clk) * 100 : null }));
    return { rows, total };
  }, [attr, days, start, end, ids, view]);
  const shown = rows.filter(r => r.spend >= min).sort((a, b) => (sort[0] === "name" ? sort[1] * a.name.localeCompare(b.name) : sort[1] * ((a[sort[0]] ?? -1) - (b[sort[0]] ?? -1))));
  const cols = [["name", VIEWS.find(v => v[0] === view)[1]], ["ads", "Ads"], ["spend", "Spend"], ["share", "Share"], ["roas", "Meta ROAS"], ["ncroas", "NC ROAS"], ["nccpa", "NC CPA"], ["nvp", "New visitors"], ["ctr", "CTR"], ["cvr", "CVR"]];
  const th = { padding: "8px 10px", fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.4, whiteSpace: "nowrap", cursor: "pointer", userSelect: "none" };
  const td = { padding: "9px 10px", fontSize: 12, textAlign: "right", color: "#1F2937", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: 20, border: "1px solid var(--d-line)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 6 }}>
        <div style={{ display: "flex", gap: 2, background: "#EFEBE4", borderRadius: 8, padding: 3 }}>
          {VIEWS.map(([k, l]) => <button key={k} onClick={() => setView(k)} style={{ padding: "6px 14px", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600, background: view === k ? "#fff" : "transparent", color: view === k ? "#171512" : "#6B7280" }}>{l}</button>)}
        </div>
        <select value={min} onChange={e => setMin(+e.target.value)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #D1D5DB", fontSize: 12, fontWeight: 600, color: "#1F2937" }}>
          {[[0, "Any spend"], [1000, "$1K+ spend"], [10000, "$10K+ spend"], [50000, "$50K+ spend"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <p style={{ fontSize: 11, color: "#6B7280", margin: "0 0 12px" }}>{money(total)} in this period, counted per ad. {view === "lp" ? "Landing page comes from the ad's link in Triple Whale, or from the end of the ad name when the link is missing." : "Read from the part of the ad name after the first \"|\"."} NC ROAS is green at or above the account's {baselineNc.toFixed(2)}x.</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ borderBottom: "2px solid #E5E7EB" }}>{cols.map(([k, l], i) => <th key={k} onClick={() => setSort([k, sort[0] === k ? -sort[1] : -1])} style={{ ...th, textAlign: i ? "right" : "left" }}>{l}{sort[0] === k ? (sort[1] < 0 ? " ↓" : " ↑") : ""}</th>)}</tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.name} style={{ borderBottom: "1px solid #F3F4F6" }}>
                <td style={{ ...td, textAlign: "left", fontWeight: 600, color: r.name === NONE || r.name.startsWith("Unknown") ? "#9CA3AF" : "#1F2937" }}>{r.name}</td>
                <td style={td}>{r.ads.toLocaleString()}</td><td style={{ ...td, fontWeight: 600 }}>{money(r.spend)}</td><td style={{ ...td, color: "#6B7280" }}>{pct(r.share)}</td>
                <td style={{ ...td, color: (r.roas ?? 0) >= baseline ? "#15803d" : "#1F2937" }}>{x2(r.roas)}</td>
                <td style={{ ...td, fontWeight: 700, color: (r.ncroas ?? 0) >= baselineNc ? "#15803d" : "#b91c1c" }}>{x2(r.ncroas)}</td>
                <td style={td}>{r.nccpa == null ? "—" : `$${Math.round(r.nccpa)}`}</td><td style={td}>{pct(r.nvp)}</td><td style={td}>{pct(r.ctr, 2)}</td><td style={td}>{pct(r.cvr, 2)}</td>
              </tr>
            ))}
            {!shown.length && <tr><td style={{ ...td, textAlign: "left", color: "#6B7280" }} colSpan={cols.length}>Nothing at this spend level in this period.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
