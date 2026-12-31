# Designing Data-Intensive Applications · ဒေတာစနစ် တည်ဆောက်ပုံ

![Designing Data-Intensive Applications](ddia-thumbnails/course.png)

[ပထမသင်ခန်းစာ](ddia-review.html#lesson-001) · [အခန်းနဲ့ စာမျက်နှာ ရှာရန်](#contents) · [မူရင်းစာအုပ်နဲ့ သင်ကြားနည်း](ddia-teaching.md)

## ဒီစာအုပ်ကို ဘာကြောင့် ဖတ်သင့်သလဲ

Twitter မှာ tweet တစ်စောင် တင်လိုက်တာနဲ့ follower တစ်ယောက်စီရဲ့ home timeline ထဲ ကြိုထည့်ပေးရင် ဖတ်တဲ့အခါ ပိုမြန်မယ်။ ဒါပေမဲ့ follower သန်းနဲ့ချီရှိတဲ့သူ တစ်ယောက်က စာတင်လိုက်ရင်ရော ဒီနည်းကိုပဲ သုံးသင့်ဦးမလား။ [သင်ခန်းစာ ၀၀၄](ddia-review.html#lesson-004) မှာ မူရင်းစာအုပ်ရဲ့ ပုံနှစ်ပုံကို ယှဉ်ပြီး **တစ်ဖက်မှာ သက်သာသွားတဲ့ အလုပ်က ဘယ်ဘက်ကို ရောက်သွားသလဲ** တွက်ကြည့်ကြမယ်။

[Martin Kleppmann ရဲ့ Designing Data-Intensive Applications](https://dataintensive.net/) နိဒါန်းမှာ ဒီစာအုပ်ကို ဖတ်ရတဲ့ ရည်ရွယ်ချက်ကို ရှင်းထားပါတယ်။ သုံးတဲ့ tool တွေ ပြောင်းသွားလည်း ဘာကို ဘယ်အချိန်မှာ သိမ်းမလဲ၊ ဘယ်ကနေ ပြန်ဖတ်မလဲ၊ တစ်နေရာမှာ နှေးသွားရင် ဘယ်သူတွေ စောင့်ရမလဲဆိုတဲ့ မေးခွန်းတွေ ကျန်နေတယ်။ စနစ်တစ်ခုရဲ့ အတွင်းမှာ ဘာတွေ ဖြစ်နေလဲ နားလည်လာရင် နည်းလမ်းတစ်ခုစီရဲ့ အားသာချက်နဲ့ ကုန်ကျစရိတ်ကို ယှဉ်ပြီး ရွေးနိုင်မယ်။ ကိုယ်သုံးနေတဲ့စနစ်က ထင်သလို အလုပ်မလုပ်တဲ့အခါ ဘယ်နေရာကို အရင်စစ်သင့်သလဲဆိုတာကိုလည်း အကြောင်းပြပြီး ပြောနိုင်မယ်။

## ဘာတွေ သိထားရမလဲ

Web application ဒါမှမဟုတ် ကွန်ရက်ပေါ်က ဝန်ဆောင်မှုတစ်ခု တည်ဆောက်ဖူးပြီး relational database နဲ့ SQL အခြေခံ ရှိရင် လိုက်ဖတ်လို့ရပါတယ်။ TCP နဲ့ HTTP အကြောင်း သိထားရင် ပိုလွယ်မယ်။ စာအုပ်ထဲက တွက်နည်းနဲ့ လုပ်ပုံကို စမ်းပြဖို့ ရွေးထားတဲ့ သင်ခန်းစာတချို့မှာ Python သုံးထားပါတယ်။

O’Reilly ရဲ့ **၂၀၁၇ ပထမအကြိမ်ထုတ်** ကို အပိုင်း ၃ ပိုင်း၊ အခန်း ၁၂ ခန်း၊ သင်ခန်းစာ ၁၄၀ ခွဲထားပါတယ်။ နိဒါန်းအပါအဝင် မူရင်းစာမျက်နှာ ၄၉၆ မျက်နှာပေါ်မှာ ရပ်ဖတ်ရမယ့်နေရာ ၆၁၈ ခု ရှိပါတယ်။ အသံချည်း ခန့်မှန်းခြေ ၆ နာရီ ကြာပါတယ်။ မူရင်းစာမျက်နှာတွေ ဖတ်ချိန်၊ ပုံလိုက်ဆွဲချိန်နဲ့ ကုဒ် စမ်းချိန်ကို သီးသန့် ထည့်တွက်ပါ။

## မူရင်းစာအုပ်နဲ့ စတင်ရန်

**[သင်ခန်းစာ ၀၀၁](ddia-review.html#lesson-001)** မှာ [နိဒါန်း](ddia-teaching.md#preface) ရဲ့ ပုံနှိပ်စာမျက်နှာ xiii–xvi၊ PDF ၁၅–၁၈ ကို အရင်ဖတ်မယ်။ အဲဒီကနေ အပိုင်းတစ် အဖွင့်နဲ့ ပထမအခန်းရဲ့ ပုံနှိပ်စာမျက်နှာ ၁–၅၊ PDF ၂၃–၂၇ ကို ဆက်ဖတ်မယ်။

**Studio မှာ သင်ဖို့** · [ပထမသင်ခန်းစာကို Studio မှာ ဖွင့်ပြီး](https://nexteditor.dev/studio?plan=ddia-001-system-boundary) DDIA စာအုပ်ကို ဖတ်ခွင့်ရှိတဲ့ အကောင့်နဲ့ ဝင်ပါ။ သင်ခန်းစာ ၁၄၀ လုံးမှာ Studio က အဲဒီအကောင့်အတွက် သီးသန့်သိမ်းထားတဲ့ [မူရင်း PDF](ddia-teaching.md#original-pdf) ကို အလိုအလျောက် ယူသုံးလို့ ကိုယ့်စက်ပေါ်က ဖိုင်ကို ရွေးစရာ မလိုပါဘူး။

- **Render** ထဲက **Read with lesson →** ကို နှိပ်ရင် သင်ခန်းစာအတွက် ရွေးထားတဲ့ မူရင်းစာမျက်နှာတွေနဲ့ မြန်မာလို လမ်းညွှန်ချက်တွေ ပေါ်လာမယ်။ အသံမရွေးဘဲ **← Previous** နဲ့ **Next →** ကို သုံးပြီး တစ်နေရာချင်း ရှေ့နောက် ပြန်ဖတ်နိုင်တယ်။ တစ်မျက်နှာတည်းမှာ ပုံနှစ်ပုံ ပါရင် တစ်ပုံစီကို ရပ်ပြီး သီးခြား ရှင်းထားနိုင်တယ်။
- အသံနဲ့ မှတ်တမ်းတင်ဖို့ **Close** နဲ့ ပြန်ထွက်ပြီး **Render** မှာ မြန်မာအသံ ရွေးပါ။ သင်ခန်းစာတစ်ခုတည်း မှတ်တမ်းတင်ဖို့ **Start render** ကို နှိပ်ပါ။
- သင်တန်းတစ်ခုလုံးအတွက် **Workflow** မှာ `ddia` အုပ်စုကို ရွေးပါ။ မှတ်တမ်းပဲ ယူချင်ရင် **Publish the draft** ကို အရင်ဖြုတ်ပြီး **Create a draft** ကိုပါ ဖြုတ်ပါ။ ပြီးမှ **Start workflow** ကို နှိပ်ပါ။ သင်ခန်းစာတစ်ခုစီရဲ့ မှတ်တမ်းနဲ့ မူကြမ်းထဲမှာ အဲဒီသင်ခန်းစာအတွက် ရွေးထားတဲ့ မူရင်းစာမျက်နှာတွေပဲ ပါမယ်။

**ကိုယ်တိုင် ပြန်လေ့လာဖို့** · [ddia-review.html](ddia-review.html) ကို သိမ်းထားရင် အင်တာနက်မရှိလည်း browser နဲ့ ဖွင့်နိုင်ပါတယ်။ ကိုယ့်စက်မှာ သိမ်းထားတဲ့ `Designing-data-intensive-applications.pdf` ကို ရွေးပြီး စာမျက်နှာနဲ့ မြန်မာလို ရှင်းပြချက်ကို ဘေးချင်းယှဉ် ဖတ်ပါ။ မူရင်းဥပမာနဲ့ ပတ်သက်တဲ့ မေးခွန်းကို ကိုယ့်စကားနဲ့ အရင်ဖြေပြီးမှ အဖြေဖွင့်တိုက်ပါ။ လေ့လာပြီးတဲ့ အခန်းတွေအထိ မေးခွန်းတွေ ရောပြီးလည်း ပြန်ဖြေလို့ရပါတယ်။

## သင်ခန်းစာတစ်ခုကို လိုက်ဖတ်ပုံ

၁။ အဖွင့် slide မှာ အချက်တွေ တစ်ဆင့်ချင်း ပေါ်လာတဲ့အခါ မေးခွန်းကို အရင် စဉ်းစားပါ။ ဥပမာ ၀၀၁ မှာ database တစ်ခုတည်းနဲ့ ဘာလို့ မပြီးသလဲ။

၂။ မူရင်းစာအုပ်ထဲမှာ မြန်မာလို ဖတ်ပြတဲ့ ခေါင်းစဉ်၊ ပုံနံပါတ်နဲ့ မြားတွေကို လိုက်ရှာပါ။ ပုံနှိပ်စာမျက်နှာ ၅၊ PDF ၂၇ က **Figure 1-1** ရဲ့ အလယ်မှာ Primary database ရှိပါတယ်။ ပြောင်းသွားတဲ့ data ကနေ cache ဆီ သွားတဲ့လမ်းနဲ့ search index ဆီ သွားတဲ့လမ်းကို တစ်လမ်းစီ လိုက်ကြည့်ပါ။

၃။ သင်ပုန်းပေါ်က သုံးကြောင်းကို ပုံနဲ့ ပြန်တိုက်ပါ။ အပေါ်ဆုံးက API တစ်ခုကိုပဲ ခေါ်တဲ့သူအတွက် အောက်က အပိုင်းတွေ အချိန်မီ လိုက်ပြောင်းဖို့ ဘယ်သူ တာဝန်ယူသလဲ။ Python ပါတဲ့ သင်ခန်းစာဆိုရင် စာအုပ်ထဲက ဘယ်ကိန်းနဲ့ ဘယ်အဆင့်ကို စမ်းပြထားသလဲ ကြည့်ပြီး **Run** မနှိပ်ခင် အဖြေကို ခန့်မှန်းပါ။

၄။ အဆုံးက မေးခွန်းကို မူရင်းပုံ ဒါမှမဟုတ် ဥပမာထဲက အချက်တစ်ခုနဲ့ အကြောင်းပြပြီး ဖြေပါ။ အဖြေ ပြန်တိုက်တဲ့အခါ ကိုယ်မမြင်လိုက်တဲ့ အဆင့်ရှိရင် မူရင်းစာမျက်နှာကို ပြန်လှန်ကြည့်ပါ။

<a id="contents"></a>

## အခန်းနဲ့ မူရင်းစာမျက်နှာ ရှာရန်

အောက်က **စာအုပ်** က ပုံနှိပ်စာမျက်နှာ အပိုင်းအခြားပါ။ **PDF အစ** က မူရင်းဖိုင်မှာ စဖွင့်ရမယ့် နံပါတ်ပါ။ ပုံနှိပ်စာမျက်နှာ ၁ က စပြီး ၂၂ ပေါင်းရင် PDF နံပါတ် ရတယ်။ အခန်းအဖွင့် [မြေပုံတွေ](ddia-teaching.md#maps) ပါ ထည့်ထားပြီး အလွတ်ဖြစ်တဲ့ စာမျက်နှာ ၁၄၉ နဲ့ ၃၈၄ ကို ကျော်ထားပါတယ်။ [မူရင်းကိုးကားစာရင်းနဲ့ အညွှန်းကို သုံးနည်း](ddia-teaching.md#references) ကိုလည်း တွဲကြည့်နိုင်ပါတယ်။

သင်ခန်းစာအမည်ကို နှိပ်ရင် Studio အတွက် ရေးထားတဲ့ YAML ဖိုင်ကို မြင်ရမယ်။ လေ့လာဖို့ **ကိုယ်တိုင်ဖြေပါ** ကို နှိပ်ပါ။ Studio မှာတော့ နံပါတ်တူ [အဖုံးပုံ](ddia-thumbnails/) ကို ရှာပါ။

| အခန်း                                | သင်ခန်းစာ |
| ----------------------------------- | ------- |
| [၁။ ယုံကြည်စိတ်ချရပြီး ပြင်ရလွယ်တဲ့စနစ်](#ch01) | 001–008 |
| [၂။ ဒေတာပုံစံနဲ့ မေးခွန်း](#ch02)          | 009–018 |
| [၃။ သိမ်းနည်းနဲ့ ပြန်ရှာနည်း](#ch03)        | 019–032 |
| [၄။ ဒေတာပုံစံ ပြောင်းလဲခြင်း](#ch04)      | 033–041 |
| [၅။ မိတ္တူများကို ညှိခြင်း](#ch05)          | 042–053 |
| [၆။ အပိုင်းခွဲခြင်း](#ch06)               | 054–062 |
| [၇။ အတူတကွ အတည်ပြုခြင်း](#ch07)          | 063–073 |
| [၈။ စက်အများကြား ချို့ယွင်းမှုများ](#ch08)  | 074–086 |
| [၉။ တူညီမှုနဲ့ သဘောတူညီမှု](#ch09)            | 087–102 |
| [၁၀။ အစုလိုက် တွက်ချက်ခြင်း](#ch10)         | 103–113 |
| [၁၁။ ဖြစ်ရပ်စီးကြောင်းများ](#ch11)      | 114–126 |
| [၁၂။ ဒေတာစနစ်တွေရဲ့ အနာဂတ်](#ch12)       | 127–140 |

## အပိုင်း ၁ · ဒေတာစနစ် အခြေခံ

<a id="ch01"></a>

### ၁။ ယုံကြည်စိတ်ချရပြီး ပြင်ရလွယ်တဲ့စနစ်

[သင်ခန်းစာ ၀၀၄](ddia-review.html#lesson-004) · ပုံနှိပ်စာမျက်နှာ ၁၂ မှာ Figure 1-2 နဲ့ Figure 1-3 မှာ Twitter ရဲ့ home timeline ကို ဖတ်တဲ့အချိန်မှ စုတာနဲ့ tweet တင်ကတည်းက ကြိုဖြန့်တာ ယှဉ်ပါ။ Follower အရေအတွက်က ဘယ်ဘက်ကို ပိုထိသလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                             | အဓိကအချက်              | စာအုပ်           | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------------------------- | -------------------- | -------------- | ------ | ---------------------------------------- |
| 001 | [Database တစ်ခုတည်းနဲ့ ဘာလို့ မပြီးတာလဲ](../src/studio/scripts/ddia-001-system-boundary.yaml)                 | Data systems         | xiii–xvi + 1–5 | 15     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-001) |
| 002 | [စက်တစ်လုံးပျက်တိုင်း service ပါ ရပ်မလား](../src/studio/scripts/ddia-002-fault-or-failure.yaml)              | Fault tolerance      | 6-8            | 28     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-002) |
| 003 | [တူတဲ့ software bug ကို စက်ပိုတပ်ပြီး ခံနိုင်မလား](../src/studio/scripts/ddia-003-safe-change.yaml)               | Systematic errors    | 8-10           | 30     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-003) |
| 004 | [Tweet တစ်စောင်အတွက် ဘယ်နှခါ ရေးရသလဲ](../src/studio/scripts/ddia-004-fan-out.yaml)                         | Fan-out              | 10-13          | 32     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-004) |
| 005 | [ပျမ်းမျှမြန်နေတာက သုံးသူတိုင်းအတွက် မြန်တာလား](../src/studio/scripts/ddia-005-percentiles.yaml)                | Response percentiles | 13-15          | 35     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-005) |
| 006 | [Backend တစ်ခုသာ နှေးရင် မျက်နှာပြင်တစ်ခုလုံး နှေးမလား](../src/studio/scripts/ddia-006-tail-amplification.yaml) | Tail amplification   | 15-17          | 37     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-006) |
| 007 | [ဝန်တိုးလာရင် ဘယ်နေရာမှာ စက်တိုးမလဲ](../src/studio/scripts/ddia-007-capacity.yaml)                            | Scaling up and out   | 17-18          | 39     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-007) |
| 008 | [တည်ဆောက်ပြီးတဲ့စနစ်ကို နောက်မှ ပြင်ရလွယ်မလား](../src/studio/scripts/ddia-008-maintainability.yaml)              | Maintainability      | 18-23          | 40     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-008) |

<a id="ch02"></a>

### ၂။ ဒေတာပုံစံနဲ့ မေးခွန်း

[သင်ခန်းစာ ၀၀၉](ddia-review.html#lesson-009) · ပုံနှိပ်စာမျက်နှာ ၃၁ မှာ LinkedIn profile တစ်ခုတည်းကို Figure 2-1 မှာ ဇယားတွေနဲ့၊ Example 2-1 မှာ JSON နဲ့ ပြထားတယ်။ Bill Gates ရဲ့ အလုပ်မှတ်တမ်းတွေကို တစ်စုတည်း ဖတ်ချင်ရင် ဘယ်လို ယူရမလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                    | အဓိကအချက်                    | စာအုပ်  | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------------ | -------------------------- | ----- | ------ | ---------------------------------------- |
| 009 | [Profile တစ်ခုကို ဇယားနဲ့ document ဘယ်လို သိမ်းလဲ](../src/studio/scripts/ddia-009-document-shape.yaml) | Rows and documents         | 26-33 | 48     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-009) |
| 010 | [နာမည်တူတိုင်း record တစ်ခုတည်းလား](../src/studio/scripts/ddia-010-join-identity.yaml)             | Normalization              | 33-36 | 55     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-010) |
| 011 | [ရှာရမယ့် လမ်းကြောင်းကို ဘယ်သူ ရွေးသလဲ](../src/studio/scripts/ddia-011-access-path.yaml)              | Access paths               | 36-39 | 58     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-011) |
| 012 | [ပုံစံဟောင်းကို ဖတ်တဲ့အချိန်မှ ပြောင်းမလား](../src/studio/scripts/ddia-012-read-schema.yaml)            | Schema and locality        | 39-42 | 61     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-012) |
| 013 | [Query က အဖြေပဲ သတ်မှတ်ရင် ဘာကွာလဲ](../src/studio/scripts/ddia-013-declarative-query.yaml)        | Declarative queries        | 42-46 | 64     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-013) |
| 014 | [ငါးမန်းရေကို ဘာနဲ့ အုပ်စုဖွဲ့မလဲ](../src/studio/scripts/ddia-014-map-reduce-query.yaml)               | MapReduce queries          | 46-49 | 68     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-014) |
| 015 | [Lucy ရဲ့ မွေးရပ်နဲ့ နေရာကို graph နဲ့ ရှာမယ်](../src/studio/scripts/ddia-015-graph-patterns.yaml)     | Property graphs and Cypher | 49-53 | 71     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-015) |
| 016 | [WITHIN ကို အဆင့်ဘယ်နှဆင့် လိုက်ရမလဲ](../src/studio/scripts/ddia-016-recursive-query.yaml)             | Recursive SQL              | 53-55 | 75     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-016) |
| 017 | [RDF မှာ စာသားနဲ့ vertex ကို ဘယ်လိုခွဲလဲ](../src/studio/scripts/ddia-017-triple-store.yaml)           | RDF and SPARQL             | 55-60 | 77     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-017) |
| 018 | [မပေးထားတဲ့ နေရာဆက်စပ်မှုကို Datalog ဘယ်လို သိလဲ](../src/studio/scripts/ddia-018-datalog.yaml)          | Datalog                    | 60-64 | 82     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-018) |

<a id="ch03"></a>

### ၃။ သိမ်းနည်းနဲ့ ပြန်ရှာနည်း

[သင်ခန်းစာ ၀၂၃](ddia-review.html#lesson-023) · ပုံနှိပ်စာမျက်နှာ ၈၀ မှာ Figure 3-6 ရဲ့ B-tree ထဲမှာ key ၂၅၁ ကို ရှာပါ။ ပထမအဆင့်မှာ ၂၀၀ နဲ့ ၃၀၀ ကြားက မြားကို ရွေးလိုက်လို့ ဘယ်စာမျက်နှာတွေကို မဖတ်ဘဲ ကျော်နိုင်သလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                        | အဓိကအချက်                        | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ---------------------------------------------------------------------------------------------- | ------------------------------ | ------- | ------ | ---------------------------------------- |
| 019 | [Log ထဲက လက်ရှိတန်ဖိုးကို ဘယ်လိုရှာမလဲ](../src/studio/scripts/ddia-019-log-index.yaml)                       | Append log and hash index      | 68-73   | 90     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-019) |
| 020 | [Log ကို ရှင်းတဲ့အခါ ဘာကို ချန်ထားမလဲ](../src/studio/scripts/ddia-020-compaction.yaml)                   | Compaction and tombstones      | 73-76   | 95     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-020) |
| 021 | [SSTable က အစဉ်စီထားလို့ ဘာသက်သာလဲ](../src/studio/scripts/ddia-021-sorted-runs.yaml)                  | SSTables                       | 76-78   | 98     | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-021) |
| 022 | [မရှိတဲ့ key ကို ဖိုင်တိုင်းထိ သွားရှာရမလား](../src/studio/scripts/ddia-022-lsm-read.yaml)                    | LSM trees and Bloom filters    | 78-79   | 100    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-022) |
| 023 | [B-tree က ၂၅၁ ဆီ ဘယ်လမ်းက ရောက်လဲ](../src/studio/scripts/ddia-023-btree.yaml)                       | B-tree pages                   | 79-83   | 101    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-023) |
| 024 | [ရေးတဲ့ data ထက် storage က ဘာကြောင့် ပိုရေးရလဲ](../src/studio/scripts/ddia-024-write-cost.yaml)        | Write amplification            | 83-85   | 105    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-024) |
| 025 | [Secondary index ထဲမှာ ဘာကို သိမ်းသင့်လဲ](../src/studio/scripts/ddia-025-secondary-index.yaml)          | Secondary and covering indexes | 85-87   | 107    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-025) |
| 026 | [မြေပုံနဲ့ စာသားရှာတာ ဘာကြောင့် index မတူလဲ](../src/studio/scripts/ddia-026-search-index.yaml)          | Spatial and fuzzy search       | 87-88   | 109    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-026) |
| 027 | [RAM ထဲ သိမ်းထားလည်း data ကို ပြန်ရမလား](../src/studio/scripts/ddia-027-memory-store.yaml)            | In-memory storage              | 88-90   | 110    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-027) |
| 028 | [အရောင်းသွင်းတာနဲ့ နှစ်ချုပ်တွက်တာ အတူလုပ်သင့်လား](../src/studio/scripts/ddia-028-warehouse.yaml)              | OLTP, OLAP and ETL             | 90-93   | 112    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-028) |
| 029 | [Star schema မှာ fact တစ်ကြောင်းက ဘာကို ကိုယ်စားပြုလဲ](../src/studio/scripts/ddia-029-star-schema.yaml)  | Stars and snowflakes           | 93-96   | 115    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-029) |
| 030 | [Column အနည်းငယ်ဖတ်ပြီး အရောင်းကို တွက်လို့ရမလား](../src/studio/scripts/ddia-030-column-store.yaml)        | Column stores and bitmaps      | 95-99   | 117    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-030) |
| 031 | [Column store မှာ ဘာအလိုက် စီထားမလဲ](../src/studio/scripts/ddia-031-column-order.yaml)               | Column ordering and writes     | 99-101  | 121    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-031) |
| 032 | [Data cube သိမ်းထားရင် ဘယ်အဖြေတွေ ပြန်မရတော့လဲ](../src/studio/scripts/ddia-032-materialized-view.yaml) | Materialized views and cubes   | 101-104 | 123    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-032) |

