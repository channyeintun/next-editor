# AI အခြေခံ လေ့လာကြမယ်

[![AI အခြေခံ လေ့လာကြမယ်](shallow-dive-thumbnails/course.png)](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf)

“မင်္ဂလာပါ” ဆိုတဲ့ စာလေးတစ်ကြောင်းကို စက်က ဘယ်လိုဖတ်သလဲ။ ကိုယ်ပြောတာကို ပြန်ဖြေတဲ့အခါ ဘာတွေ တွက်သလဲ။ မြန်မာလို ပိုကောင်းအောင် သင်ပေးချင်ရင် ဘာကို ပြင်သင့်သလဲ။ စာတစ်စောင်ကို spam ခွဲတဲ့ အစကနေ ကိုယ်တိုင် model အသေးလေးတစ်ခု သင်ပေးတဲ့အထိ လိုက်လုပ်ကြည့်ပါ။

မူရင်းစာအုပ်က [Aung Zay Thant](https://huggingface.co/aungzaythant) ရေးသားတဲ့ [Introduction to AI — A Shallow Dive, Volume 01 · Understanding AI Before Training It](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf) ပါ။ စာရေးသူရဲ့ ခွင့်ပြုချက်နဲ့ မူရင်းမြန်မာဘာသာစာအုပ်ကို သင်ကြားရေးအတွက် အသုံးပြုထားပါတယ်။ သင်ခန်းစာထဲက ရှင်းလင်းချက်တွေနဲ့ Python လေ့ကျင့်ခန်းတွေကို စာအုပ်နဲ့ တွဲသုံးနိုင်အောင် ထပ်ဖြည့်ထားပါတယ်။

**၀၀ · [သင်တန်းမိတ်ဆက်နဲ့ သူငယ်ချင်းကို ကျေးဇူးတင်စကား](../src/studio/scripts/shallow-dive-00-thanks.yaml)** · [ပုံ](shallow-dive-thumbnails/00-thanks.png)

[စာအုပ်မျက်နှာဖုံး](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=1) ကို အတူကြည့်ပြီး စာရေးသူ အောင်ဇေသန့်နဲ့ မိတ်ဆက်ပေးပါမယ်။ သူ့ရဲ့ [Hugging Face](https://huggingface.co/aungzaythant) မှာ “မင်္ဂလာပါ” ဆိုတဲ့ စာကို အသံထွက်ဖတ်ပေးတာနဲ့ ပြောလိုက်တဲ့အသံကို စာပြန်ရေးပေးတာ ဘယ်လိုကွာသလဲ ကြည့်ကြမယ်။ ပြီးရင် သင်ခန်းစာ ၂၂ ခုမှာ ဘာတွေ လက်တွေ့စမ်းမလဲ လေ့လာကြမယ်။

## လိုက်လုပ်နည်း

၁။ Next Editor ရဲ့ PDF viewer မှာ ပြထားတဲ့ မူရင်းပုံကို ကြည့်ပြီး နောက်တစ်ဆင့် ဘာဖြစ်မလဲ အရင်ခန့်မှန်းပါ။ သင်ခန်းစာ ၀၁ ကနေ ၂၀ အထိ နံပါတ်တွေက စာအုပ်ရဲ့ အခန်းနံပါတ်နဲ့ တူပါတယ်။ ဇယားထဲမှာ စာအုပ်တစ်အုပ်လုံးရဲ့ စာမျက်နှာနံပါတ်ကို သုံးထားပါတယ်။ သင်ခန်းစာတစ်ခုချင်းထဲမှာတော့ ကောက်နုတ်ထားတဲ့ အပိုင်းရဲ့ ပထမစာမျက်နှာကနေ ပြန်ရေတွက်ပါတယ်။

၂။ Python ဖိုင်ပေါ်လာရင် အရောင်နဲ့ ရွေးပြထားတဲ့ အပိုင်းကို ကြည့်ပါ။ ရလဒ်ကို ခန့်မှန်းပြီးမှ Run နှိပ်ပါ။ ကိုယ်တိုင် ပြောင်းစမ်းဖို့ ပြောတဲ့နေရာမှာ ခဏရပ်၊ တစ်ချက်ပဲ ပြင်ပြီး ပြန်စမ်းပါ။ ဘာကြောင့် ရလဒ်ပြောင်းသလဲဆိုတာ ကိုယ့်စကားနဲ့ ပြောကြည့်ပါ။ ပြင်ပ package ထည့်စရာ၊ GPU ငှားစရာ မလိုပါဘူး။

၃။ အဆုံးမှာ စာမျက်နှာ ၄၈ က ပုံကို ကြည့်ပြီး သင်ချိန်နဲ့ ဖြေချိန်ကို ခွဲရှင်းပါ။ စာမျက်နှာ ၄၉ ကို မဖွင့်ခင် အောက်ဆုံးက မေးခွန်း ၁၄ ခုကို အဖြေမကြည့်ဘဲ အရင်ဖြေပါ။

## ၁။ စက်က ဘယ်လို သင်ယူသလဲ

| စဉ်  | သင်ခန်းစာ                                                                           | စာမျက်နှာ                                                                      | လေ့ကျင့်ပြီးရင်                                                    | ပုံ                                            |
| --- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------- |
| ၀၁  | [စာတစ်စောင်ကို spam လို့ ဘယ်လိုခွဲမလဲ](../src/studio/scripts/shallow-dive-01-rules.yaml)       | [၁–၄](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=1) | လူရေးတဲ့ စည်းမျဉ်းနဲ့ ဥပမာတွေကနေ သင်ယူတဲ့ model ကို ခွဲတတ်မယ်။                  | [ပုံ](shallow-dive-thumbnails/01-rules.png)    |
| ၀၂  | [စိတ်ကူးဟောင်းတွေ ဘယ်လို အလုပ်ဖြစ်လာလဲ](../src/studio/scripts/shallow-dive-02-history.yaml)   | [၅–၆](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=5) | AI သမိုင်းထဲက အပြောင်းအလဲတွေကို data၊ တွက်အားနဲ့ နည်းလမ်းတို့နဲ့ ဆက်စပ်ပြနိုင်မယ်။      | [ပုံ](shallow-dive-thumbnails/02-history.png)  |
| ၀၃  | [အသံဖတ်ပေးတဲ့ AI တိုင်းက LLM လား](../src/studio/scripts/shallow-dive-03-families.yaml)   | [၇](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=7)   | တည်ဆောက်နည်း၊ ဖန်တီးတဲ့အလုပ်နဲ့ အသုံးပြုတဲ့ data ပုံစံကို သီးခြားခွဲတတ်မယ်။             | [ပုံ](shallow-dive-thumbnails/03-families.png) |
| ၀၄  | [အိမ်ဈေး ခန့်မှန်းရင်း စက်က ဘာသင်ယူသလဲ](../src/studio/scripts/shallow-dive-04-learning.yaml) | [၈–၉](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=8) | Feature၊ label နဲ့ parameter ကို ခွဲပြီး မမြင်ဖူးတဲ့ ဥပမာအပေါ် ပြန်စစ်တတ်မယ်။ | [ပုံ](shallow-dive-thumbnails/04-learning.png) |

## ၂။ သင်္ချာနဲ့ neural network

| စဉ်  | သင်ခန်းစာ                                                                                | စာမျက်နှာ                                                                         | လေ့ကျင့်ပြီးရင်                                                           | ပုံ                                            |
| --- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| ၀၅  | [ဂဏန်းတွေကနေ အမှားကို ဘယ်လိုတိုင်းမလဲ](../src/studio/scripts/shallow-dive-05-math.yaml)            | [၁၀–၁၃](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=10) | Tensor ပုံစံကို ဖတ်ပြီး dot product၊ gradient၊ softmax နဲ့ loss ကို လက်နဲ့ တွက်တတ်မယ်။ | [ပုံ](shallow-dive-thumbnails/05-math.png)     |
| ၀၆  | [Neuron တစ်လုံးကနေ network ဘယ်လိုဆောက်မလဲ](../src/studio/scripts/shallow-dive-06-neurons.yaml) | [၁၄–၁၆](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=14) | Neuron အထွက်နဲ့ အလွှာအလိုက် parameter အရေအတွက်ကို တွက်တတ်မယ်။                         | [ပုံ](shallow-dive-thumbnails/06-neurons.png)  |
| ၀၇  | [အမှားကို နောက်ပြန် ဘယ်လိုတွက်မလဲ](../src/studio/scripts/shallow-dive-07-backprop.yaml)           | [၁၇–၁၈](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=17) | Chain rule နဲ့ gradient နှစ်ခု ရှာပြီး optimizer တစ်လှမ်း လုပ်ကြည့်မယ်။             | [ပုံ](shallow-dive-thumbnails/07-backprop.png) |
| ၀၈  | [Loss တစ်ချက် ခုန်ရင် ရပ်သင့်ပြီလား](../src/studio/scripts/shallow-dive-08-loss.yaml)           | [၁၉–၂၀](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=19) | Loss အမျိုးအစားနဲ့ သင်ယူနှုန်းကို ရွေးပြီး အတက်အကျပုံကို ဖတ်တတ်မယ်။                       | [ပုံ](shallow-dive-thumbnails/08-loss.png)     |

## ၃။ ဘာသာစကား model ထဲမှာ ဘာဖြစ်သလဲ

| စဉ်  | သင်ခန်းစာ                                                                                 | စာမျက်နှာ                                                                         | လေ့ကျင့်ပြီးရင်                                                      | ပုံ                                               |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| ၀၉  | [မင်္ဂလာပါမှာ token ဘယ်နှလုံးပါလဲ](../src/studio/scripts/shallow-dive-09-tokens.yaml)           | [၂၁–၂၂](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=21) | Unicode၊ byte နဲ့ token ကို ခွဲပြီး စာအရှည်ကို သက်ဆိုင်ရာ tokenizer နဲ့ တိုင်းတတ်မယ်။ | [ပုံ](shallow-dive-thumbnails/09-tokens.png)      |
| ၁၀  | [ကြောင်နဲ့ ခွေး ဘယ်လောက် နီးသလဲ](../src/studio/scripts/shallow-dive-10-embeddings.yaml)         | [၂၃–၂၄](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=23) | Token ID နဲ့ embedding ကို ခွဲပြီး ဦးတည်ရာ ဆင်တူမှုကို တွက်တတ်မယ်။                | [ပုံ](shallow-dive-thumbnails/10-embeddings.png)  |
| ၁၁  | [သူဆိုတာ ကြောင်လေးလား ငါးလား](../src/studio/scripts/shallow-dive-11-attention.yaml)         | [၂၅–၂၇](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=25) | Query၊ key နဲ့ value သုံးပြီး attention ရလဒ်ကို ကိုယ်တိုင်တွက်တတ်မယ်။             | [ပုံ](shallow-dive-thumbnails/11-attention.png)   |
| ၁၂  | [Transformer တစ်လွှာထဲမှာ ဘာတွေဖြစ်သလဲ](../src/studio/scripts/shallow-dive-12-transformer.yaml) | [၂၈–၃၀](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=28) | Block တစ်ခုကို လိုက်ဖတ်ပြီး encoder နဲ့ decoder တို့ မြင်ခွင့်ရှိတဲ့ နေရာတွေကို ခွဲနိုင်မယ်။   | [ပုံ](shallow-dive-thumbnails/12-transformer.png) |
| ၁၃  | [စကားရှည်လာရင် memory ဘာလို့တက်သလဲ](../src/studio/scripts/shallow-dive-13-cache.yaml)           | [၃၁–၃၂](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=31) | Context ဘတ်ဂျက်နဲ့ KV cache အရွယ်တွက်ပြီး အက်ပ်က သိမ်းထားတာနဲ့ ခွဲတတ်မယ်။          | [ပုံ](shallow-dive-thumbnails/13-cache.png)       |
| ၁၄  | [တစ်ခွန်းတည်း မေးတာ ဘာလို့ အဖြေကွဲသလဲ](../src/studio/scripts/shallow-dive-14-sampling.yaml)       | [၃၃–၃၄](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=33) | စာတစ်လုံး ထုတ်တဲ့ လုပ်ငန်းစဉ်ကို လိုက်ပြပြီး sampling နည်းတွေကို ခွဲတတ်မယ်။              | [ပုံ](shallow-dive-thumbnails/14-sampling.png)    |
| ၁၅  | [၇ ဘီလီယံဆိုတာ ဖိုင်အရွယ်လား](../src/studio/scripts/shallow-dive-15-size.yaml)                    | [၃၅](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=35)    | Parameter အရေအတွက်နဲ့ သိမ်းပုံကနေ weight အတွက် လိုမယ့် memory ကို ခန့်မှန်းတတ်မယ်။    | [ပုံ](shallow-dive-thumbnails/15-size.png)        |

## ၄။ ကိုယ့် data နဲ့ ထပ်သင်မယ်

| စဉ်  | သင်ခန်းစာ                                                                                | စာမျက်နှာ                                                                         | လေ့ကျင့်ပြီးရင်                                                           | ပုံ                                              |
| --- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------- |
| ၁၆  | [မြန်မာစာ ပိုတတ်အောင် ဘာထပ်သင်မလဲ](../src/studio/scripts/shallow-dive-16-training.yaml)        | [၃၆–၃၈](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=36) | Model ရဲ့ အားနည်းချက်ကို စစ်ပြီး လိုတဲ့ သင်ကြားနည်းနဲ့ data ကို တွဲရွေးတတ်မယ်။              | [ပုံ](shallow-dive-thumbnails/16-training.png)   |
| ၁၇  | [ဥပမာ ၃၂၀၀ မှာ ဘာလို့ အကြိမ် ၁၀၀ ပဲ ပြင်သလဲ](../src/studio/scripts/shallow-dive-17-config.yaml) | [၃၉–၄၁](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=39) | Batch၊ epoch၊ step နဲ့ warmup ကို config ထဲကနေ တွက်ပြီး ပြောင်းလဲမှုကို ခန့်မှန်းတတ်မယ်။ | [ပုံ](shallow-dive-thumbnails/17-config.png)     |
| ၁၈  | [ဘယ်အချိန်မှာ လေ့ကျင့်တာ ရပ်မလဲ](../src/studio/scripts/shallow-dive-18-evaluation.yaml)         | [၄၂–၄၃](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=42) | Data ယိုစိမ့်မှုကို ကာကွယ်ပြီး validation အပေါ် မူတည်ကာ checkpoint ရွေးတတ်မယ်။         | [ပုံ](shallow-dive-thumbnails/18-evaluation.png) |
| ၁၉  | [Weight အကုန်မပြင်ဘဲ ဘယ်လိုသင်မလဲ](../src/studio/scripts/shallow-dive-19-lora.yaml)             | [၄၄–၄၅](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=44) | LoRA ရဲ့ parameter သက်သာပုံကို တွက်ပြီး quantization နဲ့ QLoRA တို့ကို ခွဲတတ်မယ်။         | [ပုံ](shallow-dive-thumbnails/19-lora.png)       |
| ၂၀  | [ကိုယ့်စက်မှာ ဆံ့မလား ဘယ်လိုတင်မလဲ](../src/studio/scripts/shallow-dive-20-deployment.yaml)          | [၄၆–၄၇](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=46) | Memory မလောက်တဲ့အကြောင်း ရှာပြီး သုံးမယ့်စက်နဲ့ ကိုက်တဲ့ format နဲ့ runtime ကို ရွေးတတ်မယ်။   | [ပုံ](shallow-dive-thumbnails/20-deployment.png) |

## ၅။ အားလုံးကို ပြန်ဆက်ကြည့်မယ်

| စဉ်  | သင်ခန်းစာ                                                                            | စာမျက်နှာ                                                                         | လေ့ကျင့်ပြီးရင်                                                               | ပုံ                                          |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| ၂၁  | [သင်တဲ့အခါနဲ့ ဖြေတဲ့အခါ ဘာပြောင်းသလဲ](../src/studio/scripts/shallow-dive-21-loop.yaml)      | [၄၈](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=48)    | ပုံထဲက training နဲ့ inference လမ်းကြောင်းတွေကို လိုက်ပြီး နမူနာ model တစ်ခုကို တကယ်ပြင်ကြည့်မယ်။ | [ပုံ](shallow-dive-thumbnails/21-loop.png)   |
| ၂၂  | [မေးခွန်း ၁၄ ခုကို ကိုယ့်စကားနဲ့ ပြန်ဖြေမယ်](../src/studio/scripts/shallow-dive-22-review.yaml) | [၄၉–၅၁](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=49) | အဖြေမကြည့်ဘဲ ပြန်ဖြေပြီး အားနည်းတဲ့အခန်းနဲ့ နောက်လုပ်မယ့် လက်တွေ့အလုပ်ကို ရွေးမယ်။                | [ပုံ](shallow-dive-thumbnails/22-review.png) |

## အဖြေမကြည့်ခင် စမ်းဖြေပါ

မဖြေနိုင်သေးတဲ့ နံပါတ်တွေကို သင်ခန်းစာ ၂၂ ရဲ့ `missed` စာရင်းမှာ ထည့်ပြီး Run နှိပ်ပါ။ ဥပမာ `[5, 8, 14]` ထည့်ရင် ပြန်ဖတ်သင့်တဲ့ အခန်း ၈၊ ၁၁၊ ၁၅၊ ၁၈ နဲ့ ၁၉ ကို ပြပေးမယ်။

၁။ လေ့ကျင့်ပြီးသား neural network ရဲ့ weight ဖိုင်ထဲမှာ ဘာတွေ ပါသလဲ။

၂။ တည်ဆောက်ပုံကို အတူတူထားပြီး လေ့ကျင့်တဲ့အခါ ဘာပြောင်းလဲသလဲ။

၃။ စကားလုံးနှစ်လုံး ဆင်တူမတူကို ID နုတ်ကြည့်ရုံနဲ့ ဘာလို့ မသိနိုင်သလဲ။ Vector က ဘာကူညီသလဲ။

၄။ Token၊ token ID နဲ့ embedding တို့ကို စာရင်းတစ်ခုနဲ့ ဥပမာပေးပြီး ရှင်းပြပါ။

၅။ “ကြောင်လေး ငါးစားပြီး သူ အိပ်သွားတယ်” ဆိုတဲ့ ဥပမာမှာ query၊ key နဲ့ value က ဘာလုပ်ပေးသလဲ။

၆။ ၁၂ နဲ့ ၂၁ ကို ခွဲဖို့ Transformer က ဘာအချက်အလက် လိုသလဲ။

၇။ နောက်တစ်လုံး ထုတ်တဲ့အခါ ဘာတွေကို KV cache ကနေ ပြန်သုံးသလဲ။

၈။ Training loss ကျနေပေမဲ့ နောက်ဆုံး checkpoint ကို ဘာလို့ မရွေးသင့်တာ ဖြစ်နိုင်သလဲ။

၉။ Learning rate ကြီးလွန်းရင် အနိမ့်ဆုံးကို ကျော်သွားပြီး ဘာဆက်ဖြစ်နိုင်သလဲ။

၁၀။ ဥပမာ ၃၂၀၀ နဲ့ effective batch ၃၂ ဆိုရင် epoch တစ်ပတ်မှာ optimizer က ဘယ်နှခါ ပြင်သလဲ။

၁၁။ LoRA သုံးရင် ဘယ် weight တွေအတွက် gradient နဲ့ optimizer state မလိုတော့သလဲ။

၁၂။ အဖြေထုတ်နိုင်တဲ့ စက်မှာပဲ ထပ်သင်မယ်ဆို ဘာတွေကြောင့် memory မဆံ့တာ ဖြစ်နိုင်သလဲ။

၁၃။ Logits တူနေရင် temperature မြှင့်လိုက်တာနဲ့ ဖြစ်နိုင်ခြေအချိုးတွေ ဘယ်လိုပြောင်းမလဲ။

၁၄။ Parameter ၇ ဘီလီယံကို FP16 နဲ့ သိမ်းဖို့ ဘယ်လောက်လိုသလဲ။ အဲဒီပမာဏထဲမှာ ဘာတွေ မပါသေးလဲ။

[အဖြေတိုက်ရန်နှင့် ရှေ့ဆက်လေ့လာရန်](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=49) · [ဝေါဟာရများ](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=50) · [ကိုးကားစာတမ်းများ](../src/studio/scripts/Introduction-to-AI-A-Shallow-Dive-MM.pdf#page=51)

## Studio မှာ သင်ခန်းစာ ပြင်ဆင်ရန်

`bun run dev` ဖွင့်ထားချိန်မှာ [သင်ခန်းစာ ၀၀](http://127.0.0.1:5173/studio?plan=shallow-dive-00-thanks) ကနေ စနိုင်ပါတယ်။ Workflow မှာ `shallow-dive` အုပ်စုနဲ့ [သင်ခန်းစာပုံများ](shallow-dive-thumbnails/) ကို ရွေးပါ။ မိတ်ဆက်အပါအဝင် သင်ခန်းစာ ၂၃ ခုလုံးက `my-MM` ဖြစ်လို့ မြန်မာအသံကို ရွေးပြီးမှ အသံသွင်းပါ။ `course.png` က သင်တန်းမျက်နှာဖုံးပါ။ `00-thanks.png` က မြန်မာလို မိတ်ဆက်သင်ခန်းစာအတွက်ပါ။
