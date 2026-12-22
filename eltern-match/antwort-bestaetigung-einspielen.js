// Spielt die Antwort-Bestätigung in den Live-Workflow ein.
//   node antwort-bestaetigung-einspielen.js             nur prüfen
//   node antwort-bestaetigung-einspielen.js --einspielen sichern, ändern, kontrollieren
// Umgebung: N8N_URL (z. B. http://host:5678) und N8N_API_KEY. Der Schlüssel wird nie ausgegeben.
const fs = require('fs');
const path = require('path');
const { einbauen, KENNUNG } = require('./antwort-bestaetigung.js');

const WORKFLOW = process.env.N8N_WORKFLOW_ID || 'iIDpPxZDmVer3T6s';
const KNOTEN = 'Abgleich & E-Mails vorbereiten';
const { N8N_URL, N8N_API_KEY } = process.env;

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
  const k = w.nodes.find((n) => n.name === KNOTEN);
  if (!k) throw new Error(`Knoten „${KNOTEN}“ nicht gefunden.`);
  return k;
};

async function main() {
  if (!N8N_URL || !N8N_API_KEY) throw new Error('N8N_URL und N8N_API_KEY setzen.');
  const w = await api('GET', '/workflows/' + WORKFLOW);
  const ergebnis = einbauen(knoten(w).parameters.jsCode);
  if (ergebnis.schonEingebaut) return console.log('Schon eingebaut, nichts zu tun.');
  if (!process.argv.includes('--einspielen')) return console.log('Prüfung in Ordnung. Mit --einspielen übernehmen.');

  const sicherung = path.resolve(`eltern-match-sicherung-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(sicherung, JSON.stringify(w, null, 2));
  console.log('Sicherung:', sicherung);

  knoten(w).parameters.jsCode = ergebnis.code;
  await api('PUT', '/workflows/' + WORKFLOW, { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings });
  if (w.active) await api('POST', `/workflows/${WORKFLOW}/activate`);

  const live = await api('GET', '/workflows/' + WORKFLOW);
  const aktiv = live.activeVersion && live.activeVersion.nodes ? live.activeVersion : live;
  if (live.active !== w.active || !knoten(aktiv).parameters.jsCode.includes(KENNUNG)) throw new Error('Kontrolle fehlgeschlagen. Bitte die Sicherung zurückspielen: ' + sicherung);
  console.log('Eingebaut und kontrolliert.');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