<a id="ch04"></a>

### ၄။ ဒေတာပုံစံ ပြောင်းလဲခြင်း

[သင်ခန်းစာ ၀၃၈](ddia-review.html#lesson-038) · ပုံနှိပ်စာမျက်နှာ ၁၃၀ မှာ Figure 4-7 မှာ Martin ကြိုက်တဲ့ ကိန်းကို ပြင်တာနဲ့ photoURL ပါ ပျောက်သွားတယ်။ မူအသစ် ရေးထားတာကို application အဟောင်းက ပြန်ဖတ်ပြီး သိမ်းတဲ့အဆင့်တွေ လိုက်ကြည့်ပါ။

| စဉ်  | သင်ခန်းစာ                                                                                            | အဓိကအချက်               | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | -------------------------------------------------------------------------------------------------- | --------------------- | ------- | ------ | ---------------------------------------- |
| 033 | [အသစ်နဲ့ အဟောင်း အပြန်အလှန် ဖတ်နိုင်ဖို့ ဘာလိုသလဲ။](../src/studio/scripts/ddia-033-two-readers.yaml)                | Compatibility         | 110-114 | 132    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-033) |
| 034 | [Twitter က ID တစ်ခုကို ဘာလို့ နှစ်ခါ ပို့ခဲ့တာလဲ။](../src/studio/scripts/ddia-034-numeric-ids.yaml)               | Text & binary formats | 114-117 | 136    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-034) |
| 035 | [Martin ရဲ့ record က ဘာလို့ ပိုတိုသွားတာလဲ။](../src/studio/scripts/ddia-035-wire-tags.yaml)                   | Thrift & Protobuf     | 117-121 | 139    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-035) |
| 036 | [Avro မှာ tag မပါဘဲ အကွက်တွေကို ဘယ်လို ခွဲဖတ်သလဲ။](../src/studio/scripts/ddia-036-avro-resolution.yaml)          | Avro resolution       | 122-125 | 144    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-036) |
| 037 | [Avro ကို ဖတ်ဖို့ ရေးခဲ့တဲ့ schema ဘယ်ကရမလဲ။](../src/studio/scripts/ddia-037-schema-registry.yaml)             | Schema registry       | 125-128 | 147    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-037) |
| 038 | [ကြိုက်တဲ့ကိန်းကို ပြင်လိုက်တာနဲ့ ဓာတ်ပုံလိပ်စာ ဘာလို့ ပျောက်သွားတာလဲ။](../src/studio/scripts/ddia-038-unknown-fields.yaml)  | Read, modify, write   | 128-131 | 150    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-038) |
| 039 | [Browser နဲ့ app က service တစ်ခုကို ဘယ်လို ခေါ်သုံးသလဲ။](../src/studio/scripts/ddia-039-service-contracts.yaml) | REST & SOAP           | 131-133 | 153    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-039) |
| 040 | [RPC မှာ timeout ဖြစ်ရင် ဟိုဘက်က အလုပ်ပြီးပြီလား။](../src/studio/scripts/ddia-040-rpc-timeout.yaml)          | RPC retries           | 134-136 | 156    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-040) |
| 041 | [Message ပို့သူက လက်ခံမယ့်သူကို ဘာလို့ စောင့်စရာ မလိုတာလဲ။](../src/studio/scripts/ddia-041-broker-actors.yaml)        | Brokers & actors      | 136-140 | 158    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-041) |

