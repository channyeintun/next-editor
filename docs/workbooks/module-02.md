# Module 2 Companion Workbook — Randomization, Order Statistics, Heaps & Hashing

> **သက်ဆိုင်ရာ သင်ခန်းစာများ:** `algo-05-probability-randomized-quicksort` · `algo-06-linear-selection-medians` · `algo-07-heaps-priority-queues` · `algo-08-hashing-universal-perfect`
> **အဓိက ကျမ်းကိုးစာအုပ်များ:** CLRS 4e (Ch. 5, 6, 7, 9, 11) · Motwani & Raghavan (_Randomized Algorithms_, Ch. 1) · Mitzenmacher & Upfal (_Probability and Computing_, Ch. 1–2, 5, 15) · Sedgewick & Wayne (_Algorithms_ 4e, §2.3–2.4) · Jeff Erickson (_Algorithms_, §1.8) · DPV (§2.4) · Knuth (_TAOCP_ Vol. 3 §5.2.3, §6.4)
> **အကြံပြု လေ့လာချိန်:** ၃ – ၄ နာရီ

---

## Pre-Flight Proof & Complexity Quick-Reference

| Algorithm / Theorem         | အဓိက သင်္ချာအချက်                                                                                                                 | Worst vs Expected Bound                              |
| :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| **Randomized QuickSort**    | $\Pr[z_i \text{ vs } z_j] = \frac{2}{j-i+1} \implies \mathbb{E}[C] \le 2n \ln n$                                              | Expected $O(n \log n)$, Worst $O(n^2)$               |
| **3-Way Partition (DNF)**   | `< pivot \| == pivot \| > pivot` (All-equal keys ကို $O(n)$!)                                                                   | Duplicates များလျှင် $\Theta(n)$                       |
| **BFPRT Median-of-Medians** | $T(n) \le T(\lceil n/5 \rceil) + T(7n/10 + 6) + O(n)$ ($0.2 + 0.7 = 0.9 < 1$)                                                 | **Deterministic Worst-Case $O(n)$**                  |
| **Floyd's `BUILD-HEAP`**    | $\sum_{h=0}^{\lfloor \log_2 n \rfloor} \lceil \frac{n}{2^{h+1}} \rceil \cdot h \le n \sum_{h=0}^\infty \frac{h}{2^{h+1}} = n$ | **Exact $O(n)$** (Insert loop $O(n \log n)$ ထက် မြန်!) |
| **Universal & FKS Hashing** | $\Pr_{h \in \mathcal{H}}[h(x)=h(y)] \le \frac{1}{m}$, Level-2 size $n_j^2$                                                    | Universal $O(1)$ exp · FKS **$O(1)$ worst-case**     |

---

## Problem 1 (`★☆☆☆☆` — Randomized QuickSort Indicator-Variable Comparison Proof)

**Reference:** _CLRS 4e_ §7.4.2 · _Motwani & Raghavan_ §1.1 · _Roughgarden_ Pt. 1 Ch. 5

Distinct keys $n$ ခုကို Sorted order ဖြင့် $z_1 < z_2 < \dots < z_n$ ဟု နာမည်ပေးထားပါစေ။ Randomized QuickSort တွင် —

1. $z_i$ နှင့် $z_j$ ($i < j$) နှစ်ခုသည် တစ်သက်လုံး အများဆုံး **၁ ကြိမ်သာ** ယှဉ်ခံရကြောင်း ရှင်းပြပါ။
2. ၎င်းတို့ ၂ ခု ယှဉ်ခံရမည့် ဖြစ်နိုင်ခြေသည် တိတိကျကျ $\Pr[X_{ij} = 1] = \frac{2}{j - i + 1}$ ဖြစ်ကြောင်း သက်သေပြပါ။
3. Linearity of Expectation ဖြင့် Expected total comparisons $\mathbb{E}[X] = 2(n+1)H_n - 4n \le 2n \ln n$ ကို အတိအကျ တွက်ထုတ်ပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

