# Module 5 · Dynamic programming

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/18) · [မှတ်စု](../algorithm-design-review.html#notes/18) · [ပုစ္ဆာစာအုပ်](./README.md)

## တစ်ပုံးကို နှစ်ခါ ရောင်းမိလား

နှစ်ကီလို ပုံးတစ်ပုံးက ငါးမှတ်တန်တယ်။ ဒီတစ်ပုံးတည်းပဲ ရှိတယ်။ လှည်းက လေးကီလို ဆံ့တယ်။ ဇယားကို `0 0 0 0 0` နဲ့ စပြီး ၂၊ ၃၊ ၄ ကီလို အစဉ်အတိုင်း ဖြည့်ရင် ဘယ်အကွက်မှာ အမှား စမလဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

နှစ်ကီလိုမှာ ၅ မှတ် ရေးမယ်။ သုံးကီလိုမှာလည်း ၅ မှတ်။ လေးကီလိုမှာ နှစ်ကီလိုအကွက်ကို ပြန်ဖတ်လိုက်ရင် အသစ်ထည့်ထားတဲ့ ၅ မှတ် ထပ်ပါသွားပြီး ၁၀ ဖြစ်သွားမယ်။ ပုံးက တစ်ပုံးတည်း ရှိတာ။ ၄၊ ၃၊ ၂ အစဉ်နဲ့ နောက်ပြန်ဖြည့်ရင် မှန်တဲ့ `0 0 5 5 5` ကို ရမယ်။

</details>

**တစ်ချက် ပြောင်းမယ်။** ဒီပုံးမျိုး အကန့်အသတ်မရှိ ယူလို့ရရင် အမှားလို့ ခုနက သတ်မှတ်ခဲ့တဲ့ ရလဒ်က ဘာဖြစ်သွားမလဲ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

ပုံးနှစ်ပုံး တကယ်ယူခွင့် ရသွားတော့ ၁၀ မှတ်က မှန်ပြီ။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [16](../algorithm-design-review.html#16) · [17](../algorithm-design-review.html#17) · [18](../algorithm-design-review.html#18) · [19](../algorithm-design-review.html#19)

## DP Design Checklist (Erickson's 2-Step Recipe)

| အဆင့်                       | မေးရမည့် မေးခွန်း                                                           | အဖြစ်များသော အမှား                                                   |
| :------------------------ | :---------------------------------------------------------------------- | :----------------------------------------------------------------- |
| **1. Subproblem Spec**    | `dp[...]` ၏ အတိအကျ အဓိပ္ပာယ်က ဘာလဲ (English/Burmese စာကြောင်း ၁ ကြောင်း)?      | State အဓိပ္ပာယ် မရှင်းဘဲ Loop အရင်ရေးခြင်း                                 |
| **2. Recurrence & DAG**   | Dependency graph သည် **Acyclic (DAG)** ဖြစ်ရဲ့လား?                          | Cyclic dependency သို့မဟုတ် Longest Simple Path တွင် Subproblem မလွတ်လပ်ခြင်း |
| **3. Fill Order & Space** | Topological order အတိုင်း Table ဖြည့်နိုင်လား? Rolling array / Hirschberg လိုလား? | 0/1 Knapsack 1D array ကို ဘယ်မှညာ ဖြည့်မိခြင်း (Unbounded ဖြစ်သွား!)         |
| **4. Input-Size Honesty** | $O(nW)$ သည် Pseudo-polynomial ဖြစ်ကြောင်း သတိပြုမိလား?                        | Capacity $W = 10^{12}$ ကို Table ဆောက်မိခြင်း (OOM!)                    |

---

## Problem 1 · Why Shortest Path Has Optimal Substructure While Longest Simple Path Fails

ပြန်ကြည့်ဖို့ [16](../algorithm-design-review.html#notes/16)

_CLRS 4e_ §14.3 (Fig. 14.4) · _Erickson_ Ch. 3

4-node directed graph $V = \{q, r, s, t\}$ တွင် edges $q \leftrightarrow r$, $r \leftrightarrow t$, $t \leftrightarrow s$, $s \leftrightarrow q$ (2-way square cycle!) ရှိသည် ဆိုပါစို့။

1. **Unweighted Longest Simple Path Fails Optimal Substructure:** $q \to t$ သို့ အရှည်ဆုံး Simple Path သည် $q \to r \to t$ (length 2) သို့မဟုတ် $q \to s \to t$ (length 2) ဖြစ်သော်လည်း၊ $q \to r$ ၏ အရှည်ဆုံး Simple Path ($q \to s \to t \to r$, length 3) နှင့် $r \to t$ ၏ အရှည်ဆုံး Simple Path ($r \to q \to s \to t$, length 3) ကို ပေါင်းလိုက်လျှင် ဘာဖြစ်သွားသနည်း ရှင်းပြပါ။
2. ဘာကြောင့် Shortest Simple Path (No negative cycles) တွင်မူ Subpath နှစ်ခုက Vertex တစ်ခု မျှဝေမိလျှင် Cut-and-paste လုပ်ပြီး ပိုတိုအောင် ဖြတ်နိုင်သဖြင့် Optimal Substructure အမြဲ မှန်သနည်း သက်သေပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Longest Simple Path တွင် Subproblem နှစ်ခုသည် Vertex resource ကို **မျှဝေသုံးစွဲနေရသည် (not independent!)** — ဘယ်ဘက် subpath တွင် $s, t$ ကို သုံးလိုက်လျှင် ညာဘက် subpath တွင် ထပ်သုံးခွင့် မရှိတော့ပါ!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Shortest Path တွင် $s \rightsquigarrow u$ နှင့် $u \rightsquigarrow t$ နှစ်ခုလုံး အတိုဆုံးဖြစ်နေပြီး ၎င်းတို့က တခြား vertex $w$ တွင် ဆုံမိခဲ့လျှင် $w \rightsquigarrow u \rightsquigarrow w$ cycle (weight $\ge 0$) ကို ဖြတ်ထုတ်လိုက်နိုင်သဖြင့် ပိုမရှည်သွားပါ — ထို့ကြောင့် Non-negative shortest path တွင် Vertex collision သည် ပြဿနာ မဖြစ်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

1. **Failure of Optimal Substructure (CLRS §14.3):** On the bidirectional 4-cycle $q \leftrightarrow r \leftrightarrow t \leftrightarrow s \leftrightarrow q$:
   - The longest simple path $q \rightsquigarrow t$ has length $2$ (e.g., $q \to r \to t$).
   - If Longest Simple Path had optimal substructure, its subpaths $q \rightsquigarrow r$ and $r \rightsquigarrow t$ would each be longest simple paths between their endpoints.
   - Yet the longest simple path $q \rightsquigarrow r$ is $q \to s \to t \to r$ (length 3), and $r \rightsquigarrow t$ is $r \to q \to s \to t$ (length 3). Concatenating them reuses $q, s, t$ — **violating simplicity!** The subproblems are **not independent** because they compete for the shared pool of unvisited vertices (which is why Held-Karp TSP in Problem 5 MUST encode the visited subset `mask` inside the DP state!).
2. **Why Shortest Path Succeeds:** Suppose $P = P_1 \cdot P_2$ ($s \rightsquigarrow u \rightsquigarrow t$) is a shortest path in a graph with no negative cycles. If a strictly shorter path $P_1'$ from $s$ to $u$ existed, then $P_1' \cdot P_2$ would be a walk from $s$ to $t$ with strictly smaller weight; deleting any non-negative cycle from $P_1' \cdot P_2$ yields a simple path strictly shorter than $P$ — contradiction! $\blacksquare$

</details>

---

## Problem 2 · Weighted Interval Scheduling in $O(n \log n)$ with Solution Reconstruction

ပြန်ကြည့်ဖို့ [16](../algorithm-design-review.html#notes/16)

_Kleinberg & Tardos_ §6.1–6.2

Job တစ်ခုစီတွင် `(id, start, end, weight)` ရှိသည်။ Unweighted Greedy EFT သည် Weight ကြီးသော Job ကို ကျော်သွားနိုင်သဖြင့် ကျရှုံးသည်။

1. Finish time အတိုင်း စီပြီး Job $j$ မတိုင်မီ ပြီးသွားသော နောက်ဆုံး Compatible job $p(j)$ ကို Binary Search ဖြင့် ရှာကာ Recurrence $\text{OPT}(j) = \max\big(w_j + \text{OPT}(p(j)),\; \text{OPT}(j-1)\big)$ ကို $O(n \log n)$ ဖြင့် တွက်ပါ။
2. `OPT` Table မှ **ရွေးချယ်လိုက်သော Job IDs အစစ်** ကို Backtrack ပြန်ထုတ်ပေးသော `weightedIntervalScheduling(jobs)` ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1-indexed `dp[0..n]` (`dp[0] = 0`) ထားပါ။ Job $j$ (0-indexed `sorted[j-1]`) အတွက် `ends[0..j-2]` ထဲတွင် `end <= sorted[j-1].start` ဖြစ်သည့် အကြီးဆုံး index ကို Binary Search ဖြင့် ရှာပြီး `p[j]` (1-indexed, မရှိလျှင် `0`) သတ်မှတ်ပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Reconstruction: `let j = n; while (j > 0)`: အကယ်၍ `sorted[j-1].weight + dp[p[j]] >= dp[j-1]` ဖြစ်လျှင် `sorted[j-1]` ကို ရွေးပြီး `j = p[j]` သို့ ခုန်ပါ၊ မဟုတ်လျှင် `j -= 1` သို့ ဆုတ်ပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Correctness & Complexity

Every optimal subset of $\{1, \dots, j\}$ either **excludes** $j$ (optimal value $\text{OPT}(j-1)$) or **includes** $j$, which eliminates all intervals overlapping $j$ and leaves exactly $\{1, \dots, p(j)\}$ available (optimal value $w_j + \text{OPT}(p(j))$). Sorting + $n$ binary searches take $O(n \log n)$; DP fill and backtracking take $O(n)$!

### Reference Implementation

```js
// Ties take the last job here. The fair example skips it. Both choices are optimal.
function weightedIntervalScheduling(jobs) {
  const sorted = [...jobs].sort((a, b) => a.end - b.end);
  const n = sorted.length;
  const p = new Int32Array(n + 1);
  for (let j = 1; j <= n; j += 1) {
    const start = sorted[j - 1].start;
    let lo = 0;
    let hi = j - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid].end <= start) lo = mid + 1;
      else hi = mid;
    }
    p[j] = lo; // count of compatible jobs before j (1-indexed last compatible, or 0)
  }

  const dp = new Array(n + 1).fill(0);
  for (let j = 1; j <= n; j += 1) {
    dp[j] = Math.max(dp[j - 1], sorted[j - 1].weight + dp[p[j]]);
  }

  const chosen = [];
  for (let j = n; j > 0;) {
    if (sorted[j - 1].weight + dp[p[j]] >= dp[j - 1]) {
      chosen.push(sorted[j - 1].id);
      j = p[j];
    } else {
      j -= 1;
    }
  }
  chosen.reverse();
  return { maxWeight: dp[n], chosen };
}

const wis = weightedIntervalScheduling([
  { id: "J1", start: 0, end: 3, weight: 2 },
  { id: "J2", start: 1, end: 5, weight: 4 },
  { id: "J3", start: 4, end: 7, weight: 5 },
  { id: "J4", start: 2, end: 8, weight: 7 },
  { id: "J5", start: 6, end: 9, weight: 2 },
  { id: "J6", start: 7, end: 10, weight: 1 },
]);
console.assert(
  wis.maxWeight === 8 && wis.chosen.join(",") === "J1,J3,J6",
  "Optimal weight 8 = J1(2)+J3(5)+J6(1)",
);
```

</details>

---

## Problem 3 · Edit Distance $O(\min(m,n))$ Space & $O(n \log n)$ Patience-Sorting LIS

ပြန်ကြည့်ဖို့ [17](../algorithm-design-review.html#notes/17)

_Kleinberg & Tardos_ §6.6–6.7 · _DPV_ §6.3 · _CLRS 4e_ §14.4

1. **Linear-Space Edit Distance (`editDistanceLinearSpace(a, b)`):** Levenshtein Edit Distance (insert = 1, delete = 1, substitute = 1) ကို $O(mn)$ table အစား **2-row Rolling Array** ဖြင့် $O(\min(m, n))$ space တည်းနှင့် တွက်ပါ။ _(Hirschberg 1975 ၏ Divide-and-Conquer midpoint splitting ဖြင့် Alignment path ကိုပါ $O(m+n)$ space ဖြင့် ပြန်ဖော်နိုင်ပုံကို ရှင်းပြပါ။)_
2. **$O(n \log n)$ Longest Increasing Subsequence (`lisFast(nums)`):** `tails[len]` = အရှည် `len + 1` ရှိသော Increasing subsequence များအားလုံးထဲမှ **အငယ်ဆုံး နောက်ဆုံးကိန်း** ဟူသော Invariant ကို သုံး၍ Binary Search ဖြင့် $O(n \log n)$ တွက်ပြီး Actual LIS sequence ကိုပါ ပြန်ထုတ်ပေးပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. String နှစ်ခုထဲမှ အတိုဆုံးကို Column (`b`) ထားပါ။ `prev[0..n]` နှင့် `curr[0..n]` array နှစ်ခုသာ သုံးပြီး Row တစ်ခုပြီးတိုင်း Swap လုပ်ပါ။
2. `lisFast`: `tailsIdx[len]` တွင် value အစား **index** ကို သိမ်းပြီး `parent[i] = tailsIdx[pos - 1]` ချိတ်ထားလျှင် နောက်ဆုံး `tailsIdx[tailsIdx.length - 1]` မှ `parent` အတိုင်း ပြန်လိုက်ရုံဖြင့် Exact LIS ရသည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

For reconstruction, split the longer input at index `mid`. Compute distances to each prefix of the other input from `a.slice(0, mid)`. Work backwards from the end using `a.slice(mid)` to price the remaining suffixes. A split $j^{\star}$ minimizing $f[j]+g[n-j]$ lies on an optimal path. Recurse on those two rectangles, releasing the old rows first. Their combined area roughly halves at each level, giving $O(mn)$ time and $O(m+n)$ space including the recovered alignment.

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Reference Implementation

```js
function editDistanceLinearSpace(a, b) {
  if (a.length < b.length) [a, b] = [b, a]; // ensure b is shorter => O(min(m,n)) space
  const m = a.length;
  const n = b.length;
  let prev = Int32Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Int32Array(n + 1);
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function lisFast(nums) {
  const n = nums.length;
  if (n === 0) return [];
  const tailsIdx = [];
  const parent = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i += 1) {
    let lo = 0;
    let hi = tailsIdx.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (nums[tailsIdx[mid]] < nums[i]) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) parent[i] = tailsIdx[lo - 1];
    tailsIdx[lo] = i;
  }
  const seq = [];
  for (let cur = tailsIdx[tailsIdx.length - 1]; cur !== -1; cur = parent[cur]) {
    seq.push(nums[cur]);
  }
  seq.reverse();
  return seq;
}

console.assert(
  editDistanceLinearSpace("EXPONENTIAL", "POLYNOMIAL") === 6,
  "DPV §6.3 exact edit dist = 6",
);
console.assert(editDistanceLinearSpace("kitten", "sitting") === 3, "kitten->sitting = 3");
const lis = lisFast([10, 9, 2, 5, 3, 7, 101, 18]);
console.assert(lis.length === 4, `Expected LIS length 4, got ${lis.length}`);
for (let i = 1; i < lis.length; i += 1) console.assert(lis[i - 1] < lis[i], "Strictly increasing");
```

</details>

---

## Problem 4 · 0/1 Knapsack Pseudo-Polynomial Proof & Matrix-Chain Diagonal Interval DP

ပြန်ကြည့်ဖို့ [18](../algorithm-design-review.html#notes/18)

_CLRS 4e_ §14.2 · _DPV_ §6.4–6.5

1. **Pseudo-Polynomial Proof:** 0/1 Knapsack DP ၏ Runtime $O(nW)$ သည် Capacity $W$ ကို Binary ဖြင့် ရေးသားရသော Input bit-length $b = \lceil \log_2(W + 1) \rceil$ နှင့် ယှဉ်လိုက်လျှင် $O(n \cdot 2^b)$ — **Exponential in input size!** — ဖြစ်ကြောင်း ရှင်းပြပြီး၊ 1D Space-optimized 0/1 Knapsack တွင် Capacity loop ကို ဘာကြောင့် **ညာမှ ဘယ် (`w = W` down to `wt`)** ပတ်ရသနည်း ရှင်းပြပါ။
2. **Matrix-Chain Multiplication ($O(n^3)$):** Matrix dimensions `p = [30, 35, 15, 5, 10, 20, 25]` (CLRS Fig. 14.5!) အတွက် အနည်းဆုံး Scalar multiplications (`15,125`) နှင့် Optimal Parenthesization `((A1(A2A3))((A4A5)A6))` ကို Diagonal Interval DP ဖြင့် ရေးသားထုတ်ဖော်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. 1D array ကို `w = wt` မှ `W` (ဘယ်မှညာ) ပတ်လျှင် `dp[w - wt]` သည် လက်ရှိ Item $i$ ကို ထည့်ပြီးသား အသစ်တန်ဖိုး ဖြစ်နေ၍ Item $i$ ကို အကြိမ်ကြိမ် ယူမိသော **Unbounded Knapsack** ဖြစ်သွားမည်! ညာမှဘယ် (`W` down to `wt`) ပတ်မှသာ `dp[w - wt]` သည် ယခင် Row $i-1$ တန်ဖိုး ဖြစ်နေမည်။
2. Matrix Chain: Interval length `len = 2 .. n` အပြင် loop ဖြင့် `m[i][j] = min_{i <= k < j} (m[i][k] + m[k+1][j] + p[i]*p[k+1]*p[j+1])` (0-indexed matrices) တွက်ပြီး Split point `s[i][j] = k` သိမ်းပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

CLRS Fig. 14.5: $n = 6$ matrices ($30\times 35, 35\times 15, 15\times 5, 5\times 10, 10\times 20, 20\times 25$). `buildParens(i, j)` သည် `i === j` တွင် `A${i+1}`, မဟုတ်လျှင် `(${buildParens(i, s[i][j])}${buildParens(s[i][j]+1, j)})` ပြန်ပေးသည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Pseudo-Polynomial Analysis

An algorithm is **polynomial-time** only if its runtime is polynomial in the **bit length** of the input. Representing integer $W$ in binary takes only $b = \lfloor \log_2 W \rfloor + 1$ bits, so $W = \Theta(2^b)$. Therefore $O(nW) = O(n \cdot 2^b)$ is exponential in the input length $b$! Increasing $W$ from $10^3$ to $10^{12}$ adds only $30$ bits to the input yet multiplies $O(nW)$ runtime by $10^9$.

### Reference Implementation (1D 0/1 Knapsack + CLRS Matrix Chain)

```js
function knapsack01(weights, values, W) {
  const dp = new Int32Array(W + 1);
  for (let i = 0; i < weights.length; i += 1) {
    const wt = weights[i];
    const val = values[i];
    // MUST iterate right-to-left so each item is used at most ONCE!
    for (let w = W; w >= wt; w -= 1) {
      const cand = dp[w - wt] + val;
      if (cand > dp[w]) dp[w] = cand;
    }
  }
  return dp[W];
}

function matrixChainOrder(p) {
  const n = p.length - 1;
  const m = Array.from({ length: n }, () => new Array(n).fill(0));
  const s = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let len = 2; len <= n; len += 1) {
    for (let i = 0; i <= n - len; i += 1) {
      const j = i + len - 1;
      m[i][j] = Infinity;
      for (let k = i; k < j; k += 1) {
        const q = m[i][k] + m[k + 1][j] + p[i] * p[k + 1] * p[j + 1];
        if (q < m[i][j]) {
          m[i][j] = q;
          s[i][j] = k;
        }
      }
    }
  }
  const format = (i, j) =>
    i === j ? `A${i + 1}` : `(${format(i, s[i][j])}${format(s[i][j] + 1, j)})`;
  return { minOps: m[0][n - 1], parens: format(0, n - 1) };
}

console.assert(knapsack01([10, 20, 30], [60, 100, 120], 50) === 220, "0/1 Knapsack optimal 220");
const mcm = matrixChainOrder([30, 35, 15, 5, 10, 20, 25]);
console.assert(mcm.minOps === 15125, `CLRS Fig 14.5 exact 15125, got ${mcm.minOps}`);
console.assert(mcm.parens === "((A1(A2A3))((A4A5)A6))", `Parens: ${mcm.parens}`);
```

</details>

---

## Problem 5 · Tree DP $O(V)$ & Held-Karp Bitmask TSP $O(n^2 2^n)$ with Exact Tour Recovery

ပြန်ကြည့်ဖို့ [19](../algorithm-design-review.html#notes/19)

_DPV_ §6.7 · _Kleinberg & Tardos_ §10.2 · [Held & Karp, A Dynamic Programming Approach to Sequencing Problems](https://epubs.siam.org/doi/10.1137/0110015)

1. **Tree Maximum Weight Independent Set ($O(V)$):** General graph တွင် NP-Complete ဖြစ်သော်လည်း Tree ပေါ်တွင် Post-order DP နှစ်ခု (`take[u]`, `skip[u]`) ဖြင့် Linear time $O(V)$ ရကြောင်း `treeMWIS(weights, edges)` ရေးပါ။
2. **Held-Karp Bitmask TSP ($O(n^2 2^n)$):** Brute-force $(n-1)!$ ($n=20 \implies 1.2 \times 10^{17}$) ကို Exponential-but-feasible $O(n^2 2^n)$ သို့ လျှော့ချပေးသော Bitmask DP `dp[mask][u]` (city 0 မှ စ၍ `mask` ထဲရှိ မြို့များအားလုံး ရောက်ပြီး `u` တွင် ဆုံးသော အတိုဆုံးလမ်း) နှင့် **Exact Tour Path Reconstruction** ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Tree DP:
   - `take[u] = w[u] + sum(skip[c] for child c of u)` (`u` ကို ယူလျှင် ကလေးတစ်ဦးမျှ မယူရ)
   - `skip[u] = sum(max(take[c], skip[c]) for child c of u)` (`u` ကို မယူလျှင် ကလေးတိုင်း လွတ်လပ်စွာ ရွေးနိုင်!)
2. Held-Karp: `dp[1][0] = 0` (start at city 0, bit 0 set). `mask` ကို `1` မှ `(1 << n) - 1` အထိ (Bit 0 ပါသော mask များ) ပတ်ပြီး `u` မှ မရောက်သေးသော `v` (`!(mask & (1 << v))`) ဆီ `nextMask = mask | (1 << v)` relax လုပ်ပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

TSP tour ပြန်ဖော်ရန် `parent[mask][u]` တွင် ရှေ့မြို့ `prev` ကို သိမ်းထားပါ။ Full mask `(1 << n) - 1` တွင် `dp[full][u] + dist[u][0]` အနည်းဆုံးဖြစ်သော `bestLast` မှ နောက်ပြန်လိုက်လျှင် Exact Hamiltonian Tour `[0, ..., bestLast, 0]` ရသည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Reference Implementation (Tree MWIS + Held-Karp Bitmask TSP)

```js
function treeMWIS(weights, edges) {
  const n = weights.length;
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    adj[v].push(u);
  }
  const take = new Array(n).fill(0);
  const skip = new Array(n).fill(0);
  function dfs(u, p) {
    take[u] = weights[u];
    skip[u] = 0;
    for (const v of adj[u]) {
      if (v === p) continue;
      dfs(v, u);
      take[u] += skip[v];
      skip[u] += Math.max(take[v], skip[v]);
    }
  }
  dfs(0, -1);
  return Math.max(take[0], skip[0]);
}

function heldKarpTSP(dist) {
  const n = dist.length;
  const FULL = (1 << n) - 1;
  const dp = Array.from({ length: 1 << n }, () => new Array(n).fill(Infinity));
  const parent = Array.from({ length: 1 << n }, () => new Int8Array(n).fill(-1));
  dp[1][0] = 0;

  for (let mask = 1; mask <= FULL; mask += 2) {
    // bit 0 always set
    for (let u = 0; u < n; u += 1) {
      const cur = dp[mask][u];
      if (cur === Infinity) continue;
      for (let v = 1; v < n; v += 1) {
        if (mask & (1 << v)) continue;
        const nmask = mask | (1 << v);
        const cand = cur + dist[u][v];
        if (cand < dp[nmask][v]) {
          dp[nmask][v] = cand;
          parent[nmask][v] = u;
        }
      }
    }
  }

  let bestCost = Infinity;
  let last = -1;
  for (let u = 1; u < n; u += 1) {
    const total = dp[FULL][u] + dist[u][0];
    if (total < bestCost) {
      bestCost = total;
      last = u;
    }
  }
  const tour = [0];
  let mask = FULL;
  let cur = last;
  while (cur !== -1) {
    tour.push(cur);
    const prev = parent[mask][cur];
    mask ^= 1 << cur;
    cur = prev;
  }
  tour.reverse();
  return { bestCost, tour };
}

// Tree MWIS test: root(10) - [1(20), 2(5)], 1 - [3(15), 4(15)] => optimal {0(10),3(15),4(15)}=40 or {2(5),3(15),4(15)}=35 -> 40!
console.assert(
  treeMWIS(
    [10, 20, 5, 15, 15],
    [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
    ],
  ) === 40,
  "Tree MWIS = 40",
);

// 4-city symmetric TSP: optimal cycle 0->1->3->2->0 = 10+25+30+15 = 80
const tspDist = [
  [0, 10, 15, 20],
  [10, 0, 35, 25],
  [15, 35, 0, 30],
  [20, 25, 30, 0],
];
const tsp = heldKarpTSP(tspDist);
console.assert(
  tsp.bestCost === 80 && tsp.tour.length === 5 && tsp.tour[0] === 0 && tsp.tour[4] === 0,
  "Held-Karp TSP = 80",
);
```

</details>

---

## Module 5 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Subproblem DAG နှင့် Optimal Substructure ပျက်သော ဥပမာ (Longest Simple Path) ကို ရှင်းပြနိုင်ပြီ။
- [ ] Weighted Interval Scheduling (`p[j]` binary search + reconstruction) ကို $O(n \log n)$ ဖြင့် ရေးနိုင်ပြီ။
- [ ] Edit Distance 2-Row Rolling Array ($O(\min(m,n))$ space) နှင့် $O(n \log n)$ Patience LIS ကို ရေးတတ်ပြီ။
- [ ] 0/1 Knapsack ဘာကြောင့် Pseudo-polynomial ဖြစ်ကြောင်းနှင့် 1D loop ညာမှဘယ် ပတ်ရကြောင်း ရှင်းပြနိုင်ပြီ။
- [ ] Tree Post-Order DP နှင့် Held-Karp Bitmask TSP ($O(n^2 2^n)$) ကို Tour Reconstruction ပါ ရေးနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