## အပိုင်း ၂ · စက်များကြား ဒေတာဖြန့်ဝေပုံ

<a id="ch05"></a>

### ၅။ မိတ္တူများကို ညှိခြင်း

[သင်ခန်းစာ ၀၄၇](ddia-review.html#lesson-047) · ပုံနှိပ်စာမျက်နှာ ၁၆၆ မှာ Figure 5-5 မှာ Mr. Poons မေးတဲ့ မေးခွန်းထက် Mrs. Cake ရဲ့ အဖြေကို ဘေးကလူက ဘာလို့ အရင်တွေ့တာလဲ။ မိတ္တူနှစ်ဖက်ဆီ စာရောက်ပုံကို ယှဉ်ပါ။

| စဉ်  | သင်ခန်းစာ                                                                                          | အဓိကအချက်                        | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------ | ------- | ------ | ---------------------------------------- |
| 042 | [စာရွက် ဆယ့်နှစ်ရွက်မှာ record ဘယ်နှခု ပါသလဲ။](../src/studio/scripts/ddia-042-scale-out.yaml)                 | Shared-nothing systems         | 145-151 | 167    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-042) |
| 043 | [ဓာတ်ပုံပြောင်းပြီးပြီလို့ ဘယ်အချိန်မှာ ပြန်ဖြေပေးသလဲ။](../src/studio/scripts/ddia-043-replica-acks.yaml)       | Replication acknowledgments    | 152-155 | 174    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-043) |
| 044 | [စက်အသစ်ကို လက်ရှိစာရင်း ဘယ်နေရာက စကူးမလဲ။](../src/studio/scripts/ddia-044-snapshot-failover.yaml)          | Snapshot & failover            | 155-158 | 177    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-044) |
| 045 | [SQL တစ်ကြောင်းတည်းကို ထပ်လုပ်ရင် အဖြေတူမလား။](../src/studio/scripts/ddia-045-replication-logs.yaml)       | Replication logs               | 158-161 | 180    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-045) |
| 046 | [ကိုယ်ရေးလိုက်တဲ့ မှတ်ချက်ကို ဘာလို့ ကိုယ်ပြန်မတွေ့တာလဲ။](../src/studio/scripts/ddia-046-read-your-writes.yaml)         | Read your writes               | 161-164 | 183    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-046) |
| 047 | [မေးခွန်း မကြားရသေးဘဲ အဖြေ အရင်ကြားရတာ ဘာကြောင့်လဲ။](../src/studio/scripts/ddia-047-prefix-reads.yaml)  | Monotonic & prefix reads       | 164-167 | 186    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-047) |
| 048 | [ခေါင်းစဉ်တစ်ခုတည်းကို နှစ်ယောက်လုံး ပြင်နိုင်သွားတာ ဘာကြောင့်လဲ။](../src/studio/scripts/ddia-048-multi-leader.yaml) | Multi-leader replication       | 168-172 | 190    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-048) |
| 049 | [မိတ္တူတွေ အဖြေတူလာရင် ပြင်ချက်အားလုံး ကျန်သလား။](../src/studio/scripts/ddia-049-merge-conflicts.yaml)      | Convergent conflict resolution | 172-175 | 194    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-049) |
| 050 | [အတန်း မထည့်ရသေးခင် ပြင်ခိုင်းတဲ့စာ ဘယ်လို ရောက်လာသလဲ။](../src/studio/scripts/ddia-050-topologies.yaml)         | Replication topology           | 175-177 | 197    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-050) |
| 051 | [ငါးစက်ထဲက သုံးစက်စီ ရွေးရင် ဘယ်နေရာမှာ ဆုံမလဲ။](../src/studio/scripts/ddia-051-read-quorum.yaml)             | Quorum & read repair           | 177-181 | 199    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-051) |
| 052 | [Quorum ပြည့်ပေမဲ့ အဟောင်းပဲ ရနိုင်သေးလား။](../src/studio/scripts/ddia-052-hinted-handoff.yaml)           | Sloppy quorum                  | 181-184 | 203    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-052) |
| 053 | [ခြင်းထဲ ဂျုံမှုန့် ထပ်ထည့်တဲ့အခါ ကြက်ဥ ဘာလို့ မပျောက်တာလဲ။](../src/studio/scripts/ddia-053-version-vectors.yaml)   | Version vectors                | 184-193 | 206    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-053) |

