# Designing Data-Intensive Applications · ဒေတာစနစ် တည်ဆောက်ပုံ

[ကိုယ်တိုင် ဖြေကြည့်ရန်](ddia-review.html) · [အလုပ်ရုံ ၁၂ ခု](ddia-workshops.md) · [နောက်ဆုံးစီမံကိန်း](ddia-workshops.md#project) · [ဝေါဟာရ ၆၁ လုံး](ddia-glossary.md) · [SQL လက်တွေ့စမ်းရန်](ddia-query-lab.sql) · [သင်ကြားနည်းနဲ့ ကိုးကားချက်များ](ddia-teaching.md)

## ကိုယ်ရေးထားတဲ့ feature က အလုပ်ဖြစ်နေပြီ။ DDIA ကို ဘာလို့ ဖတ်ဦးမလဲ

ကားလက်မှတ် ဝယ်ကြည့်ပါ။ ခုံရွေး၊ ငွေချေ၊ လက်မှတ်ရတယ်။ ဒီတစ်ခါတော့ ငွေဖြတ်ပြီး ဖုန်းဆီ အဖြေပြန်မရောက်ခင်လေးမှာ လိုင်းဖြတ်ကြည့်မယ်။ **ခရီးသည်ဘက်က ကြည့်ရင် အမှာပျောက်သွားသလို ဖြစ်နေပြီ။ ထပ်နှိပ်လိုက်ရင်ရော အမှာနှစ်ခု ဖြစ်သွားမလား။**

[နောက်ဆုံးစီမံကိန်း](ddia-workshops.md#project) မှာ ရန်ကုန်ကနေ မန္တလေးသွားမယ့်ကားရဲ့ နောက်ဆုံးခုံကို ဖုန်းကရော ဂိတ်ကပါ လာဝယ်ကြမယ်။ ခုံတစ်ခုံကို နှစ်ယောက်ဆီ မရောင်းမိဖို့နဲ့ အမှာတူကို retry လုပ်ရင် ငွေထပ်မဖြတ်ဘဲ မူလအဖြေ ပြန်ရဖို့ ကတိနှစ်ခု ခွဲရေးပြီး တစ်ခုချင်း စမ်းကြမယ်။ မူရင်းမှတ်တမ်းတွေကနေ ခရီးသည်တွေ ကြည့်တဲ့စာရင်းနဲ့ ဂိတ်ရဲ့ နေ့ချုပ်ကို ပြန်ဆောက်ကြည့်မယ်။ လိုင်းပြတ်နေတုန်း ဂိတ်က ဘာတွေ ဆက်လုပ်လို့ရပြီး ဘယ်အဆင့်မှာ ဘာကြောင့် စောင့်ရမလဲဆိုတာ ကိုယ့်အဖွဲ့ကို စမ်းထားတဲ့ ရလဒ်နဲ့ ရှင်းပြနိုင်မယ်။

အဲဒီအတွက် [သင်ခန်းစာ ၀၀၁](ddia-review.html#lesson-001) မှာ စာအုပ်ဆိုင်လေးတစ်ဆိုင်ကနေ စကြမယ်။ စာအုပ်သစ်ကို သိမ်းပြီးပြီ၊ နံပါတ်နဲ့ ခေါ်ကြည့်ရင် ပေါ်တယ်။ နာမည်နဲ့ ရှာတော့ ဘာလို့ မတွေ့တာလဲ။ [Martin Kleppmann ရဲ့ မူရင်းစာအုပ်](https://dataintensive.net/) ထဲက Figure 1-1 မှာ သိမ်းတဲ့နေရာနဲ့ ရှာတဲ့နေရာကြား ဘာတွေ ဖြစ်သွားလဲ မြားလေးတွေ လိုက်ကြည့်ရအောင်။

## ဘာတွေ သိထားရမလဲ

O’Reilly ရဲ့ ၂၀၁၇ ပထမအကြိမ်ထုတ်ကို အပိုင်း ၃ ပိုင်း၊ အခန်း ၁၂ ခန်း၊ သင်ခန်းစာ ၁၄၀ ခွဲထားတယ်။ Python မှာ စာရင်း၊ အဘိဓာန်၊ အခြေအနေစစ်တာနဲ့ ထပ်ခါလုပ်တာတွေ ဖတ်တတ်ရင် ဥပမာတွေကို စမ်းနိုင်တယ်။ SQL နဲ့ ဝဘ်ဝန်ဆောင်မှု အခြေခံ သိထားရင် စာအုပ်ဖတ်ရ ပိုလွယ်မယ်။

## မူရင်းစာအုပ်နဲ့ စတင်ရန်

**ပထမဆုံး ဖတ်ရမယ့်နေရာ** · ကိုယ့်စက်ပေါ်က `Designing-data-intensive-applications.pdf` ကို ဖွင့်ပြီး PDF စာမျက်နှာ ၁၅ က Preface ကို ဖတ်ပါ။ [နိဒါန်းဖတ်နည်း](ddia-teaching.md#preface) ထဲက မေးခွန်းသုံးခုနဲ့ ကိုယ့်စနစ်ကို ယှဉ်ကြည့်ပါ။ ဒီသင်တန်းမှာ မူရင်းစာအုပ်ဖိုင် ထည့်မဖြန့်ထားပါဘူး။

**Studio မှာ သင်ဖို့** · Next Editor ကို `bun run dev` နဲ့ ဖွင့်ပြီး `/studio?plan=ddia-001-system-boundary` ကို ဝင်ပါ။ **Render** ထဲက **Original PDF** မှာ သင်ကြားသူက [သင်တန်းနဲ့ ကိုက်ညီတဲ့ မူရင်းဖိုင်](ddia-teaching.md#original-pdf) ကို ရွေးပါ။ browser tab တစ်ခုမှာ တစ်ကြိမ်ရွေးရုံနဲ့ `ddia` အုပ်စုထဲက သင်ခန်းစာအားလုံး သုံးနိုင်တယ်။ Studio ကို ပြန်တင်ရင်ဖြစ်စေ၊ tab အသစ် ဖွင့်ရင်ဖြစ်စေ ပြန်ရွေးပါ။

- **Read with lesson →** ကို နှိပ်ရင် သင်ခန်းစာအတွက် ရွေးထားတဲ့ မူရင်းစာမျက်နှာတွေနဲ့ မြန်မာလို လမ်းညွှန်ချက်တွေ ပေါ်လာမယ်။ အသံမရွေးဘဲ **← Previous** နဲ့ **Next →** ကို သုံးပြီး တစ်နေရာချင်း ရှေ့နောက် ပြန်ဖတ်နိုင်တယ်။ တစ်မျက်နှာတည်းမှာ ပုံနှစ်ပုံ ပါရင် တစ်ပုံစီကို ရပ်ပြီး သီးခြား ရှင်းထားနိုင်တယ်။
- အသံနဲ့ သင်ခန်းစာ မှတ်တမ်းတင်ဖို့ **Close** နဲ့ ပြန်ထွက်ပြီး မြန်မာအသံ ရွေးပါ။ ပြီးမှ **Start render** ကို နှိပ်ပါ။ မူရင်းဖိုင်ကို ကိုယ့်စက်ပေါ်က ဖတ်ပေမဲ့ **အသံနဲ့ မှတ်တမ်းတင်ထားတဲ့ သင်ခန်းစာနဲ့ မူကြမ်းတွေထဲမှာ သုံးခဲ့တဲ့ စာမျက်နှာတွေ ပါသွားမယ်**။ စာအုပ်နဲ့ စာမျက်နှာတွေပါတဲ့ မှတ်တမ်းတွေကို အများပြည်သူဆီ မဖြန့်ပါနဲ့။

**အင်တာနက်မရှိဘဲ ကိုယ်တိုင်လေ့လာဖို့** · [ddia-review.html](ddia-review.html) ကို သိမ်းပြီး browser နဲ့ ဖွင့်ပါ။ အဲဒီမှာလည်း ကိုယ့်စက်ထဲက မူရင်း PDF ဖိုင်ကို ရွေးပြီး စာမျက်နှာနဲ့ မြန်မာမှတ်စုတွေကို ဘေးချင်းယှဉ် ဖတ်နိုင်တယ်။ သင်ခန်းစာအလိုက် မေးခွန်းတွေ ဖြေကြည့်ပါ။ ဆက်ပြင်စမ်းဖို့ `main.py` ကို သိမ်းပြီး Python 3 နဲ့ ပြေးကြည့်ပါ။

မူရင်းစာအုပ်ရဲ့ စာမျက်နှာ ၄၉၂ မျက်နှာမှာ ရပ်ဖတ်ရမယ့် နေရာ ၆၁၄ ခု ပါတယ်။ အသံနဲ့ သင်ရင် ခန့်မှန်းခြေ ၁၁ နာရီကြာမယ်။ ကိုယ်တိုင်ဖတ်ချိန်၊ ကုဒ်ပြင်စမ်းချိန်နဲ့ အလုပ်ရုံ လေ့ကျင့်ချိန်တွေကို သီးသန့် ထည့်တွက်ပါ။

## တစ်ခန်းစီ လေ့လာပုံ

၁။ အဖွင့်ပုံနဲ့ မေးခွန်းကို ကြည့်ပြီး အဖြေတစ်ခု အရင်ရွေးပါ။ ဘာကြောင့် အဲဒီအဖြေကို ရွေးသလဲ တစ်ကြောင်းရေးပါ။

၂။ မူရင်း PDF မှာ မြန်မာလမ်းညွှန်ချက်က ညွှန်တဲ့ ခေါင်းစဉ်၊ ပုံနံပါတ်၊ ဇယားကွက်ကို ရှာပါ။ ဥပမာ [၀၀၁](ddia-review.html#lesson-001) မှာ ပုံနှိပ်စာမျက်နှာ ၅၊ PDF ၂၇ ရဲ့ Figure 1-1 ကို ကြည့်ပါ။ မူလစာရင်းမှာ စာအုပ်သစ် ရှိပြီး ရှာမတွေ့သေးရင် ဘယ်မြားမှာ ကြာနေနိုင်သလဲ လက်နဲ့ ထောက်ပြပါ။

၃။ သင်ပုန်းပေါ်က အဆင့်သုံးဆင့်ကို ကိုယ်တိုင် ပြန်ဆွဲပါ။ ကုဒ်ရေးတဲ့နေရာမှာ Python က ဘာထုတ်မလဲ ခန့်မှန်းပြီးမှ **Run** နှိပ်ပါ။ တန်ဖိုးတစ်ခုကို ပြင်ပြီး ထပ်စမ်းပါ။ စာအုပ်ထဲက ဘယ်အချက်ကို ဒီကုဒ်နဲ့ စစ်နိုင်ပြီး ဘာတွေ ချန်ထားသေးသလဲ ပြောကြည့်ပါ။

၄။ အခြေအနေသစ်မှာ ကိုယ့်နည်းနဲ့ အရင်ဖြေပြီးမှ အဖြေတိုက်ပါ။ နောက်ဆုံး မှတ်သားစရာကို ကိုယ့်စကားနဲ့ ပြန်ပြောပါ။ အခန်းဆုံးရင် လက်မှတ်စနစ် [အလုပ်ရုံ](ddia-workshops.md) မှာ ပြန်အသုံးချပြီး နောက်တစ်ကြိမ်မှာ အရင်အခန်းက မေးခွန်းတွေနဲ့ ရောဖြေပါ။

## အခန်းနဲ့ မူရင်းစာမျက်နှာ ရှာရန်

အောက်က **စာအုပ်** က ပုံနှိပ်စာမျက်နှာ အပိုင်းအခြားပါ။ **PDF အစ** က မူရင်းဖိုင်မှာ စဖွင့်ရမယ့် နံပါတ်ပါ။ ပုံနှိပ်နံပါတ်ကို ၂၂ ပေါင်းရင် PDF နံပါတ် ရတယ်။ အခန်းအဖွင့် [မြေပုံတွေ](ddia-teaching.md#maps) ပါ ထည့်ထားပြီး စာမျက်နှာအလွတ် ၁၄၉ နဲ့ ၃၈၄ ကို ကျော်ထားတယ်။ [ကိုးကားစာရင်း၊ ဝေါဟာရနဲ့ အညွှန်းဖတ်နည်း](ddia-teaching.md#references) ကိုလည်း တွဲသုံးပါ။

သင်ခန်းစာအမည်ကို နှိပ်ရင် Studio အတွက် ရေးထားတဲ့ YAML ဖိုင်ကို မြင်ရမယ်။ လေ့လာဖို့ **ကိုယ်တိုင်ဖြေပါ** ကို နှိပ်ပါ။ Studio မှာတော့ အလားတူ နံပါတ်နဲ့ [အဖုံးပုံ](ddia-thumbnails/) ကို ရှာပါ။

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

| စဉ်  | သင်ခန်းစာ                                                                                         | အဓိကအချက်              | စာအုပ်  | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ----------------------------------------------------------------------------------------------- | -------------------- | ----- | ------ | ---------------------------------------- |
| 001 | [စာအုပ်ရှိလျက်နဲ့ ဘာလို့ ရှာမတွေ့တာလဲ](../src/studio/scripts/ddia-001-system-boundary.yaml)                   | Data systems         | 1-5   | 23     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-001) |
| 002 | [Hard drive တစ်လုံး ပျက်ရင် အမှာတွေ ဆက်လက်ခံနိုင်မလား](../src/studio/scripts/ddia-002-fault-or-failure.yaml) | Fault tolerance      | 6-8   | 28     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-002) |
| 003 | [စက်ဆယ်လုံး ဘာလို့ တစ်ပြိုင်နက် မှားတာလဲ](../src/studio/scripts/ddia-003-safe-change.yaml)                    | Systematic errors    | 8-10  | 30     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-003) |
| 004 | [စာတစ်စောင် ရေးတာ ဘယ်နှခါ သိမ်းရသလဲ](../src/studio/scripts/ddia-004-fan-out.yaml)                      | Fan-out              | 10-13 | 32     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-004) |
| 005 | [ပျမ်းမျှမြန်ရင် လူတိုင်း မြန်သလား](../src/studio/scripts/ddia-005-percentiles.yaml)                     | Response percentiles | 13-15 | 35     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-005) |
| 006 | [ဆယ်ခုလုံးကို စောင့်ရတဲ့အခါ](../src/studio/scripts/ddia-006-tail-amplification.yaml)                      | Tail amplification   | 15-17 | 37     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-006) |
| 007 | [စက်ထပ်တိုးရင် နှစ်ဆမြန်မလား](../src/studio/scripts/ddia-007-capacity.yaml)                             | Scaling up and out   | 17-18 | 39     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-007) |
| 008 | [ပို့ခပြောင်းဖို့ ဘယ်နှနေရာ ပြင်ရမလဲ](../src/studio/scripts/ddia-008-maintainability.yaml)                 | Maintainability      | 18-23 | 40     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-008) |

