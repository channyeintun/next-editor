# Module 4 · Greedy choices

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/13) · [မှတ်စု](../algorithm-design-review.html#notes/13) · [ပုစ္ဆာစာအုပ်](./README.md)

## အတိုဆုံးကို ရွေးမလား

ခန်းမတစ်ခန်းအတွက် A က ၉ နာရီကနေ ၁၂ နာရီ၊ B က ၁၁ နာရီကနေ ၁ နာရီ၊ C က ၁၂ နာရီကနေ ညနေ ၃ နာရီအထိ ငှားချင်တယ်။ တစ်ပွဲပြီးတာနဲ့ နောက်တစ်ပွဲ စလို့ရတယ်။ အတိုဆုံးပွဲကို အရင်ယူတဲ့သူနဲ့ အစောဆုံးပြီးတဲ့ ပွဲကို အရင်ယူတဲ့သူ ဘယ်သူက ပိုလက်ခံရမလဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

B က နှစ်နာရီပဲ။ ဒါပေမဲ့ A ရော C ရောနဲ့ ထပ်နေတယ်။ B ကို အရင်ယူရင် တစ်ပွဲတည်း။ A ကို အရင်ယူရင် ၁၂ နာရီမှာ ခန်းမလွတ်ပြီ။ C ကိုပါ လက်ခံလို့ရတယ်။ တစ်ပွဲချင်းစီရဲ့ ကြာချိန်ထက် နောက်ပွဲအတွက် ခန်းမ ဘယ်အချိန် ပြန်လွတ်မလဲ ဆိုတာက ပိုအရေးကြီးတယ်။

</details>

**တစ်ချက် ပြောင်းမယ်။** A နဲ့ C ကို တစ်ပွဲ လေးကျပ်စီပဲ ရမယ်။ B ရဲ့ ပွဲကြေးကို ဘယ်လောက်အထိ တိုးပေးရင် B ကို တစ်ပွဲတည်း လက်ခံတာက ပိုကောင်းသွားမလဲ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

၈ ကျပ်ဆို တူတယ်။ ၈ ကျပ်ထက် ပိုမှ B တစ်ပွဲတည်းက သာမယ်။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [13](../algorithm-design-review.html#13) · [14](../algorithm-design-review.html#14) · [15](../algorithm-design-review.html#15)

## Proof & Strategy notes

| Proof Pattern          | အသုံးပြုပုံ ဖွဲ့စည်းတည်ဆောက်ပုံ                                                                                                                         | အဓိက ဥပမာများ                                         |
| :--------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| **Counterexample**     | ကိုယ့်စည်းကမ်းကို မလိုက်ဘဲ ပိုကောင်းတဲ့ အဖြေ ပေးနိုင်မယ့် စာရင်းငယ် ရှာပါ။                                                                                          | Shortest duration, earliest start, fewest conflicts  |
| **Greedy stays ahead** | Prove $f(g_r)\le f(o_r)$ by induction. Show that the remaining next job still fits. Hence $\lvert G\rvert\ge\lvert O\rvert$.               | Earliest finish                                      |
| **Exchange Argument**  | Optimal solution $O$ ကို တစ်ဆင့်ချင်း $G$ နှင့် တူအောင် ပြောင်း (Cost မဆိုးသွားကြောင်း ပြ)                                                                 | Min Max Lateness (EDD), Huffman, Belady Caching, MST |
| **Matroid**            | On a matroid, accept in decreasing weight order when independence is preserved. For maximum-weight independent sets skip negative weights. | Forests and unit jobs with deadlines                 |

---

## Problem 1 · Counterexample Engineering: Breaking 3 Plausible Greedy Rules

ပြန်ကြည့်ဖို့ [13](../algorithm-design-review.html#notes/13)

_Kleinberg & Tardos_ §4.1 · _CLRS 4e_ §15.1

Interval Scheduling (ထပ်မနေသော အစည်းအဝေး အများဆုံး ရွေးချယ်ခြင်း) အတွက် အောက်ပါ "ကြည့်ကောင်းသယောင်ရှိသော" Greedy စည်းမျဉ်း ၃ ခုလုံး မှားယွင်းကြောင်း အသေးငယ်ဆုံး Counterexample တစ်ခုစီ တည်ဆောက်ပြပါ —

1. **Earliest Start Time** (အစောဆုံး စသော အလုပ်ကို ရွေး)
2. **Shortest Duration** ($f_i - s_i$ အတိုဆုံး အလုပ်ကို ရွေး)
3. **Fewest Conflicts** (တခြားအလုပ်များနှင့် ထပ်မှုအနည်းဆုံး အလုပ်ကို ရွေး — _ဤတစ်ခုသည် အလွန် ပါးနပ်သော Counterexample လိုသည်!_)

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. ရှည်လျားသော အလုပ်ကြီး ၁ ခုကို $[0, 10]$ တွင် ထားပြီး ၎င်းအတွင်း တိုတို ၂ ခု $[1, 3], [4, 6]$ ထည့်ပါ။
2. အလယ်တွင် တိုတို ၁ ခု $[4, 6]$ ထားပြီး ဘယ်/ညာ ၂ ခု $[0, 5], [5, 10]$ နှင့် တံတားခင်းပေးပါ။
3. Fewest Conflicts အတွက် အလယ်အလုပ်တစ်ခုကို Conflicts ၂ ခုသာ ရှိအောင် ထားပြီး ၎င်းကို ယူလိုက်လျှင် OPT ၄ ခု ရမည့်အစား ၃ ခုသာ ရသွားအောင် ဘေးနှစ်ဖက်တွင် Stack ထပ်ပေးပါ (KT Fig. 4.1 ၏ 11-interval classic construction)!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Fewest Conflicts (11 intervals, 4-row tower):

- Row 1 (OPT 4 jobs): $[0,2], [3,5], [6,8], [9,11]$
- Row 2 (bridge): $[1,4]$ (3 copies), $[7,10]$ (3 copies)
- Row 3 (trap middle): $[4,7]$ — ၎င်းသည် $[3,5]$ နှင့် $[6,8]$ ၂ ခုနှင့်သာ ထပ်နေ၍ Conflicts = **2** (အနည်းဆုံး!)။ သို့သော် $[4,7]$ ကို ယူလိုက်လျှင် ဘယ်ဘက် $[0,2]$ နှင့် ညာဘက် $[9,11]$ ပေါင်း **3 ခုသာ** ရနိုင်တော့ပြီး OPT = **4** ကို ရှုံးသွားသည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

1. **Earliest Start Fails:**
   - Intervals: $A = [0, 10],\; B = [1, 3],\; C = [4, 6]$.
   - Earliest Start picks $A$ (size **1**); OPT picks $\{B, C\}$ (size **2**).
2. **Shortest Duration Fails:**
   - Intervals: $A = [0, 5],\; B = [4, 6],\; C = [5, 10]$.
   - Shortest Duration picks $B$ (length 2, overlaps both $A$ and $C$, size **1**); OPT picks $\{A, C\}$ (size **2**).
3. **Fewest Conflicts Fails (KT Fig. 4.1):**
   - Row 1 (the unique 4-job OPT): $A=[0,2],\; B=[3,5],\; C=[6,8],\; D=[9,11]$.
   - Left blockers (3 copies of $[1,4]$): each overlaps $A, B$ and the other 2 copies (4 conflicts each); makes $A$ have 3 conflicts and $B$ have 4 conflicts (with $M$).
   - Right blockers (3 copies of $[7,10]$): each overlaps $C, D$ and the other 2 copies (4 conflicts each); makes $D$ have 3 conflicts and $C$ have 4 conflicts.
   - Trap middle $M = [4.5, 6.5]$: overlaps ONLY $B$ and $C$ (**2 conflicts — unique minimum!**).
   - Fewest-Conflicts picks $M$, eliminating $B$ and $C$ and leaving at most $\{A, M, D\}$ (size **3**), strictly worse than OPT $\{A, B, C, D\}$ (size **4**)! $\blacksquare$

</details>

---

## Problem 2 · "Greedy Stays Ahead" & EDD Exchange Argument Proofs + Code

ပြန်ကြည့်ဖို့ [13](../algorithm-design-review.html#notes/13)

_Kleinberg & Tardos_ §4.1–4.2 · _Erickson_ Ch. 4

1. **Greedy Stays Ahead:** Earliest Finish Time (EFT) ဖြင့် ရွေးထားသော Intervals $g_1, g_2, \dots, g_k$ နှင့် မည်သည့် Optimal solution $o_1, o_2, \dots, o_m$ မဆိုအတွက် $f(g_r) \le f(o_r)$ ($\forall r \le k$) ဖြစ်ကြောင်း Induction ဖြင့် သက်သေပြပြီး $k = m$ ဖြစ်ကြောင်း Contradiction ဖြင့် အဆုံးသတ်ပါ။
2. **Exchange Argument (EDD Lateness):** Duration $t_i$, Deadline $d_i$ ရှိသော Job များကို Maximum Lateness $L = \max_i \max(0, f_i - d_i)$ အနည်းဆုံးဖြစ်အောင် Earliest Deadline First (EDD) စီခြင်းသည် Optimal ဖြစ်ကြောင်း Adjacent Inversion Swap ဖြင့် သက်သေပြပြီး JavaScript ဖြင့် နှစ်ခုလုံးကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. EFT Induction: $f(g_{r-1}) \le f(o_{r-1}) \le s(o_r)$ ဖြစ်သဖြင့် $o_r$ သည် $g_{r-1}$ ပြီးနောက် ရွေးနိုင်သော Valid candidate တစ်ခု ဖြစ်နေသည်။ EFT သည် အစောဆုံးပြီးသော candidate ကို ရွေးသဖြင့် $f(g_r) \le f(o_r)$!
2. EDD Inversion: Deadline $d_i > d_j$ ဖြစ်လျက် $i$ က $j$ ရှေ့တွင် ကပ်လျက်ရှိနေသော Adjacent pair $(i, j)$ ကို နေရာလဲလိုက်လျှင် $i$ ၏ အသစ်ပြီးချိန်သည် ယခင် $j$ ၏ ပြီးချိန် $f^{\text{old}}(j)$ နှင့် တူပြီး $d_i > d_j$ ဖြစ်သဖြင့် $L^{\text{new}}(i) < L^{\text{old}}(j)$!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Adjacent swap သည် အခြားမည်သည့် Job ၏ Finish time ကိုမျှ မပြောင်းလဲစေဘဲ Inversion အရေအတွက်ကို တိတိကျကျ $1$ လျော့စေသည်။ Finite swaps အပြီးတွင် Inversion 0 (EDD) သို့ ရောက်ရှိသွားပြီး Max Lateness ဘယ်တော့မှ မတက်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) "Greedy Stays Ahead" Proof (KT §4.1)

Sort intervals by finish time. Let $G = (g_1, \dots, g_k)$ be EFT's output and $O = (o_1, \dots, o_m)$ be any optimal solution sorted by time.

- **Claim:** $f(g_r) \le f(o_r)$ for all $1 \le r \le k$.
  - _Base ($r=1$):_ EFT picks the interval with minimum finish time globally, so $f(g_1) \le f(o_1)$.
  - _Step ($r-1 \to r$):_ By IH and feasibility of $O$, $f(g_{r-1}) \le f(o_{r-1}) \le s(o_r)$. Hence $o_r$ is available when EFT chooses $g_r$, forcing $f(g_r) \le f(o_r)$.
- **Optimality:** Suppose $m > k$. Then $f(g_k) \le f(o_k) \le s(o_{k+1})$, so $o_{k+1}$ is still compatible after $g_k$ — contradicting that EFT terminated at $g_k$! Hence $k = m$. $\blacksquare$

### (2) EDD Exchange Proof (KT §4.2)

Any optimal schedule without idle gaps that differs from EDD has an **adjacent inversion** $(i, j)$ with $i$ immediately before $j$ and $d_i > d_j$. Swap $i$ and $j$:

- $j$ finishes earlier, so $L'(j) \le L(j)$.
- $i$ now finishes at $f'(i) = f(j)$, so $L'(i) = \max(0, f(j) - d_i) \le \max(0, f(j) - d_j) = L(j)$ because $d_i > d_j$.
- All other jobs keep identical completion times.
  Thus $\max L'$ never increases, while inversions decrease by $1$. Repeating removes all inversions, proving EDD is optimal. $\blacksquare$

### Reference Implementation

```js
function scheduleIntervalsEFT(intervals) {
  const sorted = [...intervals].sort((a, b) => a.end - b.end);
  const picked = [];
  let lastEnd = -Infinity;
  for (const job of sorted) {
    if (job.start >= lastEnd) {
      picked.push(job);
      lastEnd = job.end;
    }
  }
  return picked;
}

function minMaxLatenessEDD(jobs) {
  const sorted = [...jobs].sort((a, b) => a.deadline - b.deadline);
  let t = 0;
  let maxLate = 0;
  for (const j of sorted) {
    t += j.duration;
    maxLate = Math.max(maxLate, t - j.deadline);
  }
  return { order: sorted.map((j) => j.id), maxLate };
}

const ivs = [
  { id: "A", start: 0, end: 5 },
  { id: "B", start: 4, end: 6 },
  { id: "C", start: 5, end: 10 },
  { id: "D", start: 10, end: 12 },
];
const eft = scheduleIntervalsEFT(ivs);
console.assert(eft.length === 3 && eft.map((x) => x.id).join("") === "ACD", "EFT picks optimal 3");

const edd = minMaxLatenessEDD([
  { id: "J1", duration: 3, deadline: 6 },
  { id: "J2", duration: 2, deadline: 8 },
  { id: "J3", duration: 1, deadline: 9 },
  { id: "J4", duration: 4, deadline: 9 },
  { id: "J5", duration: 3, deadline: 14 },
  { id: "J6", duration: 2, deadline: 15 },
]);
console.assert(edd.maxLate === 1, `KT §4.2 exact optimal lateness is 1, got ${edd.maxLate}`);
```

</details>

---

## Problem 3 · Huffman Coding Exchange Proof, Shannon Entropy & Bitstream Codec

ပြန်ကြည့်ဖို့ [14](../algorithm-design-review.html#notes/14)

_CLRS 4e_ §15.3 · _Kleinberg & Tardos_ §4.8 · _DPV_ §5.2

1. **Greedy-Choice Lemma:** အနည်းဆုံး Frequency နှစ်ခု $f(x) \le f(y)$ ရှိသော Symbol $x, y$ တို့သည် Optimal Prefix-Free Tree တစ်ခုတွင် **အနက်ဆုံး Level ၌ Sibling (ညီအစ်ကို) အဖြစ် ရှိနေရမည်** ဖြစ်ကြောင်း Exchange Argument ဖြင့် သက်သေပြပါ။
2. **Shannon Entropy Lower Bound:** Probability distribution `p = [0.5, 0.25, 0.125, 0.125]` အတွက် Shannon Entropy $H(p) = -\sum p_i \log_2 p_i$ နှင့် Huffman Average Bits Per Symbol $L(T) = \sum p_i d_i$ ကို တွက်ပြပြီး Dyadic distribution တွင် $L(T) = H(p)$ တိတိကျကျ ညီကြောင်း ပြပါ။
3. Complete Huffman `encode` / `decode` Codec ကို ရေးသားပြီး Lossless round-trip နှင့် Entropy bound $H(p) \le L(T) < H(p) + 1$ ကို စစ်ဆေးပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Optimal Tree $T^{\star}$ ၏ အနက်ဆုံး Level တွင် Sibling leaf နှစ်ခု $a, b$ ရှိရမည် (မဟုတ်လျှင် တစ်ဖက်တည်းကျန်နေသော Internal node ကို ဖျက်ပြီး Cost လျှော့နိုင်သည်!)။ $x$ ကို $a$ နှင့်၊ $y$ ကို $b$ နှင့် နေရာလဲလျှင် Cost ပြောင်းလဲမှု $\Delta B = (f_a - f_x)(d_x - d_a) + (f_b - f_y)(d_y - d_b) \le 0$!
2. $0.5 \cdot 1 + 0.25 \cdot 2 + 0.125 \cdot 3 + 0.125 \cdot 3 = 1.75$ bits/symbol!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Huffman Tree တည်ဆောက်ချိန်တွင် Symbol ၁ မျိုးတည်းသာ ပါသော Edge case (ဥပမာ `"AAAA"`) ကို `"0"` code ပေးရန် မမေ့ပါနှင့်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Greedy-Choice Lemma Proof (CLRS Lemma 15.2)

Let $x, y$ be two symbols with minimum frequencies ($f_x \le f_y \le f_z$ for all other $z$), and let $T^{\star}$ be any optimal prefix-free tree.

1. Every internal node in $T^{\star}$ must have 2 children (otherwise collapsing a 1-child node strictly reduces cost). Therefore, a deepest leaf $a$ (depth $d_{\max}$) must have a sibling leaf $b$ at the same depth $d_{\max}$.
2. Without loss of generality assume $f_a \le f_b$. Swap $x$ with $a$ and $y$ with $b$ to obtain tree $T'$. Since $f_x \le f_a$, $f_y \le f_b$, and $d_x, d_y \le d_{\max}$:
   $$B(T') - B(T^{\star}) = (f_x - f_a)(d_{\max} - d_x) + (f_y - f_b)(d_{\max} - d_y) \le 0$$
   Thus $T'$ is also optimal and places $x, y$ as deepest siblings! Replacing the $(x, y)$ cherry with a merged meta-symbol $z$ of frequency $f_x + f_y$ reduces total cost by exactly $f_x + f_y$, yielding Optimal Substructure by induction on $|\Sigma|$. $\blacksquare$

### Huffman encoder and decoder

The small example sorts the active trees again at each merge. For $s$ symbols this takes up to $O(s^2\log s)$ comparison work with a comparison sort. Use a min-heap for $O(s\log s)$ tree construction. Count the bits in the message separately from the cost of transmitting the tree.

```js
function buildHuffman(freqMap) {
  let nodes = Object.entries(freqMap).map(([ch, freq]) => ({ ch, freq, left: null, right: null }));
  if (!nodes.length || nodes.some((n) => !Number.isFinite(n.freq) || n.freq <= 0)) {
    throw new RangeError("Supply positive frequencies");
  }
  if (nodes.length === 1) return { codes: { [nodes[0].ch]: "0" }, root: nodes[0] };
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.freq - b.freq);
    const left = nodes.shift();
    const right = nodes.shift();
    nodes.push({ ch: null, freq: left.freq + right.freq, left, right });
  }
  const root = nodes[0];
  const codes = {};
  const walk = (node, prefix) => {
    if (node.ch !== null) {
      codes[node.ch] = prefix;
      return;
    }
    walk(node.left, prefix + "0");
    walk(node.right, prefix + "1");
  };
  walk(root, "");
  return { codes, root };
}

function decodeHuffman(bits, root) {
  if (/[^01]/.test(bits)) throw new Error("Expected binary digits");
  if (root.ch !== null) {
    if (bits.includes("1")) throw new Error("The single symbol has code 0");
    return root.ch.repeat(bits.length);
  }
  let out = "";
  let cur = root;
  for (const b of bits) {
    cur = b === "0" ? cur.left : cur.right;
    if (cur.ch !== null) {
      out += cur.ch;
      cur = root;
    }
  }
  if (cur !== root) throw new Error("Incomplete final codeword");
  return out;
}

const freqs = { A: 50, B: 25, C: 12.5, D: 12.5 };
const { codes, root } = buildHuffman(freqs);
const total = 100;
const entropy = -Object.values(freqs).reduce((s, f) => s + (f / total) * Math.log2(f / total), 0);
const avgLen = Object.entries(freqs).reduce((s, [ch, f]) => s + (f / total) * codes[ch].length, 0);
console.assert(
  Math.abs(entropy - 1.75) < 1e-12 && Math.abs(avgLen - 1.75) < 1e-12,
  "Matches Shannon entropy 1.75!",
);

const msg = "AABACADAABBA";
const encoded = [...msg].map((c) => codes[c]).join("");
console.assert(decodeHuffman(encoded, root) === msg, "Lossless Huffman round-trip");
const single = buildHuffman({ P: 3 });
console.assert(decodeHuffman("000", single.root) === "PPP");
```

</details>

---

## Problem 4 · Belady's Farthest-in-Future Proof & LRU $k$-Competitive Bad Sequence

ပြန်ကြည့်ဖို့ [15](../algorithm-design-review.html#notes/15)

_Kleinberg & Tardos_ §4.3 · _Sleator & Tarjan (1985)_

Cache size $k$ ရှိသော Memory System တွင် Request sequence $\sigma = (r_1, r_2, \dots, r_m)$ ကို ကိုင်တွယ်မည်။

1. **LRU Worst-Case Ratio = $k$:** Cache size $k = 3$ အတွက် Distinct pages $k + 1 = 4$ ခု (`A, B, C, D`) ကို ထပ်ခါတလဲလဲ တောင်းသော cyclic sequence တွင် **LRU သည် Request တိုင်း (100% miss!)** ဖြစ်နေချိန် **Belady Offline Farthest-in-Future (MIN)** သည် $k$ ကြိမ်လျှင် ၁ ကြိမ်သာ Miss ဖြစ်၍ Miss ratio $= k$ ဖြစ်ကြောင်း တွက်ပြပါ။
2. `simulateCaching(requests, k)` ကို ရေးပြီး Belady (MIN) နှင့် LRU နှစ်ခုလုံးကို `k = 3`, 30-request cyclic loop ပေါ်တွင် ယှဉ်ပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Cyclic sequence `A, B, C, D, A, B, C, D, ...` ($k + 1$ pages):

- Warm-up ပြီးနောက် LRU cache ထဲတွင် အမြဲ နောက်ဆုံး ၃ ခုသာ ရှိနေသဖြင့် နောက်လာမည့် ၄ ခုမြောက် Page သည် အမြဲ Evict ခံရပြီးသား ဖြစ်နေသည်!
- Belady သည် အဝေးဆုံးတွင်မှ ပြန်လာမည့် Page ကို ဖယ်သဖြင့် $k-1$ ခုကို Cache ထဲ ထိန်းထားကာ $k$ requests လျှင် ၁ ခါသာ Miss ဖြစ်သည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

JavaScript `Map` သည် Insertion order ကို ထိန်းသိမ်းပေးသဖြင့် LRU တွင် Cache hit ဖြစ်တိုင်း `cache.delete(p); cache.set(p, true);` လုပ်ပြီး Evict လိုလျှင် `cache.keys().next().value` ကို ဖယ်ရုံဖြင့် $O(1)$ LRU ဖြစ်သည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Exact $k$-Competitive Lower Bound Proof (Sleator & Tarjan 1985)

Let cache capacity be $k$, and request pages $0, 1, \dots, k$ cyclically for $R$ rounds (total $m = R(k+1)$ requests):

- **LRU:** After the first $k$ cold misses, every subsequent request $x$ was the exact page evicted $1$ step ago (since $k$ other distinct pages intervened). Total LRU misses $= m = R(k+1)$ (**100% miss rate!**).
- **Belady's Farthest-in-Future:** On each miss, Belady evicts the page whose next occurrence is farthest away — which is always the page **just requested $1$ step earlier** (next needed $k+1$ steps later!). Thus the next $k - 1$ requests are all guaranteed hits, causing only $1$ miss per $k$ requests after the initial $k$ cold misses.
- As $m \to \infty$, $\frac{\text{Misses}(\text{LRU})}{\text{Misses}(\text{OPT})} \to k$! _(Belady's Exchange Proof — KT §4.3 — proves via Reduced Schedules that never evicting a nearer page matches or beats every offline schedule.)_ $\blacksquare$

### Reference Implementation (Belady Offline MIN vs $O(1)$ LRU)

```js
function simLRU(requests, k) {
  const cache = new Map();
  let misses = 0;
  for (const p of requests) {
    if (cache.has(p)) {
      cache.delete(p);
      cache.set(p, true);
    } else {
      misses += 1;
      if (cache.size === k) cache.delete(cache.keys().next().value);
      cache.set(p, true);
    }
  }
  return misses;
}

function simBelady(requests, k) {
  const cache = new Set();
  let misses = 0;
  for (let i = 0; i < requests.length; i += 1) {
    const p = requests[i];
    if (cache.has(p)) continue;
    misses += 1;
    if (cache.size === k) {
      let victim = null;
      let farthest = -1;
      for (const c of cache) {
        let nextUse = Infinity;
        for (let j = i + 1; j < requests.length; j += 1) {
          if (requests[j] === c) {
            nextUse = j;
            break;
          }
        }
        if (nextUse > farthest) {
          farthest = nextUse;
          victim = c;
        }
      }
      cache.delete(victim);
    }
    cache.add(p);
  }
  return misses;
}

// k = 3, 4-page cycle repeated 10 times (40 requests)
const seq = Array.from({ length: 40 }, (_, i) => ["A", "B", "C", "D"][i % 4]);
const lruMiss = simLRU(seq, 3);
const optMiss = simBelady(seq, 3);
console.assert(lruMiss === 40, `LRU suffers 100% misses: ${lruMiss}`);
console.assert(optMiss === 16, `Belady suffers 3 + ceil(37/3) = 16 misses, got ${optMiss}`);
console.assert(lruMiss / optMiss >= 2.5, "Ratio approaches k=3 on long streams");
```

</details>

---

## Problem 5 · Matroid Axioms & Weighted Unit-Time Task Scheduling with Deadlines

ပြန်ကြည့်ဖို့ [15](../algorithm-design-review.html#notes/15)

[MIT 15.083J L5, §§3.5–3.6, Matroids and greedy algorithms](https://ocw.mit.edu/courses/15-083j-integer-programming-and-combinatorial-optimization-fall-2009/cb357e6aa99c2fe6f05aeab8dc02a996_MIT15_083JF09_lec05.pdf) · _Erickson_ Ch. 4

Unit-time task $n$ ခုစီတွင် Deadline $d_i \in \{1, \dots, n\}$ နှင့် Penalty/Profit $w_i > 0$ ရှိသည်။ Task subset $A$ သည် Deadline တစ်ခုမှ မကျော်ဘဲ စီနိုင်လျှင် **Independent** ($A \in \mathcal{I}$) ဟု သတ်မှတ်မည်။

1. **Matroid Verification:** $(S, \mathcal{I})$ သည် Matroid ဖြစ်ကြောင်း (1) **Hereditary Property** ($B \in \mathcal{I}, A \subseteq B \implies A \in \mathcal{I}$) နှင့် (2) **Exchange Property** ($A, B \in \mathcal{I}, |A| < |B| \implies \exists x \in B \setminus A,\; A \cup \{x\} \in \mathcal{I}$) နှစ်ခုလုံးကို Lemma: _"Subset $A$ is independent $\iff N_t(A) \le t$ for all $t$"_ ဖြင့် သက်သေပြပါ။
2. **Fast $O(n \log n)$ Solver:** Profit ကြီးစဉ်ငယ်လိုက် စီပြီး Task တစ်ခုစီကို ၎င်း၏ Deadline $d_i$ နှင့် အနီးဆုံး လွတ်နေသော Latest slot ထဲ ထည့်ပေးသော `scheduleUnitTasks(tasks)` ကို DSU Path Compression ဖြင့် $O(n \log n)$ ရေးသားစမ်းသပ်ပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $N_t(A) = |\{a \in A : d_a \le t\}|$ ထားပါ။ $|A| < |B|$ ဖြစ်သဖြင့် $N_n(A) < N_n(B)$ ဖြစ်သည်။ $N_t(A) \ge N_t(B)$ ဖြစ်သော အကြီးဆုံး $k$ ($0 \le k < n$) ကို ယူပါ။ ထိုအခါ $t > k$ တိုင်းအတွက် $N_t(A) < N_t(B) \le t$ ဖြစ်ပြီး $B \setminus A$ ထဲတွင် Deadline $d_x = k + 1$ ရှိသော Task $x$ မဖြစ်မနေ ရှိနေမည်!
2. DSU trick: `parent[s]` သည် Slot $s$ သို့မဟုတ် ၎င်းဘယ်ဘက်တွင် အနီးဆုံး လွတ်နေသော Slot ကို ညွှန်ပြသည်။ Slot `slot = find(Math.min(n, d))` သည် `> 0` ဖြစ်လျှင် ယူပြီး `parent[slot] = find(slot - 1)` ချိတ်လိုက်ပါ!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

$x \in B \setminus A$ တွင် $d_x = k + 1$ ဖြစ်သဖြင့် $t \le k$ အတွက် $N_t(A \cup \{x\}) = N_t(A) \le t$၊ $t \ge k + 1$ အတွက် $N_t(A \cup \{x\}) = N_t(A) + 1 \le N_t(B) \le t$! ထို့ကြောင့် $A \cup \{x\} \in \mathcal{I}$ ဖြစ်ပြီး Matroid Greedy Theorem အရ Sort-by-profit Greedy သည် 100% Optimal ဖြစ်သည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Why a free slot exists · The matroid exchange proof

Define $N_t(A) = |\{a \in A : d_a \le t\}|$. A subset $A$ can be scheduled without missing any deadline iff $N_t(A) \le t$ for all $t = 1, \dots, n$ (simply schedule $A$ in EDD order!).

1. **Hereditary:** If $A \subseteq B \in \mathcal{I}$, then $N_t(A) \le N_t(B) \le t$ for all $t$, so $A \in \mathcal{I}$.
2. **Exchange:** Let $A, B \in \mathcal{I}$ with $|A| < |B|$. Let $k$ be the largest index in $\{0, \dots, n-1\}$ such that $N_k(A) \ge N_k(B)$ (such $k$ exists because $N_0(A) = 0 = N_0(B)$ and $N_n(A) = |A| < |B| = N_n(B)$). Then:
   - $N_{k+1}(A) < N_{k+1}(B)$ while $N_k(A) \ge N_k(B)$, so $B$ has strictly more tasks with deadline $k + 1$ than $A$ does!
   - Pick any $x \in B \setminus A$ with $d_x = k + 1$.
   - For $t \le k$: $N_t(A \cup \{x\}) = N_t(A) \le t$.
   - For $t \ge k + 1$: by maximality of $k$, $N_t(A) < N_t(B) \le t$, so $N_t(A \cup \{x\}) = N_t(A) + 1 \le N_t(B) \le t$.
     Thus $A \cup \{x\} \in \mathcal{I}$, proving $(S, \mathcal{I})$ is a matroid! $\blacksquare$

### Reference Implementation ($O(n \log n)$ DSU Latest-Slot Scheduler)

```js
function scheduleUnitTasks(tasks) {
  const n = tasks.length;
  const sorted = [...tasks].sort((a, b) => b.profit - a.profit);
  const parent = Int32Array.from({ length: n + 1 }, (_, i) => i);
  const find = (s) => {
    let r = s;
    while (parent[r] !== r) r = parent[r];
    while (parent[s] !== r) {
      const nxt = parent[s];
      parent[s] = r;
      s = nxt;
    }
    return r;
  };

  let totalProfit = 0;
  const chosen = [];
  for (const task of sorted) {
    const slot = find(Math.min(n, task.deadline));
    if (slot > 0) {
      parent[slot] = find(slot - 1);
      totalProfit += task.profit;
      chosen.push({ id: task.id, slot, profit: task.profit });
    }
  }
  return { totalProfit, chosen };
}

// CLRS classic 7-task instance (profits: 70,60,50,40,30,20,10; deadlines: 4,2,4,3,1,4,6)
const clrsTasks = [
  { id: "a1", deadline: 4, profit: 70 },
  { id: "a2", deadline: 2, profit: 60 },
  { id: "a3", deadline: 4, profit: 50 },
  { id: "a4", deadline: 3, profit: 40 },
  { id: "a5", deadline: 1, profit: 30 },
  { id: "a6", deadline: 4, profit: 20 },
  { id: "a7", deadline: 6, profit: 10 },
];
const res = scheduleUnitTasks(clrsTasks);
// Optimal keeps a1(70), a2(60), a3(50), a4(40), a7(10) = 230 (drops a5=30, a6=20 -> min penalty 50!)
console.assert(res.totalProfit === 230, `Expected 230, got ${res.totalProfit}`);
```

</details>

---

## Module 4 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Greedy algorithm တစ်ခုကို သက်သေမပြခင် Counterexample ရှာပြီး အရင် စမ်းသပ်တတ်ပြီ။
- [ ] "Greedy Stays Ahead" နှင့် "Exchange Argument" သက်သေပြချက် နှစ်မျိုးလုံးကို အလွတ်ရေးပြနိုင်ပြီ။
- [ ] Huffman Greedy-Choice Lemma နှင့် Shannon Entropy Bound $H(p) \le L(T) < H(p)+1$ ကို ရှင်းပြနိုင်ပြီ။
- [ ] Belady Offline Optimal နှင့် LRU ၏ $k$-competitive bad cycle ကို တည်ဆောက်ပြနိုင်ပြီ။
- [ ] Matroid Axioms နှစ်ခုဖြင့် Unit-Time Deadline Scheduling ဘာကြောင့် Greedy Optimal ဖြစ်ကြောင်း သက်သေပြနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