<a id="ch06"></a>

### ၆။ အပိုင်းခွဲခြင်း

[သင်ခန်းစာ ၀၅၈](ddia-review.html#lesson-058) · ပုံနှိပ်စာမျက်နှာ ၂၀၇–၂၀၈ မှာ Figure 6-4 နဲ့ Figure 6-5 မှာ အနီရောင်ကားတွေ ရှာကြည့်ပါ။ Document အလိုက် အညွှန်းခွဲတာနဲ့ ရှာတဲ့စကားလုံးအလိုက် ခွဲတာ ဘယ်နည်းမှာ အပိုင်းတိုင်းကို လိုက်မေးရသလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                             | အဓိကအချက်               | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------------------------- | --------------------- | ------- | ------ | ---------------------------------------- |
| 054 | [စက်တစ်လုံးတည်းက leader ရော follower ပါ ဖြစ်နိုင်လား။](../src/studio/scripts/ddia-054-shard-owners.yaml)     | Partitions & replicas | 198-201 | 220    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-054) |
| 055 | [အချိန်နဲ့ ခွဲသိမ်းရင် ဒီနေ့ တိုင်းတာချက်တွေ ဘယ်မှာ စုမလဲ။](../src/studio/scripts/ddia-055-key-ranges.yaml)             | Key ranges            | 202-203 | 224    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-055) |
| 056 | [လူတစ်ယောက်ရဲ့ စာတွေကို တစ်ပိုင်းတည်းမှာ ဘယ်လို စုမလဲ။](../src/studio/scripts/ddia-056-hash-and-sort.yaml)             | Hash & sort keys      | 203-205 | 225    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-056) |
| 057 | [နာမည်ကြီးသူရဲ့ စာတစ်ပုဒ်ကို hash လုပ်ရုံနဲ့ ဝန်ပြန့်မလား။](../src/studio/scripts/ddia-057-hot-keys.yaml)              | Hot keys & salting    | 205-206 | 227    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-057) |
| 058 | [အနီရောင်ကား သုံးစီးလုံး ရဖို့ ဘယ်နှပိုင်းကို မေးရမလဲ။](../src/studio/scripts/ddia-058-local-global-index.yaml)       | Secondary indexes     | 206-209 | 228    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-058) |
| 059 | [စက်တစ်လုံးတိုးတိုင်း ဘာလို့ key တွေ ပြန်ရွှေ့နေရတာလဲ။](../src/studio/scripts/ddia-059-fixed-partitions.yaml)         | Fixed partitions      | 209-211 | 231    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-059) |
| 060 | [Database စဖွင့်ချိန်မှာ စက်တစ်လုံးတည်း ဘာလို့ အလုပ်များနေတာလဲ။](../src/studio/scripts/ddia-060-dynamic-splits.yaml) | Dynamic partitioning  | 212-214 | 234    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-060) |
| 061 | [Danube ကို ရှာဖို့ ဘယ်စက်ဆီ ပို့ရမလဲ ဘယ်သူသိသလဲ။](../src/studio/scripts/ddia-061-route-refresh.yaml)                | Request routing       | 214-216 | 236    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-061) |
| 062 | [Data warehouse ကို မေးခွန်းတစ်ခု မေးရင် ဘယ်လို ခွဲတွက်ကြသလဲ။](../src/studio/scripts/ddia-062-parallel-query.yaml) | Parallel queries      | 216-218 | 238    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-062) |

