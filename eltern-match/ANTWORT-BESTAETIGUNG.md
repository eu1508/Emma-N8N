# Eltern-Match: Jede Antwort wird bestätigt

Ergänzt den Workflow „Dalino – Eltern-Match v2“ (`iIDpPxZDmVer3T6s`), Knoten „Abgleich & E-Mails vorbereiten“.

**Ursache:** Der Workflow verschickt nach JA oder SCHREIBEN absichtlich nichts, solange die andere Seite noch nicht geantwortet hat (Kommentar „bewusst keine Zwischen-Mail“).

| Situation | Bisher | Neu |
| --- | --- | --- |
| JA oder SCHREIBEN, andere Seite offen | keine Mail | eine Bestätigung je Auswahl |
| Antwort auf einen beendeten Vorschlag | keine Mail | einmaliger Hinweis |
| NEUIGKEITEN JA | keine Mail | einmalige Bestätigung |
| Antwort von unbekannter Adresse | geht still verloren | Hinweis ans Team |
| Beide wollen, aber verschieden (nur Fassungen mit Team-Klärung) | nur Team-Hinweis | beide bekommen eine Mail |
| Nach 14 Tagen, obwohl beide geantwortet haben | „keine Antwort von der anderen Seite“ | zutreffender Text |

NEIN, LÖSCHEN, Vorstellung, Erinnerung nach 3 Tagen und Absage nach 14 Tagen bleiben, wie sie sind. Frühere Antworten werden nicht nachträglich bestätigt.

## Einspielen

`N8N_URL` und `N8N_API_KEY` setzen, dann:

```
node antwort-bestaetigung-einspielen.js                # prüft nur
node antwort-bestaetigung-einspielen.js --einspielen   # sichert, ändert, kontrolliert
```

Die Prüfung bricht ohne Änderung ab, wenn eine Stelle im Live-Workflow anders aussieht. Zurück geht es mit der angelegten Sicherungsdatei.

Test: `node test-antwort-bestaetigung.js <Workflow-Export.json>`