Sub-range $Z_{ij} = \{z_i, z_{i+1}, \dots, z_j\}$ ထဲမှ **ပထမဆုံး Pivot အဖြစ် အရွေးခံရသော** ဒြပ်စင် $p$ ကို ကြည့်ပါ။ $p$ သည် $z_i$ သို့မဟုတ် $z_j$ ဖြစ်လျှင် ဘာဖြစ်မည်နည်း။ ကြားထဲမှ $z_k$ ($i < k < j$) ဖြစ်လျှင် ဘာဖြစ်မည်နည်း။

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

$Z_{ij}$ ထဲတွင် ဒြပ်စင် $j - i + 1$ ခု ရှိပြီး အားလုံး ပထမဆုံး Pivot ဖြစ်နိုင်ခြေ တူညီသည်။ $z_i$ နှင့် $z_j$ ယှဉ်ခံရခြင်း $\iff$ ပထမဆုံး Pivot သည် $z_i$ သို့မဟုတ် $z_j$ ဖြစ်ခြင်း ($\frac{2}{j-i+1}$)။ ထို့နောက် $k = j - i$ ပြောင်းပြီး ပေါင်းပါ။

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် သက်သေပြချက်</summary>

1. **At most once:** Two elements are compared ONLY when one of them is chosen as the pivot. After partitioning, the pivot is excluded from all recursive subproblems, so the pair can never be compared again.
2. **Exact Probability:** Consider the contiguous slice $Z_{ij} = \{z_i, z_{i+1}, \dots, z_j\}$ of size $j - i + 1$. Before any element of $Z_{ij}$ is chosen as a pivot, all elements of $Z_{ij}$ stay in the same subproblem. Let $p$ be the **first** element of $Z_{ij}$ ever chosen as a pivot:
   - If $p \in \{z_i, z_j\}$, then $p$ is compared with every other element in the subproblem, so $z_i$ and $z_j$ **are compared**.
   - If $p \in \{z_{i+1}, \dots, z_{j-1}\}$, then $z_i < p < z_j$, so $z_i$ goes left and $z_j$ goes right — they are **never compared**.
     Since pivots are chosen uniformly at random, every element of $Z_{ij}$ is equally likely to be first:
     $$\Pr[X_{ij} = 1] = \frac{2}{j - i + 1}$$
3. **Expected Comparisons:** Letting $k = j - i$:
   $$\mathbb{E}[X] = \sum_{i=1}^{n-1} \sum_{j=i+1}^{n} \frac{2}{j - i + 1} = \sum_{i=1}^{n-1} \sum_{k=1}^{n-i} \frac{2}{k+1} < 2n \sum_{k=2}^{n} \frac{1}{k} = 2n(H_n - 1) \le 2n \ln n$$
   _(Exact evaluation: each gap $d = j - i + 1 \in \{2,\dots,n\}$ appears $n - d + 1$ times, giving $\sum\_{d=2}^n \frac{2(n+1 - d)}{d} = 2(n+1)(H_n - 1) - 2(n-1) = 2(n+1)H_n - 4n$.)_ $\blacksquare$

</details>

---

## Problem 2 (`★★☆☆☆` — Dutch National Flag 3-Way QuickSort & Tail-Call Stack Guard)

**Reference:** _Sedgewick & Wayne_ §2.3 · _CLRS 4e_ Problem 7-2 & 7-4

Standard 2-way Lomuto QuickSort သည် `new Array(10000).fill(7)` ကဲ့သို့ Duplicate များသော input တွင် Pivot ဘယ်/ညာ မညီတော့ဘဲ $\Theta(n^2)$ ကျဆင်းကာ Call Stack overflow ဖြစ်နိုင်သည်။

1. Dijkstra ၏ **3-Way Dutch National Flag Partition** (`lt`, `i`, `gt` invariants) ကို အသုံးပြုပြီး Randomized 3-Way QuickSort ကို ရေးပါ။
2. **Tail-Call Elimination (CLRS Problem 7-4):** Subarray အသေးဘက်ကိုသာ Recurse လုပ်ပြီး အကြီးဘက်ကို `while` loop ဖြင့် ဆက်သွားစေခြင်းဖြင့် Worst-case Call Stack Depth သည် အမြဲ $O(\log n)$ အောက် ရှိကြောင်း သက်သေပြ၍ ကုဒ်ထဲ ထည့်သွင်းပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

3-way partition invariant (`[lo..hi]`):

