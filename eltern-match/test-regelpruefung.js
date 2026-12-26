// Ausführen: node eltern-match/test-regelpruefung.js
const assert = require('assert');
const { pruefe, grundAdresse } = require('./regelpruefung.js');
const I = 'info@dalinowellness.de';
const f = a => ({ value: [{ address: a }], text: a });
const jetzt = new Date('2026-11-25T21:30:00Z');
const gut = '<img src="dalino-kids-logo.png"> pages/impressum-1 datenschutz-eltern-match LÖSCHEN Dein Dalino-Kids-Team Kaulbachstr. 51–53';
const mails = [
  { id: 'p1', subject: 'Eltern-Match Testprofil Juri', from: f('tester@example.org'), to: f(I), date: '2026-11-17T11:46:52Z', text: 'Formular: ELTERN-MATCH Profil\nName: Juri\nE-Mail: tippfehler@gmial.com' },
  { id: 'b1', subject: 'Delivery Status Notification (Failure)', from: f('mailer-daemon@googlemail.com'), to: f(I), date: '2026-11-18T10:21:57Z', text: 'Final-Recipient: rfc822; tippfehler@gmial.com' },
  { id: 'a1', subject: 'Eltern-Match: Wir haben jemanden für dich gefunden (EM001)', from: f(I), to: f('papa@example.org'), date: '2026-11-17T11:47:21Z', html: '<p>Hallo Papa,</p> Dein Dalino-Team Kaulbachstraße 51 · LÖSCHEN' },
  { id: 'w1', subject: 'Eltern-Match: Wir haben jemanden (EM002)', from: f(I), to: f('mama@example.org'), date: '2026-11-18T18:09:33Z', html: gut + ' Hallo Kundin, Neues aus der Dalino-Welt This email was sent automatically with n8n' },
  { id: 'p2', subject: 'Eltern-Match: neues Profil von Mareike', from: f(I), to: f(I), date: '2026-11-25T20:40:00Z', text: 'Name: Mareike\nE-Mail: mareike@example.de\nAlter der Kinder: 0–1 Jahr' },
  { id: 'p3', subject: 'Eltern-Match: neues Profil von Lena', from: f(I), to: f(I), date: '2026-11-25T20:00:00Z', text: 'Name: Lena\nE-Mail: lena@example.de' },
  { id: 'd3', subject: 'Eltern-Match: Danke für dein Profil', from: f(I), to: f('lena@example.de'), date: '2026-11-25T20:01:00Z', html: gut + ' Hallo Lena' },
];
const state = {};
const r = pruefe(mails.map(json => ({ json })), state, jetzt);
const alles = r.alarme.concat(r.warnungen).join('\n');
assert(/unzustellbar/.test(alles), 'Bounce erkannt');
assert(/Werbung ohne bestätigtes Double-Opt-in/.test(alles), 'Werbung ohne Opt-in erkannt');
assert(/n8n-Hinweis/.test(alles) && /Anrede ohne echten Namen/.test(alles), 'n8n-Footer und Hallo Kundin erkannt');
assert(/Impressum-Link fehlt/.test(alles) && /Alte Adresse/.test(alles), 'alte Vorlage erkannt');
assert(/Mareike hat nach \d+ Min\. noch keine Bestätigung/.test(alles), 'fehlende Bestätigung erkannt');
assert(!/Lena hat/.test(alles), 'bestätigtes Profil ohne Alarm');
assert(/0–1 Jahr/.test(alles), 'Altersangabe erkannt');
assert(r.testprofile.length === 1 && /Juri/.test(r.testprofile[0]), 'Testprofil erkannt');
const r2 = pruefe(mails.map(json => ({ json })), state, jetzt);
assert.strictEqual(r2.alarme.length + r2.warnungen.length, 0, 'keine doppelten Meldungen');
assert.strictEqual(grundAdresse('Max.Muster+mama@gmail.com'), 'maxmuster@gmail.com');
assert.strictEqual(pruefe([{ json: {} }], {}, jetzt).hatAlarm, false, 'leerer Lauf ohne Alarm');
console.log('Alle Tests bestanden.');

