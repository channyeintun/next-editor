# Module 2 · Order and lookup

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/06) · [မှတ်စု](../algorithm-design-review.html#notes/06) · [ပုစ္ဆာစာအုပ်](./README.md)

## လေးခုမြောက်ကို ရှာမယ်

ပြိုင်ပွဲပြီးချိန်တွေက `9 4 7 4 6 8 4` မိနစ်။ လူလေးယောက်ကို ဆု ပေးမယ်။ ၄ မိနစ်နဲ့ ပြီးသူတွေကို အုပ်စုတစ်စုအဖြစ် အရင်ထုတ်လိုက်ရင် ကျန်တဲ့သူတွေထဲက ဘယ်အဆင့်ကို ရှာဖို့ လိုသေးလဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

လေးမိနစ်နဲ့ ပြီးတဲ့သူ သုံးယောက်။ တစ်ယောက်ပဲ လိုတော့တယ်။ သူတို့ထက် နောက်ကျသူတွေထဲက အစောဆုံးသူ ၆ မိနစ်ကို ရှာရမယ်။ pivot နဲ့ တူတဲ့သူ အားလုံးကို ရေတွက်ခဲ့လို့ လေးခုမြောက်ကနေ ပထမတစ်ခုကို ရှာဖို့ ပြောင်းနိုင်တာ။

</details>

**တစ်ချက် ပြောင်းမယ်။** ၆ ကို ၄ ပြောင်းပါ။ ဘယ်ဘက်ကိုမှ ဆက်ရှာစရာ မလိုတော့တာ ဘယ်အချက်က ပြောပြလဲ။ လေးယောက်ကြားက အစဉ်ကိုပါ သိချင်ရင် အချိန်တစ်ခုတည်းနဲ့ လုံလောက်သလား။

<details>
<summary>ပြောင်းပြီးရင်</summary>

အငယ်ဆုံးအချိန် ၄ မိနစ်ရသူ လေးယောက်တိတိ ဖြစ်ပြီ။ သူတို့အချင်းချင်း အစဉ်ခွဲဖို့ တခြား စည်းကမ်းတစ်ခု လိုတယ်။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [05](../algorithm-design-review.html#05) · [06](../algorithm-design-review.html#06) · [07](../algorithm-design-review.html#07) · [08](../algorithm-design-review.html#08)

## Proof & Complexity notes

| Algorithm / Theorem         | အဓိက သင်္ချာအချက်                                                                                          | Worst vs Expected Bound                          |
| :-------------------------- | :----------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| **Randomized quicksort**    | Distinct ranks $i<j$, uniform pivot within each subarray. $\Pr[z_i\text{ compared to }z_j]=2/(j-i+1)$. | Expected $O(n\log n)$, worst $O(n^2)$            |
| **3-way partition**         | Group smaller, equal, larger keys. Skip the equal block on both recursive calls.                       | All keys equal gives one $\Theta(n)$ pass.       |
| **BFPRT Median-of-Medians** | $T(n) \le T(\lceil n/5 \rceil) + T(7n/10 + 6) + O(n)$ ($0.2 + 0.7 = 0.9 < 1$)                          | **Deterministic Worst-Case $O(n)$**              |
| **Bottom-up heap**          | At most $\lfloor n/2^h\rfloor$ nodes can descend $h$ levels. Sum over $h\ge1$.                         | $\Theta(n)$ time                                 |
| **Universal & FKS Hashing** | $\Pr_{h \in \mathcal{H}}[h(x)=h(y)] \le \frac{1}{m}$, Level-2 size $n_j^2$                             | Universal $O(1)$ exp · FKS **$O(1)$ worst-case** |

---

## Problem 1 · Randomized QuickSort Indicator-Variable Comparison Proof

ပြန်ကြည့်ဖို့ [05](../algorithm-design-review.html#notes/05)

_CLRS 4e_ §7.4.2 · _Motwani & Raghavan_ §1.1 · _Roughgarden_ Pt. 1 Ch. 5

Distinct keys $n$ ခုကို Sorted order ဖြင့် $z_1 < z_2 < \dots < z_n$ ဟု နာမည်ပေးထားပါစေ။ Randomized QuickSort တွင် —

1. $z_i$ နှင့် $z_j$ ($i < j$) နှစ်ခုသည် တစ်သက်လုံး အများဆုံး **၁ ကြိမ်သာ** ယှဉ်ခံရကြောင်း ရှင်းပြပါ။
2. ၎င်းတို့ ၂ ခု ယှဉ်ခံရမည့် ဖြစ်နိုင်ခြေသည် တိတိကျကျ $\Pr[X_{ij} = 1] = \frac{2}{j - i + 1}$ ဖြစ်ကြောင်း သက်သေပြပါ။
3. Linearity of Expectation ဖြင့် Expected total comparisons $\mathbb{E}[X] = 2(n+1)H_n - 4n \le 2n \ln n$ ကို အတိအကျ တွက်ထုတ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Sub-range $Z_{ij} = \{z_i, z_{i+1}, \dots, z_j\}$ ထဲမှ **ပထမဆုံး Pivot အဖြစ် အရွေးခံရသော** ဒြပ်စင် $p$ ကို ကြည့်ပါ။ $p$ သည် $z_i$ သို့မဟုတ် $z_j$ ဖြစ်လျှင် ဘာဖြစ်မည်နည်း။ ကြားထဲမှ $z_k$ ($i < k < j$) ဖြစ်လျှင် ဘာဖြစ်မည်နည်း။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

$Z_{ij}$ ထဲတွင် ဒြပ်စင် $j - i + 1$ ခု ရှိပြီး အားလုံး ပထမဆုံး Pivot ဖြစ်နိုင်ခြေ တူညီသည်။ $z_i$ နှင့် $z_j$ ယှဉ်ခံရခြင်း $\iff$ ပထမဆုံး Pivot သည် $z_i$ သို့မဟုတ် $z_j$ ဖြစ်ခြင်း ($\frac{2}{j-i+1}$)။ ထို့နောက် $k = j - i$ ပြောင်းပြီး ပေါင်းပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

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

## Problem 2 · Dutch National Flag 3-Way QuickSort & Tail-Call Stack Guard

ပြန်ကြည့်ဖို့ [05](../algorithm-design-review.html#notes/05)

_Sedgewick & Wayne_ §2.3 · _CLRS 4e_ Problem 7-2 & 7-4

Standard 2-way Lomuto QuickSort သည် `new Array(10000).fill(7)` ကဲ့သို့ Duplicate များသော input တွင် Pivot ဘယ်/ညာ မညီတော့ဘဲ $\Theta(n^2)$ ကျဆင်းကာ Call Stack overflow ဖြစ်နိုင်သည်။

1. Dijkstra ၏ **3-Way Dutch National Flag Partition** (`lt`, `i`, `gt` invariants) ကို အသုံးပြုပြီး Randomized 3-Way QuickSort ကို ရေးပါ။
2. **Tail-Call Elimination (CLRS Problem 7-4):** Subarray အသေးဘက်ကိုသာ Recurse လုပ်ပြီး အကြီးဘက်ကို `while` loop ဖြင့် ဆက်သွားစေခြင်းဖြင့် Worst-case Call Stack Depth သည် အမြဲ $O(\log n)$ အောက် ရှိကြောင်း သက်သေပြ၍ ကုဒ်ထဲ ထည့်သွင်းပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

3-way partition invariant (`[lo..hi]`):

- `a[lo .. lt-1] < pivot`
- `a[lt .. i-1] === pivot`
- `a[i .. gt]` = unexamined
- `a[gt+1 .. hi] > pivot`

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Partition ပြီးလျှင် ဘယ်ဘက် `[lo, lt - 1]` နှင့် ညာဘက် `[gt + 1, hi]` နှစ်ခုကို ယှဉ်ပါ — အရွယ်သေးသောဘက်ကို `quickSort3Way` ခေါ်ပြီး အကြီးဘက်အတွက် `lo = gt + 1` သို့မဟုတ် `hi = lt - 1` ပြောင်းကာ `while (lo < hi)` ဆက်ပတ်ပါ။ အသေးဘက်သည် အရွယ် $\le n/2$ အမြဲဖြစ်သဖြင့် Stack depth $\le \log_2 n$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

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

## Problem 3 · Deterministic selection and the limits of the recurrence

ပြန်ကြည့်ဖို့ [06](../algorithm-design-review.html#notes/06)

_CLRS 4e_ §9.3 & Ex. 9.3-1 · _Erickson_ §1.8 · _DPV_ §2.4

1. BFPRT (Blum-Floyd-Pratt-Rivest-Tarjan) Algorithm တွင် Group Size 5 ကို သုံးလျှင် အနည်းဆုံး $\frac{3}{10}n - 6$ ခု ဖယ်ရှားနိုင်ပြီး $T(n) \le T(\lceil n/5 \rceil) + T(7n/10 + 6) + cn$ ဖြစ်ကာ $\frac{1}{5} + \frac{7}{10} = \frac{9}{10} < 1$ ကြောင့် $T(n) = O(n)$ ဖြစ်ကြောင်း Substitution Method ဖြင့် ပြပါ။
2. အုပ်စုတစ်စုကို သုံးခုစီ ပြောင်းလိုက်ရင် အရင် သက်သေထဲက ဘယ်အဆင့် မရတော့တာလဲ။ အထက်ကန့်သတ်ချက်တစ်ခုနဲ့ အောက်ကန့်သတ်ချက်တစ်ခုကို ခွဲပြပါ။
3. Deterministic `bfprtSelect(arr, k)` (0-indexed $k$-th smallest) ကို ရေးသားပြီး စမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Group size 3 တွင် Group အရေအတွက် $\lceil n/3 \rceil$ ရှိပြီး median-of-medians ထက် ကြီး/ငယ် သေချာသော Group ထက်ဝက်တိုင်းမှ ၂ လုံးစီ ဖယ်နိုင်သည် $\implies$ ဖယ်နိုင်မှု $\approx 2 \cdot \frac{n}{6} = \frac{n}{3}$, ကျန်မှု $\frac{2}{3}n$။ ထိုအခါ $\frac{1}{3} + \frac{2}{3} = 1$!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- သုံးခုစီခွဲရင် $n/3$ နဲ့ $2n/3$ ပေါင်းတာ $n$ ပဲ။ အပေါ်က $T(n)\le dn$ အစားထိုးနည်းမှာ $cn$ အတွက် ဘယ်လောက် နေရာကျန်လဲ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Proof for Group Size 5 vs Group Size 3

- **Group Size 5:** At least half of the $\lceil n/5 \rceil$ groups have medians $\le x^{\star}$, and each such full group has $3$ elements $\le x^{\star}$. Excluding at most $2$ partial/pivot groups, at least $3(\lceil \frac{1}{2}\lceil n/5 \rceil \rceil - 2) \ge \frac{3n}{10} - 6$ elements are $\le x^{\star}$ (and symmetrically $\ge x^{\star}$). Thus the larger partition has size $\le \frac{7n}{10} + 6$. Guess $T(n) \le dn$:
  $$T(n) \le d\left(\frac{n}{5} + 1\right) + d\left(\frac{7n}{10} + 6\right) + cn = \frac{9}{10}dn + 7d + cn = dn - \left(\frac{1}{10}dn - 7d - cn\right) \le dn$$
  for $d\ge 20c$ and $n\ge 140$, choosing $d$ large enough to cover the finitely many smaller inputs.
- **Groups of three.** A single round gives only $T(n)\le T(\lceil n/3\rceil)+T(2n/3+O(1))+O(n)$. The two fractions add to one, so this substitution cannot absorb a further linear term. The comparison recurrence gives an $O(n\log n)$ upper bound. A lower bound on the algorithm would need to show that the costly recursive cases really occur together. This argument leaves that question open.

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

## Problem 4 · Floyd's $O(n)$ Build-Heap Proof & $O(n \log k)$ $k$-Way Merge

ပြန်ကြည့်ဖို့ [07](../algorithm-design-review.html#notes/07)

_CLRS 4e_ §6.3 & Ex. 6.5-9 · _Knuth TAOCP_ Vol. 3 §5.2.3

1. Heap ကို ၁ ကနေ နံပါတ်တပ်ပါ။ အောက်ကို အနည်းဆုံး $h$ ဆင့် ဆင်းနိုင်တဲ့ node အရေအတွက်ကို ရေပြီး `BUILD-HEAP` က $O(n)$ အတွင်း ပြီးတာ သက်သေပြပါ။
2. Sorted array $k$ ခု (စုစုပေါင်း element $n$ ခု) ကို Min-Heap ဖြင့် $O(n \log k)$ time, $O(k)$ auxiliary space ဖြင့် ပေါင်းစည်းပေးသော `mergeKSorted(arrays)` ကို ရေးပါ။ _(Database External Merge Sort နှင့် Log Aggregator များ၏ အသက်ဖြစ်သည်။)_

<details>
<summary>အရိပ်အမြွက် ၁</summary>

နေရာ $i$ ကနေ ဘယ်ဘက်ကိုပဲ $h$ ဆင့် ဆင်းရင် $2^h i$ ကို ရောက်တယ်။ $n=9$ မှာ တစ်ဆင့်၊ နှစ်ဆင့်၊ သုံးဆင့်အထိ ဆင်းနိုင်တဲ့ နေရာတွေကို သီးခြား ရေပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

`mergeKSorted` တွင် Array တစ်ခုစီ၏ ပထမ element `{ val, arrIdx, elemIdx }` $k$ ခုကို Heap ထဲ ထည့်ပြီး `buildMinHeap` ($O(k)$) လုပ်ပါ။ ထို့နောက် Min ကို extract လုပ်တိုင်း ထို array ၏ နောက် element ကို heap root နေရာ အစားထိုးပြီး `siftDown(0)` လုပ်ပါ (extract+insert ၂ ကြိမ်အစား ၁ ကြိမ်တည်း!)။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Counting the work of `BUILD-HEAP`

In a one-based complete binary heap, node $i$ has a descendant $h$ levels below it exactly when $2^h i\le n$. Count a node once for each level it could descend. For nine items the counts are 4, 2, 1. That gives at most seven downward moves. In general,

$$
\sum_{h=1}^{\lfloor\log_2 n\rfloor}\left\lfloor\frac{n}{2^h}\right\rfloor
\le n\sum_{h=1}^{\infty}2^{-h}=n.
$$

The bottom-up pass also visits every internal node once, so total work is $\Theta(n)$. This counts descent levels. A single level can require multiple key comparisons.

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

## Problem 5 · A two-level dictionary for a fixed set of ticket numbers

ပြန်ကြည့်ဖို့ [08](../algorithm-design-review.html#notes/08)

_CLRS 4e_ Ch. 11 · [MIT 6.046J L8, universal and perfect hashing](https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/5e4c05ec33ad4e733c1e6a247f21d1de_MIT6_046JS15_lec08.pdf)

လက်မှတ်နံပါတ်တွေကို အံဆွဲ ၁၀၀ ထဲမှာ သိမ်းမယ်။ နံပါတ်တိုင်း ၀၀ နဲ့ ဆုံးရင် နောက်ဆုံးနှစ်လုံးနဲ့ အံဆွဲရွေးတာက အားလုံးကို တစ်အံတည်း ပို့မိမယ်။ သိမ်းမယ့် နံပါတ်တွေကို ကြိုသိထားရင် အံခွဲတွေ ဘယ်လို ချမလဲ။

1. Prime $p > U$ နှင့် Random $(a, b) \in \{1,\dots,p-1\} \times \{0,\dots,p-1\}$ ရွေးသော Carter-Wegman family $h_{a,b}(x) = ((ax + b) \bmod p) \bmod m$ သည် **Universal** ($\Pr[h(x) = h(y)] \le 1/m$ for any $x \ne y$) ဖြစ်ကြောင်း သက်သေပြပါ။
2. Static dictionary $S$ ($n$ keys) အတွက် **FKS Two-Level Perfect Hash Table** (`buildFksPerfectHash(keys)`) ကို ရေးသားပါ — Level-1 တွင် $\sum n_j^2 \le 4n$ ဖြစ်အောင် ရွေးပြီး Level-2 bucket $j$ တိုင်းတွင် Size $n_j^2$ ဖြင့် **Collision = 0 (Guaranteed $O(1)$ Worst-Case Lookup!)** ဖြစ်ကြောင်း စမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $x \ne y \pmod p$ အတွက် $r = (ax + b) \bmod p$ နှင့် $s = (ay + b) \bmod p$ ကို ကြည့်ပါ — $(a, b)$ နှင့် distinct pair $(r, s)$ ကြား Bijection ရှိသည်! ($a = (r-s)(x-y)^{-1} \bmod p$, $b = (r - ax) \bmod p$)။
2. FKS Level-1 တွင် $\mathbb{E}[\sum n_j^2] = n + 2 \sum_{x < y} \Pr[h(x)=h(y)] \le n + 2\binom{n}{2}\frac{1}{m} < 2n$ ($m = n$ တွင်)! Markov's Inequality အရ $\Pr[\sum n_j^2 \ge 4n] \le 1/2$ ဖြစ်သဖြင့် Expected $2$ trials တည်းနှင့် ရသည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Level-2 bucket $j$ ($n_j$ keys) အတွက် $m_j = n_j^2$ ထားလျှင် $\mathbb{E}[\text{collisions}] \le \binom{n_j}{2} \frac{1}{n_j^2} < \frac{1}{2}$ ဖြစ်သဖြင့် တစ်ကြိမ်စမ်းတိုင်း Zero-collision ရနိုင်ခြေ $> 50\%$ ရှိပြီး Expected $< 2$ trials ဖြင့် Collision-free table ရသည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Carter-Wegman Universal Proof

Fix distinct $x \ne y \in \{0, \dots, p-1\}$. Set $r = (ax + b) \bmod p$ and $s = (ay + b) \bmod p$. Since $a \in \{1, \dots, p-1\}$ and $x \not\equiv y \pmod p$, we have $r \ne s$. Conversely, for every ordered pair $(r, s)$ with $r \ne s$, the linear system over field $\mathbb{Z}_p$ has a unique solution $a = (r - s)(x - y)^{-1} \bmod p \ne 0$ and $b = (r - ax) \bmod p$. Hence $(r, s)$ is uniformly distributed over all $p(p-1)$ distinct pairs. For a fixed $r$, at most $\lceil p/m \rceil - 1 \le \frac{p-1}{m}$ distinct values of $s \ne r$ satisfy $s \equiv r \pmod m$. Therefore:
$$\Pr_{a,b}[h_{a,b}(x) = h_{a,b}(y)] \le \frac{p \cdot \frac{p-1}{m}}{p(p-1)} = \frac{1}{m} \quad \blacksquare$$

### A small reproducible dictionary

The probability calculation above assumes independent uniform samples. The fixed generator below makes the exercise repeatable. It can run out of attempts. Feed it small sets of distinct integers from the stated universe. Once built, the dictionary needs at most two table probes, followed by checking the actual key.

```js
function buildFksPerfectHash(keys) {
  const n = keys.length;
  const p = 1000003;
  const inRange = (x) => Number.isInteger(x) && 0 <= x && x < p;
  if (!keys.every(inRange) || new Set(keys).size !== n) {
    throw new RangeError("Expected distinct integers from 0 through 1000002");
  }
  if (n === 0) return { has: () => false, totalSpace: 0 };
  let remaining = 100 * (n + 1);
  function countTrial() {
    if (--remaining < 0) throw new Error("No table found within the exercise budget");
  }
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
    countTrial();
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
      countTrial();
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
    if (!inRange(x)) return false;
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
console.assert(!fks.has(-1) && !fks.has(1.25) && !fks.has(1000003));
console.assert(!buildFksPerfectHash([]).has(1));
```

</details>

---

## Module 2 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Randomized QuickSort ၏ $\frac{2}{j-i+1}$ Indicator-variable သက်သေပြချက်ကို အလွတ်ရေးပြနိုင်ပြီ။
- [ ] တန်ဖိုးတူတဲ့ အုပ်စုကို တစ်ခါတည်း ထုတ်ပြီး ပိုငယ်တဲ့ဘက်ပဲ ထပ်ခေါ်ရတဲ့ အကြောင်း ရှင်းပြနိုင်တယ်။
- [ ] အုပ်စု ငါးခုစီနဲ့ ရတဲ့ linear bound ကို သုံးခုစီနဲ့ ဘာလို့ တိုက်ရိုက် သက်သေပြလို့ မရသလဲ ပြောနိုင်တယ်။
- [ ] Floyd's `BUILD-HEAP` $O(n)$ proof နှင့် $k$-Way Merge Heap ကို ကိုယ်တိုင် ရေးတတ်ပြီ။
- [ ] အံခွဲအရွယ် စုစုပေါင်းနဲ့ နံပါတ်တစ်ခု ရှာရတဲ့ ကုန်ကျစရိတ် ဘာကွာလဲ ပြနိုင်တယ်။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
