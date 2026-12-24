// npm audit mit Ausnahmeliste (CI): bricht bei Lücken ab „high“ ab, außer sie stehen begründet und befristet in
// audit-allow.json. Abgelaufene Einträge brechen ebenfalls ab; nicht mehr gebrauchte melden nur eine Warnung im Lauf (ein Abbruch
// träfe sonst jeden PR, sobald eine Lücke anderswo behoben ist).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const LEVELS = ['info', 'low', 'moderate', 'high', 'critical'];
const MIN = LEVELS.indexOf('high');

let out;
try {
	out = execFileSync('npm', ['audit', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) {
	out = e.stdout; // npm audit endet mit 1, sobald es etwas findet
}
const report = JSON.parse(out);
if (report.error) throw new Error(`npm audit: ${report.error.summary || JSON.stringify(report.error)}`);

const allow = JSON.parse(readFileSync(new URL('../audit-allow.json', import.meta.url), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const ghsa = (url) => String(url || '').split('/').pop();

const found = [];
for (const v of Object.values(report.vulnerabilities || {})) {
	for (const via of v.via) {
		if (typeof via !== 'object' || LEVELS.indexOf(via.severity) < MIN) continue;
		found.push({ pkg: via.name, id: ghsa(via.url), severity: via.severity, title: via.title });
	}
}

const problems = [];
const used = new Set();
for (const f of found) {
	const a = allow.find((x) => x.package === f.pkg && x.ids.includes(f.id));
	if (!a) problems.push(`${f.severity}: ${f.pkg} ${f.id} – ${f.title}`);
	else if (a.until < today) problems.push(`Ausnahme abgelaufen (${a.until}): ${f.pkg} ${f.id} – neu bewerten`);
	else used.add(`${a.package} ${f.id}`);
}
for (const a of allow) for (const id of a.ids) if (!used.has(`${a.package} ${id}`)) console.log(`::warning::Ausnahme nicht mehr nötig: ${a.package} ${id} – aus audit-allow.json streichen`);

console.log(`npm audit: ${found.length} Meldungen ab „high“, davon ${used.size} begründet ausgenommen.`);
if (problems.length) {
	for (const p of problems) console.error(`::error::${p}`);
	process.exit(1);
}