<a id="ch02"></a>

### ၂။ ဒေတာပုံစံနဲ့ မေးခွန်း

စာအုပ်၊ စာရေးသူနဲ့ ဆိုင်ကို ပုံစံသုံးမျိုးနဲ့ ဆက်ပြီး မေးခွန်းတစ်ခုကို နှစ်နည်းဖြေပါ။ [အလုပ်ရုံ ၂](ddia-workshops.md#ch02)

| စဉ်  | သင်ခန်းစာ                                                                                | အဓိကအချက်                    | စာအုပ်  | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | -------------------------------------------------------------------------------------- | -------------------------- | ----- | ------ | ---------------------------------------- |
| 009 | [စာအုပ်နဲ့ မာတိကာကို အတူထားမလား](../src/studio/scripts/ddia-009-document-shape.yaml)           | Rows and documents         | 26-33 | 48     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-009) |
| 010 | [စာရေးသူ ကလောင်အမည် ပြောင်းသွားရင်](../src/studio/scripts/ddia-010-join-identity.yaml)       | Normalization              | 33-36 | 55     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-010) |
| 011 | [လမ်းကြောင်း ပြောင်းရင် ကုဒ်ပြန်ရေးရမလား](../src/studio/scripts/ddia-011-access-path.yaml)    | Access paths               | 36-39 | 58     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-011) |
| 012 | [ပုံစံဟောင်းကို ဘယ်အချိန်မှာ ပြင်မလဲ](../src/studio/scripts/ddia-012-read-schema.yaml)             | Schema and locality        | 39-42 | 61     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-012) |
| 013 | [အခြေအနေ ပျက်သွားရင် အရောင်ကျန်မလား](../src/studio/scripts/ddia-013-declarative-query.yaml) | Declarative queries        | 42-46 | 64     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-013) |
| 014 | [တစ်လစာ ဘယ်လိုစုမလဲ](../src/studio/scripts/ddia-014-map-reduce-query.yaml)                   | MapReduce queries          | 46-49 | 68     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-014) |
| 015 | [စာအုပ်ကနေ စာရေးသူဆီ ပြန်လိုက်မယ်](../src/studio/scripts/ddia-015-graph-patterns.yaml)          | Property graphs and Cypher | 49-53 | 71     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-015) |
| 016 | [အဆင့်ဘယ်နှဆင့်ရှိမှန်း မသိရင်](../src/studio/scripts/ddia-016-recursive-query.yaml)               | Recursive SQL              | 53-55 | 75     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-016) |
| 017 | [မိုးဆိုတာ စာသားလား စာအုပ်လား](../src/studio/scripts/ddia-017-triple-store.yaml)             | RDF and SPARQL             | 55-60 | 77     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-017) |
| 018 | [စည်းကမ်းတစ်ခုကနေ အသစ် ဘယ်နှခု သိနိုင်မလဲ](../src/studio/scripts/ddia-018-datalog.yaml)             | Datalog                    | 60-64 | 82     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-018) |

