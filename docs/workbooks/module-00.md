# Module 0 · Math

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/00h) · [မှတ်စု](../algorithm-design-review.html#notes/00h) · [ပုစ္ဆာစာအုပ်](./README.md)

## စာရင်းကို အစက ပြန်သွားမလား

ကတ်နံပါတ် ၀ ကနေ ၆ အထိ စက်ဝိုင်းပုံ စီထားတယ်။ အခု ၂ နေရာမှာ ရပ်နေတယ်။ နောက်ငါးလှမ်း ဆုတ်ရင် ဘယ်နေရာမှာ ရပ်မလဲ။ ဘယ်လောက် ဆုတ်ဆုတ် ရလဒ်က သုညနဲ့ ခြောက်ကြားမှာပဲ ရှိအောင် ဘယ်လို တွက်မလဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

လက်နဲ့ လိုက်ရင် ၁၊ ၀၊ ၆၊ ၅၊ ၄။ နုတ်ရင် $2-5=-3$။ ခုနစ်ပေါင်းတော့ ၄။ JavaScript မှာ `-3 % 7` က `-3` ပဲ ပြန်ပေးမယ်။ `((x % 7) + 7) % 7` နဲ့ ပြန်ညှိပါ။ ပထမ အကြိမ်က အကြွင်းကို အနုတ်ခြောက်နဲ့ ခြောက်ကြား ပို့တယ်။ ဒုတိယ အကြိမ်က သုညကနေ ခြောက်အထိ ပြန်ညှိတယ်။

</details>

**တစ်ချက် ပြောင်းမယ်။** ငါးလှမ်းအစား တစ်ဆယ့်နှစ်လှမ်း ဆုတ်ပါ။ နှစ်ကြိမ်လုံး ဘာကြောင့် ၄ ကိုပဲ ပြန်ရောက်လဲ။ တစ်ပတ်လုံးကို တွက်ချက်မှုထဲက ဘယ်လို ဖယ်လိုက်နိုင်သလဲ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

တစ်ပတ် ခုနစ်လှမ်း ပိုလှည့်ရုံမို့ ရပ်တဲ့နေရာ အတူတူပဲ။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [00a](../algorithm-design-review.html#00a) · [00b](../algorithm-design-review.html#00b) · [00c](../algorithm-design-review.html#00c) · [00d](../algorithm-design-review.html#00d) · [00e](../algorithm-design-review.html#00e) · [00f](../algorithm-design-review.html#00f) · [00g](../algorithm-design-review.html#00g) · [00h](../algorithm-design-review.html#00h) · [00i](../algorithm-design-review.html#00i) · [00j](../algorithm-design-review.html#00j) · [00k](../algorithm-design-review.html#00k) · [00l](../algorithm-design-review.html#00l) · [00m](../algorithm-design-review.html#00m) · [00n](../algorithm-design-review.html#00n)

## Proof & Math notes

| သင်္ချာကိရိယာ                       | အဓိက ဖော်မြူလာ / ဥပဒေသ                                                                                                  | Algorithm Course ထဲ အသုံးချရာ                       |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| **Contrapositive**              | $(P \Rightarrow Q) \equiv (\neg Q \Rightarrow \neg P)$ (Converse $Q \Rightarrow P$ နှင့် မတူ!)                           | Lower bounds, Exchange proofs, NP reductions     |
| **Strong Induction**            | Base case + $(\forall k \le n,\, P(k)) \Rightarrow P(n+1)$                                                           | Recursion trees, Merge Sort, Dynamic Programming |
| **Geometric and harmonic sums** | $\sum_{k=0}^L r^k=(r^{L+1}-1)/(r-1)$ for $r\ne1$, or $L+1$ for $r=1$. Also $\ln(n+1)\le H_n\le 1+\ln n$ for $n\ge1$. | Recurrences, randomized comparisons              |
| **Linearity of Expectation**    | $\mathbb{E}[\sum X_i] = \sum \mathbb{E}[X_i]$ (**Dependent ဖြစ်လည်း မှန်!**)                                             | Randomized QuickSort, Hashing, MAX-3-SAT         |
| **Safe Modulo & Euler**         | $((a \bmod N) + N) \bmod N$, $e^{i\theta} = \cos\theta + i\sin\theta$                                                | Remainders, GCD, FFT butterfly                   |

---

## Problem 1 · Logic, Contrapositive vs Converse & Quantifier Negation

ပြန်ကြည့်ဖို့ [00a](../algorithm-design-review.html#notes/00a) · [00b](../algorithm-design-review.html#notes/00b)

_MIT 6.042J_ §1.5 & §3.6 · _Rosen_ §1.1–1.4

အောက်ပါ အဆို (statements) ၃ ခုကို သင်္ချာနည်းကျ စိစစ်ပါ —

1. $n$ သည် ကိန်းပြည့်တစ်ခု ဖြစ်ပါစေ။ **Contrapositive** နည်းဖြင့် _"အကယ်၍ $n^2$ သည် မ ကိန်း (odd) ဖြစ်လျှင် $n$ သည် မ ကိန်း ဖြစ်သည်"_ ကို သက်သေပြပါ။
2. Software Engineer တစ်ယောက်က _"အကယ်၍ Algorithm A သည် $O(n \log n)$ ဖြစ်လျှင် ၎င်းသည် $n = 10^6$ တွင် 100 ms အောက် ပြီးသည်"_ ဟု ဆိုသည်။ ၎င်း၏ **Converse** နှင့် **Contrapositive** ကို ရေးပြပြီး ဘယ်တစ်ခုက မူလအဆိုနှင့် ယုတ္တိတန်ဖိုး တူညီကြောင်း (logically equivalent) Truth Table ဖြင့် ပြပါ။
3. အောက်ပါ Quantified statement ၏ တိကျသော **Negation ($\neg$)** ကို De Morgan's Law သုံး၍ ရေးပါ —
   $$\forall \varepsilon > 0,\; \exists n_0 \in \mathbb{N},\; \forall n \ge n_0,\; |f(n) - L| < \varepsilon$$

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $P$: "$n^2$ is odd", $Q$: "$n$ is odd" ထားပါ။ Contrapositive သည် $\neg Q \Rightarrow \neg P$ ဖြစ်၍ "$n$ is even $\Rightarrow n^2$ is even" ကို တိုက်ရိုက်သက်သေပြရန်သာ လိုသည်။
2. $P \Rightarrow Q$ ၏ Converse သည် $Q \Rightarrow P$ ဖြစ်ပြီး $P = \text{False}, Q = \text{True}$ အခြေအနေတွင် မတူညီပါ။
3. $\neg(\forall x,\, R(x)) \equiv \exists x,\, \neg R(x)$ နှင့် $\neg(\exists x,\, R(x)) \equiv \forall x,\, \neg R(x)$ ကို အပြင်မှ အတွင်းသို့ တစ်ဆင့်ချင်း သွင်းပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- (1) $n = 2k$ ($k \in \mathbb{Z}$) ဟု ထားလျှင် $n^2 = 4k^2 = 2(2k^2)$ ဖြစ်သဖြင့် စုံကိန်းဖြစ်သည်။
- (3) $\neg(|f(n) - L| < \varepsilon)$ သည် $|f(n) - L| \ge \varepsilon$ ဖြစ်သည်။ Quantifier ၃ ခုလုံး $\forall \leftrightarrow \exists$ ပြောင်းပြန်လှန်သွားမည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Contrapositive Proof

- **Original ($P \Rightarrow Q$):** If $n^2$ is odd, then $n$ is odd.
- **Contrapositive ($\neg Q \Rightarrow \neg P$):** If $n$ is even, then $n^2$ is even.
- **Proof:** Suppose $n$ is even. By definition of even integers, there exists $k \in \mathbb{Z}$ such that $n = 2k$. Then:
  $$n^2 = (2k)^2 = 4k^2 = 2(2k^2)$$
  Since $2k^2 \in \mathbb{Z}$, $n^2$ is even ($\neg P$). Because $(\neg Q \Rightarrow \neg P) \equiv (P \Rightarrow Q)$, the original statement holds. $\blacksquare$

### (2) Converse vs Contrapositive Truth Table

Let $P$ = "$A$ is $O(n\log n)$", $Q$ = "$A$ finishes $< 100\text{ ms}$ at $n=10^6$".

- **Converse.** $Q\Rightarrow P$ would infer a growth rate from one measurement. For instance, a procedure can return immediately at $10^6$ yet do exactly $n^2$ steps for every larger $n$.
- **Contrapositive.** $\neg Q\Rightarrow\neg P$ has the same truth values as the original implication. Both implications can be false. A large constant can push a linear-time procedure over the time budget.

| $P$ | $Q$ | $P \Rightarrow Q$ | Contrapositive $\neg Q \Rightarrow \neg P$ | Converse $Q \Rightarrow P$ |
| :-: | :-: | :---------------: | :----------------------------------------: | :------------------------: |
|  T  |  T  |       **T**       |                   **T**                    |             T              |
|  T  |  F  |       **F**       |                   **F**                    |             T              |
|  F  |  T  |       **T**       |                   **T**                    |     **F** (mismatch!)      |
|  F  |  F  |       **T**       |                   **T**                    |             T              |

### (3) Quantifier Negation

$$\neg\Big(\forall \varepsilon > 0,\; \exists n_0 \in \mathbb{N},\; \forall n \ge n_0,\; |f(n) - L| < \varepsilon\Big)$$
$$\equiv \exists \varepsilon > 0,\; \forall n_0 \in \mathbb{N},\; \exists n \ge n_0,\; |f(n) - L| \ge \varepsilon$$
_(ဤနည်းစနစ်သည် Lesson 02 တွင် $f(n) \notin O(g(n))$ ကို သက်သေပြရာ၌ တိုက်ရိုက်အသုံးဝင်သည်။)_

</details>

---

## Problem 2 · Strong Induction & Recursive Decomposer: 3-Kyat & 7-Kyat Stamps

ပြန်ကြည့်ဖို့ [00c](../algorithm-design-review.html#notes/00c) · [00m](../algorithm-design-review.html#notes/00m)

_MIT 6.042J_ §5.2 · _Rosen_ §5.2

တံဆိပ်ခေါင်း ၃ ကျပ်တန်နှင့် ၇ ကျပ်တန် နှစ်မျိုးသာ ရှိသည် ဆိုပါစို့။

1. **Strong Induction** ဖြင့် $n \ge 12$ ဖြစ်သော ကိန်းပြည့်တိုင်းအတွက် $n = 3a + 7b$ ($a, b \in \mathbb{Z}_{\ge 0}$) ဖြစ်အောင် ပေါင်းဖွဲ့နိုင်ကြောင်း သက်သေပြပါ။ ($n = 11$ သည် မဖြစ်နိုင်ကြောင်းပါ စစ်ဆေးပါ။)
2. သင်၏ Strong Induction သက်သေပြချက်ကို တိုက်ရိုက် ဘာသာပြန်ထားသော JavaScript ဖန်ရှင် `decompose3and7(n)` ကို ရေးသားပြီး $n = 12$ မှ $200$ အထိ အားလုံး မှန်ကန်ကြောင်း Verify လုပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Induction step တွင် $n+1$ ကို ရရန် $(n+1) - 3 = n - 2$ မှ ၃ ကျပ်တန် ၁ ခု ထပ်ပေါင်းနိုင်သည်။ ထို့ကြောင့် Base Case ဘယ်နှခု ($12, 13, 14$) လိုအပ်မည်နည်း စဉ်းစားပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- Base cases ၃ ခု: $12 = 3(4) + 7(0)$, $13 = 3(2) + 7(1)$, $14 = 3(0) + 7(2)$။
- $k \ge 14$ ဖြစ်လျှင် $k + 1 - 3 = k - 2 \ge 12$ ဖြစ်သဖြင့် Strong Induction Hypothesis အရ $k - 2 = 3a + 7b$ ရှိပြီး $k + 1 = 3(a+1) + 7b$ ဖြစ်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Formal Strong Induction Proof

Let $P(n)$ be the predicate: "there exist integers $a, b \ge 0$ such that $n = 3a + 7b$."
_(Note: for $n = 11$, $b = 0 \implies 3a = 11$ impossible; $b = 1 \implies 3a = 4$ impossible; $b \ge 2 \implies 7b \ge 14 > 11$. Hence $12$ is the exact Frobenius threshold $(3-1)(7-1) = 12$.)_

1. **Base Cases ($n = 12, 13, 14$):**
   - $P(12)$: $12 = 3(4) + 7(0)$.
   - $P(13)$: $13 = 3(2) + 7(1)$.
   - $P(14)$: $14 = 3(0) + 7(2)$.
2. **Strong Inductive Hypothesis:** Fix $k \ge 14$ and assume $P(m)$ holds for all integers $12 \le m \le k$.
3. **Inductive Step ($P(k+1)$):** Since $k \ge 14$, we have $12 \le k - 2 \le k$. By the Strong Inductive Hypothesis, $P(k-2)$ holds, so $k - 2 = 3a + 7b$ for some integers $a, b \ge 0$. Adding $3$ to both sides:
   $$k + 1 = (k - 2) + 3 = 3(a + 1) + 7b$$
   with $a + 1 \ge 1 \ge 0$ and $b \ge 0$. Thus $P(k+1)$ holds. By Strong Induction, $P(n)$ holds for all $n \ge 12$. $\blacksquare$

### Reference Implementation (Recursion = Strong Induction)

```js
function decompose3and7(n) {
  if (n < 12) throw new Error(`Cannot decompose ${n} with 3 and 7`);
  if (n === 12) return { a: 4, b: 0 };
  if (n === 13) return { a: 2, b: 1 };
  if (n === 14) return { a: 0, b: 2 };
  const sub = decompose3and7(n - 3);
  return { a: sub.a + 1, b: sub.b };
}

for (let n = 12; n <= 200; n += 1) {
  const { a, b } = decompose3and7(n);
  console.assert(a >= 0 && b >= 0 && 3 * a + 7 * b === n, `Failed at n=${n}`);
}
console.assert(decompose3and7(25).b === 1 && decompose3and7(25).a === 6, "25 = 3*6 + 7*1");
```

**Complexity:** $O(n)$ recursion depth (or $O(1)$ directly via `b = (2 * (n % 3)) % 3`? Wait: $n \equiv 0 \pmod 3 \Rightarrow b=0$, $n \equiv 1 \pmod 3 \Rightarrow b=1$, $n \equiv 2 \pmod 3 \Rightarrow b=2$, so $b = n \bmod 3$ and $a = (n - 7b)/3$ works in $O(1)$!).

</details>

---

## Problem 3 · Telescoping, Perturbation Method & Harmonic Sandwich

ပြန်ကြည့်ဖို့ [00d](../algorithm-design-review.html#notes/00d) · [00e](../algorithm-design-review.html#notes/00e) · [00l](../algorithm-design-review.html#notes/00l)

_Concrete Mathematics (GKP)_ Ch. 2 (§2.2–2.3) · _CLRS 4e_ App. A

1. **Telescoping Sum:** $\sum_{k=1}^{n} \frac{1}{k(k+1)} = 1 - \frac{1}{n+1}$ ကို Partial Fractions ဖြင့် သက်သေပြပါ။
2. **Perturbation Method (GKP §2.3):** $S_n = \sum_{k=0}^{n} k \cdot 2^k$ ၏ Closed-form ဖော်မြူလာကို $2 S_n - S_n$ ဖြင့် ဆွဲထုတ်ပါ။ _(ဤနည်းသည် Lesson 07 Floyd's $O(n)$ Build-Heap သက်သေပြချက်၏ အခြေခံဖြစ်သည်။)_
3. **Harmonic Bound (2 Ways — Zero-Integral + Reverse-Differentiation Bridge):** $H_n = \sum_{k=1}^{n} \frac{1}{k}$ အတွက် (က) **Integration လုံးဝ မသုံးဘဲ** Power-of-2 Grouping ဖြင့် $1 + \frac{1}{2}\log_2 n \le H_n \le 1 + \log_2 n$ ($n = 2^k$) သက်သေပြပြီး၊ (ခ) အခြေခံ Differentiation $\frac{d}{dx}(\ln x) = \frac{1}{x}$ ကို ပြောင်းပြန်လှန်၍ မျဉ်းကွေးအောက် ဧရိယာ $\text{Area}_{1\to b}(1/x) = \ln b$ မှတစ်ဆင့် ပိုတိကျသော $\ln(n+1) \le H_n \le 1 + \ln n$ ကို ရယူကာ JavaScript ဖြင့် (1), (2), (3) အားလုံး စစ်ဆေးပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $\frac{1}{k(k+1)} = \frac{1}{k} - \frac{1}{k+1}$ ခွဲရေးကြည့်ပါ။
2. $S_n + (n+1)2^{n+1} = \sum_{k=0}^{n} (k+1)2^{k+1} = 2\sum_{k=0}^{n} k 2^k + 2\sum_{k=0}^{n} 2^k$ ဟု ညီမျှခြင်းတည်ပါ။
3. (က) Power-of-2 grouping: $1 + (\frac{1}{2}+\frac{1}{3}) + (\frac{1}{4}+\frac{1}{5}+\frac{1}{6}+\frac{1}{7}) + \dots$ — အုပ်စုတိုင်း၏ အကြီးဆုံးကိန်းဖြင့် အစားထိုးလျှင် တစ်အုပ်စုလျှင် $\le 1$ ဖြစ်သည်။ (ခ) Area-under-curve: $A(t) =$ $y = 1/x$ မျဉ်းကွေးအောက် $[1, t]$ ဧရိယာထားလျှင် $t$ ကို အနည်းငယ် $\Delta x$ တိုးတိုင်း ဧရိယာ $\approx \frac{1}{t}\Delta x$ တိုး၍ $A'(t) = 1/t$ ဖြစ်သည် — $\frac{d}{dt}(\ln t) = 1/t$ ကြောင့် $A(t) = \ln t$!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- (2) $S_n + (n+1)2^{n+1} = 2 S_n + 2(2^{n+1} - 1) \implies S_n = (n-1)2^{n+1} + 2$။ $n=3$ ဖြင့် စစ်ကြည့်ပါ: $0 + 2 + 8 + 24 = 34 = (2)(16) + 2$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Telescoping Proof

Since $\frac{1}{k(k+1)} = \frac{1}{k} - \frac{1}{k+1}$, consecutive middle terms cancel pairwise:
$$\sum_{k=1}^{n} \frac{1}{k(k+1)} = \left(1 - \frac{1}{2}\right) + \left(\frac{1}{2} - \frac{1}{3}\right) + \cdots + \left(\frac{1}{n} - \frac{1}{n+1}\right) = 1 - \frac{1}{n+1} \quad \blacksquare$$

### (2) Perturbation Derivation of $S_n = \sum_{k=0}^{n} k \cdot 2^k$

Pull out the top term $(n+1)2^{n+1}$ on the left and the $0$-th term ($0$) on the right:
$$S_n + (n+1)2^{n+1} = \sum_{k=0}^{n} (k+1) 2^{k+1} = 2\sum_{k=0}^{n} k 2^k + 2\sum_{k=0}^{n} 2^k = 2S_n + 2(2^{n+1} - 1)$$
Solving for $S_n$:
$$S_n = (n+1)2^{n+1} - 2^{n+2} + 2 = (n - 1)2^{n+1} + 2 \quad \blacksquare$$

### (3) Harmonic Bounds — Both Zero-Calculus & Reverse-Derivative Area Proofs

- **Method A (Zero Calculus — Oresme Power-of-2 Grouping, for $n = 2^k$):**
  - _Upper bound:_ Group by powers of 2: $H_{2^k - 1} = 1 + \left(\frac{1}{2}+\frac{1}{3}\right) + \left(\frac{1}{4}+\dots+\frac{1}{7}\right) + \dots + \left(\frac{1}{2^{k-1}}+\dots+\frac{1}{2^k-1}\right) \le 1 + 2\left(\frac{1}{2}\right) + 4\left(\frac{1}{4}\right) + \dots + 2^{k-1}\left(\frac{1}{2^{k-1}}\right) = k$, so $H_{2^k} \le k + 1 = 1 + \log_2 n$.
  - _Lower bound:_ Group as $H_{2^k} = 1 + \frac{1}{2} + \left(\frac{1}{3}+\frac{1}{4}\right) + \left(\frac{1}{5}+\dots+\frac{1}{8}\right) + \dots \ge 1 + \frac{1}{2} + 2\left(\frac{1}{4}\right) + 4\left(\frac{1}{8}\right) + \dots = 1 + \frac{k}{2} = 1 + \frac{1}{2}\log_2 n$.
  - For any $n$, compare $H_n$ with the sums at the nearest powers of two on each side. This gives $H_n=\Theta(\log n)$.
- **Method B (Tighter Area Sandwich — Derived by Reversing $\frac{d}{dx}(\ln x) = \frac{1}{x}$):**
  Let $A(t)$ be the area under the curve $y = 1/x$ from $x = 1$ to $x = t$ (written $\int_1^t \frac{dx}{x}$). Increasing $t$ by a tiny width $\Delta x$ adds a thin vertical strip of height $\approx 1/t$, so $\frac{\Delta A}{\Delta x} \to \frac{1}{t}$, i.e., $A'(t) = \frac{1}{t}$. Since $\frac{d}{dt}(\ln t) = \frac{1}{t}$ and $A(1) = 0 = \ln 1$, we obtain **$A(t) = \ln t$**!
  Because $1/x$ is strictly decreasing:
  - _Lower bound:_ Width-1 rectangles of heights $1, \frac{1}{2}, \dots, \frac{1}{n}$ placed on $[1,2], [2,3], \dots, [n, n+1]$ cover the entire curve from $1$ to $n+1 \implies H_n \ge A(n+1) = \ln(n+1)$.
  - _Upper bound:_ Keep the first rectangle ($1$) aside; rectangles of heights $\frac{1}{2}, \dots, \frac{1}{n}$ placed on $[1,2], \dots, [n-1,n]$ sit completely underneath the curve from $1$ to $n \implies H_n \le 1 + A(n) = 1 + \ln n$. $\blacksquare$

### Executable Verification

```js
function verifySummations(maxN = 30) {
  let tele = 0;
  let pert = 0n;
  let harm = 0;
  for (let n = 1; n <= maxN; n += 1) {
    tele += 1 / (n * (n + 1));
    const teleClosed = 1 - 1 / (n + 1);
    console.assert(Math.abs(tele - teleClosed) < 1e-12, `Tele mismatch at ${n}`);

    pert += BigInt(n) * (1n << BigInt(n));
    const pertClosed = BigInt(n - 1) * (1n << BigInt(n + 1)) + 2n;
    console.assert(pert === pertClosed, `Perturbation mismatch at ${n}`);

    harm += 1 / n;
    console.assert(
      Math.log(n + 1) <= harm + 1e-12 && harm <= 1 + Math.log(n) + 1e-12,
      `Harmonic bound fail at ${n}`,
    );
  }
  return { tele, pert, harm };
}

const r0 = verifySummations(40);
console.assert(r0.pert === 39n * (1n << 41n) + 2n, "Exact BigInt closed form verified");
```

</details>

---

## Problem 4 · Linearity of Expectation on Dependent Random Variables

ပြန်ကြည့်ဖို့ [00g](../algorithm-design-review.html#notes/00g)

_MIT 6.042J_ Ch. 18 · _Mitzenmacher & Upfal_ Ch. 2 · _CLRS 4e_ §5.2

သမားရိုးကျ ကျောင်းသင်္ချာတွင် ဖြစ်ရပ်များ Dependent ဖြစ်နေလျှင် Joint Distribution ရှာရန် ခက်ခဲသော်လည်း **Indicator Random Variables + Linearity of Expectation** ဖြင့် စာကြောင်း ၃ ကြောင်းတည်းနှင့် တွက်နိုင်သည်။

1. **Adjacent Heads:** မျှတသော အကြွေစေ့တစ်စေ့ကို $n \ge 2$ ကြိမ် ပစ်သည် ဆိုပါစို့။ ဆက်တိုက် `HH` (Head ၂ ခုကပ်လျက်) ကျမည့် အတွဲအရေအတွက်၏ Expected Value $\mathbb{E}[X]$ ကို ရှာပါ။ _(သတိ — $(i, i+1)$ နှင့် $(i+1, i+2)$ သည် Dependent ဖြစ်နေသည်!)_
2. **Randomized Load-Balancer Empty Bins:** Request $n$ ခုကို Server $n$ လုံးထဲသို့ တစ်လုံးချင်းစီ Uniformly at Random ခွဲပို့လိုက်သည်။ Request တစ်ခုမှ မရဘဲ လွတ်နေမည့် Server အရေအတွက်၏ Expected Value ကို ရှာပြီး $n \to \infty$ တွင် $n / e \approx 0.368 n$ ဖြစ်ကြောင်း ပြပါ။
3. JavaScript ဖြင့် နှစ်ခုလုံးအတွက် Deterministic Exact Formula နှင့် Seeded Simulation စစ်ဆေးပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Indicator $X_i = 1$ (flip $i$ နှင့် $i+1$ နှစ်ခုလုံး H ဖြစ်လျှင်)၊ မဟုတ်လျှင် $0$ ဟု သတ်မှတ်ပါ။ $i$ ဘယ်နှခု ($1 \dots n-1$) ရှိသနည်း။
2. Server $j$ လွတ်နေခြင်းအတွက် Indicator $Y_j = 1$ ထားပါ။ Request တစ်ခု Server $j$ ဆီ မရောက်နိုင်ခြေမှာ $1 - 1/n$ ဖြစ်သည်။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- (1) $\Pr[X_i = 1] = 1/4$ ဖြစ်ပြီး $n-1$ နေရာ ရှိသဖြင့် $\mathbb{E}[X] = \sum_{i=1}^{n-1} \mathbb{E}[X_i] = \frac{n-1}{4}$။
- (2) $\Pr[Y_j=1]=(1-1/n)^n$. Divide the expected count by $n$ before taking the limit to obtain the expected fraction.

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Adjacent `HH` Pairs Proof

For each $i \in \{1, 2, \dots, n-1\}$, define indicator random variable:
$$X_i = \begin{cases} 1 & \text{if flips } i \text{ and } i+1 \text{ are both Heads,} \\ 0 & \text{otherwise.} \end{cases}$$
Total adjacent `HH` pairs is $X = \sum_{i=1}^{n-1} X_i$. Notice $X_i$ and $X_{i+1}$ share flip $i+1$, so they are **strongly dependent**! Yet Linearity of Expectation holds unconditionally:
$$\mathbb{E}[X] = \sum_{i=1}^{n-1} \mathbb{E}[X_i] = \sum_{i=1}^{n-1} \Pr[\text{flip } i = H \land \text{flip } i+1 = H] = \sum_{i=1}^{n-1} \frac{1}{4} = \frac{n - 1}{4} \quad \blacksquare$$

### (2) Expected Empty Servers (Balls-into-Bins) Proof

For each server $j \in \{1, \dots, n\}$, define $Y_j = 1$ if server $j$ receives $0$ requests, else $0$. Each of the $n$ independent requests misses server $j$ with probability $1 - \frac{1}{n}$, so:
$$\mathbb{E}[Y_j] = \Pr[Y_j = 1] = \left(1 - \frac{1}{n}\right)^n$$
The empty-bin indicators share the same requests. Linearity of expectation applies to their sum regardless of dependence.
$$\mathbb{E}[\text{empty servers}]=n(1-1/n)^n,\qquad \frac{\mathbb{E}[\text{empty servers}]}{n}\to\frac1e.$$
အလုပ် $n$ ခုကို စက် $n$ လုံးဆီ သီးခြားစီ အခွင့်အရေးတူ ရွေးပို့ရင် မသုံးဖြစ်တဲ့ စက်အချိုးရဲ့ မျှော်မှန်းတန်ဖိုးက $n$ ကြီးလာတဲ့အခါ ၀.၃၆၈ နား ရောက်တယ်။ တစ်ခါ စမ်းတိုင်း အတိအကျ အဲဒီအချိုး ရမယ်လို့ ဆိုလိုသလား။

### Exact Verification Code

```js
// Exact exhaustive check for Adjacent HH on small n = 8 (2^8 = 256 outcomes)
function exactAdjacentHH(n) {
  let totalPairs = 0;
  const outcomes = 1 << n;
  for (let mask = 0; mask < outcomes; mask += 1) {
    for (let i = 0; i < n - 1; i += 1) {
      if (((mask >> i) & 3) === 3) totalPairs += 1;
    }
  }
  return totalPairs / outcomes;
}

for (let n = 2; n <= 10; n += 1) {
  const exact = exactAdjacentHH(n);
  console.assert(Math.abs(exact - (n - 1) / 4) < 1e-12, `Mismatch at n=${n}`);
}

// Empty bins exact expectation convergence to 1/e
const emptyFraction = (n) => Math.pow(1 - 1 / n, n);
console.assert(Math.abs(emptyFraction(10000) - 1 / Math.E) < 1e-4, "Converges to 1/e");
```

</details>

---

## Problem 5 · Safe Modulo, Half-Space Feasibility & Polar Complex Rotation

ပြန်ကြည့်ဖို့ [00h](../algorithm-design-review.html#notes/00h) · [00i](../algorithm-design-review.html#notes/00i) · [00j](../algorithm-design-review.html#notes/00j)

_MIT 6.042J_ Ch. 8 · _DPV_ §1.2 & §2.6 · _Strang Linear Algebra_

Production JavaScript/C++/Java code များတွင် Module 0d မှ သင်္ချာအခြေခံ ၃ ခုကြောင့် အဖြစ်များသော Bug များကို ဖြေရှင်းမည့် Utility Library တစ်ခု ရေးပါ —

1. **Negative Modulo Bug (Ring Buffer / Rolling Hash):** JS တွင် `-3 % 7 === -3` ဖြစ်နေသဖြင့် Ring Buffer index နှင့် Rabin-Karp Rolling Hash subtraction တွင် Out-of-bounds crash ဖြစ်တတ်သည်။ Mathematical residue $r \in \{0, 1, \dots, N-1\}$ အမြဲပေးမည့် `mod(a, N)` ကို ရေးပါ။
2. **2D Convex Half-Space Feasibility (LP Prep):** Constraint list `[{ a1, a2, b }]` ($a_1 x_1 + a_2 x_2 \le b$) အားလုံးကို Point $(x_1, x_2)$ ကိုက်ညီမညီ စစ်ပြီး **Tight constraints** ($|a^T x - b| \le 10^{-9}$) အရေအတွက်ကို ပြန်ပေးမည့် `checkHalfSpaces(x, constraints)` ကို ရေးပါ။
3. **Complex Polar Rotation (FFT Prep):** $z = [re, im]$ ကို ထောင့် $\theta$ လှည့်ပေးသော `rotateComplex(z, theta)` ကို Euler's Formula $e^{i\theta} = \cos\theta + i\sin\theta$ ဖြင့် ရေးပြီး $z = (1, 0)$ ကို $\pi/4$ ၈ ကြိမ် လှည့်လျှင် 8th Roots of Unity အားလုံး ထွက်ကာ $(1, 0)$ သို့ ပြန်ရောက်ကြောင်း (နှင့် ၄ ကြိမ်တွင် $(-1, 0) = e^{i\pi}$ ဖြစ်ကြောင်း) သက်သေပြ/စမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. `((a % N) + N) % N` သည် `a` အပေါင်းဖြစ်စေ အနုတ်ဖြစ်စေ $0 \le r < N$ အမြဲ ထုတ်ပေးသည်။
2. Complex multiplication: $(x + iy)(\cos\theta + i\sin\theta) = (x\cos\theta - y\sin\theta) + i(x\sin\theta + y\cos\theta)$။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- `mod(-0, 7)` တွင် JavaScript `-0` မထွက်အောင် `r === 0 ? 0 : r` သို့မဟုတ် `((a % N) + N) % N` ပြီးနောက် `0` normalize လုပ်နိုင်သည်။
- Half-space check တွင် `dot = c.a1 * x[0] + c.a2 * x[1]` တွက်ပြီး `dot <= c.b + 1e-9` ဖြစ်မဖြစ် စစ်ပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Mathematical Justification

- **Euclidean Division:** For any $a \in \mathbb{Z}$ and $N \in \mathbb{Z}_{>0}$, there exist unique $q, r \in \mathbb{Z}$ with $a = qN + r$ and $0 \le r < N$. Since JS `%` returns $r' \in (-N, N)$ with the sign of $a$, adding $N$ shifts negative remainders into $(0, N)$, and taking `% N` once more leaves non-negative remainders unchanged.
- **Rotation Isometry & Derivative Justification of $e^{i\theta}$:** Define $f(\theta) = \cos\theta + i\sin\theta$. Using basic derivatives ($\frac{d}{d\theta}\cos\theta = -\sin\theta,\; \frac{d}{d\theta}\sin\theta = \cos\theta$), we get $f'(\theta) = -\sin\theta + i\cos\theta = i(\cos\theta + i\sin\theta) = i \cdot f(\theta)$ with $f(0) = 1$, matching $e^{i\theta}$ identically! Multiplying $z = r e^{i\phi}$ by $e^{i\theta}$ gives $r e^{i(\phi+\theta)}$, preserving modulus $|z \cdot e^{i\theta}| = |z|$ while adding $\theta$ to the angle (also provable directly from standard $\cos(\alpha+\beta), \sin(\alpha+\beta)$ identities). In particular, $(e^{i\pi/4})^4 = e^{i\pi} = -1$ and $(e^{i\pi/4})^8 = e^{i2\pi} = 1$.

### Reference Implementation

```js
function mod(a, N) {
  if (N <= 0) throw new Error("Modulus N must be positive");
  const r = ((a % N) + N) % N;
  return r === 0 ? 0 : r;
}

function checkHalfSpaces(x, constraints, eps = 1e-9) {
  let feasible = true;
  let tightCount = 0;
  for (const { a1, a2, b } of constraints) {
    const lhs = a1 * x[0] + a2 * x[1];
    if (lhs > b + eps) feasible = false;
    if (Math.abs(lhs - b) <= eps) tightCount += 1;
  }
  return { feasible, tightCount };
}

function rotateComplex([re, im], theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [re * c - im * s, re * s + im * c];
}

// Assertions
console.assert(mod(-3, 7) === 4 && mod(-14, 7) === 0 && mod(17, 7) === 3, "Safe mod works");
const lpCons = [
  { a1: 1, a2: 0, b: 4 },
  { a1: 0, a2: 2, b: 12 },
  { a1: 3, a2: 2, b: 18 },
];
const vOpt = checkHalfSpaces([2, 6], lpCons);
console.assert(
  vOpt.feasible && vOpt.tightCount === 2,
  "(2,6) is feasible corner with 2 tight planes",
);
console.assert(!checkHalfSpaces([4, 4], lpCons).feasible, "(4,4) violates 3x1+2x2<=18");

let z = [1, 0];
for (let k = 1; k <= 8; k += 1) {
  z = rotateComplex(z, Math.PI / 4);
  if (k === 4)
    console.assert(Math.abs(z[0] + 1) < 1e-12 && Math.abs(z[1]) < 1e-12, "e^{i*pi} = -1");
}
console.assert(Math.abs(z[0] - 1) < 1e-12 && Math.abs(z[1]) < 1e-12, "8 rotations return to 1");
```

</details>

---

## Module 0 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Converse နှင့် Contrapositive ကွာခြားချက်ကို Truth Table မကြည့်ဘဲ ရှင်းပြနိုင်ပြီ။
- [ ] Strong Induction တွင် Base Case ဘယ်နှခု လိုအပ်ကြောင်း ကိုယ်တိုင် ဆုံးဖြတ်နိုင်ပြီ။
- [ ] Geometric Series နှင့် Harmonic Integral Sandwich ကို စာရွက်ပေါ် ချတွက်နိုင်ပြီ။
- [ ] Dependent ဖြစ်ရပ်များတွင် Indicator RV + Linearity of Expectation ကို ယုံကြည်မှုအပြည့် သုံးတတ်ပြီ။
- [ ] Negative Modulo, Half-Space Inequalities နှင့် Complex Rotation ကို ကုဒ်အဖြစ် အမှားကင်းအောင် ရေးနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
