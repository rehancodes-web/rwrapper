<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>Uma árvore de skills para o Claude Code, para a skill certa ser usada mesmo com centenas ou milhares instaladas</b></p>

<p align="center"><a href="../../README.md">English</a></p>

O Claude Code reserva só cerca de 1% do contexto para a lista de skills. Com muitas skills, quase todas as descrições são cortadas e o modelo adivinha pelo nome. O rwrapper organiza todas as skills instaladas em uma árvore e deixa na lista só uma skill hub por seção (`rwebsite`, `rcode`…). O resto continua no menu /, mas fora da lista fixa. Um hook de prompt escolhe localmente, com BM25, a skill mais provável. Node puro, zero dependências, e nem o build nem o roteamento chamam um modelo, então não gasta tokens.

## Começar

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## Resultados na máquina do autor

1.985 skills: a lista vai de ~122k para ~1,8k tokens. O roteador acerta no top 3 em 94% (só nomes: 59%). 0 disparos em 20 prompts de conversa.

## Comandos

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## Privacidade

Tudo roda na sua máquina: sem rede, sem telemetria, sem chamadas a modelos. O `apply` faz backup do `settings.json` antes e o `undo` deixa tudo exatamente como estava.

---

A documentação completa está em inglês: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