<a id="ch03"></a>

### ၃။ သိမ်းနည်းနဲ့ ပြန်ရှာနည်း

အညွှန်းတစ်ခုကို လက်နဲ့ တည်ဆောက်ပြီး ဖတ်ရတဲ့အလုပ်နဲ့ ပြန်ရေးရတဲ့အလုပ်ကို နှိုင်းပါ။ [အလုပ်ရုံ ၃](ddia-workshops.md#ch03)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                        | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------- | ------------------------------ | ------- | ------ | ---------------------------------------- |
| 019 | [ဈေးဟောင်းမဖျက်ဘဲ ဈေးသစ်ရှာမယ်](../src/studio/scripts/ddia-019-log-index.yaml)              | Append log and hash index      | 68-73   | 90     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-019) |
| 020 | [ဖျက်ပြီးသား ပစ္စည်း ပြန်ပေါ်လာတယ်](../src/studio/scripts/ddia-020-compaction.yaml)          | Compaction and tombstones      | 73-76   | 95     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-020) |
| 021 | [သော့အားလုံး မမှတ်ဘဲ ရှာကြည့်မယ်](../src/studio/scripts/ddia-021-sorted-runs.yaml)              | SSTables                       | 76-78   | 98     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-021) |
| 022 | [ဖိုင်ဆယ်ခုလုံး ဖတ်ရမှာလား](../src/studio/scripts/ddia-022-lsm-read.yaml)                      | LSM trees and Bloom filters    | 78-79   | 100    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-022) |
| 023 | [စာမျက်နှာပြည့်ရင် ဘာဆက်ပြင်မလဲ](../src/studio/scripts/ddia-023-btree.yaml)                   | B-tree pages                   | 79-83   | 101    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-023) |
| 024 | [တစ်ဘိုက်ပြင်ရင် ဘယ်လောက်ရေးရလဲ](../src/studio/scripts/ddia-024-write-cost.yaml)               | Write amplification            | 83-85   | 105    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-024) |
| 025 | [ဆိုင်နာမည်တူရင် အညွှန်းဘယ်လိုထားမလဲ](../src/studio/scripts/ddia-025-secondary-index.yaml)         | Secondary and covering indexes | 85-87   | 107    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-025) |
| 026 | [အနီးနားက ဆိုင်နဲ့ အမည်ဆင်တဲ့ ဆိုင်](../src/studio/scripts/ddia-026-search-index.yaml)             | Spatial and fuzzy search       | 87-88   | 109    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-026) |
| 027 | [မှတ်ဉာဏ်ထဲမှာပဲ ဖတ်ရင် မီးပျက်လို့ရလား](../src/studio/scripts/ddia-027-memory-store.yaml)         | In-memory storage              | 88-90   | 110    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-027) |
| 028 | [နှစ်ချုပ်လုပ်ရင်း ငွေရှင်းကောင်တာ နှေးသွားတယ်](../src/studio/scripts/ddia-028-warehouse.yaml)      | OLTP, OLAP and ETL             | 90-93   | 112    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-028) |
| 029 | [အမှာနှစ်ကြောင်းဆို ဝယ်သူနှစ်ယောက်လား](../src/studio/scripts/ddia-029-star-schema.yaml)          | Stars and snowflakes           | 93-96   | 115    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-029) |
| 030 | [တိုင်သုံးတိုင်ပဲ ဖတ်မယ်](../src/studio/scripts/ddia-030-column-store.yaml)                      | Column stores and bitmaps      | 95-99   | 117    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-030) |
| 031 | [တိုင်တစ်တိုင်တည်း စီလို့ရလား](../src/studio/scripts/ddia-031-column-order.yaml)                  | Column ordering and writes     | 99-101  | 121    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-031) |
| 032 | [ကြိုပေါင်းပြီးရင် ဘာမေးလို့ မရတော့ဘူးလဲ](../src/studio/scripts/ddia-032-materialized-view.yaml) | Materialized views and cubes   | 101-104 | 123    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-032) |

