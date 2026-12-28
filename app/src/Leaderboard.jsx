import { useMemo, useState } from "react";
import { aggregate, consolidate } from "./aggregator.js";
import { STAGES, stageOf } from "./stages.js";

// Who is putting spend on the board: strategists or editors ranked by the spend
// their creatives got in the selected period. Stage split = New Visitor % of each
// creative in the period, not the TOF / MOF / BOF written in the name.

const money = (v) => (v == null ? "—" : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1000 ? `$${Math.round(v / 1000)}K` : `$${Math.round(v)}`);
const x2 = (v) => (v == null ? "—" : `${v.toFixed(2)}x`);
const pct = (v, d = 0) => (v == null ? "—" : `${v.toFixed(d)}%`);
const NONE = "No name in the ad";

function board(ads, dim) {
  const g = new Map();
  for (const a of ads) { const k = a[dim] || NONE; if (!g.has(k)) g.set(k, []); g.get(k).push(a); }
  return g;
}

export default function Leaderboard({ ads, prevAds, prevLabel, periodLabel, baseline, onOpen, onFocus }) {
  const [dim, setDim] = useState("strategist");
  const [by, setBy] = useState("spend");
  const rows = useMemo(() => {
    const prev = prevAds ? board(prevAds, dim) : null;
    const total = ads.reduce((t, a) => t + (a.metrics.spend || 0), 0) || 1;
    const out = [...board(ads, dim).entries()].map(([name, rs]) => {
      const agg = aggregate(rs), stage = Object.fromEntries(STAGES.map(s => [s.key, 0]));
      for (const a of rs) { const k = stageOf(a.metrics.new_visitors, a.metrics.visitors); if (k) stage[k] += a.metrics.spend || 0; }
      const known = Object.values(stage).reduce((x, y) => x + y, 0) || 1;
      const live = consolidate(rs).filter(a => (a.metrics.spend || 0) > 0);
      const p = prev?.get(name)?.reduce((t, a) => t + (a.metrics.spend || 0), 0);
      const top = rs.reduce((x, y) => ((y.metrics.spend || 0) > (x.metrics.spend || 0) ? y : x));
      return { name, rs, ...agg, share: (agg.spend / total) * 100, stage: Object.fromEntries(STAGES.map(s => [s.key, (stage[s.key] / known) * 100])),
        live: live.length, w5: live.filter(a => a.metrics.spend >= 5000).length, delta: prev && p > 0 ? (agg.spend / p - 1) * 100 : null, isNew: !!prev && !p, top };
    });
    const v = (r) => (by === "spend" ? r.spend : by === "ncroas" ? (r.ncroas ?? 0) : by === "tof" ? r.stage.tof : r.w5);
    const named = out.filter(r => r.name !== NONE).sort((a, b) => v(b) - v(a));
    return [...named, ...out.filter(r => r.name === NONE)];
  }, [ads, prevAds, dim, by]);
  const maxSpend = Math.max(1, ...rows.filter(r => r.name !== NONE).map(r => r.spend));
  const seg = (on) => ({ padding: "6px 14px", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600, background: on ? "#fff" : "transparent", color: on ? "#171512" : "#6B7280", boxShadow: on ? "0 1px 3px rgba(0,0,0,0.12)" : "none" });
  const th = { padding: "8px 10px", fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.4, textAlign: "right", whiteSpace: "nowrap" };
  const td = { padding: "12px 10px", fontSize: 13, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: "#1F2937" };
  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: 20, border: "1px solid var(--d-line)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#171512" }}>Leaderboard</h3>
          <p style={{ fontSize: 11, color: "#6B7280", margin: "3px 0 0" }}>{periodLabel}{prevAds ? ` · change vs ${prevLabel}` : " · pick a date range above to see change vs the period before"}</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 2, background: "#EFEBE4", borderRadius: 8, padding: 3 }}>
            {[["strategist", "Strategists"], ["editor", "Editors"]].map(([k, l]) => <button key={k} style={seg(dim === k)} onClick={() => setDim(k)}>{l}</button>)}
          </div>
          <label style={{ fontSize: 12, color: "#6B7280", display: "flex", alignItems: "center", gap: 6 }}>Rank by
            <select value={by} onChange={e => setBy(e.target.value)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #D1D5DB", fontSize: 12, fontWeight: 600, color: "#1F2937" }}>
              <option value="spend">Spend</option><option value="ncroas">NC ROAS</option><option value="tof">Top-of-funnel share</option><option value="w5">Creatives over $5K</option>
            </select>
          </label>
        </div>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ borderBottom: "2px solid #E5E7EB" }}>
            <th style={{ ...th, textAlign: "center", width: 36 }}>#</th><th style={{ ...th, textAlign: "left" }}>{dim === "strategist" ? "Strategist" : "Editor"}</th>
            <th style={{ ...th, textAlign: "left", minWidth: 220 }}>Spend</th><th style={th}>NC ROAS</th><th style={th}>Meta ROAS</th><th style={th}>New visitors</th>
            <th style={{ ...th, textAlign: "left", minWidth: 150 }}>Funnel mix</th><th style={th}>Creatives</th><th style={th}>Over $5K</th><th style={th}></th>
          </tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const none = r.name === NONE;
              return (
                <tr key={r.name} style={{ borderBottom: "1px solid #F3F4F6", opacity: none ? 0.6 : 1 }}>
                  <td style={{ ...td, textAlign: "center" }}>
                    {none ? "" : <span style={{ display: "inline-grid", placeItems: "center", width: 26, height: 26, borderRadius: 99, fontSize: 12, fontWeight: 700, background: ["#F5D76E", "#D5D8DC", "#E0B084"][i] || "#F3F4F6", color: "#171512" }}>{i + 1}</span>}
                  </td>
                  <td style={{ ...td, textAlign: "left" }}>
                    <button onClick={() => onOpen(r.name, `${r.count} creatives · Spend ${money(r.spend)}`, r.rs)} style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontSize: 14, fontWeight: 700, color: "#171512" }}>{r.name}</button>
                    {!none && <div style={{ fontSize: 11, color: "#9CA3AF", maxWidth: 210, overflow: "hidden", textOverflow: "ellipsis" }} title={r.top.ad_name}>Top: {r.top.creative_no || ""} {r.top.hook || r.top.sub_angle || ""}</div>}
                  </td>
                  <td style={{ ...td, textAlign: "left" }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                      <b style={{ fontSize: 15 }}>{money(r.spend)}</b><span style={{ fontSize: 11, color: "#6B7280" }}>{pct(r.share, 1)}</span>
                      {r.isNew ? <span style={{ fontSize: 11, fontWeight: 600, color: "#1F5FD0" }}>new</span> : r.delta != null && <span style={{ fontSize: 11, fontWeight: 600, color: r.delta >= 0 ? "#15803d" : "#b91c1c" }}>{r.delta >= 0 ? "▲" : "▼"} {r.delta >= 300 ? `${Math.round(r.delta / 100 + 1)}x` : pct(Math.abs(r.delta))}</span>}
                    </div>
                    <div style={{ height: 6, borderRadius: 4, background: "#F1EEE8", marginTop: 5 }}><div style={{ height: 6, borderRadius: 4, width: `${Math.min(100, (r.spend / maxSpend) * 100)}%`, background: none ? "#CBD5E1" : "#1F5FD0" }} /></div>
                  </td>
                  <td style={{ ...td, fontWeight: 700, color: (r.ncroas ?? 0) >= baseline ? "#15803d" : "#b91c1c" }}>{x2(r.ncroas)}</td>
                  <td style={td}>{x2(r.roas)}</td>
                  <td style={td}>{pct(r.pct_new_visitors, 1)}</td>
                  <td style={{ ...td, textAlign: "left" }} title={STAGES.map(s => `${s.short} ${pct(r.stage[s.key])}`).join(" · ")}>
                    <div style={{ display: "flex", height: 10, borderRadius: 4, overflow: "hidden", gap: 1 }}>{STAGES.map(s => <div key={s.key} style={{ width: `${r.stage[s.key]}%`, background: s.color }} />)}</div>
                    <div style={{ fontSize: 10, color: "#6B7280", marginTop: 3 }}>{STAGES.map(s => `${s.short} ${pct(r.stage[s.key])}`).join(" · ")}</div>
                  </td>
                  <td style={td}>{r.live}</td><td style={{ ...td, fontWeight: 700 }}>{r.w5}</td>
                  <td style={td}>{!none && dim === "strategist" && <button onClick={() => onFocus(r.name)} style={{ padding: "5px 10px", border: "1px solid #D1D5DB", background: "#fff", borderRadius: 6, fontSize: 11, fontWeight: 600, color: "#1F5FD0", cursor: "pointer" }}>Angles →</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 11, color: "#6B7280", margin: "12px 0 0", lineHeight: 1.6 }}>
        Names come from the ad name. Funnel mix uses real New Visitor %: {STAGES.map(s => `${s.name} ${s.range}`).join(", ")}. NC ROAS is green at or above the account's {baseline.toFixed(2)}x. Click a name for their creatives.
      </p>
    </div>
  );
}
