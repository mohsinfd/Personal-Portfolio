const fs = require('fs');
const root = 'C:/Users/Player/Downloads/Skins';
const audit=JSON.parse(fs.readFileSync(root+'/snapshot-audit.json','utf8'));
const n=audit.current, rs=audit.reports;
const f=x=>x.toFixed(2);
let source=fs.readFileSync(root+'/weekly-review.cjs','utf8');
source=source.replaceAll('14 September 2026','23 September 2026').replaceAll('2026-09-14.md','2026-09-23.md').replace('(20:23:48 IST)','(09:01:16 IST)');
const weekly=rs[1],delta=n.totalValue-weekly.b.totalValue,coverage=weekly.rows.filter(x=>x.a==null||x.z==null).reduce((s,x)=>s+x.d,0);
source=source.replace(/p\('The material weekly change[^\n]+/,`p(${JSON.stringify(`The material weekly change is **−$${f(-delta)} (${f(delta/weekly.b.totalValue*100)}%) over ${weekly.days.toFixed(3)} days**. Pricing-coverage changes account for **−$${f(-coverage)} (${f(coverage/delta*100)}% of the net decline)**; holdings priced at both endpoints account for **−$${f(-(delta-coverage))}**. The key limitation is incomplete, thin-market pricing: this is not a measured investment return or a liquidation estimate.\n`)});`);
source=source.replace('29 warning records: 27 HTTP 429 failures','27 warning records: 25 HTTP 429 failures').replace('The 196 extreme floors','The 225 extreme floors').replace('not 196 owned holdings','not 225 owned holdings').replace('251 validations/fallbacks','246 validations/fallbacks');
source=source.replace('A snapshot three seconds before this run has the same total; it is not used as a daily baseline.','The nearest snapshot at least one day earlier is 3.875 days old: the daily horizon is sparse/insufficient for a 24-hour claim.');
source=source.replace('1.397-day interval, not exactly 24 hours','3.875-day interval; sparse daily history');
source=source.replace("h.providerQuantity<=3)","h.providerQuantity!=null&&h.providerQuantity<=3)");
source=source.replace("['LOW LIQUIDITY','thin','cent-sensitive','named warning','newly priced'","['LOW LIQUIDITY','thin','listings unknown','cent-sensitive','named warning','newly priced'");
// Keep reliability beside both horizon figures, including a horizon that did not fire a rule.
source=source.replace("sg(c.wd)+' / '+sg(c.w)+'%',sg(c.md)+' / '+sg(c.m)+'%'", "sg(c.wd)+' / '+sg(c.w)+'% ['+(rs[1].rows.find(x=>x.h.marketHashName===c.name).t.join('; ')||'unflagged')+']',sg(c.md)+' / '+sg(c.m)+'% ['+(rs[2].rows.find(x=>x.h.marketHashName===c.name).t.join('; ')||'unflagged')+']'");
source=source.replace("p('**Technical footer**",`p('All ${rs.reduce((s,r)=>s+r.b.warnings.length,n.warnings.length)} warning records across the current and three selected baseline snapshots are covered above. The unknown number of unnamed extreme-floor holdings and capped lookups cannot be assigned individual reliability flags; even unflagged entries require independent quote verification. The code defines extreme floors as at least 1.5× suggested value with provider supply ≤3 or unknown, retaining the suggested value. Provider quantities from Steam, if present, represent volume rather than listing counts and should not be treated as available supply.\\n');\np('**Technical footer**`);
fs.writeFileSync(root+'/weekly-review-2026-09-23.cjs',source);
require(root+'/weekly-review-2026-09-23.cjs');