<a id="ch04"></a>

### ၄။ ဒေတာပုံစံ ပြောင်းလဲခြင်း

ဗားရှင်းဟောင်းနဲ့ အသစ် အတူရှိနေချိန် မပျောက်ရမယ့် အကွက်တွေကို စမ်းပါ။ [အလုပ်ရုံ ၄](ddia-workshops.md#ch04)

| စဉ်  | သင်ခန်းစာ                                                                           | အဓိကအချက်               | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------- | --------------------- | ------- | ------ | ---------------------------------------- |
| 033 | [ဖုန်းအဟောင်းက လက်မှတ်အသစ်ကို ဖတ်နိုင်မလား](../src/studio/scripts/ddia-033-two-readers.yaml)   | Compatibility         | 110-114 | 132    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-033) |
| 034 | [လက်မှတ်နံပါတ်နှစ်ခု ဘာလို့တူသွားလဲ](../src/studio/scripts/ddia-034-numeric-ids.yaml)           | Text & binary formats | 114-117 | 136    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-034) |
| 035 | [ဖျက်ပြီးသား နံပါတ်ကို ပြန်သုံးမလား](../src/studio/scripts/ddia-035-wire-tags.yaml)        | Thrift & Protobuf     | 117-121 | 139    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-035) |
| 036 | [အစီအစဉ်ပြောင်းလည်း ခုံမှန်မလား](../src/studio/scripts/ddia-036-avro-resolution.yaml)     | Avro resolution       | 122-125 | 144    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-036) |
| 037 | [ရေးခဲ့တဲ့ ပုံစံကို ဘယ်မှာ ရှာမလဲ](../src/studio/scripts/ddia-037-schema-registry.yaml)        | Schema registry       | 125-128 | 147    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-037) |
| 038 | [ခုံပြောင်းတာနဲ့ အိတ် ဘာလို့ပျောက်လဲ](../src/studio/scripts/ddia-038-unknown-fields.yaml)     | Read, modify, write   | 128-131 | 150    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-038) |
| 039 | [ခုံရှာခွင့်ပေးဖို့ ဇယားဖွင့်ပေးရမလား](../src/studio/scripts/ddia-039-service-contracts.yaml) | REST & SOAP           | 131-133 | 153    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-039) |
| 040 | [အဖြေမရလို့ ထပ်မှာရင် နှစ်စောင်ဖြစ်မလား](../src/studio/scripts/ddia-040-rpc-timeout.yaml)   | RPC retries           | 134-136 | 156    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-040) |
| 041 | [အကြောင်းကြားစက် နားနေရင်ရော](../src/studio/scripts/ddia-041-broker-actors.yaml)     | Brokers & actors      | 136-140 | 158    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-041) |

## အပိုင်း ၂ · စက်များကြား ဒေတာဖြန့်ဝေပုံ

<a id="ch05"></a>

### ၅။ မိတ္တူများကို ညှိခြင်း

ရေးပြီး အဖြေရချိန်၊ စက်ပျက်ချိန်နဲ့ တစ်ဖက်က ဖတ်ချိန်ကို အစဉ်လိုက်ဆွဲပါ။ [အလုပ်ရုံ ၅](ddia-workshops.md#ch05)

| စဉ်  | သင်ခန်းစာ                                                                                | အဓိကအချက်                        | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | -------------------------------------------------------------------------------------- | ------------------------------ | ------- | ------ | ---------------------------------------- |
| 042 | [နှစ်ဂိတ်ခွဲရင် ကားစာရင်း နှစ်ဆရမလား](../src/studio/scripts/ddia-042-scale-out.yaml)             | Shared-nothing systems         | 145-151 | 167    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-042) |
| 043 | [ဘယ်သူ့အဖြေကို စောင့်ပြီးမှ ရောင်းမလဲ](../src/studio/scripts/ddia-043-replica-acks.yaml)          | Replication acknowledgments    | 152-155 | 174    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-043) |
| 044 | [ရောင်းရင်း ကူးရင် ဘယ်က ဆက်မလဲ](../src/studio/scripts/ddia-044-snapshot-failover.yaml)        | Snapshot & failover            | 155-158 | 177    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-044) |
| 045 | [အမိန့်ကို ကူးမလား၊ ရလဒ်ကို ကူးမလား](../src/studio/scripts/ddia-045-replication-logs.yaml)       | Replication logs               | 158-161 | 180    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-045) |
| 046 | [ခုပဲဝယ်တဲ့ လက်မှတ် ဘယ်ပျောက်သွားလဲ](../src/studio/scripts/ddia-046-read-your-writes.yaml)         | Read your writes               | 161-164 | 183    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-046) |
| 047 | [မေးခွန်း မရောက်ခင် အဖြေရောက်လာတယ်](../src/studio/scripts/ddia-047-prefix-reads.yaml)        | Monotonic & prefix reads       | 164-167 | 186    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-047) |
| 048 | [လိုင်းပြတ်ချိန် နှစ်ဂိတ်လုံး ရောင်းမလား](../src/studio/scripts/ddia-048-multi-leader.yaml)         | Multi-leader replication       | 168-172 | 190    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-048) |
| 049 | [နှစ်ဖက်ပေါင်းရင် ဖျက်ထားတာ ပြန်ပေါ်မလား](../src/studio/scripts/ddia-049-merge-conflicts.yaml) | Convergent conflict resolution | 172-175 | 194    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-049) |
| 050 | [မဖွင့်ရသေးတဲ့ ခရီးကို ပြင်ခိုင်းတယ်](../src/studio/scripts/ddia-050-topologies.yaml)               | Replication topology           | 175-177 | 197    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-050) |
| 051 | [သုံးလုံးထဲက နှစ်လုံးစီ ရွေးရင် ဆုံမလား](../src/studio/scripts/ddia-051-read-quorum.yaml)            | Quorum & read repair           | 177-181 | 199    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-051) |
| 052 | [တခြားစက်မှာ ခဏအပ်ထားရင် ဆုံဦးမလား](../src/studio/scripts/ddia-052-hinted-handoff.yaml)      | Sloppy quorum                  | 181-184 | 203    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-052) |
| 053 | [ဘယ်အပြင်အဆင်ကို ဘယ်သူ မြင်ပြီးပြီလဲ](../src/studio/scripts/ddia-053-version-vectors.yaml)        | Version vectors                | 184-193 | 206    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-053) |