- `a[lo .. lt-1] < pivot`
- `a[lt .. i-1] === pivot`
- `a[i .. gt]` = unexamined
- `a[gt+1 .. hi] > pivot`

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

Partition ပြီးလျှင် ဘယ်ဘက် `[lo, lt - 1]` နှင့် ညာဘက် `[gt + 1, hi]` နှစ်ခုကို ယှဉ်ပါ — အရွယ်သေးသောဘက်ကို `quickSort3Way` ခေါ်ပြီး အကြီးဘက်အတွက် `lo = gt + 1` သို့မဟုတ် `hi = lt - 1` ပြောင်းကာ `while (lo < hi)` ဆက်ပတ်ပါ။ အသေးဘက်သည် အရွယ် $\le n/2$ အမြဲဖြစ်သဖြင့် Stack depth $\le \log_2 n$!

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Stack Depth Proof

Whenever a recursive call is made, its size is $\min(L, R) \le \lfloor (hi - lo)/2 \rfloor$, strictly halving the remaining interval size. Thus the recursion stack depth never exceeds $\lfloor \log_2 n \rfloor + 1 = O(\log n)$, even on adversarial inputs! On all-equal arrays, `lt === lo` and `gt === hi` on the very first pass, terminating immediately in $\Theta(n)$ time and $O(1)$ stack space.

### Reference Implementation

```js
function quickSort3Way(arr) {
  let maxDepth = 0;
  let state = 1337;
  const randInt = (lo, hi) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return lo + (state % (hi - lo + 1));
  };

  function sort(lo, hi, depth) {
    if (depth > maxDepth) maxDepth = depth;
    while (lo < hi) {
      const pIdx = randInt(lo, hi);
      [arr[lo], arr[pIdx]] = [arr[pIdx], arr[lo]];
      const pivot = arr[lo];
      let lt = lo;
      let i = lo + 1;
      let gt = hi;
      while (i <= gt) {
        if (arr[i] < pivot) {
          [arr[lt], arr[i]] = [arr[i], arr[lt]];
          lt += 1;
          i += 1;
        } else if (arr[i] > pivot) {
          [arr[i], arr[gt]] = [arr[gt], arr[i]];
          gt -= 1;
        } else {
          i += 1;
        }
      }
      // Recurse on SMALLER non-empty partition, loop on LARGER partition => O(log n) stack!
      if (lt - lo < hi - gt) {
        if (lo < lt - 1) sort(lo, lt - 1, depth + 1);
        lo = gt + 1;
      } else {
        if (gt + 1 < hi) sort(gt + 1, hi, depth + 1);
        hi = lt - 1;
      }
    }
  }
  sort(0, arr.length - 1, 1);
  return { sorted: arr, maxDepth };
}

// Assertions: all-equal keys & mixed random keys
const dups = Array(5000).fill(7);
const rDups = quickSort3Way(dups);
console.assert(rDups.maxDepth === 1 && rDups.sorted[0] === 7, "All-equal keys finish in 1 pass!");

const mix = Array.from({ length: 1000 }, (_, i) => ((i * 73) % 19) - 9);
const expectMix = [...mix].sort((a, b) => a - b);
const rMix = quickSort3Way(mix);
console.assert(
  rMix.sorted.every((v, i) => v === expectMix[i]),
  "3-way QuickSort exact match",
);
console.assert(rMix.maxDepth <= Math.ceil(Math.log2(1000)) + 1, "Worst-case O(log n) stack!");
```

</details>

---

## Problem 3 (`★★★☆☆` — BFPRT Deterministic $O(n)$ Median-of-Medians & Why Group Size 3 Fails)

**Reference:** _CLRS 4e_ §9.3 & Ex. 9.3-1 · _Erickson_ §1.8 · _DPV_ §2.4

