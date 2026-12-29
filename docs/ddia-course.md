# Designing Data-Intensive Applications · ဒေတာစနစ် တည်ဆောက်ပုံ

[ကိုယ်တိုင် ဖြေကြည့်ရန်](ddia-review.html) · [လေ့ကျင့်ခန်းစာအုပ်](../src/studio/scripts/ddia-workbook.pdf) · [အလုပ်ရုံ ၁၂ ခု](ddia-workshops.md) · [နောက်ဆုံးစီမံကိန်း](ddia-workshops.md#project) · [ဝေါဟာရ ၆၁ လုံး](ddia-glossary.md) · [SQL လက်တွေ့စမ်းရန်](ddia-query-lab.sql) · [သင်ကြားနည်းနဲ့ ကိုးကားချက်များ](ddia-teaching.md)

**ဆိုင်တစ်ဆိုင်က ခုံတစ်ခုံကို လူနှစ်ယောက်ဆီ မရောင်းမိအောင် ဘယ်လိုလုပ်မလဲ။** ဖုန်းနှစ်လုံးက တစ်ချိန်တည်းမှာ ဝယ်ကြမယ်။ ငွေလက်ခံပြီးမှ လိုင်းပြတ်မယ်။ နောက်နေ့မှ ပယ်ဖျက်တဲ့စာ ရောက်မယ်။ အခန်းတိုင်းမှာ ဒီလိုဆုံးဖြတ်ချက်တစ်ခုကို အရင်ချပြီးမှ ကုဒ်၊ ပုံနဲ့ လက်တွေ့စစ်ကြမယ်။

[Martin Kleppmann ရဲ့ မူရင်းစာအုပ်](https://dataintensive.net/)၊ O’Reilly ၂၀၁၇ ပထမအကြိမ်ထုတ်ကို အပိုင်း ၃ ပိုင်း၊ အခန်း ၁၂ ခန်း၊ သင်ခန်းစာ ၁၄၀ နဲ့ အစဉ်လိုက် လေ့လာမယ်။ အခြေခံ Python မှာ စာရင်း၊ အဘိဓာန်၊ အခြေအနေစစ်ခြင်းနဲ့ ထပ်ခါလုပ်ခြင်းကို ဖတ်နိုင်ရင် စလို့ရပါတယ်။ ဒေတာဘေ့စ်ဆာဗာ တင်စရာ မလိုပါဘူး။

## စတင်လေ့လာရန်

၁။ [လေ့ကျင့်ရန်ဖိုင်](ddia-review.html) ကို သိမ်းပြီး browser နဲ့ ဖွင့်ပါ။ တစ်ဖိုင်တည်းနဲ့ လေ့ကျင့်လို့ရပါတယ်။ **မူရင်း PDF ရွေးပါ** ကို နှိပ်ပြီး ကိုယ့်စာအုပ်ကို ရွေးရင် သက်ဆိုင်ရာ စာမျက်နှာကို ဖွင့်နိုင်မယ်။ ဖိုင်ကို ပြင်ပကို မပို့ပါဘူး။ ဇယားမှာ ပုံနှိပ်စာမျက်နှာနဲ့ PDF ဖိုင်ထဲက နံပါတ် နှစ်ခုလုံး ပါတယ်။ ဒီမူမှာ ၂၂ ပေါင်းရပါတယ်။ အခြားမူကို သုံးရင် အခန်းခေါင်းစဉ်နဲ့ တိုက်ရှာပါ။

၂။ Next Editor မှာ `bun run dev` နဲ့ ဖွင့်ပြီး `/studio` မှာ `ddia` အုပ်စုကို ရွေးပါ။ အောက်က နံပါတ်တိုင်းဟာ Studio ထဲက သင်ခန်းစာတစ်ခုပါ။ စလိုက်ဖို့ `/studio?plan=ddia-001-system-boundary` ကို သုံးပါ။ သင်ခန်းစာတိုင်းမှာ မြန်မာအသံအတွက် `my-MM` သတ်မှတ်ထားတယ်။ အသံသွင်းတဲ့အခါ မြန်မာအသံတစ်ခု သီးခြားရွေးရမယ်။ [အဖုံးပုံများ](ddia-thumbnails/) ကို သင်ခန်းစာအမည်နဲ့ တွဲထားတယ်။

၃။ အရင်ရွေးပါ။ အဖြေကို ဘာကြောင့်ရွေးသလဲ ပြောပါ။ သင်ပုန်းပေါ်က သုံးဆင့်ကို စာရွက်ပေါ် ပြန်ဆွဲပါ။ Python အဖြေကို ခန့်မှန်းပြီးမှ Run နှိပ်ပါ။ ပြထားတဲ့ တစ်နေရာကို ကိုယ်တိုင်ပြင်ပြီး ထပ်စမ်းပါ။ လေ့ကျင့်ရန်ဖိုင်ထဲမှာ အဖြေမှန်ကို ရွေးပြီးရင် ကုဒ်နှစ်မျိုးအတွက် စမ်းပြီးသား အဖြေတွေ ကြည့်နိုင်တယ်။ ထပ်ပြင်ချင်ရင် `main.py` ကို သိမ်းပြီး Python 3 နဲ့ ပြေးပါ။

၄။ [မြန်မာလို လေ့ကျင့်ခန်းစာအုပ်](../src/studio/scripts/ddia-workbook.pdf) မှာ သင်ခန်းစာတစ်ခုကို ငါးမျက်နှာစီ ပါတယ်။ မေးခွန်း၊ ဖြေရှင်းပုံ၊ အကြောင်းရင်း၊ ကုဒ်စမ်းသပ်မှု၊ အဖြေတိုက်ရန် ဆိုပြီး စီထားတယ်။ Studio ရဲ့ PDF viewer မှာလည်း အဲဒီငါးမျက်နှာကိုပဲ သုံးတယ်။ မူရင်းစာအုပ်ကို ဒီသင်တန်းနဲ့အတူ ဖြန့်မထားပါဘူး။

၅။ တစ်ပတ် တစ်ခန်းနှုန်းနဲ့ ၁၂ ပတ် လေ့လာနိုင်ပါတယ်။ တစ်ကြိမ် သင်ခန်းစာ သုံးခု လေးခုစီ ခွဲလေ့လာပါ။ အပတ်ဆုံးမှာ အလုပ်ရုံကို လုပ်ပြီး နောက်အပတ်မှာ အရင်အခန်းတွေကို ရောပြီး ငါးပုဒ် ပြန်ဖြေပါ။ နောက်ဆုံး နှစ်ပတ်ကို စီမံကိန်းတည်ဆောက်ဖို့နဲ့ အဖွဲ့လိုက် ဆန်းစစ်ဖို့ သုံးပါ။

| အခန်း                                | သင်ခန်းစာ | အလုပ်ရုံ                              |
| ----------------------------------- | ------- | --------------------------------- |
| [၁။ ယုံကြည်စိတ်ချရပြီး ပြင်ရလွယ်တဲ့စနစ်](#ch01) | 001–008 | [စမ်းသပ်ရန်](ddia-workshops.md#ch01) |
| [၂။ ဒေတာပုံစံနဲ့ မေးခွန်း](#ch02)          | 009–018 | [စမ်းသပ်ရန်](ddia-workshops.md#ch02) |
| [၃။ သိမ်းနည်းနဲ့ ပြန်ရှာနည်း](#ch03)        | 019–032 | [စမ်းသပ်ရန်](ddia-workshops.md#ch03) |
| [၄။ ဒေတာပုံစံ ပြောင်းလဲခြင်း](#ch04)      | 033–041 | [စမ်းသပ်ရန်](ddia-workshops.md#ch04) |
| [၅။ မိတ္တူများကို ညှိခြင်း](#ch05)          | 042–053 | [စမ်းသပ်ရန်](ddia-workshops.md#ch05) |
| [၆။ အပိုင်းခွဲခြင်း](#ch06)               | 054–062 | [စမ်းသပ်ရန်](ddia-workshops.md#ch06) |
| [၇။ အတူတကွ အတည်ပြုခြင်း](#ch07)          | 063–073 | [စမ်းသပ်ရန်](ddia-workshops.md#ch07) |
| [၈။ စက်အများကြား ချို့ယွင်းမှုများ](#ch08)  | 074–086 | [စမ်းသပ်ရန်](ddia-workshops.md#ch08) |
| [၉။ တူညီမှုနဲ့ သဘောတူညီမှု](#ch09)            | 087–102 | [စမ်းသပ်ရန်](ddia-workshops.md#ch09) |
| [၁၀။ အစုလိုက် တွက်ချက်ခြင်း](#ch10)         | 103–113 | [စမ်းသပ်ရန်](ddia-workshops.md#ch10) |
| [၁၁။ ဖြစ်ရပ်စီးကြောင်းများ](#ch11)      | 114–126 | [စမ်းသပ်ရန်](ddia-workshops.md#ch11) |
| [၁၂။ ဒေတာစနစ်တွေရဲ့ အနာဂတ်](#ch12)       | 127–140 | [စမ်းသပ်ရန်](ddia-workshops.md#ch12) |

## အပိုင်း ၁ · ဒေတာစနစ် အခြေခံ

<a id="ch01"></a>

### ၁။ ယုံကြည်စိတ်ချရပြီး ပြင်ရလွယ်တဲ့စနစ်

ဝန်နဲ့ တုံ့ပြန်ချိန်တိုင်းပြီး ချို့ယွင်းမှုတစ်ခုကို ဆိုင်က ဘယ်လိုခံနိုင်မလဲ ရှင်းပြပါ။ [အလုပ်ရုံ ၁](ddia-workshops.md#ch01)

| စဉ်  | သင်ခန်းစာ                                                                                         | အဓိကအချက်              | စာအုပ်  | PDF | လေ့ကျင့်ရန်                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------- | -------------------- | ----- | --- | -------------------------------------------------------------------------------------------------------- |
| 001 | [စာအုပ်ရှိလျက်နဲ့ ဘာလို့ ရှာမတွေ့တာလဲ](../src/studio/scripts/ddia-001-system-boundary.yaml)                   | Data systems         | 1-5   | 23  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-001) · [စာမျက်နှာ 1](../src/studio/scripts/ddia-workbook.pdf#page=1)   |
| 002 | [Hard drive တစ်လုံး ပျက်ရင် အမှာတွေ ဆက်လက်ခံနိုင်မလား](../src/studio/scripts/ddia-002-fault-or-failure.yaml) | Fault tolerance      | 6-8   | 28  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-002) · [စာမျက်နှာ 6](../src/studio/scripts/ddia-workbook.pdf#page=6)   |
| 003 | [စက်ဆယ်လုံး ဘာလို့ တစ်ပြိုင်နက် မှားတာလဲ](../src/studio/scripts/ddia-003-safe-change.yaml)                    | Systematic errors    | 8-10  | 30  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-003) · [စာမျက်နှာ 11](../src/studio/scripts/ddia-workbook.pdf#page=11) |
| 004 | [စာတစ်စောင် ရေးတာ ဘယ်နှခါ သိမ်းရသလဲ](../src/studio/scripts/ddia-004-fan-out.yaml)                      | Fan-out              | 10-13 | 32  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-004) · [စာမျက်နှာ 16](../src/studio/scripts/ddia-workbook.pdf#page=16) |
| 005 | [ပျမ်းမျှမြန်ရင် လူတိုင်း မြန်သလား](../src/studio/scripts/ddia-005-percentiles.yaml)                     | Response percentiles | 13-15 | 35  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-005) · [စာမျက်နှာ 21](../src/studio/scripts/ddia-workbook.pdf#page=21) |
| 006 | [ဆယ်ခုလုံးကို စောင့်ရတဲ့အခါ](../src/studio/scripts/ddia-006-tail-amplification.yaml)                      | Tail amplification   | 15-17 | 37  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-006) · [စာမျက်နှာ 26](../src/studio/scripts/ddia-workbook.pdf#page=26) |
| 007 | [စက်ထပ်တိုးရင် နှစ်ဆမြန်မလား](../src/studio/scripts/ddia-007-capacity.yaml)                             | Scaling up and out   | 17-18 | 39  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-007) · [စာမျက်နှာ 31](../src/studio/scripts/ddia-workbook.pdf#page=31) |
| 008 | [ပို့ခပြောင်းဖို့ ဘယ်နှနေရာ ပြင်ရမလဲ](../src/studio/scripts/ddia-008-maintainability.yaml)                 | Maintainability      | 18-23 | 40  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-008) · [စာမျက်နှာ 36](../src/studio/scripts/ddia-workbook.pdf#page=36) |

<a id="ch02"></a>

### ၂။ ဒေတာပုံစံနဲ့ မေးခွန်း

စာအုပ်၊ စာရေးသူနဲ့ ဆိုင်ကို ပုံစံသုံးမျိုးနဲ့ ဆက်ပြီး မေးခွန်းတစ်ခုကို နှစ်နည်းဖြေပါ။ [အလုပ်ရုံ ၂](ddia-workshops.md#ch02)

| စဉ်  | သင်ခန်းစာ                                                                                | အဓိကအချက်                    | စာအုပ်  | PDF | လေ့ကျင့်ရန်                                                                                                  |
| --- | -------------------------------------------------------------------------------------- | -------------------------- | ----- | --- | -------------------------------------------------------------------------------------------------------- |
| 009 | [စာအုပ်နဲ့ မာတိကာကို အတူထားမလား](../src/studio/scripts/ddia-009-document-shape.yaml)           | Rows and documents         | 27-33 | 49  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-009) · [စာမျက်နှာ 41](../src/studio/scripts/ddia-workbook.pdf#page=41) |
| 010 | [စာရေးသူ ကလောင်အမည် ပြောင်းသွားရင်](../src/studio/scripts/ddia-010-join-identity.yaml)       | Normalization              | 33-36 | 55  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-010) · [စာမျက်နှာ 46](../src/studio/scripts/ddia-workbook.pdf#page=46) |
| 011 | [လမ်းကြောင်း ပြောင်းရင် ကုဒ်ပြန်ရေးရမလား](../src/studio/scripts/ddia-011-access-path.yaml)    | Access paths               | 36-39 | 58  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-011) · [စာမျက်နှာ 51](../src/studio/scripts/ddia-workbook.pdf#page=51) |
| 012 | [ပုံစံဟောင်းကို ဘယ်အချိန်မှာ ပြင်မလဲ](../src/studio/scripts/ddia-012-read-schema.yaml)             | Schema and locality        | 39-42 | 61  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-012) · [စာမျက်နှာ 56](../src/studio/scripts/ddia-workbook.pdf#page=56) |
| 013 | [အခြေအနေ ပျက်သွားရင် အရောင်ကျန်မလား](../src/studio/scripts/ddia-013-declarative-query.yaml) | Declarative queries        | 42-46 | 64  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-013) · [စာမျက်နှာ 61](../src/studio/scripts/ddia-workbook.pdf#page=61) |
| 014 | [တစ်လစာ ဘယ်လိုစုမလဲ](../src/studio/scripts/ddia-014-map-reduce-query.yaml)                   | MapReduce queries          | 46-49 | 68  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-014) · [စာမျက်နှာ 66](../src/studio/scripts/ddia-workbook.pdf#page=66) |
| 015 | [စာအုပ်ကနေ စာရေးသူဆီ ပြန်လိုက်မယ်](../src/studio/scripts/ddia-015-graph-patterns.yaml)          | Property graphs and Cypher | 49-53 | 71  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-015) · [စာမျက်နှာ 71](../src/studio/scripts/ddia-workbook.pdf#page=71) |
| 016 | [အဆင့်ဘယ်နှဆင့်ရှိမှန်း မသိရင်](../src/studio/scripts/ddia-016-recursive-query.yaml)               | Recursive SQL              | 53-55 | 75  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-016) · [စာမျက်နှာ 76](../src/studio/scripts/ddia-workbook.pdf#page=76) |
| 017 | [မိုးဆိုတာ စာသားလား စာအုပ်လား](../src/studio/scripts/ddia-017-triple-store.yaml)             | RDF and SPARQL             | 55-60 | 77  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-017) · [စာမျက်နှာ 81](../src/studio/scripts/ddia-workbook.pdf#page=81) |
| 018 | [စည်းကမ်းတစ်ခုကနေ အသစ် ဘယ်နှခု သိနိုင်မလဲ](../src/studio/scripts/ddia-018-datalog.yaml)             | Datalog                    | 60-64 | 82  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-018) · [စာမျက်နှာ 86](../src/studio/scripts/ddia-workbook.pdf#page=86) |

<a id="ch03"></a>

### ၃။ သိမ်းနည်းနဲ့ ပြန်ရှာနည်း

အညွှန်းတစ်ခုကို လက်နဲ့ တည်ဆောက်ပြီး ဖတ်ရတဲ့အလုပ်နဲ့ ပြန်ရေးရတဲ့အလုပ်ကို နှိုင်းပါ။ [အလုပ်ရုံ ၃](ddia-workshops.md#ch03)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                        | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ------------------------------------------------------------------------------------- | ------------------------------ | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 019 | [ဈေးဟောင်းမဖျက်ဘဲ ဈေးသစ်ရှာမယ်](../src/studio/scripts/ddia-019-log-index.yaml)              | Append log and hash index      | 69-73   | 91  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-019) · [စာမျက်နှာ 91](../src/studio/scripts/ddia-workbook.pdf#page=91)   |
| 020 | [ဖျက်ပြီးသား ပစ္စည်း ပြန်ပေါ်လာတယ်](../src/studio/scripts/ddia-020-compaction.yaml)          | Compaction and tombstones      | 73-76   | 95  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-020) · [စာမျက်နှာ 96](../src/studio/scripts/ddia-workbook.pdf#page=96)   |
| 021 | [သော့အားလုံး မမှတ်ဘဲ ရှာကြည့်မယ်](../src/studio/scripts/ddia-021-sorted-runs.yaml)              | SSTables                       | 76-78   | 98  | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-021) · [စာမျက်နှာ 101](../src/studio/scripts/ddia-workbook.pdf#page=101) |
| 022 | [ဖိုင်ဆယ်ခုလုံး ဖတ်ရမှာလား](../src/studio/scripts/ddia-022-lsm-read.yaml)                      | LSM trees and Bloom filters    | 78-79   | 100 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-022) · [စာမျက်နှာ 106](../src/studio/scripts/ddia-workbook.pdf#page=106) |
| 023 | [စာမျက်နှာပြည့်ရင် ဘာဆက်ပြင်မလဲ](../src/studio/scripts/ddia-023-btree.yaml)                   | B-tree pages                   | 79-83   | 101 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-023) · [စာမျက်နှာ 111](../src/studio/scripts/ddia-workbook.pdf#page=111) |
| 024 | [တစ်ဘိုက်ပြင်ရင် ဘယ်လောက်ရေးရလဲ](../src/studio/scripts/ddia-024-write-cost.yaml)               | Write amplification            | 83-85   | 105 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-024) · [စာမျက်နှာ 116](../src/studio/scripts/ddia-workbook.pdf#page=116) |
| 025 | [ဆိုင်နာမည်တူရင် အညွှန်းဘယ်လိုထားမလဲ](../src/studio/scripts/ddia-025-secondary-index.yaml)         | Secondary and covering indexes | 85-87   | 107 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-025) · [စာမျက်နှာ 121](../src/studio/scripts/ddia-workbook.pdf#page=121) |
| 026 | [အနီးနားက ဆိုင်နဲ့ အမည်ဆင်တဲ့ ဆိုင်](../src/studio/scripts/ddia-026-search-index.yaml)             | Spatial and fuzzy search       | 87-88   | 109 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-026) · [စာမျက်နှာ 126](../src/studio/scripts/ddia-workbook.pdf#page=126) |
| 027 | [မှတ်ဉာဏ်ထဲမှာပဲ ဖတ်ရင် မီးပျက်လို့ရလား](../src/studio/scripts/ddia-027-memory-store.yaml)         | In-memory storage              | 88-90   | 110 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-027) · [စာမျက်နှာ 131](../src/studio/scripts/ddia-workbook.pdf#page=131) |
| 028 | [နှစ်ချုပ်လုပ်ရင်း ငွေရှင်းကောင်တာ နှေးသွားတယ်](../src/studio/scripts/ddia-028-warehouse.yaml)      | OLTP, OLAP and ETL             | 90-93   | 112 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-028) · [စာမျက်နှာ 136](../src/studio/scripts/ddia-workbook.pdf#page=136) |
| 029 | [အမှာနှစ်ကြောင်းဆို ဝယ်သူနှစ်ယောက်လား](../src/studio/scripts/ddia-029-star-schema.yaml)          | Stars and snowflakes           | 93-96   | 115 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-029) · [စာမျက်နှာ 141](../src/studio/scripts/ddia-workbook.pdf#page=141) |
| 030 | [တိုင်သုံးတိုင်ပဲ ဖတ်မယ်](../src/studio/scripts/ddia-030-column-store.yaml)                      | Column stores and bitmaps      | 95-99   | 117 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-030) · [စာမျက်နှာ 146](../src/studio/scripts/ddia-workbook.pdf#page=146) |
| 031 | [တိုင်တစ်တိုင်တည်း စီလို့ရလား](../src/studio/scripts/ddia-031-column-order.yaml)                  | Column ordering and writes     | 99-101  | 121 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-031) · [စာမျက်နှာ 151](../src/studio/scripts/ddia-workbook.pdf#page=151) |
| 032 | [ကြိုပေါင်းပြီးရင် ဘာမေးလို့ မရတော့ဘူးလဲ](../src/studio/scripts/ddia-032-materialized-view.yaml) | Materialized views and cubes   | 101-104 | 123 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-032) · [စာမျက်နှာ 156](../src/studio/scripts/ddia-workbook.pdf#page=156) |

<a id="ch04"></a>

### ၄။ ဒေတာပုံစံ ပြောင်းလဲခြင်း

ဗားရှင်းဟောင်းနဲ့ အသစ် အတူရှိနေချိန် မပျောက်ရမယ့် အကွက်တွေကို စမ်းပါ။ [အလုပ်ရုံ ၄](ddia-workshops.md#ch04)

| စဉ်  | သင်ခန်းစာ                                                                           | အဓိကအချက်               | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | --------------------------------------------------------------------------------- | --------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 033 | [ဖုန်းအဟောင်းက လက်မှတ်အသစ်ကို ဖတ်နိုင်မလား](../src/studio/scripts/ddia-033-two-readers.yaml)   | Compatibility         | 111-114 | 133 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-033) · [စာမျက်နှာ 161](../src/studio/scripts/ddia-workbook.pdf#page=161) |
| 034 | [လက်မှတ်နံပါတ်နှစ်ခု ဘာလို့တူသွားလဲ](../src/studio/scripts/ddia-034-numeric-ids.yaml)           | Text & binary formats | 114-117 | 136 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-034) · [စာမျက်နှာ 166](../src/studio/scripts/ddia-workbook.pdf#page=166) |
| 035 | [ဖျက်ပြီးသား နံပါတ်ကို ပြန်သုံးမလား](../src/studio/scripts/ddia-035-wire-tags.yaml)        | Thrift & Protobuf     | 117-121 | 139 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-035) · [စာမျက်နှာ 171](../src/studio/scripts/ddia-workbook.pdf#page=171) |
| 036 | [အစီအစဉ်ပြောင်းလည်း ခုံမှန်မလား](../src/studio/scripts/ddia-036-avro-resolution.yaml)     | Avro resolution       | 122-125 | 144 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-036) · [စာမျက်နှာ 176](../src/studio/scripts/ddia-workbook.pdf#page=176) |
| 037 | [ရေးခဲ့တဲ့ ပုံစံကို ဘယ်မှာ ရှာမလဲ](../src/studio/scripts/ddia-037-schema-registry.yaml)        | Schema registry       | 125-128 | 147 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-037) · [စာမျက်နှာ 181](../src/studio/scripts/ddia-workbook.pdf#page=181) |
| 038 | [ခုံပြောင်းတာနဲ့ အိတ် ဘာလို့ပျောက်လဲ](../src/studio/scripts/ddia-038-unknown-fields.yaml)     | Read, modify, write   | 128-131 | 150 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-038) · [စာမျက်နှာ 186](../src/studio/scripts/ddia-workbook.pdf#page=186) |
| 039 | [ခုံရှာခွင့်ပေးဖို့ ဇယားဖွင့်ပေးရမလား](../src/studio/scripts/ddia-039-service-contracts.yaml) | REST & SOAP           | 131-133 | 153 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-039) · [စာမျက်နှာ 191](../src/studio/scripts/ddia-workbook.pdf#page=191) |
| 040 | [အဖြေမရလို့ ထပ်မှာရင် နှစ်စောင်ဖြစ်မလား](../src/studio/scripts/ddia-040-rpc-timeout.yaml)   | RPC retries           | 134-136 | 156 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-040) · [စာမျက်နှာ 196](../src/studio/scripts/ddia-workbook.pdf#page=196) |
| 041 | [အကြောင်းကြားစက် နားနေရင်ရော](../src/studio/scripts/ddia-041-broker-actors.yaml)     | Brokers & actors      | 136-140 | 158 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-041) · [စာမျက်နှာ 201](../src/studio/scripts/ddia-workbook.pdf#page=201) |

## အပိုင်း ၂ · စက်များကြား ဒေတာဖြန့်ဝေပုံ

<a id="ch05"></a>

### ၅။ မိတ္တူများကို ညှိခြင်း

ရေးပြီး အဖြေရချိန်၊ စက်ပျက်ချိန်နဲ့ တစ်ဖက်က ဖတ်ချိန်ကို အစဉ်လိုက်ဆွဲပါ။ [အလုပ်ရုံ ၅](ddia-workshops.md#ch05)

| စဉ်  | သင်ခန်းစာ                                                                                | အဓိကအချက်                        | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | -------------------------------------------------------------------------------------- | ------------------------------ | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 042 | [နှစ်ဂိတ်ခွဲရင် ကားစာရင်း နှစ်ဆရမလား](../src/studio/scripts/ddia-042-scale-out.yaml)             | Shared-nothing systems         | 145-151 | 167 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-042) · [စာမျက်နှာ 206](../src/studio/scripts/ddia-workbook.pdf#page=206) |
| 043 | [ဘယ်သူ့အဖြေကို စောင့်ပြီးမှ ရောင်းမလဲ](../src/studio/scripts/ddia-043-replica-acks.yaml)          | Replication acknowledgments    | 152-155 | 174 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-043) · [စာမျက်နှာ 211](../src/studio/scripts/ddia-workbook.pdf#page=211) |
| 044 | [ရောင်းရင်း ကူးရင် ဘယ်က ဆက်မလဲ](../src/studio/scripts/ddia-044-snapshot-failover.yaml)        | Snapshot & failover            | 155-158 | 177 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-044) · [စာမျက်နှာ 216](../src/studio/scripts/ddia-workbook.pdf#page=216) |
| 045 | [အမိန့်ကို ကူးမလား၊ ရလဒ်ကို ကူးမလား](../src/studio/scripts/ddia-045-replication-logs.yaml)       | Replication logs               | 158-161 | 180 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-045) · [စာမျက်နှာ 221](../src/studio/scripts/ddia-workbook.pdf#page=221) |
| 046 | [ခုပဲဝယ်တဲ့ လက်မှတ် ဘယ်ပျောက်သွားလဲ](../src/studio/scripts/ddia-046-read-your-writes.yaml)         | Read your writes               | 161-164 | 183 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-046) · [စာမျက်နှာ 226](../src/studio/scripts/ddia-workbook.pdf#page=226) |
| 047 | [မေးခွန်း မရောက်ခင် အဖြေရောက်လာတယ်](../src/studio/scripts/ddia-047-prefix-reads.yaml)        | Monotonic & prefix reads       | 164-167 | 186 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-047) · [စာမျက်နှာ 231](../src/studio/scripts/ddia-workbook.pdf#page=231) |
| 048 | [လိုင်းပြတ်ချိန် နှစ်ဂိတ်လုံး ရောင်းမလား](../src/studio/scripts/ddia-048-multi-leader.yaml)         | Multi-leader replication       | 168-172 | 190 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-048) · [စာမျက်နှာ 236](../src/studio/scripts/ddia-workbook.pdf#page=236) |
| 049 | [နှစ်ဖက်ပေါင်းရင် ဖျက်ထားတာ ပြန်ပေါ်မလား](../src/studio/scripts/ddia-049-merge-conflicts.yaml) | Convergent conflict resolution | 172-175 | 194 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-049) · [စာမျက်နှာ 241](../src/studio/scripts/ddia-workbook.pdf#page=241) |
| 050 | [မဖွင့်ရသေးတဲ့ ခရီးကို ပြင်ခိုင်းတယ်](../src/studio/scripts/ddia-050-topologies.yaml)               | Replication topology           | 175-177 | 197 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-050) · [စာမျက်နှာ 246](../src/studio/scripts/ddia-workbook.pdf#page=246) |
| 051 | [သုံးလုံးထဲက နှစ်လုံးစီ ရွေးရင် ဆုံမလား](../src/studio/scripts/ddia-051-read-quorum.yaml)            | Quorum & read repair           | 177-181 | 199 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-051) · [စာမျက်နှာ 251](../src/studio/scripts/ddia-workbook.pdf#page=251) |
| 052 | [တခြားစက်မှာ ခဏအပ်ထားရင် ဆုံဦးမလား](../src/studio/scripts/ddia-052-hinted-handoff.yaml)      | Sloppy quorum                  | 181-184 | 203 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-052) · [စာမျက်နှာ 256](../src/studio/scripts/ddia-workbook.pdf#page=256) |
| 053 | [ဘယ်အပြင်အဆင်ကို ဘယ်သူ မြင်ပြီးပြီလဲ](../src/studio/scripts/ddia-053-version-vectors.yaml)        | Version vectors                | 184-193 | 206 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-053) · [စာမျက်နှာ 261](../src/studio/scripts/ddia-workbook.pdf#page=261) |

<a id="ch06"></a>

### ၆။ အပိုင်းခွဲခြင်း

စာရင်းကို စက်တွေကြား ခွဲပြီး ခရီးစဉ်တစ်ခုတည်း ဝန်ပိလာရင် ပြန်ညှိပါ။ [အလုပ်ရုံ ၆](ddia-workshops.md#ch06)

| စဉ်  | သင်ခန်းစာ                                                                             | အဓိကအချက်               | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ----------------------------------------------------------------------------------- | --------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 054 | [မှတ်တမ်းတစ်ခုက ဘယ်အပိုင်းပိုင်လဲ](../src/studio/scripts/ddia-054-shard-owners.yaml)             | Partitions & replicas | 199-201 | 221 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-054) · [စာမျက်နှာ 266](../src/studio/scripts/ddia-workbook.pdf#page=266) |
| 055 | [ဒီနေ့စာရင်းက တစ်စက်တည်းမှာ စုပြီ](../src/studio/scripts/ddia-055-key-ranges.yaml)           | Key ranges            | 202-203 | 224 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-055) · [စာမျက်နှာ 271](../src/studio/scripts/ddia-workbook.pdf#page=271) |
| 056 | [ခရီးသည်တစ်ယောက်ရဲ့ မှတ်တမ်းတွေ စုချင်တယ်](../src/studio/scripts/ddia-056-hash-and-sort.yaml)    | Hash & sort keys      | 203-205 | 225 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-056) · [စာမျက်နှာ 276](../src/studio/scripts/ddia-workbook.pdf#page=276) |
| 057 | [လူတိုင်း ခရီးတစ်ခုတည်းကို ဝိုင်းကြည့်ရင်ရော](../src/studio/scripts/ddia-057-hot-keys.yaml)         | Hot keys & salting    | 205-206 | 227 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-057) · [စာမျက်နှာ 281](../src/studio/scripts/ddia-workbook.pdf#page=281) |
| 058 | [ခရီးအမှတ်မသိဘဲ မြို့နာမည်နဲ့ ရှာမယ်](../src/studio/scripts/ddia-058-local-global-index.yaml)    | Secondary indexes     | 206-209 | 228 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-058) · [စာမျက်နှာ 286](../src/studio/scripts/ddia-workbook.pdf#page=286) |
| 059 | [စက်တစ်လုံးတိုးတာနဲ့ အားလုံးရွှေ့ရမလား](../src/studio/scripts/ddia-059-fixed-partitions.yaml)    | Fixed partitions      | 209-211 | 231 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-059) · [စာမျက်နှာ 291](../src/studio/scripts/ddia-workbook.pdf#page=291) |
| 060 | [ဘယ်အချိန် ခွဲပြီး ဘယ်အချိန် ပြန်ပေါင်းမလဲ](../src/studio/scripts/ddia-060-dynamic-splits.yaml) | Dynamic partitioning  | 212-214 | 234 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-060) · [စာမျက်နှာ 296](../src/studio/scripts/ddia-workbook.pdf#page=296) |
| 061 | [အပိုင်းရွှေ့ပြီးရင် ဘယ်စက်ကို ခေါ်ရမလဲ](../src/studio/scripts/ddia-061-route-refresh.yaml)       | Request routing       | 214-216 | 236 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-061) · [စာမျက်နှာ 301](../src/studio/scripts/ddia-workbook.pdf#page=301) |
| 062 | [ဂိတ်တွေက ပျမ်းမျှကို ပေါင်းရင် မှန်မလား](../src/studio/scripts/ddia-062-parallel-query.yaml)  | Parallel queries      | 216-218 | 238 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-062) · [စာမျက်နှာ 306](../src/studio/scripts/ddia-workbook.pdf#page=306) |

<a id="ch07"></a>

### ၇။ အတူတကွ အတည်ပြုခြင်း

ပြိုင်တူ ရောင်းချမှုနှစ်ခုကြား ဘယ်အဆင့်မှာ စည်းကမ်းပျက်လဲ ရှာပြီး တားပါ။ [အလုပ်ရုံ ၇](ddia-workshops.md#ch07)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                         | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ------------------------------------------------------------------------------------- | ------------------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 063 | [ပစ္စည်းပဲ လျော့သွားရင်](../src/studio/scripts/ddia-063-transaction-boundary.yaml)          | ACID                            | 221-226 | 243 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-063) · [စာမျက်နှာ 311](../src/studio/scripts/ddia-workbook.pdf#page=311) |
| 064 | [သိမ်းပြီးပြီဆိုတဲ့ စကား](../src/studio/scripts/ddia-064-durable-ack.yaml)                    | Durability                      | 226-227 | 248 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-064) · [စာမျက်နှာ 316](../src/studio/scripts/ddia-workbook.pdf#page=316) |
| 065 | [အဖြေမရတော့ ထပ်ပို့မလား](../src/studio/scripts/ddia-065-ambiguous-commit.yaml)             | Retry and deduplication         | 228-232 | 250 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-065) · [စာမျက်နှာ 321](../src/studio/scripts/ddia-workbook.pdf#page=321) |
| 066 | [မသေချာသေးတဲ့ ဈေးကို မြင်မလား](../src/studio/scripts/ddia-066-committed-only.yaml)         | Read committed                  | 233-237 | 255 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-066) · [စာမျက်နှာ 326](../src/studio/scripts/ddia-workbook.pdf#page=326) |
| 067 | [ဆန်အိတ် ဆယ်အိတ် ပိုနေတာလား](../src/studio/scripts/ddia-067-snapshot-visibility.yaml)         | Snapshot isolation and MVCC     | 237-242 | 259 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-067) · [စာမျက်နှာ 331](../src/studio/scripts/ddia-workbook.pdf#page=331) |
| 068 | [နှစ်ယောက် ပေါင်းပေမဲ့ တစ်ခုပဲတိုး](../src/studio/scripts/ddia-068-lost-update.yaml)             | Lost update                     | 242-246 | 264 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-068) · [စာမျက်နှာ 336](../src/studio/scripts/ddia-workbook.pdf#page=336) |
| 069 | [နှစ်ယောက်လုံး အနားယူရင်](../src/studio/scripts/ddia-069-write-skew.yaml)                    | Write skew                      | 246-250 | 268 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-069) · [စာမျက်နှာ 341](../src/studio/scripts/ddia-workbook.pdf#page=341) |
| 070 | [မရှိသေးတဲ့အတန်းကို သော့ခတ်လို့ရလား](../src/studio/scripts/ddia-070-phantom-insert.yaml)          | Phantom and predicate           | 249-251 | 271 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-070) · [စာမျက်နှာ 346](../src/studio/scripts/ddia-workbook.pdf#page=346) |
| 071 | [တစ်ယောက်ပြီးမှ တစ်ယောက် ဝန်ဆောင်ပေးမယ်](../src/studio/scripts/ddia-071-serial-execution.yaml) | Serial execution                | 251-256 | 273 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-071) · [စာမျက်နှာ 351](../src/studio/scripts/ddia-workbook.pdf#page=351) |
| 072 | [အချင်းချင်း သော့စောင့်နေကြတာလား](../src/studio/scripts/ddia-072-locking-ranges.yaml)      | Two-phase locking               | 257-261 | 279 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-072) · [စာမျက်နှာ 356](../src/studio/scripts/ddia-workbook.pdf#page=356) |
| 073 | [ဖတ်တုန်းက မှန်ခဲ့တာ ခုရော](../src/studio/scripts/ddia-073-snapshot-conflicts.yaml)           | Serializable snapshot isolation | 261-267 | 283 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-073) · [စာမျက်နှာ 361](../src/studio/scripts/ddia-workbook.pdf#page=361) |

<a id="ch08"></a>

### ၈။ စက်အများကြား ချို့ယွင်းမှုများ

အချိန်လွန်တာ၊ နာရီလွဲတာနဲ့ စက်ခဏရပ်တာတွေကြောင့် ဘာကို မသိနိုင်တော့သလဲ ပြပါ။ [အလုပ်ရုံ ၈](ddia-workshops.md#ch08)

| စဉ်  | သင်ခန်းစာ                                                                         | အဓိကအချက်                       | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ------------------------------------------------------------------------------- | ----------------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 074 | [တစ်စက်ပျက်ရင် အားလုံးရပ်မလား](../src/studio/scripts/ddia-074-partial-failure.yaml)    | Partial failure               | 273-277 | 295 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-074) · [စာမျက်နှာ 366](../src/studio/scripts/ddia-workbook.pdf#page=366) |
| 075 | [အမှာစာ လမ်းမှာ ပျောက်သွားတာလား](../src/studio/scripts/ddia-075-missing-reply.yaml)  | Network uncertainty           | 277-281 | 299 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-075) · [စာမျက်နှာ 371](../src/studio/scripts/ddia-workbook.pdf#page=371) |
| 076 | [စောင့်ချိန် ဘယ်လောက် ပေးမလဲ](../src/studio/scripts/ddia-076-timeout-budget.yaml)      | Timeout and queueing          | 281-284 | 303 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-076) · [စာမျက်နှာ 376](../src/studio/scripts/ddia-workbook.pdf#page=376) |
| 077 | [လမ်းကြောင်း သီးသန့်ဖယ်ပေးရင်](../src/studio/scripts/ddia-077-network-capacity.yaml)   | Circuits and packet switching | 283-287 | 305 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-077) · [စာမျက်နှာ 381](../src/studio/scripts/ddia-workbook.pdf#page=381) |
| 078 | [စောင့်တာ အနုတ်ဖြစ်သွားတယ်](../src/studio/scripts/ddia-078-clock-purpose.yaml)         | Monotonic clock               | 287-291 | 309 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-078) · [စာမျက်နှာ 386](../src/studio/scripts/ddia-workbook.pdf#page=386) |
| 079 | [အတည်ပြုပြီးမှ မူကြမ်း ပြန်ဖြစ်သွားတယ်](../src/studio/scripts/ddia-079-clock-winner.yaml) | Last write wins               | 291-293 | 313 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-079) · [စာမျက်နှာ 391](../src/studio/scripts/ddia-workbook.pdf#page=391) |
| 080 | [နာရီအမှားကို ခြုံပြီး ကြည့်မယ်](../src/studio/scripts/ddia-080-uncertainty-window.yaml)  | TrueTime and commit wait      | 293-295 | 315 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-080) · [စာမျက်နှာ 396](../src/studio/scripts/ddia-workbook.pdf#page=396) |
| 081 | [ခွင့်ပြုချက်စစ်ပြီးမှ ခဏရပ်သွားတယ်](../src/studio/scripts/ddia-081-process-pause.yaml)    | Process pause and lease       | 295-299 | 317 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-081) · [စာမျက်နှာ 401](../src/studio/scripts/ddia-workbook.pdf#page=401) |
| 082 | [ကိုယ်အသက်ရှင်တာ ကိုယ်ပဲသိတယ်](../src/studio/scripts/ddia-082-majority-membership.yaml)     | Majority quorum               | 300-302 | 322 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-082) · [စာမျက်နှာ 406](../src/studio/scripts/ddia-workbook.pdf#page=406) |
| 083 | [ပိုင်ရှင်ဟောင်းရဲ့ နောက်ကျစာ](../src/studio/scripts/ddia-083-fencing-order.yaml)        | Fencing tokens                | 302-304 | 324 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-083) · [စာမျက်နှာ 411](../src/studio/scripts/ddia-workbook.pdf#page=411) |
| 084 | [တစ်စက်က အဖြေနှစ်မျိုး ပေးရင်](../src/studio/scripts/ddia-084-arbitrary-faults.yaml)   | Byzantine faults              | 304-306 | 326 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-084) · [စာမျက်နှာ 416](../src/studio/scripts/ddia-workbook.pdf#page=416) |
| 085 | [စက်ပြန်တက်ရင် ဘာမှတ်မိမလဲ](../src/studio/scripts/ddia-085-system-model.yaml)           | System models                 | 306-308 | 328 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-085) · [စာမျက်နှာ 421](../src/studio/scripts/ddia-workbook.pdf#page=421) |
| 086 | [မှားမပေးဘူးလား၊ ပေးမှာလား](../src/studio/scripts/ddia-086-safe-and-live.yaml)     | Safety and liveness           | 308-312 | 330 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-086) · [စာမျက်နှာ 426](../src/studio/scripts/ddia-workbook.pdf#page=426) |

<a id="ch09"></a>

### ၉။ တူညီမှုနဲ့ သဘောတူညီမှု

ဖတ်ရေးအစဉ်၊ မဲအရေအတွက်နဲ့ ဆုံးဖြတ်ချက်ကို ပြန်ယူနိုင်မယ့် နည်းလမ်း ရှင်းပါ။ [အလုပ်ရုံ ၉](ddia-workshops.md#ch09)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                     | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ------------------------------------------------------------------------------------- | --------------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 087 | [တင်ပြီးတဲ့စာ ကိုယ်တိုင် မတွေ့တော့ဘူး](../src/studio/scripts/ddia-087-replica-contract.yaml)        | Eventual consistency        | 321-324 | 343 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-087) · [စာမျက်နှာ 431](../src/studio/scripts/ddia-workbook.pdf#page=431) |
| 088 | [အသစ်မြင်ပြီးမှ အဟောင်း ပြန်မြင်တယ်](../src/studio/scripts/ddia-088-linearization-point.yaml) | Linearizability             | 324-329 | 346 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-088) · [စာမျက်နှာ 436](../src/studio/scripts/ddia-workbook.pdf#page=436) |
| 089 | [ခုံတစ်ခုံကို တစ်ယောက်ပဲ ရစေမယ်](../src/studio/scripts/ddia-089-conditional-claim.yaml)          | Compare and set             | 330-332 | 352 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-089) · [စာမျက်နှာ 441](../src/studio/scripts/ddia-workbook.pdf#page=441) |
| 090 | [မဲပြည့်ပေမဲ့ နောက်ပြန်ဆုတ်တယ်](../src/studio/scripts/ddia-090-quorum-in-flight.yaml)           | Quorum reads                | 332-335 | 354 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-090) · [စာမျက်နှာ 446](../src/studio/scripts/ddia-workbook.pdf#page=446) |
| 091 | [နှစ်မြို့ကြား လမ်းပြတ်ရင်](../src/studio/scripts/ddia-091-partition-choice.yaml)             | CAP and latency             | 335-338 | 357 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-091) · [စာမျက်နှာ 451](../src/studio/scripts/ddia-workbook.pdf#page=451) |
| 092 | [မေးခွန်းမရှိဘဲ အဖြေပေါ်လာတယ်](../src/studio/scripts/ddia-092-causal-history.yaml)           | Causal order                | 339-343 | 361 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-092) · [စာမျက်နှာ 456](../src/studio/scripts/ddia-workbook.pdf#page=456) |
| 093 | [အကြောင်းရင်းထက် နံပါတ်ကြီးစေမယ်](../src/studio/scripts/ddia-093-lamport-clock.yaml)         | Lamport timestamps          | 343-347 | 365 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-093) · [စာမျက်နှာ 461](../src/studio/scripts/ddia-workbook.pdf#page=461) |
| 094 | [ရှေ့မှာ ထပ်ဝင်လို့ မရတော့တဲ့ အစဉ်](../src/studio/scripts/ddia-094-broadcast-log.yaml)            | Total order broadcast       | 347-349 | 369 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-094) · [စာမျက်နှာ 466](../src/studio/scripts/ddia-workbook.pdf#page=466) |
| 095 | [မှတ်တမ်း မီအောင်စောင့်ဖတ်မယ်](../src/studio/scripts/ddia-095-read-barrier.yaml)               | Log position and reads      | 350-352 | 372 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-095) · [စာမျက်နှာ 471](../src/studio/scripts/ddia-workbook.pdf#page=471) |
| 096 | [တိတ်နေသူကို ဘယ်လောက်စောင့်မလဲ](../src/studio/scripts/ddia-096-consensus-limits.yaml)           | Consensus and FLP           | 352-354 | 374 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-096) · [စာမျက်နှာ 476](../src/studio/scripts/ddia-workbook.pdf#page=476) |
| 097 | [လက်မှတ်နဲ့ ငွေစာရင်း အတူအတည်ပြုမယ်](../src/studio/scripts/ddia-097-two-phase-commit.yaml)       | Two-phase commit            | 354-358 | 376 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-097) · [စာမျက်နှာ 481](../src/studio/scripts/ddia-workbook.pdf#page=481) |
| 098 | [ညှိနှိုင်းသူ ပျက်သွားရင်](../src/studio/scripts/ddia-098-uncertain-outcome.yaml)               | In-doubt transaction        | 358-359 | 380 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-098) · [စာမျက်နှာ 486](../src/studio/scripts/ddia-workbook.pdf#page=486) |
| 099 | [တစ်ကြိမ်ပဲ ထိရောက်တယ်ဆိုတဲ့ ဘောင်](../src/studio/scripts/ddia-099-xa-scope.yaml)                 | XA transactions             | 360-364 | 382 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-099) · [စာမျက်နှာ 491](../src/studio/scripts/ddia-workbook.pdf#page=491) |
| 100 | [အားလုံးမှားတူရင် သဘောတူပြီလား](../src/studio/scripts/ddia-100-agreement-properties.yaml)    | Uniform consensus           | 364-367 | 386 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-100) · [စာမျက်နှာ 496](../src/studio/scripts/ddia-workbook.pdf#page=496) |
| 101 | [ခေါင်းဆောင်ဟောင်းရဲ့ မဲ ဘယ်မှာတားမလဲ](../src/studio/scripts/ddia-101-election-term.yaml)      | Epoch and quorum            | 367-369 | 389 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-101) · [စာမျက်နှာ 501](../src/studio/scripts/ddia-workbook.pdf#page=501) |
| 102 | [ကားဂိတ်စာရင်းကို ဘယ်စက် တာဝန်ယူမလဲ](../src/studio/scripts/ddia-102-coordination-service.yaml)  | Membership and coordination | 370-375 | 392 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-102) · [စာမျက်နှာ 506](../src/studio/scripts/ddia-workbook.pdf#page=506) |

## အပိုင်း ၃ · မူရင်းဒေတာကနေ အသစ်ထုတ်ယူခြင်း

<a id="ch10"></a>

### ၁၀။ အစုလိုက် တွက်ချက်ခြင်း

ဖိုင်များကနေ အရောင်းချုပ် ပြန်ဆောက်ပြီး ထပ်နေတဲ့ မှတ်တမ်းတွေကို စစ်ပါ။ [အလုပ်ရုံ ၁၀](ddia-workshops.md#ch10)

| စဉ်  | သင်ခန်းစာ                                                                       | အဓိကအချက်                  | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ----------------------------------------------------------------------------- | ------------------------ | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 103 | [အရောင်းစာရင်း ပျောက်သွားရင်](../src/studio/scripts/ddia-103-derived-data.yaml)    | Derived data             | 385-390 | 407 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-103) · [စာမျက်နှာ 511](../src/studio/scripts/ddia-workbook.pdf#page=511) |
| 104 | [လူကြည့်များတဲ့ စာမျက်နှာ](../src/studio/scripts/ddia-104-unix-pipes.yaml)           | Unix pipelines           | 391-397 | 413 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-104) · [စာမျက်နှာ 516](../src/studio/scripts/ddia-workbook.pdf#page=516) |
| 105 | [စက်နှစ်လုံးက ရောင်းအားကို ပေါင်းမယ်](../src/studio/scripts/ddia-105-map-shuffle.yaml)  | MapReduce                | 397-403 | 419 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-105) · [စာမျက်နှာ 521](../src/studio/scripts/ddia-workbook.pdf#page=521) |
| 106 | [အော်ဒါထဲမှာ မြို့နာမည် မပါရင်](../src/studio/scripts/ddia-106-reduce-join.yaml)      | Sort-merge join          | 403-406 | 425 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-106) · [စာမျက်နှာ 526](../src/studio/scripts/ddia-workbook.pdf#page=526) |
| 107 | [ဆိုင်တစ်ဆိုင်တည်းက အလုပ်ကို ပိတ်ထားတယ်](../src/studio/scripts/ddia-107-skew.yaml)           | Grouping and skew        | 406-408 | 428 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-107) · [စာမျက်နှာ 531](../src/studio/scripts/ddia-workbook.pdf#page=531) |
| 108 | [ဖိုင်တွေ ပြန်မရွှေ့ဘဲ တွဲလို့ရလား](../src/studio/scripts/ddia-108-map-join.yaml)           | Map-side joins           | 408-410 | 430 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-108) · [စာမျက်နှာ 536](../src/studio/scripts/ddia-workbook.pdf#page=536) |
| 109 | [ရှာဖွေမှု ရလဒ်တစ်ဝက်ပဲ ရောက်သေးတယ်](../src/studio/scripts/ddia-109-batch-output.yaml)  | Publishing batch outputs | 411-414 | 433 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-109) · [စာမျက်နှာ 541](../src/studio/scripts/ddia-workbook.pdf#page=541) |
| 110 | [စက်ရပ်ရင် ဘယ်လောက် ပြန်လုပ်ရမလဲ](../src/studio/scripts/ddia-110-hadoop-mpp.yaml)      | Hadoop and MPP           | 414-418 | 436 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-110) · [စာမျက်နှာ 546](../src/studio/scripts/ddia-workbook.pdf#page=546) |
| 111 | [ကြားရလဒ်တိုင်း သိမ်းသင့်လား](../src/studio/scripts/ddia-111-dataflow.yaml)           | Dataflow engines         | 419-423 | 441 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-111) · [စာမျက်နှာ 551](../src/studio/scripts/ddia-workbook.pdf#page=551) |
| 112 | [တစ်လှည့်မှာ ဘယ်နှရွာ ရောက်မလဲ](../src/studio/scripts/ddia-112-pregel.yaml)             | Pregel and BSP           | 424-426 | 446 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-112) · [စာမျက်နှာ 556](../src/studio/scripts/ddia-workbook.pdf#page=556) |
| 113 | [တွဲပြီးမှ စစ်မလား၊ စစ်ပြီးမှ တွဲမလား](../src/studio/scripts/ddia-113-query-plans.yaml) | Declarative dataflow     | 426-430 | 448 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-113) · [စာမျက်နှာ 561](../src/studio/scripts/ddia-workbook.pdf#page=561) |

<a id="ch11"></a>

### ၁၁။ ဖြစ်ရပ်စီးကြောင်းများ

အချိန်နောက်ကျတဲ့ ဖြစ်ရပ်တစ်ခုကို မှန်ကန်တဲ့နေ့ထဲ ထည့်ပြီး ပျက်တဲ့နေရာကနေ ပြန်စပါ။ [အလုပ်ရုံ ၁၁](ddia-workshops.md#ch11)

| စဉ်  | သင်ခန်းစာ                                                                            | အဓိကအချက်                       | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | ---------------------------------------------------------------------------------- | ----------------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 114 | [စက္ကန့်တိုင်း တန်းစီသူ တိုးနေတယ်](../src/studio/scripts/ddia-114-backpressure.yaml)           | Backpressure                  | 439-443 | 461 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-114) · [စာမျက်နှာ 566](../src/studio/scripts/ddia-workbook.pdf#page=566) |
| 115 | [စာတစ်စောင် နှစ်ခါ ရောက်လာတယ်](../src/studio/scripts/ddia-115-redelivery.yaml)           | Acknowledgment and redelivery | 443-446 | 465 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-115) · [စာမျက်နှာ 571](../src/studio/scripts/ddia-workbook.pdf#page=571) |
| 116 | [ဖတ်လက်စ နေရာကနေ ပြန်စမယ်](../src/studio/scripts/ddia-116-log-offsets.yaml)            | Partitioned logs              | 446-451 | 468 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-116) · [စာမျက်နှာ 576](../src/studio/scripts/ddia-workbook.pdf#page=576) |
| 117 | [ရေးတိုင်း အောင်မြင်ပေမယ့် အမည်ကွဲနေတယ်](../src/studio/scripts/ddia-117-dual-writes.yaml)     | Dual writes                   | 451-454 | 473 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-117) · [စာမျက်နှာ 581](../src/studio/scripts/ddia-workbook.pdf#page=581) |
| 118 | [အညွှန်းအသစ်ကို ဘယ်က စဆောက်မလဲ](../src/studio/scripts/ddia-118-cdc.yaml)                    | Change data capture           | 454-457 | 476 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-118) · [စာမျက်နှာ 586](../src/studio/scripts/ddia-workbook.pdf#page=586) |
| 119 | [နေရာယူပေးပါလို့ တောင်းရင် ရပြီလား](../src/studio/scripts/ddia-119-event-sourcing.yaml)   | Event sourcing                | 457-459 | 479 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-119) · [စာမျက်နှာ 591](../src/studio/scripts/ddia-workbook.pdf#page=591) |
| 120 | [တစ်ခါရေးပြီး အမြင်နှစ်မျိုး ထုတ်မယ်](../src/studio/scripts/ddia-120-cqrs.yaml)              | CQRS and immutability         | 459-464 | 481 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-120) · [စာမျက်နှာ 596](../src/studio/scripts/ddia-workbook.pdf#page=596) |
| 121 | [အချက်ပြမီး ဘယ်အချိန် လင်းမလဲ](../src/studio/scripts/ddia-121-stream-queries.yaml)        | Complex event processing      | 464-468 | 486 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-121) · [စာမျက်နှာ 601](../src/studio/scripts/ddia-workbook.pdf#page=601) |
| 122 | [မနေ့က ရောင်းတာ ဒီနေ့မှ ရောက်တယ်](../src/studio/scripts/ddia-122-event-time.yaml)         | Event time and lateness       | 468-471 | 490 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-122) · [စာမျက်နှာ 606](../src/studio/scripts/ddia-workbook.pdf#page=606) |
| 123 | [တစ်စက္ကန့်ပဲ ခြားတာ နှစ်အုပ်စု ကွဲသွားတယ်](../src/studio/scripts/ddia-123-windows.yaml)         | Time windows                  | 472     | 494 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-123) · [စာမျက်နှာ 611](../src/studio/scripts/ddia-workbook.pdf#page=611) |
| 124 | [ရှာတဲ့စာ မရောက်ခင် နှိပ်တဲ့စာ ရောက်နေတယ်](../src/studio/scripts/ddia-124-window-join.yaml)    | Stream-stream join            | 472-474 | 494 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-124) · [စာမျက်နှာ 616](../src/studio/scripts/ddia-workbook.pdf#page=616) |
| 125 | [ပြန်တွက်တိုင်း လက်မှတ်ဈေး ပြောင်းနေတယ်](../src/studio/scripts/ddia-125-temporal-join.yaml)   | Temporal joins                | 473-476 | 495 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-125) · [စာမျက်နှာ 621](../src/studio/scripts/ddia-workbook.pdf#page=621) |
| 126 | [ပြန်မောင်းပေမယ့် တစ်ခါပဲ သက်ရောက်မယ်](../src/studio/scripts/ddia-126-stream-recovery.yaml) | Exactly-once effects          | 476-481 | 498 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-126) · [စာမျက်နှာ 626](../src/studio/scripts/ddia-workbook.pdf#page=626) |

<a id="ch12"></a>

### ၁၂။ ဒေတာစနစ်တွေရဲ့ အနာဂတ်

စနစ်တစ်ခုလုံးရဲ့ မှန်ကန်မှုကို ပြန်စစ်ပြီး လူတစ်ယောက်ချင်းစီအပေါ် အကျိုးဆက်ကို သုံးသပ်ပါ။ [အလုပ်ရုံ ၁၂](ddia-workshops.md#ch12)

| စဉ်  | သင်ခန်းစာ                                                                                 | အဓိကအချက်                   | စာအုပ်    | PDF | လေ့ကျင့်ရန်                                                                                                    |
| --- | --------------------------------------------------------------------------------------- | ------------------------- | ------- | --- | ---------------------------------------------------------------------------------------------------------- |
| 127 | [ရှာဖွေရေးစက် ပိတ်ရင် အရောင်းပါ ရပ်ရမလား](../src/studio/scripts/ddia-127-integration.yaml)      | Data integration          | 489-492 | 511 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-127) · [စာမျက်နှာ 631](../src/studio/scripts/ddia-workbook.pdf#page=631) |
| 128 | [ဖယ်ပြီးသားလူဆီ စာ မပို့မိစေဖို့](../src/studio/scripts/ddia-128-causal-dependencies.yaml)         | Causal dependencies       | 493-494 | 515 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-128) · [စာမျက်နှာ 636](../src/studio/scripts/ddia-workbook.pdf#page=636) |
| 129 | [မနေ့ကစာနဲ့ ဒီနေ့စာ ဘယ်မှာ ဆုံမလဲ](../src/studio/scripts/ddia-129-lambda-replay.yaml)             | Lambda architecture       | 494-498 | 516 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-129) · [စာမျက်နှာ 641](../src/studio/scripts/ddia-workbook.pdf#page=641) |
| 130 | [တစ်နေရာက မေးလို့ရတာနဲ့ အားလုံး ပြင်ပြီးပြီလား](../src/studio/scripts/ddia-130-unbundling.yaml)    | Federation and unbundling | 499-504 | 521 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-130) · [စာမျက်နှာ 646](../src/studio/scripts/ddia-workbook.pdf#page=646) |
| 131 | [ခရီးကြာချိန် ပြောင်းရင် ရောက်ချိန် ဘယ်သူပြင်မလဲ](../src/studio/scripts/ddia-131-derivation.yaml)   | Database inside out       | 504-509 | 526 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-131) · [စာမျက်နှာ 651](../src/studio/scripts/ddia-workbook.pdf#page=651) |
| 132 | [ထွက်ချိန်ကို ကြိုတွက်ထားတာ တန်သလား](../src/studio/scripts/ddia-132-read-write-path.yaml)          | Read and write paths      | 509-513 | 531 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-132) · [စာမျက်နှာ 656](../src/studio/scripts/ddia-workbook.pdf#page=656) |
| 133 | [ခရီးစဉ်နှစ်ခုကို စောင့်ကြည့်သူ ဘယ်နှယောက်လဲ](../src/studio/scripts/ddia-133-read-events.yaml)          | Reads as events           | 513-515 | 535 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-133) · [စာမျက်နှာ 661](../src/studio/scripts/ddia-workbook.pdf#page=661) |
| 134 | [ငွေချေပြီးမှ လိုင်းပြတ်တယ်](../src/studio/scripts/ddia-134-operation-ids.yaml)                 | End-to-end request IDs    | 515-520 | 537 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-134) · [စာမျက်နှာ 666](../src/studio/scripts/ddia-workbook.pdf#page=666) |
| 135 | [ခုံတစ်ခုံအတွက် ဘယ်သူ ဆုံးဖြတ်မလဲ](../src/studio/scripts/ddia-135-constraint-routing.yaml)           | Uniqueness and routing    | 521-524 | 543 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-135) · [စာမျက်နှာ 671](../src/studio/scripts/ddia-workbook.pdf#page=671) |
| 136 | [စောင့်ရင် ရမလား၊ ပြန်ပြင်မှ ရမလား](../src/studio/scripts/ddia-136-timeliness-integrity.yaml) | Timeliness and integrity  | 524-528 | 546 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-136) · [စာမျက်နှာ 676](../src/studio/scripts/ddia-workbook.pdf#page=676) |
| 137 | [ပေါင်းလဒ် တူပေမယ့် စာရင်းမှားနေတယ်](../src/studio/scripts/ddia-137-auditing.yaml)              | End-to-end auditing       | 528-533 | 550 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-137) · [စာမျက်နှာ 681](../src/studio/scripts/ddia-workbook.pdf#page=681) |
| 138 | [ငြင်းခံရသူတွေ ဘယ်သူမှ ပြန်မလာဘူး](../src/studio/scripts/ddia-138-feedback-bias.yaml)            | Bias and feedback loops   | 533-536 | 555 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-138) · [စာမျက်နှာ 686](../src/studio/scripts/ddia-workbook.pdf#page=686) |
| 139 | [ခရီးသတိပေးဖို့ ပေးထားတဲ့ ဖုန်းနံပါတ်](../src/studio/scripts/ddia-139-consent.yaml)                | Privacy and consent       | 536-540 | 558 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-139) · [စာမျက်နှာ 691](../src/studio/scripts/ddia-workbook.pdf#page=691) |
| 140 | [ခရီးစဉ်ပြီးရင် ဘာတွေ ဆက်သိမ်းမလဲ](../src/studio/scripts/ddia-140-data-responsibility.yaml)      | Data stewardship          | 540-544 | 562 | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-140) · [စာမျက်နှာ 696](../src/studio/scripts/ddia-workbook.pdf#page=696) |

အခန်းအားလုံးပြီးရင် [နောက်ဆုံးစီမံကိန်း](ddia-workshops.md#project) ကို စတင်ပါ။ ပုံစံရွေးထားတဲ့ အကြောင်းရင်းနဲ့ ဘယ်အခြေအနေမှာ ကိုယ့်အဖြေ ပြောင်းမလဲဆိုတာ ရှင်းပြနိုင်ရမယ်။