<a id="ch06"></a>

### ၆။ အပိုင်းခွဲခြင်း

စာရင်းကို စက်တွေကြား ခွဲပြီး ခရီးစဉ်တစ်ခုတည်း ဝန်ပိလာရင် ပြန်ညှိပါ။ [အလုပ်ရုံ ၆](ddia-workshops.md#ch06)

| စဉ်  | သင်ခန်းစာ                                                                             | အဓိကအချက်               | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ----------------------------------------------------------------------------------- | --------------------- | ------- | ------ | ---------------------------------------- |
| 054 | [မှတ်တမ်းတစ်ခုက ဘယ်အပိုင်းပိုင်လဲ](../src/studio/scripts/ddia-054-shard-owners.yaml)             | Partitions & replicas | 198-201 | 220    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-054) |
| 055 | [ဒီနေ့စာရင်းက တစ်စက်တည်းမှာ စုပြီ](../src/studio/scripts/ddia-055-key-ranges.yaml)           | Key ranges            | 202-203 | 224    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-055) |
| 056 | [ခရီးသည်တစ်ယောက်ရဲ့ မှတ်တမ်းတွေ စုချင်တယ်](../src/studio/scripts/ddia-056-hash-and-sort.yaml)    | Hash & sort keys      | 203-205 | 225    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-056) |
| 057 | [လူတိုင်း ခရီးတစ်ခုတည်းကို ဝိုင်းကြည့်ရင်ရော](../src/studio/scripts/ddia-057-hot-keys.yaml)         | Hot keys & salting    | 205-206 | 227    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-057) |
| 058 | [ခရီးအမှတ်မသိဘဲ မြို့နာမည်နဲ့ ရှာမယ်](../src/studio/scripts/ddia-058-local-global-index.yaml)    | Secondary indexes     | 206-209 | 228    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-058) |
| 059 | [စက်တစ်လုံးတိုးတာနဲ့ အားလုံးရွှေ့ရမလား](../src/studio/scripts/ddia-059-fixed-partitions.yaml)    | Fixed partitions      | 209-211 | 231    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-059) |
| 060 | [ဘယ်အချိန် ခွဲပြီး ဘယ်အချိန် ပြန်ပေါင်းမလဲ](../src/studio/scripts/ddia-060-dynamic-splits.yaml) | Dynamic partitioning  | 212-214 | 234    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-060) |
| 061 | [အပိုင်းရွှေ့ပြီးရင် ဘယ်စက်ကို ခေါ်ရမလဲ](../src/studio/scripts/ddia-061-route-refresh.yaml)       | Request routing       | 214-216 | 236    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-061) |
| 062 | [ဂိတ်တွေက ပျမ်းမျှကို ပေါင်းရင် မှန်မလား](../src/studio/scripts/ddia-062-parallel-query.yaml)  | Parallel queries      | 216-218 | 238    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-062) |

<a id="ch07"></a>

### ၇။ အတူတကွ အတည်ပြုခြင်း

ပြိုင်တူ ရောင်းချမှုနှစ်ခုကြား ဘယ်အဆင့်မှာ စည်းကမ်းပျက်လဲ ရှာပြီး တားပါ။ [အလုပ်ရုံ ၇](ddia-workshops.md#ch07)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                         | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------- | ------------------------------- | ------- | ------ | ---------------------------------------- |
| 063 | [ပစ္စည်းပဲ လျော့သွားရင်](../src/studio/scripts/ddia-063-transaction-boundary.yaml)          | ACID                            | 220-226 | 242    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-063) |
| 064 | [သိမ်းပြီးပြီဆိုတဲ့ စကား](../src/studio/scripts/ddia-064-durable-ack.yaml)                    | Durability                      | 226-227 | 248    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-064) |
| 065 | [အဖြေမရတော့ ထပ်ပို့မလား](../src/studio/scripts/ddia-065-ambiguous-commit.yaml)             | Retry and deduplication         | 228-232 | 250    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-065) |
| 066 | [မသေချာသေးတဲ့ ဈေးကို မြင်မလား](../src/studio/scripts/ddia-066-committed-only.yaml)         | Read committed                  | 233-237 | 255    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-066) |
| 067 | [ဆန်အိတ် ဆယ်အိတ် ပိုနေတာလား](../src/studio/scripts/ddia-067-snapshot-visibility.yaml)         | Snapshot isolation and MVCC     | 237-242 | 259    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-067) |
| 068 | [နှစ်ယောက် ပေါင်းပေမဲ့ တစ်ခုပဲတိုး](../src/studio/scripts/ddia-068-lost-update.yaml)             | Lost update                     | 242-246 | 264    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-068) |
| 069 | [နှစ်ယောက်လုံး အနားယူရင်](../src/studio/scripts/ddia-069-write-skew.yaml)                    | Write skew                      | 246-250 | 268    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-069) |
| 070 | [မရှိသေးတဲ့အတန်းကို သော့ခတ်လို့ရလား](../src/studio/scripts/ddia-070-phantom-insert.yaml)          | Phantom and predicate           | 249-251 | 271    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-070) |
| 071 | [တစ်ယောက်ပြီးမှ တစ်ယောက် ဝန်ဆောင်ပေးမယ်](../src/studio/scripts/ddia-071-serial-execution.yaml) | Serial execution                | 251-256 | 273    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-071) |
| 072 | [အချင်းချင်း သော့စောင့်နေကြတာလား](../src/studio/scripts/ddia-072-locking-ranges.yaml)      | Two-phase locking               | 257-261 | 279    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-072) |
| 073 | [ဖတ်တုန်းက မှန်ခဲ့တာ ခုရော](../src/studio/scripts/ddia-073-snapshot-conflicts.yaml)           | Serializable snapshot isolation | 261-267 | 283    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-073) |

