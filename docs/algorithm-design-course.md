# Algorithm Analysis & Design

[![Algorithm Analysis & Design](./algorithm-design-thumbnails/course.png)](./algorithm-design-review.html#01)

**နံပါတ်ပြား ခြောက်ပြားကို အငယ်ကနေ အကြီး စီကြည့်ပါ။**

`1 2 3 4 5 6` နဲ့ `6 5 4 3 2 1`။ ဘယ်က ညာကို တစ်ပြားစီ ကောက်ပြီး အရင်စီထားတဲ့အထဲ ထိုးထည့်မယ်။
လက်ထဲက နံပါတ်နဲ့ စီပြီးသားထဲက နံပါတ် တစ်ခုကို ယှဉ်ကြည့်တိုင်း တစ်ချက်ရေပါ။ နေရာရွှေ့တာကို သီးခြားမှတ်ပါ။ နှစ်ပုံလုံးမှာ ခြောက်ပြားစီပဲ ရှိတယ်။ အလုပ်ရော တူပါ့မလား။

[**ပထမ ပုစ္ဆာကို စမ်းမယ်**](./algorithm-design-review.html#01) · [လက်တွေ့စာအုပ်](./algorithm-design-practice.pdf) · [လက်တစ်ကမ်း မှတ်စု](./algorithm-design-pocket.pdf) · [ပုစ္ဆာရှည် ၄၅ ပုဒ်](./workbooks/README.md) · [နောက်ဆုံး စီမံကိန်း](./workbooks/festival.md)

## ဘယ်က စမလဲ

- ပထမဆုံးဆိုရင် **01** ကို ဖွင့်ပါ။ စာရင်းထဲက တစ်ခုချင်း ဖတ်တတ်၊ loop နဲ့ if ကို လိုက်ကြည့်တတ်ရင် စလို့ရပြီ။ သင်္ချာမှာ တစ်ခုခု ငြိရင် အဲဒီအတန်းရဲ့ ညာဘက်ကို ကြည့်ပါ။ ဥပမာ အရွှေ့တွေ ပေါင်းရင်း ခက်ရင် **00d** မှာ လှေကား ဆွဲကြည့်ပြီး **01** ကို ပြန်လာပါ။
- အရင်က လုပ်ဖူးရင် [01](./algorithm-design-review.html#01)၊ [05](./algorithm-design-review.html#05)၊ [13](./algorithm-design-review.html#13)၊ [16](./algorithm-design-review.html#16)၊ [22](./algorithm-design-review.html#22) နဲ့ [28](./algorithm-design-review.html#28) ကို အကူအညီ မယူဘဲ အရင်စမ်းပါ။ ဘာကြောင့်လဲလို့ မရှင်းပြနိုင်တဲ့အပိုင်းက စပါ။
- စာရွက်နဲ့ လုပ်ချင်ရင် [လက်တွေ့စာအုပ်](./algorithm-design-practice.pdf) ထဲမှာ အဖြေမပါတဲ့ မေးခွန်းတွေ အရင်ရမယ်။ အဖြေနဲ့ တွက်ပုံက စာမျက်နှာ ၂၄ မှာ စပါတယ်။ [မှတ်စု](./algorithm-design-pocket.pdf) ထဲက ဥပမာကို ဖုံးထားပြီး ကိုယ်တိုင် ပြန်တွက်ကြည့်ပါ။
- ကိုယ်တိုင် စာသင်မှာဆိုရင် [ဆရာလမ်းညွှန်](./algorithm-design-teaching.md) နဲ့ [မူရင်းဖတ်စရာစာရင်း](./algorithm-design-reference.md) ကို ကြည့်ပါ။

သင်ခန်းစာဖိုင်အစု ရထားရင် ZIP ကို အရင်ဖြည်ပြီး `index.html` ဖွင့်ပါ။ **အဆင့်ဆင့် လိုက်ကြည့်မယ်** မှာ ← နဲ့ → သုံးပြီး ကိုယ့်နှုန်းနဲ့ ဖတ်လို့ရတယ်။ ပုံကြီး ကြည့်ချင်ရင် ပုံကို နှိပ်ပါ။ **စမ်းမယ်** ကို နှိပ်ရင် အဲဒီအခန်းရဲ့ ကုဒ်ကို ကိုယ်တိုင် စမ်းလို့ရမယ်။ ပုစ္ဆာရှည်မှာလည်း အဖြေကို ဖွင့်ပြီး ကုဒ်ကို ပြင်ရေးလို့ရတယ်။ သိမ်းချင်ရင် ဖိုင်သီးသန့် ကူးထားပါ။

## တစ်ခန်းပြီးတိုင်း ကိုယ်တိုင်လုပ်ရမယ့် အလုပ်

1. **ခန့်မှန်းပါ။** ဆရာညွှန်ပြတဲ့ နေရာမှာ ခဏရပ်ပါ။ နောက်တစ်ဆင့် ဘာဖြစ်မယ်၊ ဘာကြောင့်လဲ နှစ်ကြောင်းရေးပါ။
2. **လိုက်စစ်ပါ။** Preview က အဖြေနဲ့ ကိုယ့်အဖြေ ဘယ်အဆင့်မှာ စလွဲသလဲ။ `algorithm.js` ထဲက အဲဒီဆုံးဖြတ်ချက်ကို ရှာပါ။
3. **တစ်ချက် ပြောင်းပါ။** Next Editor မှာ ခဏရပ်ပြီး `try.js` ထဲက ဆရာညွှန်ထားတဲ့ တန်ဖိုးကို ပြောင်းပါ။ Preview မှာ အစပုံ ပြန်ပေါ်လာရင် အပေါ်က **Try it** ကို ပြန်ဖွင့်ပါ။ ကိုယ်ပြင်ထားတဲ့ တန်ဖိုး မှန်မမှန် ကြည့်ပါ။ **Check prediction** မနှိပ်ခင် အဖြေရေးထားပါ။ အသေးဆုံး ဥပမာတစ်ခုနဲ့ ထပ်ဖျက်ကြည့်ပါ။ `study-notes.md` ထဲက တွက်ပုံကို လိုမှ ဖွင့်ပါ။
4. **ပြန်ရှင်းပါ။** နောက်တစ်ရက်မှာ နံပါတ်လင့်ခ်က မတူတဲ့ပုစ္ဆာကို ပြန်ဖြေပါ။ ဘာမပြောင်းဘူးလဲ၊ ဘာကို ရေတွက်တာလဲ၊ ဘယ်အခါမှာ ဒီနည်း သုံးမရတော့ဘူးလဲ။

အောက်က **နံပါတ်** ကို နှိပ်ရင် လေ့ကျင့်ခန်း၊ **ခေါင်းစဉ်** ကို နှိပ်ရင် Studio မှာ သုံးတဲ့ သင်ခန်းစာရင်းမြစ် ဖွင့်မယ်။ လေ့ကျင့်ခန်း HTML တစ်ဖိုင်တည်း သိမ်းထားရင် အင်တာနက် မရှိလည်း ဖြေလို့ရတယ်။ အခန်း ၂၈ ခန်းကို အစဉ်လိုက် သွားနိုင်တယ်။ သင်္ချာ ၁၄ ခန်းကို လိုတဲ့နေရာမှာ ဝင်ကြည့်နိုင်တယ်။

[လေ့ကျင့်ခန်း](./algorithm-design-review.html) မှာ **ဖြေမယ်** ကို နှိပ်ရင် မေးခွန်းရမယ်။ **စမ်းမယ်** မှာ ဥပမာကို ကိုယ်တိုင် ပြောင်းကြည့်လို့ ရတယ်။ **မှတ်စု** မှာ သိချင်တဲ့ စကားလုံးနဲ့ ရှာပါ။ ဖုန်းမှာ ဘယ်ဘက်အပေါ်က စာရင်းကို ဖွင့်ပါ။

- အခန်းတစ်ခု ပြီးသွားရင် **ရောဖြေမယ့် အခန်း** မှာ ရောက်ထားတဲ့ Module ကို ရွေးပြီး **၅ ပုဒ် ရောဖြေမယ်** နှိပ်ပါ။ သင်ပြီးသမျှနဲ့ ဆိုင်တဲ့ သင်္ချာလည်း ပါမယ်။ မှားခဲ့တာ၊ အကူအညီ ယူခဲ့တာတွေကို အဆုံးမှာ ပြန်စမ်းလို့ရတယ်။
- ဖြေခဲ့တာတွေကို browser က ခွင့်ပြုရင် ကိုယ့်စက်မှာပဲ မှတ်ထားမယ်။ ကိုယ်ပိုင် မှတ်တမ်း ထားချင်ရင် အမှားတစ်ခုစီအတွက် အရင်က ဘာထင်ခဲ့လဲ၊ ဘယ်ဥပမာကြောင့် စိတ်ပြောင်းသွားလဲ ရေးပါ။
- တစ်ပတ်ချင်း လိုက်လုပ်ဖို့ [၁၂ ပတ် အစီအစဉ်](./workbooks/README.md) ကို သုံးပါ။

## သင်ခန်းစာမြေပုံ

### Module 1 · Cost & proof

**အလုပ်ကို ဘယ်လိုရေမလဲ** — နံပါတ်ပြားတွေ စီတယ်။ တစ်ခါက မြန်တယ်။ နောက်တစ်ခါက ကြာတယ်။ တကယ် ဘာတွေ ပြောင်းသွားလဲ။

[ကတ်တစ်ကတ် ရွှေ့မယ်](./algorithm-design-review.html#lab/01) · [မှတ်စု](./algorithm-design-review.html#notes/01)

| စမ်းမယ်                                       | Studio                                                                            | ဘယ်အချက်ကို ရှာမလဲ                            | သင်္ချာ လိုရင်                                                                                                                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**01**](./algorithm-design-review.html#01) | [Insertion sort](../src/studio/scripts/algo-01-algorithms-loop-invariants.yaml)   | စီပြီးသားအပိုင်း မှန်တယ်ဆိုရင် ဘာတွေ မပျောက်ဖို့ လိုလဲ။    | [00a](./algorithm-design-review.html#00a) · [00c](./algorithm-design-review.html#00c) · [00d](./algorithm-design-review.html#00d)                                             |
| [**02**](./algorithm-design-review.html#02) | [Growth & Kadane](../src/studio/scripts/algo-02-asymptotic-analysis.yaml)         | အရှုံးပေါ်တဲ့ တစ်ရက်နဲ့ ဆက်သယ်ရင် ရှုံးမယ့် စုစုပေါင်းကို ခွဲပါ။ | [00e](./algorithm-design-review.html#00e)                                                                                                                                     |
| [**03**](./algorithm-design-review.html#03) | [Divide & conquer](../src/studio/scripts/algo-03-divide-conquer-recurrences.yaml) | ပြန်ပေါင်းတဲ့အလုပ်နဲ့ ထပ်ခွဲတဲ့ အရေအတွက် ခွဲတွက်ပါ။        | [00c](./algorithm-design-review.html#00c) · [00d](./algorithm-design-review.html#00d) · [00l](./algorithm-design-review.html#00l) · [00m](./algorithm-design-review.html#00m) |
| [**04**](./algorithm-design-review.html#04) | [Decision trees](../src/studio/scripts/algo-04-lower-bounds-decision-trees.yaml)  | ဟုတ်၊ မဟုတ် မေးခွန်းတွေနဲ့ ခွဲနိုင်တဲ့ အဖြေ ဘယ်လောက်ရှိလဲ။   | [00a](./algorithm-design-review.html#00a) · [00b](./algorithm-design-review.html#00b) · [00f](./algorithm-design-review.html#00f)                                             |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-01.md)** · အရေအတွက်တူတဲ့ input နှစ်ခုကို ဆွဲပါ။ စီပြီးတဲ့အပိုင်း ဘာကြောင့် စီလျက်သား ကျန်သလဲ၊ ဘာကို ရေတွက်သလဲ၊ အလုပ်အများဆုံး အခြေအနေက ဘာလဲ ပြပါ။

### Module 2 · Order & lookup

**အကုန်စီဖို့ တကယ်လိုသလား** — ပြိုင်ပွဲပြီးရင် အလယ်လူ၊ နောက်တစ်ယောက်နဲ့ နံပါတ်တပ်ထားတဲ့ တစ်ယောက်ကို သီးခြား ရှာချင်တယ်။

[pivot ကို ကိုယ်တိုင် ရွေးမယ်](./algorithm-design-review.html#lab/06) · [မှတ်စု](./algorithm-design-review.html#notes/06)

| စမ်းမယ်                                       | Studio                                                                               | ဘယ်အချက်ကို ရှာမလဲ                              | သင်္ချာ လိုရင်                                                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [**05**](./algorithm-design-review.html#05) | [Random pivots](../src/studio/scripts/algo-05-probability-randomized-quicksort.yaml) | လှည့်တိုင်း ခွဲရမယ့် အုပ်စုအရွယ်ကို အရင်မှန်းပါ။              | [00e](./algorithm-design-review.html#00e) · [00g](./algorithm-design-review.html#00g)                                             |
| [**06**](./algorithm-design-review.html#06) | [Quickselect](../src/studio/scripts/algo-06-linear-selection-medians.yaml)           | ရှာနေတဲ့ အဆင့်ဟာ pivot ရဲ့ ညာဘက်ရောက်ရင် ဘယ်နှခု နုတ်မလဲ။ | [00l](./algorithm-design-review.html#00l) · [00m](./algorithm-design-review.html#00m)                                             |
| [**07**](./algorithm-design-review.html#07) | [Heap](../src/studio/scripts/algo-07-heaps-priority-queues.yaml)                     | ထိပ်က ယူသွားရင် ပျက်သွားတဲ့ လမ်းတစ်ကြောင်းကို ပြင်ပါ။    | [00d](./algorithm-design-review.html#00d) · [00n](./algorithm-design-review.html#00n)                                             |
| [**08**](./algorithm-design-review.html#08) | [Hash tables](../src/studio/scripts/algo-08-hashing-universal-perfect.yaml)          | အကွက်တူသွားတဲ့ နံပါတ်တွေကို ရေပြီး နည်းနှစ်မျိုး နှိုင်းပါ။    | [00f](./algorithm-design-review.html#00f) · [00g](./algorithm-design-review.html#00g) · [00h](./algorithm-design-review.html#00h) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-02.md)** · အလယ်လူအတွက် partition၊ တစ်ယောက်ချင်း ခေါ်ဖို့ heap၊ နံပါတ်နဲ့ရှာဖို့ table။ တစ်ခုစီမှာ မှတ်ထားရတဲ့ အချက်နဲ့ မလုပ်ပေးနိုင်တာ တစ်ခုစီ ပြပါ။

### Module 3 · Data structures

**တစ်ခါ အကုန်အကျခံရင် နောက်ဘာသက်သာလဲ** — စာရင်းကြီးလာရင် ပြည့်တာ၊ စောင်းတာ၊ စာမျက်နှာ ကျော်ဖတ်ရတာ၊ လမ်းဟောင်း ထပ်လျှောက်ရတာ ကြုံမယ်။

[နေရာ တစ်ကွက် တိုးမယ်](./algorithm-design-review.html#lab/09) · [မှတ်စု](./algorithm-design-review.html#notes/09)

| စမ်းမယ်                                       | Studio                                                                      | ဘယ်အချက်ကို ရှာမလဲ                              | သင်္ချာ လိုရင်                                                                             |
| ------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| [**09**](./algorithm-design-review.html#09) | [Amortization](../src/studio/scripts/algo-09-amortized-analysis.yaml)       | နေရာနှစ်ဆတိုးတာ တစ်ကြိမ်ရဲ့ စရိတ်ကို ဘယ်သူတွေ ဝေခံလဲ။       | [00d](./algorithm-design-review.html#00d) · [00l](./algorithm-design-review.html#00l) |
| [**10**](./algorithm-design-review.html#10) | [Red–black tree](../src/studio/scripts/algo-10-balanced-bst-red-black.yaml) | သစ်ပင်ကို လှည့်တာနဲ့ အစဉ် မပျက်ဘူးဆိုတာ အလယ်က ကိုင်းနဲ့ ပြပါ။ | [00e](./algorithm-design-review.html#00e) · [00n](./algorithm-design-review.html#00n) |
| [**11**](./algorithm-design-review.html#11) | [B-tree](../src/studio/scripts/algo-11-btrees-cache-external.yaml)          | တစ်ခါဖတ်ရင် သော့ ဘယ်နှချောင်း တွေ့ရသလဲ။             | —                                                                                     |
| [**12**](./algorithm-design-review.html#12) | [Union–find](../src/studio/scripts/algo-12-union-find-ackermann.yaml)       | တစ်ဖွဲ့တည်းမှန်း စစ်ရင်း လမ်းကိုပါ ချုံ့ပါ။              | [00n](./algorithm-design-review.html#00n)                                             |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-03.md)** · ထည့်သွင်းမှု တစ်ကြိမ်ရဲ့ စရိတ်၊ အကြိမ်များစွာရဲ့ စုစုပေါင်းနဲ့ ဖတ်ရတဲ့ စာမျက်နှာရေကို ခွဲပြပါ။ ဘယ်အတိုင်းအတာကို လျှော့ချလိုက်တာလဲ။

### Module 4 · Greedy choices

**ဒီတစ်ခါ ရွေးလိုက်ရင် ပြန်ပြင်စရာ လိုမလား** — ခန်းမတစ်ခန်းမှာ တတ်နိုင်သမျှ ပွဲများများ လက်ခံချင်တယ်။ ဘယ်ပွဲက စရွေးမလဲ။

[ပွဲအရေအတွက်နဲ့ ဝင်ငွေ နှိုင်းမယ်](./algorithm-design-review.html#lab/13) · [မှတ်စု](./algorithm-design-review.html#notes/13)

| စမ်းမယ်                                       | Studio                                                                                 | ဘယ်အချက်ကို ရှာမလဲ                                   | သင်္ချာ လိုရင်                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| [**13**](./algorithm-design-review.html#13) | [Intervals & lateness](../src/studio/scripts/algo-13-greedy-stays-ahead-exchange.yaml) | ပွဲအများဆုံး လက်ခံတာနဲ့ နောက်ကျတာ အနည်းဆုံးဖြစ်ဖို့ စီတာ ဘာကွာလဲ။ | [00c](./algorithm-design-review.html#00c) |
| [**14**](./algorithm-design-review.html#14) | [Huffman](../src/studio/scripts/algo-14-huffman-coding-entropy.yaml)                   | မကြာခဏသုံးတဲ့ စာလုံးအတွက် လမ်းကြောင်း တိုရင် ဘာသက်သာမလဲ။      | [00m](./algorithm-design-review.html#00m) |
| [**15**](./algorithm-design-review.html#15) | [Caching & matroids](../src/studio/scripts/algo-15-matroids-caching-belady.yaml)       | နောက်သုံးမယ့်အချိန် သိတဲ့သူနဲ့ အတိတ်ပဲ သိတဲ့သူ ဘာရွေးမလဲ။            | [00k](./algorithm-design-review.html#00k) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-04.md)** · ရွေးနည်း နှစ်နည်းရေးပါ။ တစ်နည်းကို ဥပမာနဲ့ ဖျက်ပါ။ နောက်တစ်နည်းမှာ အကောင်းဆုံး အစီအစဉ်ကို ဘယ်လိုလဲပေးလည်း ရလဒ်မနိမ့်ကြောင်း ပြပါ။

### Module 5 · Dynamic programming

**ရွေးစရာ နှစ်ဖက်လုံးကို ဘယ်လိုမှတ်ထားမလဲ** — အဲဒီခန်းမမှာပဲ ပွဲတိုင်းက ရတဲ့ငွေ မတူတော့ဘူး။ နောက်ဆုံးပွဲကို လက်ခံရင် ရှေ့က ဘယ်ပွဲတွေ ရွေးလို့ ရဦးမလဲ။

[အိတ်ထဲ ကိုယ်တိုင် ထည့်မယ်](./algorithm-design-review.html#lab/18) · [မှတ်စု](./algorithm-design-review.html#notes/18)

| စမ်းမယ်                                       | Studio                                                                             | ဘယ်အချက်ကို ရှာမလဲ                                  | သင်္ချာ လိုရင်                                                                                                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**16**](./algorithm-design-review.html#16) | [Weighted intervals](../src/studio/scripts/algo-16-dp-foundations-dag.yaml)        | ဒီပွဲကို ယူရင် ဘယ်ပွဲအထိ ပြန်ဆုတ်ရမလဲ။                       | —                                                                                                                                                                             |
| [**17**](./algorithm-design-review.html#17) | [Edit distance](../src/studio/scripts/algo-17-sequence-dp-alignment.yaml)          | စာလုံးတစ်လုံး မှားရင် ဇယားပေါ်က ဘယ်အိမ်နီးချင်းကို ပြန်ကြည့်မလဲ။ | —                                                                                                                                                                             |
| [**18**](./algorithm-design-review.html#18) | [Knapsack & matrix chain](../src/studio/scripts/algo-18-knapsack-interval-dp.yaml) | တစ်ခုကို နှစ်ခါမယူမိဖို့ ဘယ်ကနေ စဖြည့်ရမလဲ။                  | —                                                                                                                                                                             |
| [**19**](./algorithm-design-review.html#19) | [Tree & subset DP](../src/studio/scripts/algo-19-tree-bitmask-dp.yaml)             | တစ်နေရာတည်း ရောက်နေပေမယ့် မတူတဲ့ ခရီးနှစ်ခုကို ဘယ်လို ခွဲမှတ်မလဲ။   | [00c](./algorithm-design-review.html#00c) · [00f](./algorithm-design-review.html#00f) · [00k](./algorithm-design-review.html#00k) · [00m](./algorithm-design-review.html#00m) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-05.md)** · ဇယားကွက် တစ်ကွက်ရဲ့ အဓိပ္ပာယ်ကို စာတစ်ကြောင်းနဲ့ အရင်ရေးပါ။ အစတန်ဖိုး၊ ရွေးစရာ၊ ဘယ်ကွက်ကို အရင်ဖြည့်ရမလဲနဲ့ အဖြေကနေ ကိုယ်ရွေးခဲ့တာကို ဘယ်လိုပြန်ရမလဲ ပြပါ။

### Module 6 · Graphs

**လမ်းခင်းတာနဲ့ လမ်းလျှောက်တာ** — ရွာတိုင်းကို ဆက်မယ်။ ဆောက်ဖို့ ကုန်ကျစရိတ်နဲ့ နေ့တိုင်း သွားရတဲ့ အကွာအဝေး မတူဘူး။

[လမ်းတစ်လမ်းရဲ့ စရိတ် ပြောင်းမယ်](./algorithm-design-review.html#lab/21) · [မှတ်စု](./algorithm-design-review.html#notes/21)

| စမ်းမယ်                                       | Studio                                                                               | ဘယ်အချက်ကို ရှာမလဲ                           | သင်္ချာ လိုရင်                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------- | ----------------------------------------- |
| [**20**](./algorithm-design-review.html#20) | [BFS, DFS & SCC](../src/studio/scripts/algo-20-graphs-bfs-dfs-scc.yaml)              | ရောက်နိုင်လား၊ ပြန်လာနိုင်လား ခွဲစစ်ပါ။           | [00n](./algorithm-design-review.html#00n) |
| [**21**](./algorithm-design-review.html#21) | [Minimum spanning tree](../src/studio/scripts/algo-21-mst-cut-cycle-property.yaml)   | ကမ်းနှစ်ဖက် ဆက်ဖို့ တံတား ဘယ်တစ်စင်း ရွေးမလဲ။        | [00b](./algorithm-design-review.html#00b) |
| [**22**](./algorithm-design-review.html#22) | [Shortest paths](../src/studio/scripts/algo-22-shortest-paths-dijkstra-bellman.yaml) | တစ်ခါပိတ်ပြီးသား မြို့ဆီ ပိုတိုတဲ့လမ်း ထပ်ပေါ်လာနိုင်သလား။ | —                                         |
| [**23**](./algorithm-design-review.html#23) | [Floyd–Warshall & A*](../src/studio/scripts/algo-23-all-pairs-floyd-astar.yaml)      | မြို့တစ်မြို့ ထပ်ဖြတ်ခွင့် ရရင် ဘယ်ခရီး တိုသွားမလဲ။       | [00l](./algorithm-design-review.html#00l) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-06.md)** · ရွာသုံးရွာမှာ ကုန်ကျစရိတ် အနည်းဆုံး ကွန်ရက်နဲ့ အိမ်ကနေ အတိုဆုံးလမ်း သစ်ပင်ကို ဆွဲပါ။ လမ်းတစ်လမ်းရဲ့ တန်ဖိုး ပြောင်းလိုက်ရင် ဘာပြန်စစ်ရမလဲ။

### Module 7 · Flow, strings & algebra

**ပြီးခဲ့တဲ့ အလုပ်ကို ပြန်သုံးလို့ ရမလား** — တာဝန်ခွဲပြီးမှ လူတစ်ယောက် နေရာမရဘူး။ စာလုံးတစ်လုံး လွဲသွားတယ်။ အပုံနှစ်ပုံက အတွဲတိုင်းကို ရေချင်တယ်။ ဘယ်အပိုင်းက ပြန်သုံးလို့ ရသေးလဲ။

[တာဝန်လဲပေးမယ်](./algorithm-design-review.html#lab/24) · [မှတ်စု](./algorithm-design-review.html#notes/24)

| စမ်းမယ်                                       | Studio                                                                          | ဘယ်အချက်ကို ရှာမလဲ                              | သင်္ချာ လိုရင်                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| [**24**](./algorithm-design-review.html#24) | [Flow & matching](../src/studio/scripts/algo-24-max-flow-min-cut.yaml)          | ရှိပြီးသား တာဝန်ကို ပြန်ခွဲရင် လူတစ်ယောက် ပိုပါလာနိုင်မလား။ | [00n](./algorithm-design-review.html#00n)                                             |
| [**25**](./algorithm-design-review.html#25) | [String matching](../src/studio/scripts/algo-25-string-matching-kmp-tries.yaml) | မကိုက်တဲ့အခါ အစကနေ ဘယ်နှလုံး ကိုက်ပြီးသားလဲ။            | —                                                                                     |
| [**26**](./algorithm-design-review.html#26) | [Euclid & FFT](../src/studio/scripts/algo-26-number-theory-fft.yaml)            | အညီအမျှ ခွဲတာနဲ့ အတွဲတွေရဲ့ ပေါင်းလဒ် ရေတာ ဘယ်လို ကွာလဲ။    | [00h](./algorithm-design-review.html#00h) · [00j](./algorithm-design-review.html#00j) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-07.md)** · အရင်ပို့ထားတာကို ပြန်ဖယ်နိုင်တဲ့ ပမာဏ၊ ကိုက်ပြီးသား အစပိုင်း၊ အတွဲအရေအတွက်ကို သိမ်းထားတဲ့ coefficient တစ်ခုစီကို အဓိပ္ပာယ်ဖွင့်ပါ။

### Module 8 · Limits & guarantees

**ဘယ်လောက်ကောင်းကြောင်း သက်သေပြလို့ ရမလဲ** — အသုံးစရိတ် ကန့်သတ်ထားရင် အဖြေတစ်ခုကို မြန်မြန် စစ်လို့ ရတယ်။ အဲဒီအဖြေက အကောင်းဆုံးလို့ ဘာကြောင့် ပြောနိုင်မလဲ။

[လမ်းအစဉ် ပြောင်းမယ်](./algorithm-design-review.html#lab/28) · [မှတ်စု](./algorithm-design-review.html#notes/28)

| စမ်းမယ်                                       | Studio                                                                                           | ဘယ်အချက်ကို ရှာမလဲ                                  | သင်္ချာ လိုရင်                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| [**27**](./algorithm-design-review.html#27) | [Verification & reductions](../src/studio/scripts/algo-27-p-np-completeness-reductions.yaml)     | ပေးထားတဲ့ အဖြေကို ဘယ်လိုစစ်မလဲ။ ပြဿနာနှစ်ခုကို ဘယ်ဘက်လှည့် ဆက်မလဲ။ | [00a](./algorithm-design-review.html#00a) · [00k](./algorithm-design-review.html#00k) |
| [**28**](./algorithm-design-review.html#28) | [Bounds & approximation](../src/studio/scripts/algo-28-lp-duality-approximation-randomized.yaml) | လိုအပ်မှာ သေချာတဲ့ အနည်းဆုံး စရိတ်နဲ့ ကိုယ်သုံးတဲ့ စရိတ်ကို နှိုင်းပါ။    | [00i](./algorithm-design-review.html#00i)                                             |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-08.md)** · ရတဲ့အဖြေကို စစ်ပေးမယ့်နည်း၊ ဒီထက် လျှော့လို့ မရတဲ့ ပမာဏနဲ့ ကိုယ်ပေးနိုင်တဲ့ အာမခံချက်ကို သုံးကြောင်း ရေးပါ။

### Module 0 · Math

**လိုတဲ့အခါ ပြန်ယူသုံးဖို့ သင်္ချာ** — အခုလက်ထဲမှာ ရှိတဲ့ ပြဿနာကို ကိန်းတွေ၊ ပုံတွေနဲ့ ရေးကြည့်ရအောင်။

[နာရီကို နောက်ပြန်လှည့်မယ်](./algorithm-design-review.html#lab/00h) · [မှတ်စု](./algorithm-design-review.html#notes/00h)

| စမ်းမယ်                                         | Studio                                                                                           | ဘယ်အချက်ကို ရှာမလဲ                                      | ပြန်သွားမယ်                                                                                                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**00a**](./algorithm-design-review.html#00a) | [If → then](../src/studio/scripts/algo-00a-logic-if-then.yaml)                                   | ကတိပျက်တဲ့ အတန်းတစ်တန်းကို ရှာပါ။                           | [01](./algorithm-design-review.html#01) · [04](./algorithm-design-review.html#04) · [27](./algorithm-design-review.html#27)                                                                                     |
| [**00b**](./algorithm-design-review.html#00b) | [Contradiction](../src/studio/scripts/algo-00b-proof-by-contradiction.yaml)                      | အငြင်းပွားနေတဲ့ အဆိုကို ခဏ လက်ခံကြည့်ရင် ဘာနဲ့ ငြိသလဲ။             | [04](./algorithm-design-review.html#04) · [21](./algorithm-design-review.html#21)                                                                                                                               |
| [**00c**](./algorithm-design-review.html#00c) | [Induction](../src/studio/scripts/algo-00c-induction-dominoes.yaml)                              | အစကို ဘယ်နှခုပြရမလဲ။ နောက်တစ်ခုကို ဘယ်က ဆောက်မလဲ။               | [01](./algorithm-design-review.html#01) · [03](./algorithm-design-review.html#03) · [13](./algorithm-design-review.html#13) · [19](./algorithm-design-review.html#19)                                           |
| [**00d**](./algorithm-design-review.html#00d) | [Finite sums](../src/studio/scripts/algo-00d-sums-staircase-geometric.yaml)                      | လှေကားနှစ်စင်း တွဲပြီး စတုဂံလုပ်ပါ။ အလွှာအရွယ် ပြောင်းရင်ကော။      | [01](./algorithm-design-review.html#01) · [03](./algorithm-design-review.html#03) · [07](./algorithm-design-review.html#07) · [09](./algorithm-design-review.html#09)                                           |
| [**00e**](./algorithm-design-review.html#00e) | [Logs & harmonic sums](../src/studio/scripts/algo-00e-logarithms-and-harmonic.yaml)              | ထက်ဝက်စီ ခွဲတဲ့အကြိမ်နဲ့ အပိုင်းကိန်းပေါင်းလဒ်ကို ချိတ်ကြည့်ပါ။           | [02](./algorithm-design-review.html#02) · [05](./algorithm-design-review.html#05) · [10](./algorithm-design-review.html#10)                                                                                     |
| [**00f**](./algorithm-design-review.html#00f) | [Counting](../src/studio/scripts/algo-00f-counting-and-pigeonhole.yaml)                          | အစီအစဉ် ပြောင်းတာကိုပါ ထည့်ရေမလား။ အံဆွဲ ဘယ်လောက် လိုမလဲ။        | [04](./algorithm-design-review.html#04) · [08](./algorithm-design-review.html#08) · [19](./algorithm-design-review.html#19)                                                                                     |
| [**00g**](./algorithm-design-review.html#00g) | [Expectation](../src/studio/scripts/algo-00g-probability-expectation.yaml)                       | တစ်ယောက်စီအတွက် အောင်မြင်နိုင်ခြေကနေ စုစုပေါင်းကို ခန့်မှန်းပါ။      | [05](./algorithm-design-review.html#05) · [08](./algorithm-design-review.html#08)                                                                                                                               |
| [**00h**](./algorithm-design-review.html#00h) | [Modulo](../src/studio/scripts/algo-00h-clock-math-modular.yaml)                                 | နာရီ လက်တံ နောက်ပြန်သွားရင် အဖြေကို ဘယ်လို ပြန်တင်မလဲ။           | [08](./algorithm-design-review.html#08) · [26](./algorithm-design-review.html#26)                                                                                                                               |
| [**00i**](./algorithm-design-review.html#00i) | [Dot product](../src/studio/scripts/algo-00i-vectors-dot-halfspaces.yaml)                        | စက်နှစ်လုံးရဲ့ လည်ပတ်ချိန်နဲ့ စာရွက် စုစုပေါင်း လောက်မလောက် စစ်ပါ။     | [28](./algorithm-design-review.html#28)                                                                                                                                                                         |
| [**00j**](./algorithm-design-review.html#00j) | [Complex rotation](../src/studio/scripts/algo-00j-complex-rotations.yaml)                        | မြားကို စက်ဝိုင်း တစ်ပတ်ရဲ့ လေးပုံတစ်ပုံစီ လှည့်ပါ။                  | [26](./algorithm-design-review.html#26)                                                                                                                                                                         |
| [**00k**](./algorithm-design-review.html#00k) | [Sets & bitmasks](../src/studio/scripts/algo-00k-sets-and-binary-bitmasks.yaml)                  | မီးလုံးတစ်လုံး တစ်နေရာထားပြီး သွားပြီးသား မြို့တွေကို မှတ်ပါ။       | [15](./algorithm-design-review.html#15) · [19](./algorithm-design-review.html#19) · [27](./algorithm-design-review.html#27)                                                                                     |
| [**00l**](./algorithm-design-review.html#00l) | [Rounding & telescoping](../src/studio/scripts/algo-00l-floors-ceilings-bounds-telescoping.yaml) | အရွယ် မညီတဲ့ ထက်ဝက်နှစ်ခုကို ခွဲပါ။ အချင်းချင်း ကျေသွားတဲ့ အတွဲကို ပြပါ။ | [03](./algorithm-design-review.html#03) · [06](./algorithm-design-review.html#06) · [09](./algorithm-design-review.html#09) · [23](./algorithm-design-review.html#23)                                           |
| [**00m**](./algorithm-design-review.html#00m) | [Recurrences](../src/studio/scripts/algo-00m-recurrence-unrolling.yaml)                          | ထပ်ခေါ်တာ ရပ်မယ့်နေရာနဲ့ အထပ်တိုင်းက စရိတ်ကို တွက်ပါ။              | [03](./algorithm-design-review.html#03) · [06](./algorithm-design-review.html#06) · [14](./algorithm-design-review.html#14) · [19](./algorithm-design-review.html#19)                                           |
| [**00n**](./algorithm-design-review.html#00n) | [Trees & graphs](../src/studio/scripts/algo-00n-trees-graphs-handshaking.yaml)                   | မျဉ်းတစ်ကြောင်းကို အစွန်းနှစ်ဖက်က ရေတွက်ကြည့်ပါ။                | [07](./algorithm-design-review.html#07) · [10](./algorithm-design-review.html#10) · [12](./algorithm-design-review.html#12) · [20](./algorithm-design-review.html#20) · [24](./algorithm-design-review.html#24) |

**[ကိုယ်တိုင် လုပ်ကြည့်ပါ](./workbooks/module-00.md)** · တစ်ခုကို ရွေးပါ။ ပုံတစ်ပုံဆွဲပြီး စည်းကမ်းတစ်ခုကို ကိုယ့်စကားနဲ့ ပြန်ရှင်းပြပါ။ ပြီးရင် ညာဘက်က သင်ခန်းစာဆီ ပြန်သွားပါ။

## စာအုပ်ပွဲအတွက် တစ်ဖွဲ့လုံး စီစဉ်ကြမယ်

[ခန်းမတစ်ခန်း၊ စာအုပ်ဆိုင်သုံးဆိုင်၊ လုပ်အားပေးအဖွဲ့တစ်ဖွဲ့](./workbooks/festival.md)။ အစမှာ ပွဲအများဆုံး လက်ခံချင်တယ်။ နောက်မှ ငွေဘယ်လောက်ရလဲ ထည့်တွက်ရမယ်။ ဖိတ်ထားသူတွေ ရောက်ဖို့ လမ်းနဲ့ လူခွဲပေးဖို့ တာဝန်တွေပါ လိုလာမယ်။ ပထမဆုံး ရွေးထားတဲ့နည်း ဘယ်အဆင့်မှာ ပြောင်းရမလဲ။

[အချက်အလက် လေးမျက်နှာ](../src/studio/scripts/algorithm-design-festival.pdf) ကို ဘေးမှာ ချထားပြီး [မူလအတိုင်း စမ်းပါ](./algorithm-design-review.html#fair/13)။ တစ်ခါ ရွေးပြီးတိုင်း ဘာကြောင့် ရွေးခဲ့သလဲ ပြောပါ။ **တစ်ချက် ပြောင်းမယ်** ကို နှိပ်လိုက်ရင် ဘာတွေ ပြန်ပြင်ဖို့ လိုမလဲ။

[တင်ပြရမယ့် အချက်နဲ့ အမှတ်ပေးပုံ](./workbooks/festival.md) · [ကိုယ်တိုင်ဖြေပြီးမှ ကြည့်ရန်](./workbooks/festival-solutions.md) · [သင်ခန်းစာပုံများ](./algorithm-design-thumbnail.html)
