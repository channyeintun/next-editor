# Module 1 · Cost and proof

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/01) · [မှတ်စု](../algorithm-design-review.html#notes/01) · [ပုစ္ဆာစာအုပ်](./README.md)

## စီပြီးသား ဆိုရုံနဲ့ ရပြီလား

အပ်ထားတဲ့ ကတ်တွေက `4 1 4 2`။ ပြန်ပေးတဲ့ ကတ်တွေက `1 2 2 4`။ ကတ်အရေအတွက် တူတယ်။ အငယ်ကနေ အကြီးလည်း စီပြီးသား။ ဘယ်အချက်ကို စစ်ဖို့ ကျန်သေးလဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

မူလထဲမှာ ၄ နှစ်ချပ် ရှိပေမယ့် အခု တစ်ချပ်ပဲ ရှိတယ်။ ၂ တစ်ချပ် ပိုလာတယ်။ နံပါတ် တစ်ခုချင်းစီ ပါတဲ့ အကြိမ်ရေပါ တူဖို့ လိုတယ်။ စီပြီးကြောင်း စစ်တဲ့ `a[i - 1] <= a[i]` နဲ့ ဒီအမှားကို မဖမ်းနိုင်ဘူး။

</details>

**တစ်ချက် ပြောင်းမယ်။** ၄ နှစ်ချပ်ကို တစ်ချပ်မှာ အနီ၊ တစ်ချပ်မှာ အပြာ မှတ်ပါ။ ရောက်လာတဲ့ အစဉ်ကိုလည်း ထိန်းချင်ရင် တန်ဖိုးတူတဲ့အခါ ညာဘက် ရွှေ့ပေးသင့်လား။

<details>
<summary>ပြောင်းပြီးရင်</summary>

တန်ဖိုးတူရင် ရပ်မှ အရင်ရောက်တဲ့ ၄ ကို နောက်တစ်ချပ် ကျော်မသွားဘူး။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [01](../algorithm-design-review.html#01) · [02](../algorithm-design-review.html#02) · [03](../algorithm-design-review.html#03) · [04](../algorithm-design-review.html#04)

## Proof & Complexity notes

| အယူအဆ                  | တရားဝင် သတ်မှတ်ချက် / သီအိုရီ                                                                                                              | သတိပြုရမည့် ထောင်ချောက်                                                                                     |
| :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| **Loop Invariant**    | Initialization $\to$ Maintenance $\to$ Termination (Induction on iteration $i$)                                                   | Loop index $i$ ပြီးဆုံးချိန် တန်ဖိုး ($n$ vs $n-1$) မမှားစေရန်                                                  |
| **$O,\Omega,\Theta$** | For eventually nonnegative functions, $\Theta(g)$ needs $c_1g(n)\le f(n)\le c_2g(n)$ for all $n\ge n_0$, with positive constants. | The upper inequality alone gives $O(g)$, the lower gives $\Omega(g)$. Choose the cost function first. |
| **Master Theorem**    | $T(n) = aT(n/b) + f(n)$, $c^{\star} = \log_b a$ (Leaf vs Root tug-of-war)                                                         | Polynomial gap $\varepsilon > 0$ လိုသည် ($n/\log n$ သည် Gap ထဲ ကျသည်!)                                      |
| **Decision tree**     | $n!$ orders of distinct keys require $h\ge\lceil\log_2(n!)\rceil$ in a binary comparison tree.                                    | Radix sort can inspect digits.                                                                        |

---

## Problem 1 · Loop Invariant Correctness Proof: Selection Sort

ပြန်ကြည့်ဖို့ [01](../algorithm-design-review.html#notes/01)

_CLRS 4e_ Ex. 2.2-2 · _Bentley_ Col. 4

Selection Sort သည် `for i = 0 to n - 2` အဆင့်တိုင်းတွင် `A[i..n-1]` ထဲမှ အငယ်ဆုံးဒြပ်စင်ကို ရှာပြီး `A[i]` နှင့် နေရာလဲသည်။

1. Selection Sort အတွက် တိကျသော **Loop Invariant** ကို ရေးသားပြီး **Initialization, Maintenance, Termination** ၃ ဆင့်လုံး သက်သေပြပါ။
2. Loop ကို `n - 1` အထိ မသွားဘဲ `n - 2` တွင် ရပ်လိုက်ရုံဖြင့် ဘာကြောင့် လုံလောက်သနည်း။
3. Best-case နှင့် Worst-case နှစ်ခုလုံးတွင် Selection Sort ၏ Comparison အရေအတွက်သည် တိတိကျကျ $\frac{n(n-1)}{2} = \Theta(n^2)$ ဖြစ်ပြီး Insertion Sort ကဲ့သို့ Best-case $\Theta(n)$ မရနိုင်ကြောင်း ပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Loop Invariant တွင် အချက် ၂ ချက် ပါရမည် — (က) `A[0..i-1]` သည် စီပြီးသား ဖြစ်ခြင်း၊ (ခ) `A[0..i-1]` ထဲမှ ဒြပ်စင်တိုင်းသည် `A[i..n-1]` ထဲမှ မည်သည့်ဒြပ်စင်ထက်မဆို ငယ် သို့မဟုတ် ညီခြင်း။ _(အချက် (ခ) မပါလျှင် Maintenance ပျက်သည်!)_

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Termination တွင် $i = n - 1$ ဖြစ်သောအခါ `A[0..n-2]` သည် စီပြီးသားဖြစ်ပြီး ၎င်းတို့အားလုံး `A[n-1]` ထက် $\le$ ဖြစ်နေသဖြင့် `A[n-1]` သည် အလိုအလျောက် အကြီးဆုံးနေရာ မှန်နေပြီဖြစ်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Formal Loop Invariant Proof

**Invariant $I(i)$:** At the start of iteration $i \in \{0, 1, \dots, n-1\}$ of the outer loop:

1. Subarray `A[0..i-1]` consists of the $i$ smallest elements of the original array in sorted non-decreasing order; and
2. Every element in `A[0..i-1]` is $\le$ every element in `A[i..n-1]`.

- **Initialization ($i = 0$):** `A[0..-1]` is empty; both conditions hold vacuously.
- **Maintenance:** Assume $I(i)$ holds at the start of iteration $i$ ($i \le n-2$). The inner scan finds `minIdx` such that `A[minIdx]` is the minimum of `A[i..n-1]`. By part (2) of $I(i)$, `A[minIdx]` $\ge$ every element in `A[0..i-1]`, and by choice of `minIdx`, `A[minIdx]` $\le$ every remaining element in `A[i..n-1]`. Swapping `A[i]` with `A[minIdx]` places the $(i+1)$-th smallest element at `A[i]`, so `A[0..i]` is sorted and $\le$ every element in `A[i+1..n-1]`. Thus $I(i+1)$ holds.
- **Termination ($i = n - 1$):** The loop stops when $i = n - 1$. By $I(n-1)$, `A[0..n-2]` holds the $n-1$ smallest elements in sorted order and all are $\le$ `A[n-1]`. Therefore `A[0..n-1]` is completely sorted — iterating to $n-1$ is redundant!
- **Exact Comparisons:** Regardless of input order, iteration $i$ always inspects $(n - 1) - i$ candidates to certify the minimum, giving $\sum_{i=0}^{n-2} (n - 1 - i) = \sum_{k=1}^{n-1} k = \frac{n(n-1)}{2} = \Theta(n^2)$ in both best and worst cases. $\blacksquare$

</details>

---

## Problem 2 · Explicit Asymptotic Witnesses & Elementary Proof of $\log_2(n!) = \Theta(n \log n)$

ပြန်ကြည့်ဖို့ [02](../algorithm-design-review.html#notes/02)

_CLRS 4e_ §3.2 · _Knuth (1976)_ · _GKP_ Ch. 9

1. $f(n) = 5n^2 - 12n + 7$ အတွက် Explicit positive constants $(c_1, c_2, n_0)$ ရှာပြီး $c_1 n^2 \le f(n) \le c_2 n^2$ ($\forall n \ge n_0$) ဖြစ်ကြောင်း သက်သေပြ၍ $f(n) = \Theta(n^2)$ ကို အတည်ပြုပါ။
2. **Stirling's Approximation ကို မသုံးဘဲ** အခြေခံ မညီမျှခြင်း $(n/2)^{n/2} \le n! \le n^n$ ဖြင့် $\log_2(n!) = \Theta(n \log_2 n)$ ဖြစ်ကြောင်း သက်သေပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $n \ge n_0$ အတွက် $12n \le 2n^2$ ဖြစ်အောင် $n_0 = 6$ ရွေးကြည့်ပါ — ထိုအခါ $5n^2 - 12n + 7 \ge 3n^2$ ဖြစ်မည်။
2. $n! = 1 \cdot 2 \cdots n$ ၏ ညာဘက်ထက်ဝက် ($k \ge \lceil n/2 \rceil$) ကိုသာ ယူလျှင် ကိန်းအရေအတွက် $\ge n/2$ ခုလုံးသည် $\ge n/2$ ဖြစ်သည်။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- (1) $c_1 = 3, c_2 = 12, n_0 = 6$ (သို့မဟုတ် $c_1 = 1, c_2 = 6, n_0 = 3$ — စစ်ဆေးပါ: $n \ge 3 \implies 5n^2 - 12n + 7 = n^2 + 4n(n-3) + 7 \ge n^2$, $7 \le n^2 \implies f(n) \le 6n^2$!).
- (2) နှစ်ဖက်လုံး $\log_2$ ယူပါ: $\frac{n}{2} \log_2(n/2) \le \log_2(n!) \le n \log_2 n$။ $n \ge 4$ အတွက် $\log_2(n/2) = \log_2 n - 1 \ge \frac{1}{2}\log_2 n$။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Witness Proof for $5n^2 - 12n + 7 = \Theta(n^2)$

Choose $c_1 = 1,\; c_2 = 6,\; n_0 = 3$. For all $n \ge 3$:

- **Lower bound:** $4n(n - 3) \ge 0$, hence
  $$5n^2 - 12n + 7 = n^2 + 4n(n - 3) + 7 \ge n^2 = c_1 n^2$$
- **Upper bound:** Since $n \ge 3$, $12n > 0$ and $7 < 9 \le n^2$, hence
  $$5n^2 - 12n + 7 < 5n^2 + 7 \le 5n^2 + n^2 = 6n^2 = c_2 n^2$$
  Thus $c_1 n^2 \le f(n) \le c_2 n^2$ for all $n \ge 3$, proving $f(n) = \Theta(n^2)$. $\blacksquare$

### (2) Elementary Proof of $\log_2(n!) = \Theta(n \log_2 n)$

- **Upper bound:** Each of the $n$ factors in $n! = 1 \cdot 2 \cdots n$ is $\le n$, so $n! \le n^n \implies \log_2(n!) \le n \log_2 n$.
- **Lower bound:** Drop all factors smaller than $n/2$. At least $n/2$ factors remain, each $\ge n/2$:
  $$n! = \prod_{k=1}^{n} k \ge \prod_{k=\lceil n/2 \rceil}^{n} k \ge \left(\frac{n}{2}\right)^{n/2}$$
  Taking $\log_2$ of both sides for all $n \ge 4$ (where $\log_2 n \ge 2$, so $\log_2 n - 1 \ge \frac{1}{2}\log_2 n$):
  $$\log_2(n!) \ge \frac{n}{2}(\log_2 n - 1) \ge \frac{1}{4} n \log_2 n$$
  With $c_1 = \frac{1}{4}, c_2 = 1, n_0 = 4$, we conclude $\log_2(n!) = \Theta(n \log_2 n)$. $\blacksquare$

</details>

---

## Problem 3 · Bentley's Overflow-Safe Lower-Bound Binary Search & Kadane's $O(n)$ Proof

ပြန်ကြည့်ဖို့ [01](../algorithm-design-review.html#notes/01) · [02](../algorithm-design-review.html#notes/02)

_Jon Bentley, Programming Pearls_ Col. 4 & Col. 8 · [Joshua Bloch, midpoint overflow](https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/) · [MIT 6.006 R16, nonempty subarrays](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/487dc976eabd0f9bcd6a3c385203ea27_MIT6_006S20_r16.pdf)

1. **Lower-Bound Binary Search (`lowerBound(arr, target)`):** Sorted array `arr` ထဲတွင် `arr[i] >= target` ဖြစ်သည့် **ပထမဆုံး index $i$** (မရှိလျှင် `arr.length`) ကို ပြန်ပေးသော Binary Search ကို ရေးပါ။ `lo = 0`, `hi = arr.length` Half-open invariant (`[lo, hi)`) ဖြင့် Overflow-safe midpoint `lo + ((hi - lo) >>> 1)` သုံးပြီး ဘာကြောင့် Infinite loop ဘယ်တော့မှ မဖြစ်နိုင်ကြောင်း သက်သေပြပါ။
2. **Kadane's Maximum Subarray ($O(n)$):** သင်ခန်းစာ 02 မှာ တစ်ရက်မှ မရွေးဘဲ နေလို့ရတယ်။ ဒီတစ်ခါ **အနည်းဆုံး တစ်ရက်တော့ ရွေးရမယ်**။ `[-5, -2, -8]` ကို စည်းကမ်းနှစ်မျိုးနဲ့ ဖြေရင် အဖြေ ဘာလို့ ကွာသလဲ။ ဒုတိယ စည်းကမ်းအတွက် `maxSubarray(arr)` ရေးပြီး အဆင့်တိုင်းမှာ ဘာမှန်နေသလဲ ဆိုတာနဲ့ သက်သေပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Half-open range `[lo, hi)` တွင် invariant မှာ `arr[0..lo-1] < target` နှင့် `arr[hi..n-1] >= target` ဖြစ်သည်။ `while (lo < hi)` တွင် `mid` သည် အမြဲ `lo <= mid < hi` ဖြစ်သဖြင့် `lo = mid + 1` သို့မဟုတ် `hi = mid` နှစ်ခုလုံး `hi - lo` ကို အနည်းဆုံး ၁ လျော့စေသည်။
2. `bestEndingHere = Math.max(arr[i], bestEndingHere + arr[i])` ကို သုံးပါ (`0` နှင့် မယှဉ်ပါနှင့် — အနုတ်ကိန်းချည်းပါသော non-empty subarray အတွက် မှားသွားတတ်သည်။)

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- `lowerBound` တွင် `arr[mid] < target ? (lo = mid + 1) : (hi = mid)` ဖြစ်ပြီး loop အဆုံး၌ `lo === hi` ဖြစ်ကာ အဖြေအတိအကျ `lo` ဖြစ်သည်။
- Kadane တွင် Loop Invariant: index $i$ ပြီးတိုင်း `cur` သည် index $i$ တွင် အဆုံးသတ်သော Non-empty subarray အားလုံးထဲမှ အကြီးဆုံးပေါင်းလဒ် ဖြစ်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Correctness & Termination Proofs

1. **Binary Search (`[lo, hi)`):**
   - _Invariant:_ $\forall k < \text{lo},\; A[k] < x$ and $\forall k \ge \text{hi},\; A[k] \ge x$, with $0 \le \text{lo} \le \text{hi} \le n$.
   - _Strict Termination:_ Whenever $\text{lo} < \text{hi}$, $\text{mid} = \lfloor (\text{lo} + \text{hi})/2 \rfloor$ satisfies $\text{lo} \le \text{mid} < \text{hi}$. Both branches (`lo = mid + 1` and `hi = mid`) strictly decrease $\text{hi} - \text{lo}$ by at least half $\implies \le \lceil \log_2(n+1) \rceil$ iterations!
   - _Termination:_ At $\text{lo} = \text{hi}$, every index $< \text{lo}$ is $< x$ and index $\text{lo}$ (if $< n$) is $\ge x$.
2. **Kadane's invariant.** The best nonempty subarray ending at $i$ either starts at $i$ or extends the best subarray ending at $i-1$. If an extension used a worse prefix, substituting the better one would increase its sum. Thus $\mathrm{cur}_i=\max(A[i],\mathrm{cur}_{i-1}+A[i])$. Keep the largest of these values, starting at $A[0]$. Try the all-negative case.

### Reference Implementation

```js
function lowerBound(arr, target) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = lo + ((hi - lo) >>> 1);
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function maxSubarray(arr) {
  if (arr.length === 0) throw new Error("Empty array");
  let cur = arr[0];
  let best = arr[0];
  for (let i = 1; i < arr.length; i += 1) {
    cur = Math.max(arr[i], cur + arr[i]);
    if (cur > best) best = cur;
  }
  return best;
}

// Assertions
console.assert(lowerBound([1, 2, 2, 2, 5, 9], 2) === 1, "First duplicate index");
console.assert(lowerBound([1, 2, 2, 2, 5, 9], 4) === 4, "Insertion position");
console.assert(lowerBound([1, 2, 5], 10) === 3, "Past end");
console.assert(lowerBound([], 5) === 0, "Empty array");
console.assert(maxSubarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]) === 6, "Classic Bentley/Kadane");
console.assert(maxSubarray([-5, -2, -8]) === -2, "All-negative non-empty subarray");
```

</details>

---

## Problem 4 · Master Theorem Tug-of-War & The Polynomial Gap

ပြန်ကြည့်ဖို့ [03](../algorithm-design-review.html#notes/03)

_CLRS 4e_ §4.4–4.5 · _DPV_ §2.1–2.2 · _Roughgarden_ Pt. 1 Ch. 4

အောက်ပါ Recurrence ၃ ခုကို Recursion Tree / Master Theorem ဖြင့် တိကျသော Tight Bound $\Theta(\cdot)$ ရှာပါ —

1. **Karatsuba Multiplication:** $T(n) = 3T(n/2) + \Theta(n)$
2. **Extended Case 2:** $T(n) = 2T(n/2) + n \log_2 n$
3. **Master Theorem Gap:** $T(n) = 2T(n/2) + \frac{n}{\log_2 n}$ — ဘာကြောင့် Standard Master Theorem Case 1/2/3 သုံးခုလုံး **မသုံးနိုင်သနည်း** ရှင်းပြပြီး Recursion Tree ဖြင့် $\Theta(n \log \log n)$ ဖြစ်ကြောင်း တွက်ထုတ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $c^{\star} = \log_2 3 \approx 1.585 > 1$ — Leaf-heavy (Case 1)!
2. Case 2 (CLRS 4e Generalization): $f(n) = \Theta(n^{\log_b a} \log^k n)$ with $k = 1 \implies \Theta(n^{\log_b a} \log^{k+1} n)$။
3. $\frac{n}{\log_2 n}$ သည် $n^1$ ထက် ငယ်သော်လည်း $n^{1-\varepsilon}$ ထက် ပိုကြီးနေသည်။ Recursion tree level $i$ ၏ work ကို ပေါင်းကြည့်ပါ — Harmonic sum $H_{\log_2 n}$ ထွက်လာမည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

(3) Level $i$ ($0 \le i \le \log_2 n - 2$) တွင် subproblem $2^i$ ခု၊ အရွယ် $n/2^i$ ရှိသဖြင့် level work မှာ:
$$2^i \cdot \frac{n / 2^i}{\log_2(n / 2^i)} = \frac{n}{\log_2 n - i}$$
$j = \log_2 n - i$ အစားထိုးလျှင် $n \sum_{j=2}^{\log_2 n} \frac{1}{j} = n (H_{\log_2 n} - 1) = \Theta(n \log \log n)$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

1. **$T(n) = 3T(n/2) + \Theta(n)$:** Here $a=3, b=2 \implies n^{\log_2 3} \approx n^{1.585}$. Since $f(n) = O(n^{1.585 - \varepsilon})$ for $\varepsilon = 0.5$, Master Theorem Case 1 applies:
   $$T(n)=\Theta(n^{\log_2 3}),\qquad \log_2 3\approx1.585.$$
2. **$T(n) = 2T(n/2) + n \log_2 n$:** Here $a=2, b=2 \implies n^{\log_2 2} = n$. Level $i$ ($0 \le i < \log_2 n$) contributes $2^i \cdot \frac{n}{2^i} \log_2(n/2^i) = n(\log_2 n - i)$. Summing over $i = 0 \dots \log_2 n - 1$:
   $$T(n)=\Theta(n)+n\sum_{j=1}^{\log_2 n}j=\Theta(n\log^2 n).$$
3. **$T(n) = 2T(n/2) + n / \log_2 n$:**
   - **Why Master Theorem fails:** The ratio $\frac{n^{\log_2 2}}{f(n)} = \log_2 n$ grows slower than $n^\varepsilon$ for **every** constant $\varepsilon > 0$! Thus $f(n)$ is not polynomially smaller than $n$, violating Case 1's strict gap requirement.
   - **Exact Recursion Tree Solution:** At depth $i$ ($0 \le i \le \log_2 n - 2$), total work is $2^i \cdot \frac{n/2^i}{\log_2 n - i} = \frac{n}{\log_2 n - i}$. Letting $L = \log_2 n$ and $j = L - i$:
     $$T(n) = \Theta(n) + \sum_{j=2}^{L} \frac{n}{j} = \Theta(n) + n(H_L - 1) = \Theta(n \ln L) = \Theta(n \log \log n) \quad \blacksquare$$

</details>

---

## Problem 5 · Adversary Lower Bound & Escaping $\Omega(n \log n)$ with LSD Radix Sort

ပြန်ကြည့်ဖို့ [04](../algorithm-design-review.html#notes/04)

_CLRS 4e_ §§8.1–8.3, §9.1 · [MIT 6.006 L7](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/47a412008dc74679e9072891be09f351_MIT6_006F11_lec07_orig.pdf) · _Knuth TAOCP_ Vol. 3 §5.3.1

1. **Adversary Lower Bound:** $n$ လုံးပါ array ထဲမှ Minimum နှင့် Maximum **နှစ်ခုလုံး**ကို တစ်ပြိုင်နက် ရှာဖွေရန် Pairwise Tournament နည်းဖြင့် $\lfloor 3n/2 \rfloor$ (တိတိကျကျ $\lceil 3n/2 \rceil - 2$) comparisons သာ လိုအပ်ကြောင်း ရှင်းပြပြီး၊ မည်သည့် Comparison algorithm မဆို $\lceil 3n/2 \rceil - 2$ ထက် မနည်းနိုင်ကြောင်း Adversary state-counting (`W` = never lost, `L` = never won) ဖြင့် သက်သေပြပါ။
2. **Escaping $\Omega(n \log n)$:** 32-bit unsigned integer array ကို Base-256 (8-bit byte passes, $d = 4$ passes) ဖြင့် **LSD Radix Sort** ($O(d(n + 256)) = O(n)$) ရေးသားပြီး 10,000-element random array ပေါ်တွင် မှန်ကန်ကြောင်း Verify လုပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Tournament: ဒြပ်စင် ၂ ခုချင်း တွဲယှဉ် (1 comp) — ကြီးတဲ့ကောင်ကို `max` နဲ့ယှဉ် (1 comp)၊ ငယ်တဲ့ကောင်ကို `min` နဲ့ယှဉ် (1 comp) $\implies$ ၂ လုံးလျှင် ၃ ကြိမ်!
2. Base-256 LSD Radix Sort: `pass = 0, 1, 2, 3` တိုင်းတွင် `shift = pass * 8`, byte digit = `(val >>> shift) & 0xff` ယူပြီး Stable Counting Sort လုပ်ပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- Adversary units: စစချင်း element $n$ ခုလုံး `W` (possible max) နှင့် `L` (possible min) နှစ်ခုလုံးထဲ ပါနေသည် ($2n$ units of information). အဆုံးတွင် $1$ max နှင့် $1$ min သာ ကျန်ရမည် ($2n - 2$ units ဖယ်ရှားရမည်).
- Untouched element ၂ ခု ယှဉ်မှသာ တစ်ပြိုင်နက် $2$ units ဖယ်နိုင်ပြီး ($n/2$ ကြိမ်အများဆုံး)၊ ကျန် Comparison တိုင်း အများဆုံး $1$ unit သာ ဖယ်နိုင်သည် $\implies$ အနည်းဆုံး $\frac{n}{2} + (n - 2) = \frac{3n}{2} - 2$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Adversary Lower Bound Proof ($\lceil 3n/2 \rceil - 2$)

Maintain two sets: $W$ (elements that have never lost a comparison — max candidates) and $L$ (elements that have never won — min candidates). Initially $|W| = |L| = n$, total $|W| + |L| = 2n$. At termination, $|W| = |L| = 1$, so the algorithm must reduce $|W| + |L|$ by **$2n - 2$**.

- A comparison between two fresh elements removes one max candidate and one min candidate. This can happen at most $\lfloor n/2\rfloor$ times.
- For all other comparisons, the adversary keeps winners-only above untouched elements, untouched elements above losers-only, and winners-only above losers-only. Two winners-only can cost one candidate, as can two losers-only. If a previously defeated noncandidate is involved, answer consistently with earlier comparisons. Such an element is already absent from both sets, so at most one fresh candidacy can be lost. The answers admit a total order.
- Hence minimum comparisons $C$ satisfies $2 \lfloor n/2 \rfloor + 1 \cdot (C - \lfloor n/2 \rfloor) \ge 2n - 2 \implies C \ge 2n - 2 - \lfloor n/2 \rfloor = \lceil 3n/2 \rceil - 2$. $\blacksquare$

### Reference Implementation (Simultaneous MinMax + Base-256 LSD Radix Sort)

```js
function minMaxOptimal(arr) {
  const n = arr.length;
  if (n === 0) throw new Error("Empty");
  let comps = 0;
  let minVal, maxVal, start;
  if (n % 2 === 1) {
    minVal = maxVal = arr[0];
    start = 1;
  } else {
    comps += 1;
    if (arr[0] <= arr[1]) {
      minVal = arr[0];
      maxVal = arr[1];
    } else {
      minVal = arr[1];
      maxVal = arr[0];
    }
    start = 2;
  }
  for (let i = start; i < n; i += 2) {
    comps += 1;
    const [lo, hi] = arr[i] <= arr[i + 1] ? [arr[i], arr[i + 1]] : [arr[i + 1], arr[i]];
    comps += 2;
    if (lo < minVal) minVal = lo;
    if (hi > maxVal) maxVal = hi;
  }
  return { minVal, maxVal, comps };
}

function radixSortU32(arr) {
  let src = Uint32Array.from(arr);
  let dst = new Uint32Array(src.length);
  const count = new Uint32Array(256);
  for (let pass = 0; pass < 4; pass += 1) {
    const shift = pass * 8;
    count.fill(0);
    for (let i = 0; i < src.length; i += 1) count[(src[i] >>> shift) & 0xff] += 1;
    let sum = 0;
    for (let b = 0; b < 256; b += 1) {
      const c = count[b];
      count[b] = sum;
      sum += c;
    }
    for (let i = 0; i < src.length; i += 1) {
      const bucket = (src[i] >>> shift) & 0xff;
      dst[count[bucket]++] = src[i];
    }
    [src, dst] = [dst, src];
  }
  return Array.from(src);
}

// Assertions
const sample = [42, 7, 99, 13, 1, 88, 54, 23, 61, 17];
const mm = minMaxOptimal(sample);
console.assert(
  mm.minVal === 1 && mm.maxVal === 99 && mm.comps === 13,
  "Exact 3*10/2 - 2 = 13 comps",
);

const nums = [1000000, 42, 0, 4294967295, 256, 255, 65536, 7];
const sorted = radixSortU32(nums);
const expected = [...nums].sort((a, b) => a - b);
console.assert(
  sorted.every((v, i) => v === expected[i]),
  "LSD Radix Sort matches exact order",
);
```

</details>

---

## Module 1 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Loop Invariant ၃ ဆင့်ကို မည်သည့် Loop အတွက်မဆို ကိုယ်တိုင် ရေးသက်သေပြနိုင်ပြီ။
- [ ] Witness $(c_1, c_2, n_0)$ ရှာပြီး $O, \Omega, \Theta$ ကို တရားဝင် သက်သေပြနိုင်ပြီ။
- [ ] Master Theorem ၃ မျိုးနှင့် Gap case ကို Recursion Tree ဖြင့် ခွဲခြားတွက်နိုင်ပြီ။
- [ ] Binary Search Overflow bug မရှိအောင် Half-open invariant ဖြင့် ရေးတတ်ပြီ။
- [ ] Comparison Lower Bound $\Omega(n \log n)$ ဘာကြောင့် မှန်သလဲနှင့် Radix Sort က ဘာကြောင့် ကျော်နိုင်သလဲ ရှင်းပြနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