// Interne Profil-Mail als HTML-Tabelle (wie „neues Profil von Mareike“)
{
  const html = '<table><tr><td>Name</td><td>Mareike</td></tr><tr><td>E-Mail</td><td><a href="mailto:mareike@example.de">mareike@example.de</a></td></tr><tr><td>Telefon</td><td>0152 000</td></tr><tr><td>Alter der Kinder</td><td>0–1 Jahr</td></tr></table>';
  const r3 = pruefe([{ json: { id: 'h1', subject: 'Eltern-Match: neues Profil von Mareike', from: f(I), to: f(I), date: '2026-11-25T20:40:00Z', html, text: 'NameMareikeE-Mailmareike@example.deTelefon0152 000' } }], {}, jetzt);
  assert(/Mareike hat/.test(r3.alarme.join('\n')), 'Name aus HTML-Tabelle');
  assert(r3.statistik.aktiveProfile === 1, 'ein Profil');
  const st = {}; pruefe([{ json: { id: 'h1', subject: 'Eltern-Match: neues Profil von Mareike', from: f(I), to: f(I), date: '2026-11-25T20:40:00Z', html, text: 'NameMareikeE-Mailmareike@example.deTelefon0152 000' } }], st, jetzt);
  assert.deepStrictEqual(Object.keys(st.profile), ['mareike@example.de'], 'saubere Adresse statt Textbrei');
  console.log('HTML-Tests bestanden.');
}

// Echte interne Mail vom 08.12.2026 (Angela, Daten verfremdet): HTML-Tabelle, Text ohne Trenner
{
  const td = (k, v) => `<tr><td style="padding:6px 10px;color:#5d6678;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:6px 10px;font-size:14px">${v}</td></tr>`;
  const html = '<table><tr><td><img src="https://cdn.shopify.com/dalino-kids-logo.png"></td></tr><tr><td><div>Intern · Eltern-Match</div><div>neues Profil von Angela</div></td></tr><tr><td><table><tr><td colspan="2">Neues Profil im Eltern-Match:</td></tr>'
    + td('Name', 'Angela') + td('E-Mail', 'angela94@web.de') + td('Telefon', '0176 1234567') + td('Alter', '25–34') + td('Alter der Kinder', '1–3 Jahre, 4–6 Jahre') + td('Hobbys', 'Spazieren &amp; Natur')
    + '</table></td></tr></table>';
  const text = 'Intern · Eltern-MatchNeues Profil im Eltern-Match:NameAngelaE-Mailangela94@web.deTelefon0176 1234567Alter25–34';
  const mk = (extra) => [{ json: Object.assign({ id: 'ang', subject: 'Eltern-Match: neues Profil von Angela', from: f(I), to: f(I), date: '2026-12-08T10:56:30Z' }, extra) },
    { json: { id: 'dang', subject: 'Eltern-Match: Danke für dein Profil', from: f(I), to: f('angela94@web.de'), date: '2026-12-08T10:56:35Z', html: gut + ' Hallo Angela' } }];
  const später = new Date('2026-12-08T11:30:00Z');
  for (const [fall, extra] of [['HTML + Text', { html, text }], ['nur HTML', { html }], ['nur Klebetext', { text }], ['Klebetext ohne Betreff-Name', { text, subject: 'ELTERN-MATCH Profil' }]]) {
    const st = {}; const r4 = pruefe(mk(extra), st, später);
    assert(!/keine gültige E-Mail/.test(r4.alarme.join('\n')), fall + ': kein Fehlalarm zur Adresse – ' + r4.alarme.join(' | '));
    assert.deepStrictEqual(Object.keys(st.profile), ['angela94@web.de'], fall + ': Adresse sauber gelesen');
    assert.strictEqual(st.profile['angela94@web.de'].name, 'Angela', fall + ': Name gelesen');
  }
  // Echte Tippfehler-Adresse wird weiterhin gemeldet
  const r5 = pruefe([{ json: { id: 'kaputt', subject: 'Eltern-Match: neues Profil von Bea', from: f(I), to: f(I), date: '2026-12-08T10:00:00Z', html: td('Name', 'Bea') + td('E-Mail', 'bea-at-web.de') } }], {}, später);
  assert(/Profil „Bea“ hat keine gültige E-Mail-Adresse: bea-at-web\.de/.test(r5.alarme.join('\n')), 'kaputte Adresse gemeldet');
  console.log('Angela-Tests bestanden.');
}