<a id="ch08"></a>

### ၈။ စက်အများကြား ချို့ယွင်းမှုများ

အချိန်လွန်တာ၊ နာရီလွဲတာနဲ့ စက်ခဏရပ်တာတွေကြောင့် ဘာကို မသိနိုင်တော့သလဲ ပြပါ။ [အလုပ်ရုံ ၈](ddia-workshops.md#ch08)

| စဉ်  | သင်ခန်းစာ                                                                         | အဓိကအချက်                       | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------- | ----------------------------- | ------- | ------ | ---------------------------------------- |
| 074 | [တစ်စက်ပျက်ရင် အားလုံးရပ်မလား](../src/studio/scripts/ddia-074-partial-failure.yaml)    | Partial failure               | 272-277 | 294    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-074) |
| 075 | [အမှာစာ လမ်းမှာ ပျောက်သွားတာလား](../src/studio/scripts/ddia-075-missing-reply.yaml)  | Network uncertainty           | 277-281 | 299    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-075) |
| 076 | [စောင့်ချိန် ဘယ်လောက် ပေးမလဲ](../src/studio/scripts/ddia-076-timeout-budget.yaml)      | Timeout and queueing          | 281-284 | 303    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-076) |
| 077 | [လမ်းကြောင်း သီးသန့်ဖယ်ပေးရင်](../src/studio/scripts/ddia-077-network-capacity.yaml)   | Circuits and packet switching | 283-287 | 305    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-077) |
| 078 | [စောင့်တာ အနုတ်ဖြစ်သွားတယ်](../src/studio/scripts/ddia-078-clock-purpose.yaml)         | Monotonic clock               | 287-291 | 309    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-078) |
| 079 | [အတည်ပြုပြီးမှ မူကြမ်း ပြန်ဖြစ်သွားတယ်](../src/studio/scripts/ddia-079-clock-winner.yaml) | Last write wins               | 291-293 | 313    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-079) |
| 080 | [နာရီအမှားကို ခြုံပြီး ကြည့်မယ်](../src/studio/scripts/ddia-080-uncertainty-window.yaml)  | TrueTime and commit wait      | 293-295 | 315    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-080) |
| 081 | [ခွင့်ပြုချက်စစ်ပြီးမှ ခဏရပ်သွားတယ်](../src/studio/scripts/ddia-081-process-pause.yaml)    | Process pause and lease       | 295-299 | 317    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-081) |
| 082 | [ကိုယ်အသက်ရှင်တာ ကိုယ်ပဲသိတယ်](../src/studio/scripts/ddia-082-majority-membership.yaml)     | Majority quorum               | 300-302 | 322    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-082) |
| 083 | [ပိုင်ရှင်ဟောင်းရဲ့ နောက်ကျစာ](../src/studio/scripts/ddia-083-fencing-order.yaml)        | Fencing tokens                | 302-304 | 324    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-083) |
| 084 | [တစ်စက်က အဖြေနှစ်မျိုး ပေးရင်](../src/studio/scripts/ddia-084-arbitrary-faults.yaml)   | Byzantine faults              | 304-306 | 326    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-084) |
| 085 | [စက်ပြန်တက်ရင် ဘာမှတ်မိမလဲ](../src/studio/scripts/ddia-085-system-model.yaml)           | System models                 | 306-308 | 328    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-085) |
| 086 | [မှားမပေးဘူးလား၊ ပေးမှာလား](../src/studio/scripts/ddia-086-safe-and-live.yaml)     | Safety and liveness           | 308-312 | 330    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-086) |

<a id="ch09"></a>

### ၉။ တူညီမှုနဲ့ သဘောတူညီမှု

ဖတ်ရေးအစဉ်၊ မဲအရေအတွက်နဲ့ ဆုံးဖြတ်ချက်ကို ပြန်ယူနိုင်မယ့် နည်းလမ်း ရှင်းပါ။ [အလုပ်ရုံ ၉](ddia-workshops.md#ch09)

| စဉ်  | သင်ခန်းစာ                                                                               | အဓိကအချက်                     | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------- | --------------------------- | ------- | ------ | ---------------------------------------- |
| 087 | [တင်ပြီးတဲ့စာ ကိုယ်တိုင် မတွေ့တော့ဘူး](../src/studio/scripts/ddia-087-replica-contract.yaml)        | Eventual consistency        | 320-324 | 342    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-087) |
| 088 | [အသစ်မြင်ပြီးမှ အဟောင်း ပြန်မြင်တယ်](../src/studio/scripts/ddia-088-linearization-point.yaml) | Linearizability             | 324-329 | 346    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-088) |
| 089 | [ခုံတစ်ခုံကို တစ်ယောက်ပဲ ရစေမယ်](../src/studio/scripts/ddia-089-conditional-claim.yaml)          | Compare and set             | 330-332 | 352    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-089) |
| 090 | [မဲပြည့်ပေမဲ့ နောက်ပြန်ဆုတ်တယ်](../src/studio/scripts/ddia-090-quorum-in-flight.yaml)           | Quorum reads                | 332-335 | 354    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-090) |
| 091 | [နှစ်မြို့ကြား လမ်းပြတ်ရင်](../src/studio/scripts/ddia-091-partition-choice.yaml)             | CAP and latency             | 335-338 | 357    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-091) |
| 092 | [မေးခွန်းမရှိဘဲ အဖြေပေါ်လာတယ်](../src/studio/scripts/ddia-092-causal-history.yaml)           | Causal order                | 339-343 | 361    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-092) |
| 093 | [အကြောင်းရင်းထက် နံပါတ်ကြီးစေမယ်](../src/studio/scripts/ddia-093-lamport-clock.yaml)         | Lamport timestamps          | 343-347 | 365    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-093) |
| 094 | [ရှေ့မှာ ထပ်ဝင်လို့ မရတော့တဲ့ အစဉ်](../src/studio/scripts/ddia-094-broadcast-log.yaml)            | Total order broadcast       | 347-349 | 369    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-094) |
| 095 | [မှတ်တမ်း မီအောင်စောင့်ဖတ်မယ်](../src/studio/scripts/ddia-095-read-barrier.yaml)               | Log position and reads      | 350-352 | 372    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-095) |
| 096 | [တိတ်နေသူကို ဘယ်လောက်စောင့်မလဲ](../src/studio/scripts/ddia-096-consensus-limits.yaml)           | Consensus and FLP           | 352-354 | 374    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-096) |
| 097 | [လက်မှတ်နဲ့ ငွေစာရင်း အတူအတည်ပြုမယ်](../src/studio/scripts/ddia-097-two-phase-commit.yaml)       | Two-phase commit            | 354-358 | 376    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-097) |
| 098 | [ညှိနှိုင်းသူ ပျက်သွားရင်](../src/studio/scripts/ddia-098-uncertain-outcome.yaml)               | In-doubt transaction        | 358-359 | 380    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-098) |
| 099 | [တစ်ကြိမ်ပဲ ထိရောက်တယ်ဆိုတဲ့ ဘောင်](../src/studio/scripts/ddia-099-xa-scope.yaml)                 | XA transactions             | 360-364 | 382    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-099) |
| 100 | [အားလုံးမှားတူရင် သဘောတူပြီလား](../src/studio/scripts/ddia-100-agreement-properties.yaml)    | Uniform consensus           | 364-367 | 386    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-100) |
| 101 | [ခေါင်းဆောင်ဟောင်းရဲ့ မဲ ဘယ်မှာတားမလဲ](../src/studio/scripts/ddia-101-election-term.yaml)      | Epoch and quorum            | 367-369 | 389    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-101) |
| 102 | [ကားဂိတ်စာရင်းကို ဘယ်စက် တာဝန်ယူမလဲ](../src/studio/scripts/ddia-102-coordination-service.yaml)  | Membership and coordination | 370-375 | 392    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-102) |

