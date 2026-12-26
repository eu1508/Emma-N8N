// Eltern-Match v2: Jede Antwort wird bestätigt, heikle Fälle werden abgefangen.
// Ergänzt den Code-Knoten "Abgleich & E-Mails vorbereiten" an festen Stellen, statt ihn zu ersetzen.
// So bleiben spätere Änderungen am Live-Workflow erhalten (live läuft v4.7, gesichert liegt v4.6 vor).

const KENNUNG = '// Sicherungen v1';

const HELFER = `${KENNUNG}
function eigenerText(text) {
  return String(text || '').replace(/\\r/g, '').split(/\\n(?:Am .{0,120}schrieb|On .{0,120}wrote|-{2,}\\s*Original|Von:|From:)/i)[0]
    .split('\\n').filter((l) => !/^\\s*>/.test(l)).join(' ').trim().toLowerCase();
}
function istAbwesenheit(subject) { return /^\\s*(automatische antwort|abwesenheit|automatic reply|auto(matic)?[- ]?reply|out of (the )?office)/i.test(String(subject || '')); }
// Löschen lässt sich nicht rückgängig machen: nur bei klarem Wunsch sofort, sonst nachfragen.
function loeschenEindeutig(text) {
  const own = eigenerText(text).slice(0, 300);
  if (/\\bnicht\\b/.test(own)) return false;
  return own.length <= 80 || /^(bitte )?(löschen|loeschen|abmelden)/.test(own) ||
    /(profil|daten|mich|alles)\\b.{0,40}(löschen|loeschen|abmelden)/.test(own) || /(löschen|loeschen|abmelden)\\b.{0,40}(profil|daten|mich)\\b/.test(own);
}
// Eingang bestätigen, wenn ein Mensch antworten muss: höchstens einmal in 24 Stunden je Person.
function eingangBestaetigen(me, now, out, zeilen) {
  if (me.eingangAm && Date.parse(now) - Date.parse(me.eingangAm) < 864e5) return;
  me.eingangAm = now;
  out.push(simpleMail(me, 'Eltern-Match: Danke, deine Nachricht ist angekommen', zeilen));
}
`;