<a id="ch07"></a>

### ၇။ အတူတကွ အတည်ပြုခြင်း

[သင်ခန်းစာ ၀၆၉](ddia-review.html#lesson-069) · ပုံနှိပ်စာမျက်နှာ ၂၄၇ မှာ Figure 7-8 မှာ Alice နဲ့ Bob နှစ်ယောက်လုံး တာဝန်ကျသူ နှစ်ယောက်ရှိတယ်လို့ ရေတွက်မိတယ်။ တစ်ယောက်တစ်ကြောင်းစီပဲ ပြင်တာကို ဘာလို့ နောက်ဆုံးမှာ တာဝန်ကျသူ မကျန်တော့တာလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                    | အဓိကအချက်                         | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------- | ------- | ------ | ---------------------------------------- |
| 063 | [နှစ်ခါတိုးတာ ဘာလို့ တစ်ခါပဲ တိုးသလဲ။](../src/studio/scripts/ddia-063-transaction-boundary.yaml)       | ACID                            | 220-226 | 242    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-063) |
| 064 | [မိတ္တူတွေ ရှိရင် ဒေတာ မပျောက်တော့ဘူးလား။](../src/studio/scripts/ddia-064-durable-ack.yaml)          | Durability                      | 226-227 | 248    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-064) |
| 065 | [စာအသစ် ဝင်နေပြီး အရေအတွက်က သုညတဲ့လား။](../src/studio/scripts/ddia-065-ambiguous-commit.yaml)      | Retry and deduplication         | 228-232 | 250    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-065) |
| 066 | [ကားက Bob ရပြီး ငွေတောင်းလွှာက Alice ဆီလား။](../src/studio/scripts/ddia-066-committed-only.yaml) | Read committed                  | 233-237 | 255    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-066) |
| 067 | [Alice ရဲ့ ဒေါ်လာတစ်ရာ ဘယ်ရောက်သွားလဲ။](../src/studio/scripts/ddia-067-snapshot-visibility.yaml)   | Snapshot isolation and MVCC     | 237-242 | 259    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-067) |
| 068 | [Wiki စာမျက်နှာမှာ ဘယ်သူ့ပြင်ချက် ပျောက်သွားမလဲ။](../src/studio/scripts/ddia-068-lost-update.yaml)    | Lost update                     | 242-246 | 264    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-068) |
| 069 | [Alice နဲ့ Bob နားလိုက်တော့ ဘယ်သူ တာဝန်ကျန်မလဲ။](../src/studio/scripts/ddia-069-write-skew.yaml)      | Write skew                      | 246-250 | 268    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-069) |
| 070 | [အခန်းလွတ်နေတော့ ဘာကို lock ယူမလဲ။](../src/studio/scripts/ddia-070-phantom-insert.yaml)            | Phantom and predicate           | 249-251 | 271    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-070) |
| 071 | [တစ်ကြိမ်မှာ တစ်ခုပဲ လုပ်ပြီး ဘယ်လို မြန်နိုင်မလဲ။](../src/studio/scripts/ddia-071-serial-execution.yaml)    | Serial execution                | 251-256 | 273    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-071) |
| 072 | [Lock က အတန်းသစ် ဝင်လာတာကိုပါ တားနိုင်လား။](../src/studio/scripts/ddia-072-locking-ranges.yaml)    | Two-phase locking               | 257-261 | 279    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-072) |
| 073 | [နှစ်ယောက်လုံး ဖတ်ပြီးမှ မှားနိုင်တာ ဘယ်လိုသိမလဲ။](../src/studio/scripts/ddia-073-snapshot-conflicts.yaml)  | Serializable snapshot isolation | 261-267 | 283    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-073) |

