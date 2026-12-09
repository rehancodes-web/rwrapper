<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>Ein Skill-Baum für Claude Code, damit der richtige Skill genutzt wird, auch bei Hunderten oder Tausenden installierten</b></p>

<p align="center"><a href="../../README.md">English</a></p>

Claude Code reserviert nur etwa 1 % des Kontexts für die Skill-Liste. Bei vielen Skills werden fast alle Beschreibungen gekürzt und das Modell rät anhand der Namen. rwrapper sortiert alle installierten Skills in einen Baum und listet pro Bereich nur einen Hub-Skill (`rwebsite`, `rcode` …). Der Rest bleibt im /-Menü, aber nicht mehr in der ständigen Liste. Ein Prompt-Hook wählt lokal per BM25 den passendsten Skill. Reines Node, keine Abhängigkeiten, und weder Build noch Routing rufen ein Modell auf, es kostet also keine Tokens.

## Loslegen

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## Ergebnisse auf dem Rechner des Autors

1.985 Skills: die Liste schrumpft von ~122k auf ~2,9k Tokens. Der Router trifft in den Top 3 zu 84 % (nur Namen: 59 %). 0 Fehlauslösungen bei 20 Smalltalk-Prompts.

## Befehle

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## Datenschutz

Alles läuft lokal: keine Netzwerkzugriffe, keine Telemetrie, keine Modellaufrufe. `apply` sichert `settings.json` vorher und `undo` stellt alles exakt wieder her.

---

Die vollständige Dokumentation ist auf Englisch: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