// Von Hand geschriebene Antwort (z. B. Irina auf „NEUIGKEITEN JA“) wird nicht als Vorlage geprüft
{
  const r6 = pruefe([{ json: { id: 'hand', subject: 'Re: Eltern-Match NEUIGKEITEN JA', from: f(I), to: f('angela94@web.de'), date: '2026-12-08T12:13:13Z',
    html: '<span class="smart_draft_text">Hallo,<br><br>vielen Dank für deine Nachricht!<br>Irina</span><div class="gmail_quote">…</div>' } }], {}, new Date('2026-12-08T13:30:00Z'));
  assert.strictEqual(r6.alarme.length + r6.warnungen.length, 0, 'Handantwort ohne Vorlagen-Hinweise: ' + r6.warnungen.join(' | '));
  console.log('Handantwort-Test bestanden.');
}

// Echter Fall vom 26.12.2026 (Daten verfremdet): Profil und „Danke“ kamen pünktlich, der alte Wächter las die Adresse falsch
{
  const adr = 'tessa.b@t-online.de';
  const intern = 'Neues Profil im Eltern-Match:NameTessaE-Mail' + adr + 'Telefon–Ich binMamaAlter35–44';
  const shopify = 'Formular:\nELTERN-MATCH Profil\n\nText:\nELTERN-MATCH Profil\n2. Ich bin: Mama\n\nName:\nTessa\n\nUeber Mich:\noffen\n\nE-Mail:\n' + adr + '\n\nPhone:\n\nVolljaehrigkeit:\nJa';
  const danke = { id: 'td', subject: 'Eltern-Match: Danke für dein Profil', from: f(I), to: f(adr), date: '2026-12-26T21:08:32Z', html: gut };
  const um2301 = new Date('2026-12-26T22:01:00Z');
  for (const [fall, text] of [['mit Zeilen', shopify], ['zusammengeklebt', shopify.replace(/\n/g, '')]]) {
    const profil = [
      { id: 'ts', subject: 'Neue Kundennachricht', from: f('mailer@shopify.com'), to: f(I), date: '2026-12-26T21:08:05Z', text },
      { id: 'ti', subject: 'Eltern-Match: neues Profil von Tessa', from: f(I), to: f(I), date: '2026-12-26T21:08:30Z', text: intern },
    ];
    const st = {}, ok = pruefe([...profil, danke].map(json => ({ json })), st, um2301);
    assert.deepStrictEqual(ok.alarme.concat(ok.warnungen), [], fall + ': kein Fehlalarm');
    assert.deepStrictEqual(Object.keys(st.profile), [adr], fall + ': Adresse sauber gelesen');
    assert(/Tessa hat nach/.test(pruefe(profil.map(json => ({ json })), {}, um2301).alarme.join()), fall + ': fehlendes „Danke“ wird weiter gemeldet');
  }
  console.log('Tessa-Test bestanden.');
}

// Antwort, auf die direkt die Vorstellung folgt, gilt als beantwortet; ohne Mail wird sie gemeldet
{
  const antwort = { id: 'ka', subject: 'Eltern-Match SCHREIBEN – lass uns erst schreiben (EM007)', from: f('kevin@example.de'), to: f(I), date: '2026-12-25T21:06:29Z', text: 'Lass uns erst schreiben.' };
  const vorstellung = { id: 'kv', subject: 'Eltern-Match: Ihr könnt euch jetzt schreiben', from: f(I), to: f('kevin@example.de'), date: '2026-12-25T21:08:31Z', html: gut };
  const spaeter = new Date('2026-12-25T22:01:00Z');
  assert.deepStrictEqual(pruefe([{ json: antwort }, { json: vorstellung }], {}, spaeter).warnungen, [], 'Vorstellung zählt als Antwort');
  assert(/unbestätigt/.test(pruefe([{ json: antwort }], {}, spaeter).warnungen.join()), 'fehlende Antwort wird gemeldet');
  console.log('Vorstellungs-Test bestanden.');
}