<a id="ch08"></a>

### ၈။ စက်အများကြား ချို့ယွင်းမှုများ

[သင်ခန်းစာ ၀၈၃](ddia-review.html#lesson-083) · ပုံနှိပ်စာမျက်နှာ ၃၀၂–၃၀၃ မှာ Figure 8-4 နဲ့ Figure 8-5 မှာ ခဏရပ်နေတဲ့ Client 1 ပြန်လာရေးတာကို ကြည့်ပါ။ ဒုတိယပုံမှာ Storage က ဘာကြောင့် အမှတ် ၃၃ နဲ့ လာရေးတာကို ငြင်းနိုင်သွားသလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                       | အဓိကအချက်                       | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------- | ------- | ------ | ---------------------------------------- |
| 074 | [တစ်လုံးပျက်ရင် အားလုံး ရပ်လိုက်လို့ ရမလား။](../src/studio/scripts/ddia-074-partial-failure.yaml)           | Partial failure               | 272-277 | 294    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-074) |
| 075 | [အဖြေမရတာနဲ့ ဟိုဘက်စက် ပျက်ပြီလို့ သိနိုင်လား။](../src/studio/scripts/ddia-075-missing-reply.yaml)           | Network uncertainty           | 277-281 | 299    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-075) |
| 076 | [Timeout ကို တိုတိုထားလေ ပိုကောင်းလေလား။](../src/studio/scripts/ddia-076-timeout-budget.yaml)          | Timeout and queueing          | 281-284 | 303    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-076) |
| 077 | [ဖုန်းလိုင်းလို ကြိုခွဲပေးထားရင် ပိုကောင်းမလား။](../src/studio/scripts/ddia-077-network-capacity.yaml)       | Circuits and packet switching | 283-287 | 305    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-077) |
| 078 | [အချိန်ဘယ်လောက် ကြာလဲဆိုတာ ဘယ်နာရီနဲ့ တိုင်းမလဲ။](../src/studio/scripts/ddia-078-clock-purpose.yaml)         | Monotonic clock               | 287-291 | 309    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-078) |
| 079 | [နောက်မှရေးတဲ့ နှစ်ကို ဘာလို့ ပစ်လိုက်တာလဲ။](../src/studio/scripts/ddia-079-clock-winner.yaml)                | Last write wins               | 291-293 | 313    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-079) |
| 080 | [Spanner က commit မလုပ်ခင် ဘာလို့ စောင့်တာလဲ။](../src/studio/scripts/ddia-080-uncertainty-window.yaml) | TrueTime and commit wait      | 293-295 | 315    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-080) |
| 081 | [Lease စစ်ပြီးမှ ရေးတာတောင် ဘာလို့ မစိတ်ချရတာလဲ။](../src/studio/scripts/ddia-081-process-pause.yaml)    | Process pause and lease       | 295-299 | 317    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-081) |
| 082 | [စက်ကောင်းနေရက်နဲ့ ဘာလို့ နောက်ဆုတ်ရမလဲ။](../src/studio/scripts/ddia-082-majority-membership.yaml)        | Majority quorum               | 300-302 | 322    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-082) |
| 083 | [Storage က ဘယ်သူ့ကို ရေးခွင့်မပေးသင့်တော့ဘူးလဲ။](../src/studio/scripts/ddia-083-fencing-order.yaml)        | Fencing tokens                | 302-304 | 324    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-083) |
| 084 | [စာပျောက်တာနဲ့ စာထဲက အချက် မှားနေတာ ဘာကွာလဲ။](../src/studio/scripts/ddia-084-arbitrary-faults.yaml)   | Byzantine faults              | 304-306 | 326    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-084) |
| 085 | [ပျက်ပြီး ပြန်တက်လာတဲ့ စက်က ဘာတွေ မှတ်မိဦးမလဲ။](../src/studio/scripts/ddia-085-system-model.yaml)         | System models                 | 306-308 | 328    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-085) |
| 086 | [Token တစ်ခုမှ မထုတ်ပေးရင် မှန်တယ်လို့ ပြောလို့ရလား။](../src/studio/scripts/ddia-086-safe-and-live.yaml)     | Safety and liveness           | 308-312 | 330    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-086) |

<a id="ch09"></a>

### ၉။ တူညီမှုနဲ့ သဘောတူညီမှု

[သင်ခန်းစာ ၀၈၇](ddia-review.html#lesson-087) · ပုံနှိပ်စာမျက်နှာ ၃၂၄ မှာ Figure 9-1 မှာ Alice က ဘောလုံးပွဲပြီးပြီလို့ ပြောမှ Bob က ရလဒ်ကို ကြည့်တယ်။ သူ့ဘက်မှာ ပွဲမပြီးသေးတာက ဘယ်အာမခံချက်နဲ့ မကိုက်သလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                        | အဓိကအချက်                     | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ---------------------------------------------------------------------------------------------- | --------------------------- | ------- | ------ | ---------------------------------------- |
| 087 | [Alice က ပွဲပြီးပြီတဲ့။ Bob ဘက်မှာရော။](../src/studio/scripts/ddia-087-replica-contract.yaml)          | Eventual consistency        | 320-324 | 342    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-087) |
| 088 | [A က တစ်ကို မြင်ပြီးမှ B က သုည ပြန်မြင်လို့ရလား။](../src/studio/scripts/ddia-088-linearization-point.yaml) | Linearizability             | 324-329 | 346    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-088) |
| 089 | [Username လွတ်သေးလား မေးထားရုံနဲ့ စိတ်ချရလား။](../src/studio/scripts/ddia-089-conditional-claim.yaml)  | Compare and set             | 330-332 | 352    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-089) |
| 090 | [Quorum ပြည့်တာတောင် အဖြေဟောင်း ဘာလို့ ပြန်ရသလဲ။](../src/studio/scripts/ddia-090-quorum-in-flight.yaml) | Quorum reads                | 332-335 | 354    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-090) |
| 091 | [Data center နှစ်ခုကြား လမ်းပြတ်ရင် ဘယ်လိုဖြေမလဲ။](../src/studio/scripts/ddia-091-partition-choice.yaml) | CAP and latency             | 335-338 | 357    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-091) |
| 092 | [Git မှာ ဘယ် commit က အရင်လဲ အမြဲ ပြောလို့ရလား။](../src/studio/scripts/ddia-092-causal-history.yaml)   | Causal order                | 339-343 | 361    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-092) |
| 093 | [Counter က တစ်ကနေ ခြောက်ကို ဘာလို့ ခုန်သွားလဲ။](../src/studio/scripts/ddia-093-lamport-clock.yaml)        | Lamport timestamps          | 343-347 | 365    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-093) |
| 094 | [Username ကို ဘယ်အချိန်မှာ ရပြီလို့ ပြောနိုင်မလဲ။](../src/studio/scripts/ddia-094-broadcast-log.yaml)        | Total order broadcast       | 347-349 | 369    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-094) |
| 095 | [ကိုယ့်စာက log ထဲ ဝင်ရင် နာမည်ရပြီလား။](../src/studio/scripts/ddia-095-read-barrier.yaml)               | Log position and reads      | 350-352 | 372    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-095) |
| 096 | [FLP ရှိလျက်နဲ့ consensus ဘယ်လို ရနိုင်သလဲ။](../src/studio/scripts/ddia-096-consensus-limits.yaml)         | Consensus and FLP           | 352-354 | 374    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-096) |
| 097 | [အဆင်သင့်ပါလို့ ဖြေလိုက်တာနဲ့ commit ဖြစ်ပြီလား။](../src/studio/scripts/ddia-097-two-phase-commit.yaml)     | Two-phase commit            | 354-358 | 376    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-097) |
| 098 | [Database 1 က ဘာလို့ ဆက်စောင့်နေရတာလဲ။](../src/studio/scripts/ddia-098-uncertain-outcome.yaml)        | In-doubt transaction        | 358-359 | 380    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-098) |
| 099 | [Message ပြန်ပို့ရင် email နှစ်ခါ ထွက်နိုင်လား။](../src/studio/scripts/ddia-099-xa-scope.yaml)             | XA transactions             | 360-364 | 382    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-099) |
| 100 | [အားလုံး အဖြေတူရင် consensus ရပြီလား။](../src/studio/scripts/ddia-100-agreement-properties.yaml)    | Uniform consensus           | 364-367 | 386    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-100) |
| 101 | [ခေါင်းဆောင် ရွေးပြီးမှ ဘာလို့ မဲထပ်တောင်းရတာလဲ။](../src/studio/scripts/ddia-101-election-term.yaml)       | Epoch and quorum            | 367-369 | 389    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-101) |
| 102 | [စက်ထောင်ချီ သုံးရင် အားလုံး မဲပေးရမလား။](../src/studio/scripts/ddia-102-coordination-service.yaml)     | Membership and coordination | 370-375 | 392    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-102) |

