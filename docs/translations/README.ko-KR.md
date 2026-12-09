<p align="center"><img src="../assets/logo.svg" alt="rwrapper" width="360"></p>

<p align="center"><b>Claude Code용 스킬 트리. 스킬을 수백, 수천 개 설치해도 맞는 스킬이 쓰이게 합니다</b></p>

<p align="center"><a href="../../README.md">English</a></p>

Claude Code의 스킬 목록에는 컨텍스트의 약 1%만 할당됩니다. 스킬이 많으면 설명이 거의 잘려서 모델은 이름만 보고 추측합니다. rwrapper는 설치된 모든 스킬을 트리로 정리하고 섹션마다 허브 스킬 하나(`rwebsite`, `rcode` 등)만 목록에 남깁니다. 나머지는 / 메뉴에는 그대로 있지만 상시 목록에서는 빠집니다. 프롬프트 훅이 로컬 BM25로 가장 알맞은 스킬을 알려 줍니다. 순수 Node, 의존성 0, 빌드와 라우팅 모두 모델을 호출하지 않아 토큰이 들지 않습니다.

## 시작하기

```
npx @rehancodes-web/rwrapper install
```

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`npx @rehancodes-web/rwrapper uninstall`

## 제작자 환경에서의 수치

스킬 1,985개에서 목록이 약 122k → 약 2.9k 토큰. 라우터 상위 3개 정답률 84%(이름만으로는 59%). 잡담 프롬프트 20개에서 오작동 0회.

## 명령어

```
rwrapper install | uninstall | apply | undo
rwrapper doctor | tree [section] | explain <skill> | route "<prompt>" | eval | config
rwrapper learn | lint | conflicts | prefer <winner> <loser> | safety | trust <skill>
```

## 개인정보

모든 작업이 로컬에서 실행됩니다. 네트워크 요청, 텔레메트리, 모델 호출이 없습니다. `apply`는 먼저 `settings.json`을 백업하고 `undo`로 완전히 되돌릴 수 있습니다.

---

전체 문서는 영어판을 참고하세요: [README.md](../../README.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [BENCHMARKS](../BENCHMARKS.md)
