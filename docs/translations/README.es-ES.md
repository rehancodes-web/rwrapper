<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>Un árbol de skills para Claude Code, para que se use la skill correcta aunque tengas cientos o miles instaladas</b></p>

<p align="center"><a href="../../README.md">English</a></p>

Claude Code reserva solo un 1% del contexto para la lista de skills. Con muchas skills casi todas las descripciones se recortan y el modelo adivina por el nombre. rwrapper ordena todas las skills instaladas en un árbol y deja en la lista una sola skill hub por sección (`rwebsite`, `rcode`…). El resto sigue en el menú /, pero fuera de la lista fija. Un hook de prompts elige en local, con BM25, la skill más probable. Node puro, cero dependencias, y ni la construcción ni el enrutado llaman a un modelo, así que no gasta tokens.

## Empezar

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## Resultados en la máquina del autor

1.985 skills: la lista pasa de ~122k a ~2,9k tokens. El router acierta en el top 3 el 84% (solo nombres: 59%). 0 activaciones en 20 prompts de charla.

## Comandos

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## Privacidad

Todo se ejecuta en tu equipo: sin red, sin telemetría, sin llamadas a modelos. `apply` hace copia de `settings.json` antes y `undo` lo deja exactamente como estaba.

---

La documentación completa está en inglés: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
