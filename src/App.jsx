import React, { useState, useRef, useMemo, useCallback } from "react";
import { TXNS, PERIODS_META, ALL_CATS } from "./data/index.js";


const PALETTE = ["#2563eb","#0891b2","#16a34a","#ca8a04","#dc2626","#7c3aed","#db2777","#64748b",
  "#0d9488","#ea580c","#4338ca","#65a30d","#c026d3","#0369a1","#b91c1c","#059669",
  "#9333ea","#e11d48","#0284c7","#84cc16","#a16207","#475569","#f43f5e","#3f3f46","#166534","#7c2d12",
  "#0e7490","#be123c","#4d7c0f","#6d28d9","#b45309","#334155"];
const CAT_COLORS = {};
ALL_CATS.forEach((c,i)=>{ CAT_COLORS[c]=PALETTE[i%PALETTE.length]; });

const THEME = {
  light: {
    bg: "#f1f5f9", panel: "#fff", border: "#e2e8f0", text: "#0f172a", sub: "#64748b", subtle: "#94a3b8",
    chipBg: "#f8fafc", chipSel: "#0f172a", chipSelText: "#fff", track: "#f1f5f9", pillBg: "#f1f5f9", pillText: "#475569",
    popBg: "#0f172a", popText: "#f1f5f9",
  },
  dark: {
    bg: "#18181b", panel: "#232326", border: "#3f3f46", text: "#e4e4e7", sub: "#a1a1aa", subtle: "#71717a",
    chipBg: "#2a2a2e", chipSel: "#e4e4e7", chipSelText: "#18181b", track: "#3a3a3e", pillBg: "#333338", pillText: "#d4d4d8",
    popBg: "#e4e4e7", popText: "#18181b",
  },
};

