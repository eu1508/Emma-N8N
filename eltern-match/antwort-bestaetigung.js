// Eltern-Match v2: Jede Antwort wird bestätigt.
// Ergänzt den Code-Knoten "Abgleich & E-Mails vorbereiten" an festen Stellen, statt ihn zu ersetzen.
// So bleiben spätere Änderungen am Live-Workflow erhalten (live läuft v4.7, gesichert liegt v4.6 vor).

const KENNUNG = '// Antwort-Bestätigung v1';

const AENDERUNGEN = [
  {
    name: 'Zustimmung bestätigen, solange die andere Seite noch nicht geantwortet hat',
    suche: '      // bewusst keine Zwischen-Mail: pro Schritt nur eine Mail an die Kundin',
    ersatz: `      ${KENNUNG}: je Auswahl genau eine Bestätigung, doppeltes Antippen löst keine zweite Mail aus
      pair.confirmed = pair.confirmed || {};
      if (pair.confirmed[from] !== answer) {
        pair.confirmed[from] = answer;
        out.push(simpleMail(me, 'Eltern-Match: Danke, wir haben deine Antwort', [
          answer === 'treffen' ? 'danke für deine Antwort! Wir haben notiert, dass du dich gern treffen möchtest.' : 'danke für deine Antwort! Wir haben notiert, dass du gern erst schreiben möchtest.',
          'Jetzt warten wir noch auf die andere Seite. Du hörst auf jeden Fall wieder von uns, spätestens zwei Wochen nach unserem Vorschlag – auch wenn keine Antwort kommt.']));
      }`,
  },
  {
    name: 'Beide informieren, wenn eine Seite treffen und die andere erst schreiben möchte',
    // Nur in Fassungen nötig, die verschiedene Wünsche ans Team geben. Sonst werden beide direkt vorgestellt.
    nurWennVorhanden: true,
    suche: '      if (vals[0] !== vals[1]) {',
    ersatz: `      if (vals[0] !== vals[1]) {
        if (!pair.wuenscheGemeldet) {
          pair.wuenscheGemeldet = now;
          [pa, pb].forEach((p) => out.push(simpleMail(p, 'Eltern-Match: Danke, wir haben deine Antwort – ihr habt beide Interesse', [
            'gute Nachricht: Ihr habt beide Interesse! Ihr habt nur unterschiedlich gewählt, wie es losgehen soll.',
            'Wir melden uns persönlich bei dir und stimmen das mit euch beiden ab. Möchtest du deine Wahl ändern? Dann antworte einfach mit JA (gern treffen) oder SCHREIBEN (erst schreiben).'])));
        }`,
  },
  {
    name: 'Antwort auf einen Vorschlag, der nicht mehr aktuell ist',
    suche: '    if (!pair || !answer) {',
    ersatz: `    if (!pair || !answer) {
      const alt = ref && store.pairs.find((pr) => pr.id === ref);
      me.alteAntworten = me.alteAntworten || [];
      if (!pair && answer && ref && (!alt || ['abgelehnt', 'abgelaufen', 'beendet'].includes(alt.status)) && !me.alteAntworten.includes(ref)) {
        me.alteAntworten.push(ref);
        out.push(simpleMail(me, 'Eltern-Match: Danke, wir haben deine Antwort', ['danke für deine Antwort! Dieser Vorschlag ist inzwischen nicht mehr aktuell. Kein Problem – sobald wir jemanden finden, der gut zu dir passt, melden wir uns.']));
      }`,
  },
  {
    name: 'NEUIGKEITEN JA bestätigen',
    suche: "    if (answer === 'newsyes') { me.news = 'ja'; me.newsConfirmed = now; continue; }",
    ersatz: `    if (answer === 'newsyes') {
      const schonBestaetigt = me.news === 'ja';
      me.news = 'ja'; me.newsConfirmed = now;
      if (!schonBestaetigt) out.push(simpleMail(me, 'Eltern-Match: Neuigkeiten bestätigt', ['danke für deine Bestätigung! Du bekommst ab jetzt gelegentlich Neuigkeiten von Dalino und Dalino Kids. Abmelden geht jederzeit mit KEINE WERBUNG.']));
      continue;
    }`,
  },
  {
    name: 'Antwort von unbekannter Adresse ans Team melden',
    suche: '    if (!me) continue;',
    ersatz: `    if (!me) {
      if (/eltern-match/i.test(em.subject || '') && detectAnswer(em.subject, text)) out.push({ to: TEAM, subject: 'Eltern-Match: Antwort von unbekannter Adresse – bitte zuordnen', text: 'Diese Antwort passt zu keinem Profil. Vielleicht wurde sie von einer anderen Adresse geschickt als im Formular. Bitte persönlich antworten.\\n\\nE-Mail: ' + from + '\\nBetreff: ' + (em.subject || '–') });
      continue;
    }`,
  },
  {
    name: 'Ablauf nach 14 Tagen: keine falsche Aussage, wenn beide geantwortet haben',
    suche: "'Leider kam von der anderen Seite keine Antwort. Kein Problem",
    ersatz: "(pr.answers[pa.email] && pr.answers[pb.email] ? 'Aus diesem Vorschlag ist leider kein Kennenlernen geworden.' : 'Leider kam von der anderen Seite keine Antwort.') + ' Kein Problem",
  },
];

function einbauen(code) {
  const zeilenende = code.includes('\r\n') ? '\r\n' : '\n';
  let neu = code.replace(/\r\n/g, '\n');
  if (neu.includes(KENNUNG)) return { code, schonEingebaut: true };
  const anzahl = (a) => neu.split(a.suche).length - 1;
  const aktiv = AENDERUNGEN.filter((a) => !(a.nurWennVorhanden && anzahl(a) === 0));
  const fehlt = aktiv.filter((a) => anzahl(a) !== 1).map((a) => a.name);
  if (fehlt.length) throw new Error('Diese Stellen wurden nicht genau einmal gefunden, nichts geändert:\n- ' + fehlt.join('\n- '));
  for (const a of aktiv) neu = neu.replace(a.suche, () => a.ersatz);
  new Function('$input', '$', neu); // Syntaxprüfung ohne Ausführen
  return { code: neu.replace(/\n/g, zeilenende), schonEingebaut: false };
}

module.exports = { einbauen, KENNUNG };