1. BFPRT (Blum-Floyd-Pratt-Rivest-Tarjan) Algorithm တွင် Group Size 5 ကို သုံးလျှင် အနည်းဆုံး $\frac{3}{10}n - 6$ ခု ဖယ်ရှားနိုင်ပြီး $T(n) \le T(\lceil n/5 \rceil) + T(7n/10 + 6) + cn$ ဖြစ်ကာ $\frac{1}{5} + \frac{7}{10} = \frac{9}{10} < 1$ ကြောင့် $T(n) = O(n)$ ဖြစ်ကြောင်း Substitution Method ဖြင့် ပြပါ။
2. **Why Group Size 3 Fails (CLRS Ex. 9.3-1):** Group Size 5 အစား 3 သုံးလိုက်လျှင် Recurrence မည်သို့ ပြောင်းသွားပြီး ဘာကြောင့် $O(n)$ မရတော့ကြောင်း သက်သေပြပါ။
3. Deterministic `bfprtSelect(arr, k)` (0-indexed $k$-th smallest) ကို ရေးသားပြီး စမ်းသပ်ပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

Group size 3 တွင် Group အရေအတွက် $\lceil n/3 \rceil$ ရှိပြီး median-of-medians ထက် ကြီး/ငယ် သေချာသော Group ထက်ဝက်တိုင်းမှ ၂ လုံးစီ ဖယ်နိုင်သည် $\implies$ ဖယ်နိုင်မှု $\approx 2 \cdot \frac{n}{6} = \frac{n}{3}$, ကျန်မှု $\frac{2}{3}n$။ ထိုအခါ $\frac{1}{3} + \frac{2}{3} = 1$!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

- Group size 3: $T(n) = T(n/3) + T(2n/3) + \Theta(n)$ — Level တိုင်းတွင် Work သည် $n$ ဖြစ်နေပြီး အမြင့် $\log_{3/2} n$ ရှိသဖြင့် $\Theta(n \log n)$ ဖြစ်သွားသည်! (Group size 5 သည် $\frac{1}{g} + \frac{3g-1}{4g} < 1 \iff g \ge 5$ ဖြစ်စေသော အငယ်ဆုံး မကိန်းဖြစ်သည်!)

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Proof for Group Size 5 vs Group Size 3

- **Group Size 5:** At least half of the $\lceil n/5 \rceil$ groups have medians $\le x^_$, and each such full group has $3$ elements $\le x^_$. Excluding at most $2$ partial/pivot groups, at least $3(\lceil \frac{1}{2}\lceil n/5 \rceil \rceil - 2) \ge \frac{3n}{10} - 6$ elements are $\le x^_$ (and symmetrically $\ge x^_$). Thus the larger partition has size $\le \frac{7n}{10} + 6$. Guess $T(n) \le dn$:
  $$T(n) \le d\left(\frac{n}{5} + 1\right) + d\left(\frac{7n}{10} + 6\right) + cn = \frac{9}{10}dn + 7d + cn = dn - \left(\frac{1}{10}dn - 7d - cn\right) \le dn$$
  for $d = 20c$ and $n \ge 140$!
- **Group Size 3 Failure:** Median-of-3 gives $2$ elements per half-group $\implies$ at least $\frac{n}{3}$ eliminated, leaving $\frac{2n}{3}$. The recurrence becomes $T(n) \approx T(n/3) + T(2n/3) + cn$. Since $\frac{1}{3} + \frac{2}{3} = 1$, every full tree level sums to $cn$, giving $T(n) = \Omega(n \log n)$! $\blacksquare$

### Reference Implementation

```js
function bfprtSelect(arr, k) {
  if (arr.length <= 5) {
    return [...arr].sort((a, b) => a - b)[k];
  }
  const medians = [];
  for (let i = 0; i < arr.length; i += 5) {
    const chunk = arr.slice(i, i + 5).sort((a, b) => a - b);
    medians.push(chunk[chunk.length >> 1]);
  }
  const pivot = bfprtSelect(medians, medians.length >> 1);
  const lows = [];
  const eqs = [];
  const highs = [];
  for (const x of arr) {
    if (x < pivot) lows.push(x);
    else if (x > pivot) highs.push(x);
    else eqs.push(x);
  }
  if (k < lows.length) return bfprtSelect(lows, k);
  if (k < lows.length + eqs.length) return pivot;
  return bfprtSelect(highs, k - lows.length - eqs.length);
}

const data = Array.from({ length: 127 }, (_, i) => ((i * 53 + 19) % 97) - 40);
const refSorted = [...data].sort((a, b) => a - b);
for (const k of [0, 1, 31, 63, 100, 126]) {
  console.assert(bfprtSelect(data, k) === refSorted[k], `BFPRT mismatch at k=${k}`);
}
```

</details>