## အပိုင်း ၃ · မူရင်းဒေတာကနေ အသစ်ထုတ်ယူခြင်း

<a id="ch10"></a>

### ၁၀။ အစုလိုက် တွက်ချက်ခြင်း

ဖိုင်များကနေ အရောင်းချုပ် ပြန်ဆောက်ပြီး ထပ်နေတဲ့ မှတ်တမ်းတွေကို စစ်ပါ။ [အလုပ်ရုံ ၁၀](ddia-workshops.md#ch10)

| စဉ်  | သင်ခန်းစာ                                                                       | အဓိကအချက်                  | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ----------------------------------------------------------------------------- | ------------------------ | ------- | ------ | ---------------------------------------- |
| 103 | [အရောင်းစာရင်း ပျောက်သွားရင်](../src/studio/scripts/ddia-103-derived-data.yaml)    | Derived data             | 385-390 | 407    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-103) |
| 104 | [လူကြည့်များတဲ့ စာမျက်နှာ](../src/studio/scripts/ddia-104-unix-pipes.yaml)           | Unix pipelines           | 391-397 | 413    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-104) |
| 105 | [စက်နှစ်လုံးက ရောင်းအားကို ပေါင်းမယ်](../src/studio/scripts/ddia-105-map-shuffle.yaml)  | MapReduce                | 397-403 | 419    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-105) |
| 106 | [အော်ဒါထဲမှာ မြို့နာမည် မပါရင်](../src/studio/scripts/ddia-106-reduce-join.yaml)      | Sort-merge join          | 403-406 | 425    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-106) |
| 107 | [ဆိုင်တစ်ဆိုင်တည်းက အလုပ်ကို ပိတ်ထားတယ်](../src/studio/scripts/ddia-107-skew.yaml)           | Grouping and skew        | 406-408 | 428    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-107) |
| 108 | [ဖိုင်တွေ ပြန်မရွှေ့ဘဲ တွဲလို့ရလား](../src/studio/scripts/ddia-108-map-join.yaml)           | Map-side joins           | 408-410 | 430    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-108) |
| 109 | [ရှာဖွေမှု ရလဒ်တစ်ဝက်ပဲ ရောက်သေးတယ်](../src/studio/scripts/ddia-109-batch-output.yaml)  | Publishing batch outputs | 411-414 | 433    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-109) |
| 110 | [စက်ရပ်ရင် ဘယ်လောက် ပြန်လုပ်ရမလဲ](../src/studio/scripts/ddia-110-hadoop-mpp.yaml)      | Hadoop and MPP           | 414-418 | 436    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-110) |
| 111 | [ကြားရလဒ်တိုင်း သိမ်းသင့်လား](../src/studio/scripts/ddia-111-dataflow.yaml)           | Dataflow engines         | 419-423 | 441    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-111) |
| 112 | [တစ်လှည့်မှာ ဘယ်နှရွာ ရောက်မလဲ](../src/studio/scripts/ddia-112-pregel.yaml)             | Pregel and BSP           | 424-426 | 446    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-112) |
| 113 | [တွဲပြီးမှ စစ်မလား၊ စစ်ပြီးမှ တွဲမလား](../src/studio/scripts/ddia-113-query-plans.yaml) | Declarative dataflow     | 426-431 | 448    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-113) |

<a id="ch11"></a>

### ၁၁။ ဖြစ်ရပ်စီးကြောင်းများ