const fmt = (n) => `$${Math.abs(n).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const fmt0 = (n) => `${n<0?"-":""}$${Math.round(Math.abs(n)).toLocaleString()}`;
const dstr = (s) => { const [y,m,d]=s.split("-"); return `${m}/${d}`; };
const MONTH_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function useHold(onHold, delay=380) {
  const timer = useRef(null);
  const firedRef = useRef(false);
  const start = useCallback((e) => {
    firedRef.current = false;
    const point = e.touches ? e.touches[0] : e;
    const x = point.clientX, y = point.clientY;
    timer.current = setTimeout(() => { firedRef.current = true; onHold(x, y); }, delay);
  }, [onHold, delay]);
  const clear = useCallback(() => { if (timer.current) clearTimeout(timer.current); }, []);
  const cancelIfHeld = useCallback((e) => {
    clear();
    if (firedRef.current) { e.preventDefault(); e.stopPropagation(); }
  }, [clear]);
  return {
    onMouseDown: start, onMouseUp: cancelIfHeld, onMouseLeave: clear,
    onTouchStart: start, onTouchEnd: cancelIfHeld, onTouchMove: clear,
    onContextMenu: (e) => e.preventDefault(),
  };
}

function Popover({ pop, th }) {
  if (!pop) return null;
  const style = {
    position: "fixed", left: Math.min(pop.x, window.innerWidth - 230), top: Math.max(pop.y - 10, 8),
    transform: "translateY(-100%)", zIndex: 60, background: th.popBg, color: th.popText,
    borderRadius: 10, padding: "10px 12px", fontSize: 11.5, maxWidth: 220, lineHeight: 1.5,
    boxShadow: "0 8px 24px rgba(0,0,0,0.35)", pointerEvents: "none",
  };
  return (
    <div style={style}>
      <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12 }}>{pop.title}</div>
      {pop.lines.map((l, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, opacity: 0.85 }}>
          <span>{l.label}</span><span style={{ fontWeight: 600 }}>{l.value}</span>
        </div>
      ))}
      {pop.footer && <div style={{ marginTop: 4, opacity: 0.6, fontSize: 10 }}>{pop.footer}</div>}
    </div>
  );
}

function HoldTarget({ pop, setPop, children, style, onClick }) {
  const handlers = useHold((x, y) => setPop({ x, y, ...pop }));
  return (
    <div style={{ ...style, touchAction: "manipulation" }} {...handlers}
      onClick={(e) => { if (onClick) onClick(e); }}>
      {children}
    </div>
  );
}

const PMETA_BY_IDX = Object.fromEntries(PERIODS_META.map(p => [p.idx, p]));

function Dashboard() {
  const [dark, setDark] = useState(false);
  const th = dark ? THEME.dark : THEME.light;
  const [account, setAccount] = useState("combined");
  const [overrides, setOverrides] = useState({});
  const [expandedCat, setExpandedCat] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const [pop, setPop] = useState(null);
  const [view, setView] = useState("period"); // period | ytd

  const keyed = useMemo(() => TXNS.map((t, i) => ({ key: `${t[5]}-${i}`, idx: t[0], date: t[1], desc: t[2], amt: t[3], cat: t[4], acct: t[5], year: "20"+t[1].slice(-2) })), []);

  const activePeriodIdxs = useMemo(() => {
    const s = new Set();
    keyed.forEach(t => s.add(t.idx));
    PERIODS_META.forEach(p => { if (p.paycheck > 0) s.add(p.idx); });
    return Array.from(s).sort((a,b)=>b-a); // newest first for vertical list
  }, [keyed]);

  const [selIdx, setSelIdx] = useState(activePeriodIdxs[0]);
  const pmeta = PMETA_BY_IDX[selIdx] || { paycheck:0, otherInc:0, rent:0, ccPay:0, save:0, zelle:0 };

  const effCat = (t) => overrides[t.key] || t.cat;

  const periodTxns = useMemo(() => {
    let list = keyed.filter(t => t.idx === selIdx);
    if (account !== "combined") list = list.filter(t => t.acct === account);
    return list;
  }, [keyed, selIdx, account, overrides]);

  const spend = useMemo(() => periodTxns.reduce((s,t) => s + t.amt, 0), [periodTxns]);
  const catMap = useMemo(() => {
    const m = {};
    periodTxns.forEach(t => { const c = effCat(t); (m[c] = m[c]||[]).push(t); });
    return m;
  }, [periodTxns, overrides]);
  const catRows = Object.entries(catMap).map(([c, list]) => [c, list.reduce((s,t)=>s+t.amt,0), list]).sort((a,b) => b[1]-a[1]);
  const maxCat = catRows.length ? catRows[0][1] : 1;

  const totalOut = (account==="credit" ? 0 : (pmeta.rent + pmeta.ccPay + pmeta.save + pmeta.zelle)) + spend;
  const totalIn = account==="credit" ? 0 : (pmeta.paycheck + pmeta.otherInc);
  const net = totalIn - totalOut;

  // ---- YTD (current calendar year present in data) ----
  const YEAR = "2026";
  const ytdTxns = useMemo(() => keyed.filter(t => t.year === YEAR && (account==="combined" || t.acct===account)), [keyed, account]);
  const ytdSpend = useMemo(() => ytdTxns.reduce((s,t)=>s+t.amt,0), [ytdTxns]);
  const ytdCatMap = useMemo(() => {
    const m = {};
    ytdTxns.forEach(t => { const c = effCat(t); (m[c]=m[c]||[]).push(t); });
    return m;
  }, [ytdTxns, overrides]);
  const ytdCatRows = Object.entries(ytdCatMap).map(([c,list]) => [c, list.reduce((s,t)=>s+t.amt,0), list.length]).sort((a,b)=>b[1]-a[1]);
  const ytdMaxCat = ytdCatRows.length ? ytdCatRows[0][1] : 1;
  const ytdMeta = PERIODS_META.filter(p => p.start.startsWith(YEAR));
  const ytdIncome = account==="credit" ? 0 : ytdMeta.reduce((s,p)=>s+p.paycheck+p.otherInc,0);
  const ytdRent = ytdMeta.reduce((s,p)=>s+p.rent,0);
  const ytdCcPay = ytdMeta.reduce((s,p)=>s+p.ccPay,0);
  const ytdSave = ytdMeta.reduce((s,p)=>s+p.save,0);
  const ytdZelle = ytdMeta.reduce((s,p)=>s+p.zelle,0);
  const ytdNet = ytdIncome - ytdSpend - (account==="credit"?0:ytdRent+ytdCcPay+ytdSave+ytdZelle);
  const monthlyYtd = useMemo(() => {
    const m = Array.from({length:12}, () => 0);
    ytdTxns.forEach(t => { const mo = parseInt(t.date.slice(0,2),10)-1; m[mo]+=t.amt; });
    return m;
  }, [ytdTxns]);
  const maxMonthly = Math.max(1, ...monthlyYtd);
  const curMonthIdx = Math.max(0, ...monthlyYtd.map((v,i)=>v>0?i:-1));

  const closeAll = () => { setPop(null); setEditingKey(null); };

  const periodChip = (p) => {
    const meta = PMETA_BY_IDX[p] || {};
    const dTxns = keyed.filter(t => t.idx === p && (account==="combined" || t.acct===account));
    const sp = dTxns.reduce((s,t)=>s+t.amt,0);
    const inflow = account==="credit" ? 0 : (meta.paycheck||0)+(meta.otherInc||0);
    const outflow = (account==="credit"?0:(meta.rent||0)+(meta.ccPay||0)+(meta.save||0)+(meta.zelle||0)) + sp;
    return { start: meta.start||"", end: meta.end||"", net: inflow-outflow, paycheck: meta.paycheck||0, spend: sp, n: dTxns.length };
  };

  const cardStyle = { background: th.panel, border: `1px solid ${th.border}`, borderRadius: 10 };

  return (
    <div onClick={closeAll} style={{
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif", background: th.bg,
      width: "100%", minHeight: "100vh", color: th.text, display: "flex", flexDirection: "column", overflow: "hidden",
    }}>
      <Popover pop={pop} th={th} />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: th.panel, borderBottom: `1px solid ${th.border}`, flexShrink: 0, flexWrap: "wrap", gap: 6 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Biweekly Pay Period Dashboard</div>
          <div style={{ fontSize: 10, color: th.subtle }}>Hold for detail · tap a category pill to recategorize</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{ display: "flex", gap: 4, background: th.bg, padding: 3, borderRadius: 8 }}>
            {[["debit","Debit"],["credit","Credit"],["combined","Combined"]].map(([t,label]) => (
              <button key={t} onClick={(e)=>{e.stopPropagation(); setAccount(t);}} style={{
                border: "none", padding: "5px 11px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                background: account === t ? th.chipSel : "transparent", color: account === t ? th.chipSelText : th.sub,
              }}>{label}</button>
            ))}
          </div>
          <button onClick={(e)=>{e.stopPropagation(); setDark(d=>!d);}} title="Toggle theme" style={{
            border: `1px solid ${th.border}`, background: th.bg, color: th.text, borderRadius: 8,
            width: 30, height: 30, cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center",
          }}>{dark ? "☀" : "☾"}</button>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        {/* Vertical period sidebar */}
        <div style={{ flex: "0 0 82px", display: "flex", flexDirection: "column", background: th.panel, borderRight: `1px solid ${th.border}`, overflowY: "auto" }}>
          <button onClick={(e)=>{e.stopPropagation(); setView("ytd");}} style={{
            margin: "8px 6px 4px", padding: "8px 4px", borderRadius: 8, cursor: "pointer", border: "none",
            background: view === "ytd" ? "#7c3aed" : th.chipBg, color: view === "ytd" ? "#fff" : th.text,
            fontSize: 11, fontWeight: 800, textAlign: "center",
          }}>YTD<br/><span style={{fontSize:9, fontWeight:600, opacity:0.85}}>{YEAR}</span></button>
          <div style={{ height: 1, background: th.border, margin: "2px 8px 6px" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 5, padding: "0 6px 8px" }}>
            {activePeriodIdxs.map(p => {
              const isSel = view === "period" && p === selIdx;
              const c = periodChip(p);
              if (c.n === 0 && c.paycheck === 0) return null;
              return (
                <HoldTarget key={p}
                  pop={{ title: `${dstr(c.start)} – ${dstr(c.end)}`, lines: [
                    { label: "Paycheck", value: fmt0(c.paycheck) }, { label: "Spending", value: fmt0(c.spend) }, { label: "Net", value: fmt0(c.net) },
                  ], footer: `${c.n} transactions · hold` }}
                  setPop={setPop}
                  onClick={(e) => { e.stopPropagation(); setSelIdx(p); setView("period"); setExpandedCat(null); }}
                  style={{
                    padding: "6px 6px", borderRadius: 8, cursor: "pointer",
                    border: isSel ? `1.5px solid ${th.chipSel}` : `1.5px solid ${th.border}`,
                    background: isSel ? th.chipSel : th.chipBg, textAlign: "center", userSelect: "none",
                  }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: isSel ? th.chipSelText : th.subtle, opacity: isSel?0.75:1 }}>{dstr(c.start)}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: isSel ? th.chipSelText : (c.net >= 0 ? "#16a34a" : "#dc2626"), fontVariantNumeric: "tabular-nums" }}>
                    {fmt0(c.net)}
                  </div>
                </HoldTarget>
              );
            })}
          </div>
        </div>

        {/* Main content */}
        {view === "ytd" ? (
          <div style={{ flex: 1, padding: 8, overflowY: "auto" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <div style={{ flex: "0 0 130px", display: "flex", flexDirection: "column", gap: 6 }}>
                {account !== "credit" && <SummaryCard th={th} label={`${YEAR} Income`} value={fmt0(ytdIncome)} color="#16a34a" pop={{ title: "YTD income", lines: [{ label: "Total", value: fmt0(ytdIncome) }] }} setPop={setPop} />}
                <SummaryCard th={th} label={`${YEAR} Spend`} value={fmt0(ytdSpend)} color="#dc2626" pop={{ title: "YTD spend", lines: [{ label: "Total", value: fmt0(ytdSpend) }, { label: "Line items", value: String(ytdTxns.length) }] }} setPop={setPop} />
                {account !== "credit" && <SummaryCard th={th} label="YTD Net" value={fmt0(ytdNet)} color={ytdNet>=0?"#16a34a":"#dc2626"}
                  pop={{ title: "YTD net (checking cash flow)", lines: [
                    { label: "Income", value: fmt0(ytdIncome) }, { label: "Spend", value: "-"+fmt0(ytdSpend) },
                    { label: "Rent", value: "-"+fmt0(ytdRent) }, { label: "CC payment", value: "-"+fmt0(ytdCcPay) },
                    { label: "To savings", value: "-"+fmt0(ytdSave) }, { label: "Net", value: fmt0(ytdNet) },
                  ], footer: "Raw checking cash flow — see Net Worth Impact →" }} setPop={setPop} />}
                {account !== "credit" && <SummaryCard th={th} label="Net Worth Impact" value={fmt0(ytdIncome - ytdSpend - ytdRent)} color={(ytdIncome - ytdSpend - ytdRent)>=0?"#16a34a":"#dc2626"}
                  pop={{ title: "Net worth impact YTD", lines: [
                    { label: "Income", value: fmt0(ytdIncome) }, { label: "Category spend", value: "-"+fmt0(ytdSpend) }, { label: "Rent", value: "-"+fmt0(ytdRent) },
                  ], footer: "Excludes savings transfers & CC payoff — that money is still yours" }} setPop={setPop} />}
                <SummaryCard th={th} label="Avg Spend / Period" value={fmt0(ytdSpend / Math.max(1, ytdMeta.length))} color="#dc2626" small pop={{ title: "Average spend per pay period", lines: [{ label: `${ytdMeta.length} periods`, value: fmt0(ytdSpend/Math.max(1,ytdMeta.length)) }] }} setPop={setPop} />
              </div>

              <div style={{ ...cardStyle, flex: "1 1 300px", padding: "8px 10px" }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: th.sub, marginBottom: 8, textTransform: "uppercase" }}>Monthly Spend — {YEAR}</div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 130 }}>
                  {monthlyYtd.map((v, i) => (
                    <HoldTarget key={i} setPop={setPop}
                      pop={{ title: `${MONTH_ABBR[i]} ${YEAR}`, lines: [{ label: "Spend", value: fmt0(v) }] }}
                      style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", cursor: "pointer" }}>
                      <div style={{ width: "70%", height: `${(v/maxMonthly)*100}%`, minHeight: v>0?3:0, background: i===curMonthIdx?"#7c3aed":"#a78bfa", borderRadius: "3px 3px 0 0" }} />
                      <div style={{ fontSize: 8.5, color: th.subtle, marginTop: 3 }}>{MONTH_ABBR[i]}</div>
                    </HoldTarget>
                  ))}
                </div>
              </div>
            </div>

            {account !== "credit" && (
              <div style={{ ...cardStyle, padding: "8px 10px", marginTop: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: th.sub, marginBottom: 6, textTransform: "uppercase" }}>
                  Where the rest of the ${Math.round(ytdIncome).toLocaleString()} went
                </div>
                {[
                  ["Category spending", ytdSpend, "#dc2626"],
                  ["Rent (Zelle)", ytdRent, "#dc2626"],
                  ["Credit card payoff", ytdCcPay, "#ca8a04"],
                  ["Moved to savings", ytdSave, "#16a34a"],
                  ["Other Zelle", ytdZelle, "#dc2626"],
                ].map(([label, amt, color]) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, padding: "3px 0" }}>
                    <span style={{ color: th.text }}>{label}</span>
                    <span style={{ fontWeight: 700, color }}>{fmt0(amt)}</span>
                  </div>
                ))}
                <div style={{ fontSize: 9.5, color: th.subtle, marginTop: 4, lineHeight: 1.4 }}>
                  Savings transfers and the CC payoff aren't spending — see the "Net Worth Impact" card above for the number that excludes them.
                </div>
              </div>
            )}

            <div style={{ ...cardStyle, padding: "8px 10px", marginTop: 8 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: th.sub, marginBottom: 6, textTransform: "uppercase" }}>
                {YEAR} Spend by Category {account === "combined" ? "(Debit + Credit)" : `(${account})`}
              </div>
              {ytdCatRows.map(([cat, amt, n]) => (
                <div key={cat} style={{ marginBottom: 5 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                    <span style={{ color: th.text, fontWeight: 600 }}>{cat} <span style={{ color: th.subtle, fontWeight: 500 }}>({n})</span></span>
                    <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt0(amt)}</span>
                  </div>
                  <div style={{ height: 6, background: th.track, borderRadius: 3, overflow: "hidden" }}>
                    <div style={{ width: `${Math.max(3,(Math.abs(amt)/Math.max(1,Math.abs(ytdMaxCat)))*100)}%`, height: "100%", background: CAT_COLORS[cat] || "#64748b", borderRadius: 3 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flex: 1, minHeight: 0, gap: 8, padding: 8, overflow: "hidden" }}>
            {/* Summary column */}
            <div style={{ flex: "0 0 118px", display: "flex", flexDirection: "column", gap: 6 }}>
              {account !== "credit" && (
                <SummaryCard th={th} label="Paycheck" value={fmt0(pmeta.paycheck)} color="#16a34a"
                  pop={{ title: "Income breakdown", lines: [
                    { label: "Paycheck", value: fmt0(pmeta.paycheck) }, { label: "Other income", value: fmt0(pmeta.otherInc) }, { label: "Total in", value: fmt0(totalIn) },
                  ]}} setPop={setPop} />
              )}
              <SummaryCard th={th} label="Spending" value={fmt0(spend)} color="#dc2626"
                pop={{ title: `Spend (${account})`, lines: [{ label: "Purchases", value: fmt0(spend) }, { label: "Line items", value: String(periodTxns.length) }] }} setPop={setPop} />
              {account !== "credit" && (
                <>
                  <SummaryCard th={th} label="Net" value={fmt0(net)} color={net >= 0 ? "#16a34a" : "#dc2626"}
                    pop={{ title: "Net this period", lines: [{ label: "In", value: fmt0(totalIn) }, { label: "Out", value: fmt0(totalOut) }, { label: "Net", value: fmt0(net) }] }} setPop={setPop} />
                  <SummaryCard th={th} label="Rent" value={fmt0(pmeta.rent)} color={th.text} small
                    pop={{ title: "Rent", lines: [{ label: "Zelle (rent)", value: fmt0(pmeta.rent) }] }} setPop={setPop} />
                  <SummaryCard th={th} label="CC Payment" value={fmt0(pmeta.ccPay)} color={th.text} small
                    pop={{ title: "Credit card payoff", lines: [{ label: "Paid from debit", value: fmt0(pmeta.ccPay) }], footer: "Not counted as new spend" }} setPop={setPop} />
                </>
              )}
            </div>

            {/* Itemized category list */}
            <div style={{ ...cardStyle, flex: "1 1 300px", padding: "8px 10px", overflowY: "auto", minWidth: 0 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: th.sub, marginBottom: 6, textTransform: "uppercase" }}>
                Itemized Spending {account === "combined" ? "(Debit + Credit)" : `(${account})`}
              </div>
              {catRows.length === 0 && <div style={{ fontSize: 11, color: th.subtle }}>No transactions this period.</div>}
              {catRows.map(([cat, amt, items]) => {
                const isOpen = expandedCat === cat;
                return (
                  <div key={cat} style={{ marginBottom: 4 }}>
                    <div onClick={(e) => { e.stopPropagation(); setExpandedCat(isOpen ? null : cat); }} style={{ cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                        <span style={{ color: th.text, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                          <span style={{ fontSize: 9, color: th.subtle, display: "inline-block", width: 8 }}>{isOpen ? "▾" : "▸"}</span>
                          {cat} <span style={{ color: th.subtle, fontWeight: 500 }}>({items.length})</span>
                        </span>
                        <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt0(amt)}</span>
                      </div>
                      <div style={{ height: 6, background: th.track, borderRadius: 3, overflow: "hidden" }}>
                        <div style={{ width: `${Math.max(3,(Math.abs(amt)/Math.max(1,Math.abs(maxCat)))*100)}%`, height: "100%", background: CAT_COLORS[cat] || "#64748b", borderRadius: 3 }} />
                      </div>
                    </div>
                    {isOpen && (
                      <div style={{ marginTop: 4, marginLeft: 12, borderLeft: `2px solid ${th.track}`, paddingLeft: 8 }}>
                        {items.sort((a,b)=>b.amt-a.amt).map(t => (
                          <LineItem key={t.key} t={t} setPop={setPop} th={th} currentCat={effCat(t)}
                            editing={editingKey === t.key}
                            onOpenEdit={() => setEditingKey(t.key)}
                            onSetCat={(newCat) => { setOverrides(o => ({ ...o, [t.key]: newCat })); setEditingKey(null); }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Flat transaction feed */}
            <div style={{ ...cardStyle, flex: "1 1 260px", padding: "8px 10px", overflowY: "auto", minWidth: 0 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: th.sub, marginBottom: 6, textTransform: "uppercase" }}>
                All Transactions ({periodTxns.length})
              </div>
              {periodTxns.slice().sort((a,b)=>b.amt-a.amt).map(t => (
                <LineItem key={t.key} t={t} setPop={setPop} th={th} compact currentCat={effCat(t)}
                  editing={editingKey === t.key}
                  onOpenEdit={() => setEditingKey(t.key)}
                  onSetCat={(newCat) => { setOverrides(o => ({ ...o, [t.key]: newCat })); setEditingKey(null); }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LineItem({ t, setPop, editing, onOpenEdit, onSetCat, compact, currentCat, th }) {
  const cat = currentCat || t.cat;
  return (
    <div style={{ padding: "4px 2px", borderBottom: `1px solid ${th.track}` }} onClick={(e)=>e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <HoldTarget setPop={setPop}
          pop={{ title: t.desc, lines: [{ label: "Date", value: t.date }, { label: "Account", value: t.acct }, { label: "Amount", value: fmt(t.amt) }] }}
          style={{ minWidth: 0, flex: 1, cursor: "pointer" }}>
          <div style={{ fontSize: compact ? 10.5 : 11, color: th.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 600 }}>{t.desc}</div>
          <div style={{ fontSize: 9, color: th.subtle }}>{t.date} · {t.acct}</div>
        </HoldTarget>
        <div style={{ fontSize: 11, fontWeight: 800, color: th.text, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{fmt0(t.amt)}</div>
      </div>
      <div style={{ marginTop: 2 }}>
        {editing ? (
          <select autoFocus defaultValue={cat} onClick={(e)=>e.stopPropagation()}
            onChange={(e) => onSetCat(e.target.value)}
            style={{ fontSize: 9.5, padding: "2px 4px", borderRadius: 4, border: `1px solid ${th.border}`, width: "100%", background: th.panel, color: th.text }}>
            {ALL_CATS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : (
          <span onClick={(e) => { e.stopPropagation(); onOpenEdit(); }}
            style={{ fontSize: 9, padding: "1px 6px", borderRadius: 4, cursor: "pointer", background: th.pillBg, color: th.pillText, display: "inline-flex", alignItems: "center", gap: 3 }}>
            {cat} <span style={{ opacity: 0.6 }}>✎</span>
          </span>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color, small, pop, setPop, th }) {
  return (
    <HoldTarget setPop={setPop} pop={pop} style={{
      background: th.panel, border: `1px solid ${th.border}`, borderRadius: 10, padding: small ? "6px 8px" : "8px 10px", cursor: "pointer",
    }}>
      <div style={{ fontSize: 9, fontWeight: 700, color: th.subtle, textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
      <div style={{ fontSize: small ? 13 : 16, fontWeight: 800, color, fontVariantNumeric: "tabular-nums", marginTop: 1 }}>{value}</div>
    </HoldTarget>
  );
}

export default Dashboard;