---

## Problem 4 (`★★★★☆` — Floyd's $O(n)$ Build-Heap Proof & $O(n \log k)$ $k$-Way Merge)

**Reference:** _CLRS 4e_ §6.3 & Ex. 6.5-9 · _Knuth TAOCP_ Vol. 3 §5.2.3

1. Node $n$ ခုပါ Binary Heap တွင် Height $h$ ရှိသော Node အရေအတွက်သည် $\lceil n / 2^{h+1} \rceil$ ထက် မကျော်ကြောင်း ပြပြီး၊ $\sum_{h=0}^{\infty} \frac{h}{2^h} = 2$ ကို အသုံးပြု၍ `BUILD-HEAP` သည် $O(n)$ ဖြစ်ကြောင်း သက်သေပြပါ။
2. Sorted array $k$ ခု (စုစုပေါင်း element $n$ ခု) ကို Min-Heap ဖြင့် $O(n \log k)$ time, $O(k)$ auxiliary space ဖြင့် ပေါင်းစည်းပေးသော `mergeKSorted(arrays)` ကို ရေးပါ။ _(Database External Merge Sort နှင့် Log Aggregator များ၏ အသက်ဖြစ်သည်။)_

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

$\sum_{h=0}^{\infty} \frac{h}{2^h}$ တွက်ရန် $S = \frac{1}{2} + \frac{2}{4} + \frac{3}{8} + \dots$ ကို $S - \frac{1}{2}S$ နုတ်ကြည့်ပါ — Geometric series $\frac{1}{2} + \frac{1}{4} + \frac{1}{8} + \dots = 1$ ထွက်လာသဖြင့် $S = 2$!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

`mergeKSorted` တွင် Array တစ်ခုစီ၏ ပထမ element `{ val, arrIdx, elemIdx }` $k$ ခုကို Heap ထဲ ထည့်ပြီး `buildMinHeap` ($O(k)$) လုပ်ပါ။ ထို့နောက် Min ကို extract လုပ်တိုင်း ထို array ၏ နောက် element ကို heap root နေရာ အစားထိုးပြီး `siftDown(0)` လုပ်ပါ (extract+insert ၂ ကြိမ်အစား ၁ ကြိမ်တည်း!)။

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Exact $O(n)$ `BUILD-HEAP` Proof

A node at height $h$ sits at the root of a subtree whose left and right subtrees below it pack at least $2^h$ nodes (excluding the rightmost partial path), so at most $\lceil n / 2^{h+1} \rceil$ nodes have height $h$. Sifting down a node of height $h$ takes $O(h)$ work:
$$T(n) \le \sum_{h=0}^{\lfloor \log_2 n \rfloor} \left\lceil \frac{n}{2^{h+1}} \right\rceil \cdot c h \le c n \sum_{h=0}^{\infty} \frac{h}{2^{h+1}} = \frac{cn}{2} \sum_{h=0}^{\infty} \frac{h}{2^h}$$
For $S = \sum_{h=1}^{\infty} \frac{h}{2^h}$, subtracting $\frac{1}{2}S = \sum_{h=1}^{\infty} \frac{h}{2^{h+1}}$ gives $\frac{1}{2}S = \sum_{h=1}^{\infty} \frac{1}{2^h} = 1 \implies S = 2$. Hence $T(n) \le cn = O(n)$! $\blacksquare$

### Reference Implementation (`k`-Way Merge in $O(n \log k)$)

```js
function mergeKSorted(arrays) {
  const heap = [];
  for (let a = 0; a < arrays.length; a += 1) {
    if (arrays[a].length > 0) heap.push({ val: arrays[a][0], a, i: 0 });
  }
  const siftDown = (idx) => {
    const n = heap.length;
    while (true) {
      let best = idx;
      const l = 2 * idx + 1;
      const r = 2 * idx + 2;
      if (l < n && heap[l].val < heap[best].val) best = l;
      if (r < n && heap[r].val < heap[best].val) best = r;
      if (best === idx) break;
      [heap[idx], heap[best]] = [heap[best], heap[idx]];
      idx = best;
    }
  };
  // Floyd's O(k) bottom-up build-heap
  for (let idx = (heap.length >> 1) - 1; idx >= 0; idx -= 1) siftDown(idx);

  const out = [];
  while (heap.length > 0) {
    const top = heap[0];
    out.push(top.val);
    if (top.i + 1 < arrays[top.a].length) {
      heap[0] = { val: arrays[top.a][top.i + 1], a: top.a, i: top.i + 1 };
      siftDown(0);
    } else {
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        siftDown(0);
      }
    }
  }
  return out;
}

const merged = mergeKSorted([[1, 5, 9], [2, 6, 10, 11], [], [0, 3, 5, 12]]);
const expected = [0, 1, 2, 3, 5, 5, 6, 9, 10, 11, 12];
console.assert(
  merged.length === expected.length && merged.every((v, i) => v === expected[i]),
  "k-way merge exact",
);
```

