<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>为 Claude Code 准备的技能树：装了成百上千个技能时，也能用对那一个</b></p>

<p align="center"><a href="../../README.md">English</a></p>

Claude Code 只给技能列表大约 1% 的上下文。技能一多，描述几乎都被截掉，模型只能凭名字猜。rwrapper 把所有已安装的技能整理成一棵树，每个分区只列出一个入口技能（如 `rwebsite`、`rcode`），其余技能仍在 / 菜单里，但不再占用常驻列表。一个提示词钩子会在本地用 BM25 为每条提示找出最可能的技能。纯 Node、零依赖，构建和路由都不调用模型，不消耗 token。

## 快速开始

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## 在作者的机器上

1,985 个技能，列表从约 122k token 降到约 1.8k；路由前 3 命中率 94%（只看名字为 59%）；对 20 条闲聊提示零误报。

## 命令

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## 隐私

全部在本地运行：无网络请求、无遥测、无模型调用。`apply` 会先备份 `settings.json`，`undo` 可完全还原。

---

完整文档见英文版: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
