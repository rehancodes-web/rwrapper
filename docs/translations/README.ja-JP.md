<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>Claude Code 用のスキルツリー。数百〜数千のスキルを入れていても、正しいスキルが使われるようにします</b></p>

<p align="center"><a href="../../README.md">English</a></p>

Claude Code のスキル一覧に割り当てられるのはコンテキストの約 1% だけです。スキルが多いと説明がほぼ削られ、モデルは名前だけで推測することになります。rwrapper はインストール済みの全スキルをツリーに整理し、セクションごとにハブスキル（`rwebsite`、`rcode` など）を 1 つだけ一覧に出します。残りは / メニューに残りますが、常時表示の一覧からは外れます。プロンプトフックがローカルの BM25 で最適なスキルを提示します。Node のみ・依存ゼロ、ビルドもルーティングもモデルを呼ばないのでトークンを消費しません。

## はじめに

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## 作者の環境での結果

1,985 スキルで一覧が約 122k → 約 2.9k トークン。ルーターの上位 3 件正解率 84%（名前のみでは 59%）。雑談プロンプト 20 件での誤発火は 0。

## コマンド

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## プライバシー

すべてローカルで動作します。ネットワーク通信・テレメトリ・モデル呼び出しはありません。`apply` は先に `settings.json` をバックアップし、`undo` で完全に元に戻せます。

---

詳しくは英語版をご覧ください: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
