# Eltern-Match: Jede Antwort wird bestätigt, heikle Fälle werden abgefangen

Ergänzt den Workflow „Dalino – Eltern-Match v2“ (`iIDpPxZDmVer3T6s`), Knoten „Abgleich & E-Mails vorbereiten“.

**Ursache der fehlenden Bestätigung:** Der Workflow verschickt nach JA oder SCHREIBEN absichtlich nichts, solange die andere Seite offen ist (Kommentar „bewusst keine Zwischen-Mail“).

| Situation | Bisher (v4.6) | Neu |
| --- | --- | --- |
| JA oder SCHREIBEN, andere Seite offen | keine Mail | eine Bestätigung je Auswahl |
| Eine Seite JA, die andere SCHREIBEN | Kontaktdaten gehen sofort raus (strengere Fassung: nur Team-Hinweis) | erst fragen, dann vorstellen |
| Antwort auf einen beendeten Vorschlag | keine Mail | einmaliger Hinweis |
| Freie Nachricht, Wunschtermine | höchstens Team-Hinweis | Eingang bestätigt (max. 1 je 24 Std.), Team-Hinweis |
| NEUIGKEITEN JA, geändertes Profil, „Neues Kennenlernen“ | teils keine Mail | wird beantwortet |
| Unbekannte Adresse | geht still verloren | Team-Hinweis |
| Abwesenheitsnotiz | kann als Antwort oder Löschung zählen | wird übersprungen |
| „Bitte nicht löschen“ | löscht das Profil | Rückfrage, nichts wird gelöscht |
| Unzustellbare Adresse | andere Seite wartet 14 Tage | andere Seite wird informiert und neu abgeglichen |
| Verspätete Zustellung | gilt als unzustellbar | wird ignoriert |
| Zweimal nicht reagiert | wird immer weiter vorgeschlagen | Pause mit Hinweis, Rückkehr jederzeit |
| Gleiche Telefonnummer, zweite Adresse | kann sich selbst vorgeschlagen werden | ausgeschlossen |
| Datenbestand fehlt | fängt von vorn an, alte Mails gehen erneut raus | hält an und meldet Fehler |

Frühere Antworten werden nicht nachträglich bestätigt.

## Einspielen

`N8N_URL` und `N8N_API_KEY` setzen, dann:

```
node antwort-bestaetigung-einspielen.js                # prüft nur
node antwort-bestaetigung-einspielen.js --einspielen   # sichert, ändert, kontrolliert
```

Die Prüfung bricht ohne Änderung ab, wenn eine Stelle im Live-Workflow anders aussieht. Zurück geht es mit der angelegten Sicherungsdatei.

Test: `node test-antwort-bestaetigung.js <Workflow-Export.json>`