## အပိုင်း ၃ · မူရင်းဒေတာကနေ အသစ်ထုတ်ယူခြင်း

<a id="ch10"></a>

### ၁၀။ အစုလိုက် တွက်ချက်ခြင်း

[သင်ခန်းစာ ၁၀၅](ddia-review.html#lesson-105) · ပုံနှိပ်စာမျက်နှာ ၄၀၁ မှာ Figure 10-1 မှာ mapper သုံးခုကနေ reducer သုံးခုဆီ သွားတဲ့ မြားတွေကို လိုက်ကြည့်ပါ။ ဖိုင်မတူပေမဲ့ URL တူနေရင် ဘယ်အဆင့်မှာ တစ်နေရာတည်း ပြန်ဆုံသလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                    | အဓိကအချက်                  | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------------ | ------------------------ | ------- | ------ | ---------------------------------------- |
| 103 | [Cache ထဲက အချက်တွေ ပျောက်သွားရင် ဘယ်က ပြန်ယူမလဲ။](../src/studio/scripts/ddia-103-derived-data.yaml) | Derived data             | 385-390 | 407    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-103) |
| 104 | [Log ထဲက URL တွေကို ဘာလို့ နှစ်ခါ စီရတာလဲ။](../src/studio/scripts/ddia-104-unix-pipes.yaml)           | Unix pipelines           | 391-397 | 413    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-104) |
| 105 | [Mapper သုံးခုက ထုတ်တဲ့ URL တူတွေ ဘယ်မှာ ဆုံသလဲ။](../src/studio/scripts/ddia-105-map-shuffle.yaml)       | MapReduce                | 397-403 | 419    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-105) |
| 106 | [User ID နဲ့ မွေးရက်ကို ဘယ်လို တွဲဖတ်မလဲ။](../src/studio/scripts/ddia-106-reduce-join.yaml)             | Sort-merge join          | 403-406 | 425    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-106) |
| 107 | [နာမည်ကြီးသူတစ်ယောက်ကြောင့် ဘာလို့ အားလုံး နှေးသွားလဲ။](../src/studio/scripts/ddia-107-skew.yaml)         | Grouping and skew        | 406-408 | 428    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-107) |
| 108 | [Mapper သုံးက ဘာလို့ အပိုင်းသုံးပဲ ဖတ်ရတာလဲ။](../src/studio/scripts/ddia-108-map-join.yaml)             | Map-side joins           | 408-410 | 430    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-108) |
| 109 | [သူငယ်ချင်းအဖြစ် အကြံပြုမယ့်စာရင်းကို ဘယ်လိုလဲမလဲ။](../src/studio/scripts/ddia-109-batch-output.yaml)      | Publishing batch outputs | 411-414 | 433    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-109) |
| 110 | [MapReduce က ကြားရလဒ်တွေကို ဘာလို့ သိမ်းတာလဲ။](../src/studio/scripts/ddia-110-hadoop-mpp.yaml)       | Hadoop and MPP           | 414-418 | 436    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-110) |
| 111 | [အဆင့်တစ်ခုလုံး ပြီးတဲ့အထိ စောင့်ဖို့ လိုသလား။](../src/studio/scripts/ddia-111-dataflow.yaml)               | Dataflow engines         | 419-423 | 441    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-111) |
| 112 | [Pregel မှာ ဘေးက vertex ဆီ သတင်း ဘယ်တော့ရောက်လဲ။](../src/studio/scripts/ddia-112-pregel.yaml)     | Pregel and BSP           | 424-426 | 446    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-112) |
| 113 | [Join လုပ်မယ့် နည်းကို ဘယ်သူရွေးပေးမလဲ။](../src/studio/scripts/ddia-113-query-plans.yaml)             | Declarative dataflow     | 426-431 | 448    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-113) |

<a id="ch11"></a>

### ၁၁။ ဖြစ်ရပ်စီးကြောင်းများ

