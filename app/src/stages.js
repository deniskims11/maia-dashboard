// Funnel stages by New Visitor % (NVP):
// 60%+ top, 40-60% middle, under 40% bottom. Measured from traffic, never from the ad name.
export const STAGES = [
  { key: "tof", min: 60, name: "Top of funnel", short: "TOF", range: "60%+", label: "Top of funnel · NVP 60%+", color: "#16a34a", bg: "#EAF6EE" },
  { key: "mof", min: 40, name: "Middle of funnel", short: "MOF", range: "40–60%", label: "Middle of funnel · NVP 40–60%", color: "#d97706", bg: "#FBF1E3" },
  { key: "bof", min: -1, name: "Bottom of funnel", short: "BOF", range: "under 40%", label: "Bottom of funnel · NVP under 40%", color: "#dc2626", bg: "#FBEAEA" },
];
export const stageOfPct = (pct) => STAGES.find(s => pct >= s.min).key;
export const stageOf = (nv, vis) => (vis > 0 ? stageOfPct((nv / vis) * 100) : null);