</details>

---

## Problem 5 (`★★★★★` — Senior Engineer Security: Universal Hashing Proof & FKS Perfect Hash Table)

**Reference:** _CLRS 4e_ §11.3.3 & §11.5 · _Mitzenmacher & Upfal_ Ch. 15

Fixed hash function $h(k) = k \bmod m$ သည် Attacker က $m$ ၏ ဆတိုးကိန်း $0, m, 2m, \dots$ များ ပို့လိုက်ရုံဖြင့် HashDoS $O(n)$ per lookup ဖြစ်သွားသည်။

1. Prime $p > U$ နှင့် Random $(a, b) \in \{1,\dots,p-1\} \times \{0,\dots,p-1\}$ ရွေးသော Carter-Wegman family $h_{a,b}(x) = ((ax + b) \bmod p) \bmod m$ သည် **Universal** ($\Pr[h(x) = h(y)] \le 1/m$ for any $x \ne y$) ဖြစ်ကြောင်း သက်သေပြပါ။
2. Static dictionary $S$ ($n$ keys) အတွက် **FKS Two-Level Perfect Hash Table** (`buildPerfectHash(keys)`) ကို ရေးသားပါ — Level-1 တွင် $\sum n_j^2 \le 4n$ ဖြစ်အောင် ရွေးပြီး Level-2 bucket $j$ တိုင်းတွင် Size $n_j^2$ ဖြင့် **Collision = 0 (Guaranteed $O(1)$ Worst-Case Lookup!)** ဖြစ်ကြောင်း စမ်းသပ်ပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

1. $x \ne y \pmod p$ အတွက် $r = (ax + b) \bmod p$ နှင့် $s = (ay + b) \bmod p$ ကို ကြည့်ပါ — $(a, b)$ နှင့် distinct pair $(r, s)$ ကြား Bijection ရှိသည်! ($a = (r-s)(x-y)^{-1} \bmod p$, $b = (r - ax) \bmod p$)။
2. FKS Level-1 တွင် $\mathbb{E}[\sum n_j^2] = n + 2 \sum_{x < y} \Pr[h(x)=h(y)] \le n + 2\binom{n}{2}\frac{1}{m} < 2n$ ($m = n$ တွင်)! Markov's Inequality အရ $\Pr[\sum n_j^2 \ge 4n] \le 1/2$ ဖြစ်သဖြင့် Expected $2$ trials တည်းနှင့် ရသည်!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

Level-2 bucket $j$ ($n_j$ keys) အတွက် $m_j = n_j^2$ ထားလျှင် $\mathbb{E}[\text{collisions}] \le \binom{n_j}{2} \frac{1}{n_j^2} < \frac{1}{2}$ ဖြစ်သဖြင့် တစ်ကြိမ်စမ်းတိုင်း Zero-collision ရနိုင်ခြေ $> 50\%$ ရှိပြီး Expected $< 2$ trials ဖြင့် Collision-free table ရသည်!

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Carter-Wegman Universal Proof

Fix distinct $x \ne y \in \{0, \dots, p-1\}$. Set $r = (ax + b) \bmod p$ and $s = (ay + b) \bmod p$. Since $a \in \{1, \dots, p-1\}$ and $x \not\equiv y \pmod p$, we have $r \ne s$. Conversely, for every ordered pair $(r, s)$ with $r \ne s$, the linear system over field $\mathbb{Z}_p$ has a unique solution $a = (r - s)(x - y)^{-1} \bmod p \ne 0$ and $b = (r - ax) \bmod p$. Hence $(r, s)$ is uniformly distributed over all $p(p-1)$ distinct pairs. For a fixed $r$, at most $\lceil p/m \rceil - 1 \le \frac{p-1}{m}$ distinct values of $s \ne r$ satisfy $s \equiv r \pmod m$. Therefore:
$$\Pr_{a,b}[h_{a,b}(x) = h_{a,b}(y)] \le \frac{p \cdot \frac{p-1}{m}}{p(p-1)} = \frac{1}{m} \quad \blacksquare$$

