// Aktualisiert nur den Knoten „Regelprüfung“ im Live-Wächter.
//   node waechter-einspielen.js                nur prüfen, Live-Stand sichern
//   node waechter-einspielen.js --einspielen   sichern, ändern, kontrollieren
// Umgebung: N8N_URL (z. B. http://host:5678) und N8N_API_KEY. Der Schlüssel wird nie ausgegeben.
const fs = require('fs');
const path = require('path');

const WORKFLOW = process.env.N8N_WORKFLOW_ID || 'jpsjmsiWVqAptfLD';
const { N8N_URL, N8N_API_KEY } = process.env;
const NEU = fs.readFileSync(path.join(__dirname, 'regelpruefung.js'), 'utf8');

async function api(methode, pfad, inhalt) {
  const r = await fetch(N8N_URL.replace(/\/$/, '') + '/api/v1' + pfad, {
    method: methode,
    headers: { 'X-N8N-API-KEY': N8N_API_KEY, 'content-type': 'application/json' },
    body: inhalt && JSON.stringify(inhalt),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${methode} ${pfad}: ${r.status} ${text.slice(0, 400)}`);
  return JSON.parse(text);
}
const knoten = (w) => {
  const k = w.nodes.filter((n) => /^Regelprüfung/.test(n.name) && n.parameters.jsCode);
  if (k.length !== 1) throw new Error(`Knoten „Regelprüfung“ ${k.length}-mal gefunden, erwartet: 1.`);
  return k[0];
};

async function main() {
  if (!N8N_URL || !N8N_API_KEY) throw new Error('N8N_URL und N8N_API_KEY setzen.');
  const w = await api('GET', '/workflows/' + WORKFLOW);
  const alt = knoten(w).parameters.jsCode;
  if (alt === NEU) return console.log('Schon aktuell, nichts zu tun.');

  const marke = new Date().toISOString().replace(/[:.]/g, '-');
  const sicherung = path.resolve(`waechter-sicherung-${marke}.json`);
  fs.writeFileSync(sicherung, JSON.stringify(w, null, 2));
  fs.writeFileSync(path.resolve(`waechter-live-${marke}.js`), alt);
  console.log('Sicherung:', sicherung);
  if (!process.argv.includes('--einspielen')) return console.log('Nur geprüft. Live-Code mit regelpruefung.js vergleichen, dann mit --einspielen übernehmen.');

  knoten(w).parameters.jsCode = NEU;
  await api('PUT', '/workflows/' + WORKFLOW, { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings });
  if (w.active) await api('POST', `/workflows/${WORKFLOW}/activate`);

  const live = await api('GET', '/workflows/' + WORKFLOW);
  const aktiv = live.activeVersion && live.activeVersion.nodes ? live.activeVersion : live;
  if (live.active !== w.active || knoten(aktiv).parameters.jsCode !== NEU) throw new Error('Kontrolle fehlgeschlagen. Bitte die Sicherung zurückspielen: ' + sicherung);
  console.log('Eingebaut und kontrolliert.');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