အချိန်နောက်ကျတဲ့ ဖြစ်ရပ်တစ်ခုကို မှန်ကန်တဲ့နေ့ထဲ ထည့်ပြီး ပျက်တဲ့နေရာကနေ ပြန်စပါ။ [အလုပ်ရုံ ၁၁](ddia-workshops.md#ch11)

| စဉ်  | သင်ခန်းစာ                                                                            | အဓိကအချက်                       | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ---------------------------------------------------------------------------------- | ----------------------------- | ------- | ------ | ---------------------------------------- |
| 114 | [စက္ကန့်တိုင်း တန်းစီသူ တိုးနေတယ်](../src/studio/scripts/ddia-114-backpressure.yaml)           | Backpressure                  | 438-443 | 460    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-114) |
| 115 | [စာတစ်စောင် နှစ်ခါ ရောက်လာတယ်](../src/studio/scripts/ddia-115-redelivery.yaml)           | Acknowledgment and redelivery | 443-446 | 465    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-115) |
| 116 | [ဖတ်လက်စ နေရာကနေ ပြန်စမယ်](../src/studio/scripts/ddia-116-log-offsets.yaml)            | Partitioned logs              | 446-451 | 468    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-116) |
| 117 | [ရေးတိုင်း အောင်မြင်ပေမယ့် အမည်ကွဲနေတယ်](../src/studio/scripts/ddia-117-dual-writes.yaml)     | Dual writes                   | 451-454 | 473    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-117) |
| 118 | [အညွှန်းအသစ်ကို ဘယ်က စဆောက်မလဲ](../src/studio/scripts/ddia-118-cdc.yaml)                    | Change data capture           | 454-457 | 476    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-118) |
| 119 | [နေရာယူပေးပါလို့ တောင်းရင် ရပြီလား](../src/studio/scripts/ddia-119-event-sourcing.yaml)   | Event sourcing                | 457-459 | 479    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-119) |
| 120 | [တစ်ခါရေးပြီး အမြင်နှစ်မျိုး ထုတ်မယ်](../src/studio/scripts/ddia-120-cqrs.yaml)              | CQRS and immutability         | 459-464 | 481    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-120) |
| 121 | [အချက်ပြမီး ဘယ်အချိန် လင်းမလဲ](../src/studio/scripts/ddia-121-stream-queries.yaml)        | Complex event processing      | 464-468 | 486    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-121) |
| 122 | [မနေ့က ရောင်းတာ ဒီနေ့မှ ရောက်တယ်](../src/studio/scripts/ddia-122-event-time.yaml)         | Event time and lateness       | 468-471 | 490    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-122) |
| 123 | [တစ်စက္ကန့်ပဲ ခြားတာ နှစ်အုပ်စု ကွဲသွားတယ်](../src/studio/scripts/ddia-123-windows.yaml)         | Time windows                  | 472     | 494    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-123) |
| 124 | [ရှာတဲ့စာ မရောက်ခင် နှိပ်တဲ့စာ ရောက်နေတယ်](../src/studio/scripts/ddia-124-window-join.yaml)    | Stream-stream join            | 472-474 | 494    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-124) |
| 125 | [ပြန်တွက်တိုင်း လက်မှတ်ဈေး ပြောင်းနေတယ်](../src/studio/scripts/ddia-125-temporal-join.yaml)   | Temporal joins                | 473-476 | 495    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-125) |
| 126 | [ပြန်မောင်းပေမယ့် တစ်ခါပဲ သက်ရောက်မယ်](../src/studio/scripts/ddia-126-stream-recovery.yaml) | Exactly-once effects          | 476-481 | 498    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-126) |

<a id="ch12"></a>

### ၁၂။ ဒေတာစနစ်တွေရဲ့ အနာဂတ်

စနစ်တစ်ခုလုံးရဲ့ မှန်ကန်မှုကို ပြန်စစ်ပြီး လူတစ်ယောက်ချင်းစီအပေါ် အကျိုးဆက်ကို သုံးသပ်ပါ။ [အလုပ်ရုံ ၁၂](ddia-workshops.md#ch12)

| စဉ်  | သင်ခန်းစာ                                                                                 | အဓိကအချက်                   | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------------- | ------------------------- | ------- | ------ | ---------------------------------------- |
| 127 | [ရှာဖွေရေးစက် ပိတ်ရင် အရောင်းပါ ရပ်ရမလား](../src/studio/scripts/ddia-127-integration.yaml)      | Data integration          | 488-492 | 510    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-127) |
| 128 | [ဖယ်ပြီးသားလူဆီ စာ မပို့မိစေဖို့](../src/studio/scripts/ddia-128-causal-dependencies.yaml)         | Causal dependencies       | 493-494 | 515    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-128) |
| 129 | [မနေ့ကစာနဲ့ ဒီနေ့စာ ဘယ်မှာ ဆုံမလဲ](../src/studio/scripts/ddia-129-lambda-replay.yaml)             | Lambda architecture       | 494-498 | 516    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-129) |
| 130 | [တစ်နေရာက မေးလို့ရတာနဲ့ အားလုံး ပြင်ပြီးပြီလား](../src/studio/scripts/ddia-130-unbundling.yaml)    | Federation and unbundling | 499-504 | 521    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-130) |
| 131 | [ခရီးကြာချိန် ပြောင်းရင် ရောက်ချိန် ဘယ်သူပြင်မလဲ](../src/studio/scripts/ddia-131-derivation.yaml)   | Database inside out       | 504-509 | 526    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-131) |
| 132 | [ထွက်ချိန်ကို ကြိုတွက်ထားတာ တန်သလား](../src/studio/scripts/ddia-132-read-write-path.yaml)          | Read and write paths      | 509-513 | 531    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-132) |
| 133 | [ခရီးစဉ်နှစ်ခုကို စောင့်ကြည့်သူ ဘယ်နှယောက်လဲ](../src/studio/scripts/ddia-133-read-events.yaml)          | Reads as events           | 513-515 | 535    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-133) |
| 134 | [ငွေချေပြီးမှ လိုင်းပြတ်တယ်](../src/studio/scripts/ddia-134-operation-ids.yaml)                 | End-to-end request IDs    | 515-520 | 537    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-134) |
| 135 | [ခုံတစ်ခုံအတွက် ဘယ်သူ ဆုံးဖြတ်မလဲ](../src/studio/scripts/ddia-135-constraint-routing.yaml)           | Uniqueness and routing    | 521-524 | 543    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-135) |
| 136 | [စောင့်ရင် ရမလား၊ ပြန်ပြင်မှ ရမလား](../src/studio/scripts/ddia-136-timeliness-integrity.yaml) | Timeliness and integrity  | 524-528 | 546    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-136) |
| 137 | [ပေါင်းလဒ် တူပေမယ့် စာရင်းမှားနေတယ်](../src/studio/scripts/ddia-137-auditing.yaml)              | End-to-end auditing       | 528-533 | 550    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-137) |
| 138 | [ငြင်းခံရသူတွေ ဘယ်သူမှ ပြန်မလာဘူး](../src/studio/scripts/ddia-138-feedback-bias.yaml)            | Bias and feedback loops   | 533-536 | 555    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-138) |
| 139 | [ခရီးသတိပေးဖို့ ပေးထားတဲ့ ဖုန်းနံပါတ်](../src/studio/scripts/ddia-139-consent.yaml)                | Privacy and consent       | 536-540 | 558    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-139) |
| 140 | [ခရီးစဉ်ပြီးရင် ဘာတွေ ဆက်သိမ်းမလဲ](../src/studio/scripts/ddia-140-data-responsibility.yaml)      | Data stewardship          | 540-544 | 562    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-140) |

အခန်းအားလုံးပြီးရင် [နောက်ဆုံးစီမံကိန်း](ddia-workshops.md#project) ကို စတင်ပါ။ ပုံစံရွေးထားတဲ့ အကြောင်းရင်းနဲ့ ဘယ်အခြေအနေမှာ ကိုယ့်အဖြေ ပြောင်းမလဲဆိုတာ ရှင်းပြနိုင်ရမယ်။