const AENDERUNGEN = [
  { name: 'Hilfsfunktionen', suche: 'function runMatch(store, emails, now) {', ersatz: HELFER + '\nfunction runMatch(store, emails, now) {' },
  {
    name: 'Zustimmung bestätigen, solange die andere Seite noch nicht geantwortet hat',
    suche: '      // bewusst keine Zwischen-Mail: pro Schritt nur eine Mail an die Kundin',
    ersatz: `      // Je Auswahl genau eine Bestätigung, doppeltes Antippen löst keine zweite Mail aus
      pair.confirmed = pair.confirmed || {};
      if (pair.confirmed[from] !== answer) {
        pair.confirmed[from] = answer;
        out.push(simpleMail(me, 'Eltern-Match: Danke, wir haben deine Antwort', [
          answer === 'treffen' ? 'danke für deine Antwort! Wir haben notiert, dass du dich gern treffen möchtest.' : 'danke für deine Antwort! Wir haben notiert, dass du gern erst schreiben möchtest.',
          'Jetzt warten wir noch auf die andere Seite. Du hörst auf jeden Fall wieder von uns, spätestens zwei Wochen nach unserem Vorschlag – auch wenn keine Antwort kommt.']));
      }`,
  },
  {
    name: 'Treffen und Schreiben gemischt: erst fragen, dann Kontaktdaten weitergeben',
    suche: '    if (vals[0] && vals[1] && pa && pb) {',
    ersatz: `    if (vals[0] && vals[1] && pa && pb) {
      if (vals[0] !== vals[1]) {
        if (!pair.gemischt) {
          pair.gemischt = now;
          const trifft = vals[0] === 'treffen' ? pa : pb, schreibt = trifft === pa ? pb : pa;
          const okay = mailto('Eltern-Match SCHREIBEN – lass uns erst schreiben (' + pair.id + ')', 'Lass uns erst schreiben.');
          const frage = simpleMail(trifft, 'Eltern-Match: Ihr habt beide Interesse (' + pair.id + ')', [
            'gute Nachricht: Ihr habt beide Interesse! Die andere Seite möchte gern erst einmal schreiben.',
            'Ist das für dich in Ordnung? Dann antworte mit SCHREIBEN. Danach stellen wir euch vor und geben eure Kontaktdaten gegenseitig weiter. Vorher geben wir nichts weiter.']);
          CUR = trifft;
          frage.html = wrapHtml('<p>Hallo ' + esc(first(trifft)) + ',</p><p>gute Nachricht: Ihr habt beide Interesse! Die andere Seite möchte gern erst einmal schreiben.</p><p>Ist das für dich in Ordnung? Dann tippe auf den Knopf. Danach stellen wir euch vor und geben eure Kontaktdaten gegenseitig weiter. Vorher geben wir nichts weiter.</p>' + button(okay, 'Ja, erst schreiben ist okay', '#164671', '#ffffff'));
          out.push(frage);
          out.push(simpleMail(schreibt, 'Eltern-Match: Danke, wir haben deine Antwort', ['danke für deine Antwort! Die andere Seite hat auch Interesse. Wir klären noch kurz, ob erst schreiben für euch beide passt, und melden uns dann bei dir.']));
          out.push({ to: TEAM, subject: 'Eltern-Match ' + pair.id + ': beide haben Interesse, Wünsche verschieden', text: trifft.name + ' möchte sich treffen, ' + schreibt.name + ' möchte erst schreiben. ' + trifft.name + ' wurde gefragt, ob erst schreiben in Ordnung ist. Es wurden keine Kontaktdaten weitergegeben.' });
        }
        continue;
      }`,
  },
  {
    name: 'Veraltete Vorschläge und freie Nachrichten beantworten',
    suche: '    if (!pair || !answer) {',
    ersatz: `    if (!pair || !answer) {
      const alt = ref && store.pairs.find((pr) => pr.id === ref);
      me.alteAntworten = me.alteAntworten || [];
      if (!pair && answer && ref && (!alt || ['abgelehnt', 'abgelaufen', 'beendet'].includes(alt.status))) {
        if (!me.alteAntworten.includes(ref)) {
          me.alteAntworten.push(ref);
          out.push(simpleMail(me, 'Eltern-Match: Danke, wir haben deine Antwort', ['danke für deine Antwort! Dieser Vorschlag ist inzwischen nicht mehr aktuell. Kein Problem – sobald wir jemanden finden, der gut zu dir passt, melden wir uns.']));
        }
        if (me.status === 'pausiert' && answer !== 'nein') { me.status = 'offen'; me.ohneAntwort = 0; propose(store, me, now, out); }
      } else if (pair && !answer) {
        eingangBestaetigen(me, now, out, ['danke für deine Nachricht! Wir lesen sie persönlich und melden uns bei dir.', 'Wenn es um unseren Vorschlag geht, genügt auch ein Wort: JA (gern treffen), SCHREIBEN (erst schreiben) oder NEIN.']);
      } else if (!pair && me.status === 'vorgestellt' && !/eltern-match (ja|schreiben|nein)\\b/i.test(em.subject || '')) {
        eingangBestaetigen(me, now, out, ['danke für deine Nachricht! Wir lesen sie persönlich und melden uns bei dir.']);
        out.push({ to: TEAM, subject: 'Eltern-Match: Nachricht von ' + me.name + ' – bitte beantworten', text: 'Nach der Vorstellung hat ' + me.name + ' geschrieben, zum Beispiel mit Wunschterminen oder einer Rückmeldung:\\n\\n' + eigenerText(text).slice(0, 600) });
      }`,
  },
  {
    name: 'Geändertes Profil bestätigen, Pause aufheben',
    suche: '        propose(store, old, now, out);',
    ersatz: `        const pausiert = old.status === 'pausiert';
        if (pausiert) { old.status = 'offen'; old.ohneAntwort = 0; }
        delete old.bounced;
        propose(store, old, now, out);
        if ((changed || pausiert) && !out.some((m) => m.to === old.email)) out.push(simpleMail(old, 'Eltern-Match: Dein Profil ist aktualisiert', ['danke, wir haben deine neuen Angaben gespeichert. Sobald es etwas Neues für dich gibt, melden wir uns.']));`,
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
    name: 'Abwesenheitsnotizen überspringen, unbekannte Adressen melden',
    suche: '    if (!me) continue;',
    ersatz: `    if (istAbwesenheit(em.subject)) continue;
    if (!me) {
      if (/eltern-match/i.test(em.subject || '') && detectAnswer(em.subject, text)) out.push({ to: TEAM, subject: 'Eltern-Match: Antwort von unbekannter Adresse – bitte zuordnen', text: 'Diese Antwort passt zu keinem Profil. Vielleicht kam sie von einer anderen Adresse als im Formular. Bitte persönlich antworten.\\n\\nE-Mail: ' + from + '\\nBetreff: ' + (em.subject || '–') });
      continue;
    }
    if (me.bounced) delete me.bounced; // schreibt uns, ist also erreichbar
    me.ohneAntwort = 0;`,
  },
  {
    name: 'Löschen nur bei klarem Wunsch',
    suche: "    if (answer === 'loeschen') {",
    ersatz: `    if (answer === 'loeschen' && !loeschenEindeutig(text)) {
      eingangBestaetigen(me, now, out, ['danke für deine Nachricht! Möchtest du, dass wir dein Profil löschen? Dann antworte bitte nur mit dem Wort LÖSCHEN, und wir entfernen es sofort.', 'Wenn du etwas anderes meintest: Wir lesen deine Nachricht persönlich und melden uns.']);
      out.push({ to: TEAM, subject: 'Eltern-Match: Löschwunsch nicht eindeutig – bitte ansehen', text: me.name + ' hat geschrieben:\\n\\n' + eigenerText(text).slice(0, 600) });
      continue;
    }
    if (answer === 'loeschen') {`,
  },
  {
    name: 'Neues Kennenlernen immer beantworten',
    suche: "      if (me.status === 'vorgestellt') { me.status = 'offen'; propose(store, me, now, out); }",
    ersatz: `      if (me.status === 'vorgestellt' || me.status === 'pausiert') { me.status = 'offen'; propose(store, me, now, out); }
      if (!out.some((m) => m.to === me.email)) eingangBestaetigen(me, now, out, [me.status === 'angefragt' ? 'danke für deine Nachricht! Für dich läuft gerade schon ein Vorschlag. Sobald es etwas Neues gibt, melden wir uns.' : 'danke für deine Nachricht! Wir suchen weiter und melden uns, sobald jemand gut zu dir passt.']);`,
  },
  {
    name: 'Nur verspätete Zustellung ist kein Fehler',
    suche: "    if (/mailer-daemon|postmaster/i.test(String(em.from || ''))) {",
    ersatz: `    if (/mailer-daemon|postmaster/i.test(String(em.from || ''))) {
      if (/delay|verzögert/i.test(em.subject || '')) continue;`,
  },
  {
    name: 'Unzustellbare Adresse: Vorschlag beenden, andere Seite weitersuchen lassen',
    suche: '      hit.forEach((p) => { p.bounced = now; });',
    ersatz: `      hit.forEach((p) => { p.bounced = now; });
      hit.forEach((p) => store.pairs.filter((pr) => pr.status === 'angefragt' && [pr.a, pr.b].includes(p.email)).forEach((pr) => {
        pr.status = 'beendet'; p.status = 'offen';
        const o = store.profiles.find((x) => x.email === (pr.a === p.email ? pr.b : pr.a));
        if (!o || o.bounced) return;
        o.status = 'offen';
        out.push(simpleMail(o, 'Eltern-Match: Wir suchen weiter für dich', ['Der vorgeschlagene Kontakt ist gerade leider nicht erreichbar. Kein Problem – wir suchen weiter und melden uns, sobald jemand gut zu dir passt.']));
        propose(store, o, now, out);
      }));`,
  },
  {
    name: 'Nie unzustellbare Profile oder dieselbe Person mit zweiter Adresse vorschlagen',
    suche: '    const r = score(prof, o);',
    ersatz: `    const nummer = (p) => String(p.phone || '').replace(/\\D/g, '').replace(/^(0049|49|0)/, '');
    if (prof.bounced || o.bounced || (nummer(o).length > 5 && nummer(o) === nummer(prof))) continue;
    const r = score(prof, o);`,
  },
  {
    name: 'Ablauf nach 14 Tagen: keine falsche Aussage, wenn beide geantwortet haben',
    suche: "'Leider kam von der anderen Seite keine Antwort. Kein Problem",
    ersatz: "(pr.answers[pa.email] && pr.answers[pb.email] ? 'Aus diesem Vorschlag ist leider kein Kennenlernen geworden.' : 'Leider kam von der anderen Seite keine Antwort.') + ' Kein Problem",
  },
  {
    name: 'Wer zweimal nicht antwortet, wird pausiert',
    suche: "        pr.status = 'abgelaufen'; pa.status = 'offen'; pb.status = 'offen';",
    ersatz: `        pr.status = 'abgelaufen'; pa.status = 'offen'; pb.status = 'offen';
        [pa, pb].filter((p) => !pr.answers[p.email]).forEach((p) => {
          p.ohneAntwort = (p.ohneAntwort || 0) + 1;
          if (p.ohneAntwort < 2) return;
          p.status = 'pausiert';
          out.push(simpleMail(p, 'Eltern-Match: Wir machen für dich eine Pause', ['wir haben dir zweimal jemanden vorgeschlagen und nichts von dir gehört. Das ist völlig in Ordnung. Damit niemand vergeblich wartet, schicken wir dir vorerst keine Vorschläge mehr.', 'Möchtest du wieder mitmachen? Antworte einfach mit „Neues Kennenlernen“.']));
        });`,
  },
  {
    name: 'Fehlender Datenbestand: anhalten statt von vorn anfangen',
    suche: "try { store = JSON.parse(stateInput.value || '{}'); } catch (e) { store = {}; }",
    ersatz: `try { store = JSON.parse(stateInput.value); } catch (e) { store = null; }
if (!store || !Array.isArray(store.profiles) || !Array.isArray(store.pairs)) throw new Error('Eltern-Match angehalten: Der gespeicherte Datenbestand fehlt oder ist beschädigt. Es wurden keine Mails verschickt. Bitte die Sicherung zurückspielen.');`,
  },
];

function einbauen(code) {
  const zeilenende = code.includes('\r\n') ? '\r\n' : '\n';
  let neu = code.replace(/\r\n/g, '\n');
  if (neu.includes(KENNUNG)) return { code, schonEingebaut: true };
  const fehlt = AENDERUNGEN.filter((a) => neu.split(a.suche).length !== 2).map((a) => a.name);
  if (fehlt.length) throw new Error('Diese Stellen wurden nicht genau einmal gefunden, nichts geändert:\n- ' + fehlt.join('\n- '));
  for (const a of AENDERUNGEN) neu = neu.replace(a.suche, () => a.ersatz);
  new Function('$input', '$', neu); // Syntaxprüfung ohne Ausführen
  return { code: neu.replace(/\n/g, zeilenende), schonEingebaut: false };
}

module.exports = { einbauen, KENNUNG };
