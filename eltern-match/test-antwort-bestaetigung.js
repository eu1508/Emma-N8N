// node test-antwort-bestaetigung.js <Workflow-Export.json | match-engine.js>
// Prüft die Ergänzung am echten Programm aus einem Workflow-Export. Es werden keine Mails verschickt.
const assert = require('assert');
const fs = require('fs');
const { einbauen } = require('./antwort-bestaetigung.js');

if (!process.argv[2]) { console.error('Bitte den Workflow-Export angeben.'); process.exit(2); }
const datei = fs.readFileSync(process.argv[2], 'utf8');
const original = process.argv[2].endsWith('.json') ? JSON.parse(datei).nodes.find((n) => n.name === 'Abgleich & E-Mails vorbereiten').parameters.jsCode : datei;
const { code } = einbauen(original);
assert(einbauen(code).schonEingebaut);
assert.throws(() => einbauen('return [];'), /nichts geändert/);

const TEAM = 'info@dalinowellness.de';
const A = 'anna@example.org', B = 'bea@example.org';
const vorTagen = (t) => new Date(Date.now() - t * 864e5).toISOString();
const profil = (email, name) => ({ email, name, status: 'angefragt', news: 'nein', updated: vorTagen(1), q2: 'Mama', q16: 'Deutsch' });
const neuerStand = (tage = 1) => ({ counter: 1, seen: [], profiles: [profil(A, 'Anna'), profil(B, 'Bea')], pairs: [{ id: 'EM001', a: A, b: B, why: ['x'], answers: {}, status: 'angefragt', created: vorTagen(tage) }] });
let nr = 0;
const mail = (from, subject, text = '') => ({ json: { id: 'm' + ++nr, from, subject, text } });
const ja = (f, ref = 'EM001') => mail(f, `Eltern-Match JA – ich möchte mich gern treffen (${ref})`, 'JA, ich möchte mich gern treffen.');
const schreiben = (f, ref = 'EM001') => mail(f, `Eltern-Match SCHREIBEN – lass uns erst schreiben (${ref})`, 'Lass uns erst schreiben.');
const nein = (f) => mail(f, 'Eltern-Match NEIN – danke, gerade nicht (EM001)', 'Danke, gerade nicht.');

function lauf(stand, mails, programm = code) {
  const items = new Function('$input', '$', programm)({ first: () => ({ json: { value: JSON.stringify(stand) } }) }, () => ({ all: () => mails }));
  const post = items.filter((i) => !i.json.__state).map((i) => i.json);
  return { stand: JSON.parse(items.find((i) => i.json.__state).json.value), post, an: (x) => post.filter((m) => m.to === x) };
}