### Reference Implementation (FKS Two-Level $O(1)$ Worst-Case Perfect Hash)

```js
function buildFksPerfectHash(keys) {
  const n = keys.length;
  const p = 1000003; // Prime > universe
  let seed = 2026;
  const nextRand = (lo, hi) => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return lo + (seed % (hi - lo + 1));
  };
  const hashFn = (a, b, m, x) =>
    Number(((BigInt(a) * BigInt(x) + BigInt(b)) % BigInt(p)) % BigInt(m));

  // Level 1: find h1 with sum(n_j^2) <= 4n
  let a1, b1, buckets;
  while (true) {
    a1 = nextRand(1, p - 1);
    b1 = nextRand(0, p - 1);
    buckets = Array.from({ length: n }, () => []);
    for (const k of keys) buckets[hashFn(a1, b1, n, k)].push(k);
    const sumSq = buckets.reduce((acc, b) => acc + b.length * b.length, 0);
    if (sumSq <= 4 * n) break;
  }

  // Level 2: collision-free secondary table of size n_j^2 per bucket
  const level2 = buckets.map((bk) => {
    if (bk.length === 0) return null;
    if (bk.length === 1) return { a: 0, b: 0, m: 1, slots: [bk[0]] };
    const mj = bk.length * bk.length;
    while (true) {
      const aj = nextRand(1, p - 1);
      const bj = nextRand(0, p - 1);
      const slots = new Array(mj).fill(null);
      let ok = true;
      for (const k of bk) {
        const idx = hashFn(aj, bj, mj, k);
        if (slots[idx] !== null) {
          ok = false;
          break;
        }
        slots[idx] = k;
      }
      if (ok) return { a: aj, b: bj, m: mj, slots };
    }
  });

  const totalSpace = level2.reduce((s, t) => s + (t ? t.m : 0), 0);
  const has = (x) => {
    const t = level2[hashFn(a1, b1, n, x)];
    if (!t) return false;
    return t.slots[hashFn(t.a, t.b, t.m, x)] === x;
  };
  return { has, totalSpace };
}

// Adversarial multiples of n=100 (would all collide in naive k % 100!)
const advKeys = Array.from({ length: 100 }, (_, i) => i * 100);
const fks = buildFksPerfectHash(advKeys);
console.assert(fks.totalSpace <= 400, `Linear O(n) space: ${fks.totalSpace}`);
for (const k of advKeys) console.assert(fks.has(k), `Missing key ${k}`);
console.assert(!fks.has(101) && !fks.has(9999), "Non-members rejected in exact O(1)");
```

</details>

---

## Module 2 Mastery Self-Audit

- [ ] Randomized QuickSort ၏ $\frac{2}{j-i+1}$ Indicator-variable သက်သေပြချက်ကို အလွတ်ရေးပြနိုင်ပြီ။
- [ ] Duplicate-heavy data နှင့် Worst-case Stack overflow ကို 3-Way Partition + Tail-Call Elimination ဖြင့် ကာကွယ်တတ်ပြီ။
- [ ] BFPRT တွင် Group Size 5 ဘာကြောင့် $O(n)$ ဖြစ်ပြီး Group Size 3 ဘာကြောင့် ကျရှုံးကြောင်း ရှင်းပြနိုင်ပြီ။
- [ ] Floyd's `BUILD-HEAP` $O(n)$ proof နှင့် $k$-Way Merge Heap ကို ကိုယ်တိုင် ရေးတတ်ပြီ။
- [ ] Universal Hashing နှင့် FKS Perfect Hashing ဘာကြောင့် HashDoS ကို အမြစ်ပြတ် ဖယ်ရှားနိုင်ကြောင်း သက်သေပြနိုင်ပြီ။