[သင်ခန်းစာ ၁၁၇](ddia-review.html#lesson-117) · ပုံနှိပ်စာမျက်နှာ ၄၅၃–၄၅၄ မှာ Figure 11-4 မှာ X ကို database နဲ့ search index နှစ်နေရာလုံးမှာ ပြင်လို့ရပေမဲ့ နောက်ဆုံးတန်ဖိုး မတူတော့ဘူး။ Figure 11-5 မှာ အစဉ်တူအောင် ဘာပြောင်းလိုက်သလဲ။

| စဉ်  | သင်ခန်းစာ                                                                                     | အဓိကအချက်                       | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------- | ------- | ------ | ---------------------------------------- |
| 114 | [စာတစ်စောင် လွတ်သွားတာ ဘယ်လောက် အရေးကြီးလဲ။](../src/studio/scripts/ddia-114-backpressure.yaml)       | Backpressure                  | 438-443 | 460    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-114) |
| 115 | [ဘာလို့ m4 ကို m3 ထက် အရင် လုပ်မိတာလဲ။](../src/studio/scripts/ddia-115-redelivery.yaml)                | Acknowledgment and redelivery | 443-446 | 465    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-115) |
| 116 | [မနေ့က ဖတ်ပြီးသားကို ဒီနေ့ ဘယ်လို ပြန်ဖတ်မလဲ။](../src/studio/scripts/ddia-116-log-offsets.yaml)          | Partitioned logs              | 446-451 | 468    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-116) |
| 117 | [နှစ်ဖက်လုံး ရေးလို့ရပြီး ဘာလို့ အဖြေကွဲသလဲ။](../src/studio/scripts/ddia-117-dual-writes.yaml)             | Dual writes                   | 451-454 | 473    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-117) |
| 118 | [Search index အသစ်ကို ဘယ်က စတည်ဆောက်မလဲ။](../src/studio/scripts/ddia-118-cdc.yaml)                 | Change data capture           | 454-457 | 476    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-118) |
| 119 | [သင်တန်းက နုတ်ထွက်တာကို ဘယ်လို မှတ်ကြမလဲ။](../src/studio/scripts/ddia-119-event-sourcing.yaml)            | Event sourcing                | 457-459 | 479    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-119) |
| 120 | [ခြင်းထဲမှာ ဘာမှမရှိရင် ဘာမှ မထည့်ခဲ့တာလား။](../src/studio/scripts/ddia-120-cqrs.yaml)                  | CQRS and immutability         | 459-464 | 481    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-120) |
| 121 | [အိမ်အသစ် တင်လာရင် ဘယ်သူ့ကို အသိပေးမလဲ။](../src/studio/scripts/ddia-121-stream-queries.yaml)            | Complex event processing      | 464-468 | 486    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-121) |
| 122 | [Request တွေ တကယ်ပဲ ရုတ်တရက် များလာတာလား။](../src/studio/scripts/ddia-122-event-time.yaml)        | Event time and lateness       | 468-471 | 490    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-122) |
| 123 | [ငါးမိနစ် မခြားဘဲ ဘာလို့ တစ်စုတည်း မပါလဲ။](../src/studio/scripts/ddia-123-windows.yaml)               | Time windows                  | 472     | 494    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-123) |
| 124 | [ဘယ်သူမှ မနှိပ်တဲ့ ရှာဖွေမှုကို ဘာလို့ မှတ်ရလဲ။](../src/studio/scripts/ddia-124-window-join.yaml)               | Stream-stream join            | 472-474 | 494    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-124) |
| 125 | [Tweet အသစ်မရှိဘဲ timeline ပြောင်းနိုင်လား။](../src/studio/scripts/ddia-125-temporal-join.yaml)     | Temporal joins                | 473-476 | 495    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-125) |
| 126 | [ပြန်လုပ်ရင် အရေအတွက် နှစ်ခါ မတိုးအောင် ဘယ်လိုလုပ်မလဲ။](../src/studio/scripts/ddia-126-stream-recovery.yaml) | Exactly-once effects          | 476-481 | 498    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-126) |

<a id="ch12"></a>

### ၁၂။ ဒေတာစနစ်တွေရဲ့ အနာဂတ်

[သင်ခန်းစာ ၁၃၄](ddia-review.html#lesson-134) · ပုံနှိပ်စာမျက်နှာ ၅၁၇–၅၁၈ မှာ Example 12-1 မှာ ဒေါ်လာ ၁၁ လွှဲတာကနေ ၂၂ ဒေါ်လာ ဘယ်လို ဖြစ်သွားနိုင်သလဲ။ Example 12-2 မှာ request ID ကို ဘယ်အဆင့်မှာ စစ်သလဲ ကြည့်ပြီး ထပ်လာတဲ့အလုပ်ကို ဘယ်လိုတားသလဲ ရှင်းပြပါ။

| စဉ်  | သင်ခန်းစာ                                                                                       | အဓိကအချက်                   | စာအုပ်    | PDF အစ | လေ့ကျင့်ရန်                                  |
| --- | --------------------------------------------------------------------------------------------- | ------------------------- | ------- | ------ | ---------------------------------------- |
| 127 | [ရှာဖွေရေးအညွှန်းကို ဘယ်သူ ပြင်ခွင့်ရှိမလဲ။](../src/studio/scripts/ddia-127-integration.yaml)                 | Data integration          | 488-492 | 510    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-127) |
| 128 | [မိတ်ဆွေစာရင်းက ဖယ်ပြီးမှ ဘာလို့ စာရောက်သွားလဲ။](../src/studio/scripts/ddia-128-causal-dependencies.yaml)  | Causal dependencies       | 493-494 | 515    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-128) |
| 129 | [သံလမ်းပြောင်းဖို့ ဘာလို့ တစ်ချောင်း ထပ်ထည့်တာလဲ။](../src/studio/scripts/ddia-129-lambda-replay.yaml)        | Lambda architecture       | 494-498 | 516    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-129) |
| 130 | [အညွှန်း ဆောက်နေတုန်း ထပ်ရေးတာတွေ ဘယ်လိုလုပ်မလဲ။](../src/studio/scripts/ddia-130-unbundling.yaml)           | Federation and unbundling | 499-504 | 521    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-130) |
| 131 | [ဝယ်တိုင်း ငွေလဲနှုန်း ပြန်မေးဖို့ လိုသလား။](../src/studio/scripts/ddia-131-derivation.yaml)                 | Database inside out       | 504-509 | 526    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-131) |
| 132 | [ရှာဖွေတဲ့အဖြေကို ဘယ်အထိ ကြိုတွက်ထားမလဲ။](../src/studio/scripts/ddia-132-read-write-path.yaml)             | Read and write paths      | 509-513 | 531    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-132) |
| 133 | [ဖတ်သွားတဲ့ အဖြေကို ဘာကြောင့် မှတ်ထားချင်တာလဲ။](../src/studio/scripts/ddia-133-read-events.yaml)          | Reads as events           | 513-515 | 535    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-133) |
| 134 | [ဆယ့်တစ်ဒေါ်လာ လွှဲတာ ဘာလို့ နှစ်ဆဖြစ်သွားလဲ။](../src/studio/scripts/ddia-134-operation-ids.yaml)            | End-to-end request IDs    | 515-520 | 537    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-134) |
| 135 | [နာမည်တစ်ခု နှစ်ယောက် လျှောက်ရင် ဘယ်သူ ရမလဲ။](../src/studio/scripts/ddia-135-constraint-routing.yaml)     | Uniqueness and routing    | 521-524 | 543    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-135) |
| 136 | [စာရင်းနောက်ကျတာနဲ့ စာရင်းမှားတာ ဘယ်လိုခွဲမလဲ။](../src/studio/scripts/ddia-136-timeliness-integrity.yaml) | Timeliness and integrity  | 524-528 | 546    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-136) |
| 137 | [မိတ္တူရှိနေမှန်း ဘယ်လို သေချာမလဲ။](../src/studio/scripts/ddia-137-auditing.yaml)                        | End-to-end auditing       | 528-533 | 550    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-137) |
| 138 | [အလုပ်မရတာက အကြွေးမှတ်တမ်းကို ပြန်ထိခိုက်သလား။](../src/studio/scripts/ddia-138-feedback-bias.yaml)         | Bias and feedback loops   | 533-536 | 555    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-138) |
| 139 | [ကိုယ်တိုင် တင်ထားရင် privacy မလိုတော့ဘူးလား။](../src/studio/scripts/ddia-139-consent.yaml)               | Privacy and consent       | 536-540 | 558    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-139) |
| 140 | [ပြန်တွက်လို့ရဖို့ အမြဲသိမ်းထားသင့်သလား။](../src/studio/scripts/ddia-140-data-responsibility.yaml)          | Data stewardship          | 540-544 | 562    | [ကိုယ်တိုင်ဖြေပါ](ddia-review.html#lesson-140) |

စာအုပ်အဆုံးရောက်ရင် အဖွင့်က [Figure 1-1](ddia-review.html#lesson-001) ကို ပြန်လှန်ကြည့်ပါ။ Database၊ cache နဲ့ search index ကြားမှာ အပြောင်းအလဲတွေကို ဘယ်လို လိုက်ညှိမလဲဆိုတာ [Figure 11-5](ddia-review.html#lesson-117) နဲ့ တွဲပြီး ကိုယ့်စကားနဲ့ ရှင်းပြကြည့်ပါ။