const tests = {
  'vorher fehlte die Bestätigung'() { assert.equal(lauf(neuerStand(), [ja(A)], original).an(A).length, 0); },
  'JA wird bestätigt, die andere Seite bekommt nichts'() {
    const r = lauf(neuerStand(), [ja(A)]);
    assert.equal(r.an(A).length, 1); assert.equal(r.an(B).length, 0);
    assert.equal(r.an(A)[0].subject, 'Eltern-Match: Danke, wir haben deine Antwort');
    assert.match(r.an(A)[0].html, /treffen möchtest/);
    for (const m of [/pages\/impressum/, /datenschutz-eltern-match/, /LÖSCHEN/, /Dalino-Kids-Team/]) assert.match(r.an(A)[0].html, m);
  },
  'SCHREIBEN wird bestätigt'() { assert.match(lauf(neuerStand(), [schreiben(A)]).an(A)[0].html, /erst schreiben möchtest/); },
  'doppelte Antwort ergibt eine Mail'() {
    const r = lauf(neuerStand(), [schreiben(A), schreiben(A)]); assert.equal(r.an(A).length, 1);
    assert.equal(lauf(r.stand, [schreiben(A)]).an(A).length, 0);
  },
  'dieselbe Mail wird nur einmal verarbeitet'() { const m = ja(A); const r = lauf(neuerStand(), [m]); assert.equal(lauf(r.stand, [m]).post.length, 0); },
  'geänderte Auswahl wird neu bestätigt'() { const r = lauf(neuerStand(), [schreiben(A)]); assert.equal(lauf(r.stand, [ja(A)]).an(A).length, 1); },
  'beide JA: nur die Vorstellung'() {
    const r = lauf(lauf(neuerStand(), [ja(A)]).stand, [ja(B)]);
    for (const x of [A, B]) assert.deepEqual(r.an(x).map((m) => m.subject), ['Eltern-Match: Ihr möchtet euch treffen']);
  },
  'gemischte Wünsche: erst fragen, keine Kontaktdaten, danach Vorstellung'() {
    const r = lauf(lauf(neuerStand(), [ja(A)]).stand, [schreiben(B)]);
    assert.equal(r.an(A).length, 1); assert.equal(r.an(B).length, 1); assert.equal(r.an(TEAM).length, 1);
    assert.match(r.an(A)[0].html, /erst schreiben ist okay/);
    assert(!r.an(A)[0].html.includes(B)); assert(!r.an(B)[0].html.includes(A));
    assert.equal(lauf(r.stand, [ja(A)]).post.length, 0);
    const v = lauf(r.stand, [schreiben(A)]);
    for (const x of [A, B]) assert.deepEqual(v.an(x).map((m) => m.subject), ['Eltern-Match: Ihr könnt euch jetzt schreiben']);
  },
  'NEIN: unverändert je eine Mail'() { const r = lauf(neuerStand(), [nein(A)]); assert.equal(r.an(A).length, 1); assert.equal(r.an(B).length, 1); },
  'veralteter Vorschlag wird einmal beantwortet'() {
    const r = lauf(neuerStand(), [ja(A, 'EM000')]); assert.match(r.an(A)[0].html, /nicht mehr aktuell/);
    assert.equal(lauf(r.stand, [ja(A, 'EM000')]).an(A).length, 0);
  },
  'nach der Vorstellung kein falscher Hinweis'() { const s = neuerStand(); s.pairs[0].status = 'vorgestellt'; assert.equal(lauf(s, [ja(A)]).an(A).length, 0); },
  'NEUIGKEITEN JA wird einmal bestätigt'() {
    const m = () => mail(A, 'Eltern-Match NEUIGKEITEN JA', 'Ja'); const r = lauf(neuerStand(), [m()]);
    assert.equal(r.an(A).length, 1); assert.equal(lauf(r.stand, [m()]).an(A).length, 0);
  },
  'unbekannte Adresse: Team wird informiert'() { const r = lauf(neuerStand(), [ja('fremd@example.org')]); assert.equal(r.post.length, 1); assert.equal(r.an(TEAM).length, 1); },
  'Erinnerung nach 3 Tagen nur an die stille Seite'() { const s = neuerStand(4); s.pairs[0].answers[A] = 'treffen'; const e = lauf(s, []); assert.equal(e.an(A).length, 0); assert.equal(e.an(B).length, 1); },
  'nach 14 Tagen hört die wartende Seite von uns'() { const s = neuerStand(15); s.pairs[0].answers[A] = 'treffen'; const r = lauf(s, []); assert.match(r.an(A)[0].html, /keine Antwort/); assert.equal(r.an(B).length, 0); },
  'nach 14 Tagen mit zwei Antworten keine falsche Aussage'() { const s = neuerStand(15); s.pairs[0].answers = { [A]: 'treffen', [B]: 'schreiben' }; const r = lauf(s, []); assert.equal(r.an(A).length, 1); assert.doesNotMatch(r.an(A)[0].html, /keine Antwort/); },
  'Abwesenheitsnotiz löst nichts aus'() { const r = lauf(neuerStand(), [mail(A, 'Automatische Antwort: Eltern-Match: Wir haben jemanden für dich gefunden (EM001)', 'Ja, ich bin im Urlaub. Newsletter abmelden')]); assert.equal(r.post.length, 0); assert.equal(r.stand.profiles.length, 2); },
  'LÖSCHEN löscht sofort'() {
    for (const t of ['LÖSCHEN', 'Löschen\n\nDalino <info@dalinowellness.de> schrieb am Di., 8. Dez. 2026, 15:50:\n> Hallo', 'Hallo liebes Team, ich habe inzwischen jemanden gefunden und bin sehr froh. Bitte mein Profil löschen, danke euch']) {
      const r = lauf(neuerStand(), [mail(A, 'Re: Eltern-Match', t)]); assert.equal(r.stand.profiles.length, 1, t); assert.match(r.an(A)[0].subject, /gelöscht/);
    }
  },
  'unklarer Löschwunsch: nachfragen, nichts löschen'() { const r = lauf(neuerStand(), [mail(A, 'Re: Eltern-Match', 'Bitte nicht löschen, ich bin nur im Urlaub')]); assert.equal(r.stand.profiles.length, 2); assert.equal(r.an(A).length, 1); assert.equal(r.an(TEAM).length, 1); },
  'freie Nachricht: Eingang einmal am Tag bestätigt, Team jedes Mal'() {
    const m = () => mail(A, 'Re: Eltern-Match: Wir haben jemanden für dich gefunden (EM001)', 'Wie alt ist denn das Kind genau?');
    const r = lauf(neuerStand(), [m(), m()]); assert.equal(r.an(A).length, 1); assert.equal(r.an(TEAM).length, 2);
  },
  'Wunschtermine nach der Vorstellung erreichen das Team'() { const s = neuerStand(); s.pairs[0].status = 'vorgestellt'; s.profiles.forEach((p) => { p.status = 'vorgestellt'; }); const r = lauf(s, [mail(A, 'Re: Eltern-Match: Ihr möchtet euch treffen', 'Mittwoch oder Freitag um 15 Uhr')]); assert.equal(r.an(A).length, 1); assert.match(r.an(TEAM)[0].text, /mittwoch/); },
  'unzustellbar: andere Seite wird informiert'() { const r = lauf(neuerStand(), [mail('mailer-daemon@googlemail.com', 'Delivery Status Notification (Failure)', 'nicht an ' + A + ' zugestellt')]); assert.match(r.an(B)[0].html, /nicht erreichbar/); assert.equal(r.an(A).length, 0); assert.equal(r.stand.pairs[0].status, 'beendet'); assert.equal(r.stand.pairs.length, 1); },
  'nur verspätet: nichts passiert'() { const r = lauf(neuerStand(), [mail('mailer-daemon@googlemail.com', 'Delivery Status Notification (Delay)', A)]); assert.equal(r.post.length, 0); },
  'zweimal keine Antwort: Pause, danach Rückkehr möglich'() {
    const s = neuerStand(15); s.pairs[0].answers[A] = 'treffen'; s.profiles[1].ohneAntwort = 1;
    const r = lauf(s, []); assert.match(r.an(B)[0].subject, /Pause/); assert.equal(r.stand.profiles[1].status, 'pausiert');
    const z = lauf(r.stand, [mail(B, 'Re: Eltern-Match', 'Neues Kennenlernen')]); assert.equal(z.stand.profiles[1].status, 'offen'); assert.equal(z.an(B).length, 1);
  },
  'geändertes Profil wird bestätigt, gleiches nicht noch einmal'() {
    const form = () => mail('shop@example.org', 'Neue Nachricht', 'Name: Anna Neu\nE-Mail: ' + A + '\nFormular: ELTERN-MATCH Profil\n2. Ich bin: Mama\n16. Sprachen: Deutsch\nEinwilligung: Ja, erteilt');
    const r = lauf(neuerStand(), [form()]); assert.match(r.an(A)[0].subject, /aktualisiert/); assert.equal(lauf(r.stand, [form()]).an(A).length, 0);
  },
  'dieselbe Telefonnummer wird nie vorgeschlagen'() {
    const passend = { status: 'offen', q7: '4–6 Jahre', q17: 'Sa / So morgens', q10: 'Sport' };
    const s = () => { const x = neuerStand(); x.pairs = []; x.profiles.forEach((p) => Object.assign(p, passend)); x.profiles[0].phone = '0176 1234567'; return x; };
    const neu = (st) => lauf(st, [mail(A, 'Re: Eltern-Match', 'Neues Kennenlernen')]);
    const eins = s(); eins.profiles[0].status = 'vorgestellt'; eins.profiles[1].phone = '+49 176 1234567'; assert.equal(neu(eins).stand.pairs.length, 0);
    const zwei = s(); zwei.profiles[0].status = 'vorgestellt'; zwei.profiles[1].phone = '0171 7654321'; assert.equal(neu(zwei).stand.pairs.length, 1);
  },
  'beschädigter Datenbestand hält an'() { for (const v of ['', '{', '{}']) assert.throws(() => new Function('$input', '$', code)({ first: () => ({ json: { value: v } }) }, () => ({ all: () => [ja(A)] })), /angehalten/); },
};
let fehler = 0;
for (const [name, t] of Object.entries(tests)) { try { t(); console.log('ok   ' + name); } catch (e) { fehler++; console.log('FEHLER ' + name + '\n  ' + e.message.slice(0, 400)); } }
console.log(`${Object.keys(tests).length - fehler}/${Object.keys(tests).length} bestanden`);
process.exit(fehler ? 1 : 0);
