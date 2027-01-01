# Module 8 · Limits and guarantees

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/28) · [မှတ်စု](../algorithm-design-review.html#notes/28) · [ပုစ္ဆာစာအုပ်](./README.md)

## တစ်ယောက်နဲ့ ရနိုင်သလား

နေရာ လေးခုကို `A — B — C — D` လို့ ဆက်ထားတယ်။ လမ်းတိုင်း ထိပ်တစ်ဖက်မှာ အနည်းဆုံး တစ်ယောက် ရှိရမယ်။ B နဲ့ C မှာ လူတစ်ယောက်စီ ထားရင် လုံလောက်တယ်။ အနည်းဆုံး လိုအပ်တဲ့ လူဦးရေက နှစ်ယောက်ပဲလို့ ဘာလို့ ပြောနိုင်လဲ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

အပြင်ဘက်က AB နဲ့ CD နှစ်လမ်း ထိပ်ချင်း မထပ်ဘူး။ တစ်ယောက်တည်းနဲ့ နှစ်လမ်းလုံးကို စောင့်မရဘူး။ ဒါက အနည်းဆုံး နှစ်ယောက် လိုတယ်ဆိုတဲ့ သက်သေ။ B နဲ့ C က လုံလောက်တယ်ဆိုတဲ့ သက်သေ။ သက်သေနှစ်ခု ပမာဏ တူသွားလို့ အဖြေ အတိအကျ ရတာ။

</details>

**တစ်ချက် ပြောင်းမယ်။** A နဲ့ D ကို ထပ်ဆက်ပါ။ အရင်အဖြေက စည်းကမ်းနဲ့ ကိုက်သေးလား။ အနည်းဆုံး လိုတဲ့ လူဦးရေ ပြောင်းသလား။ အဲဒီနှစ်ခွန်းကို ခွဲဖြေပါ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

B နဲ့ C က လမ်းသစ်ကို မစောင့်မိဘူး။ A နဲ့ C ဆို လေးလမ်းလုံး စောင့်မိတယ်။ AB နဲ့ CD ကြောင့် အနည်းဆုံး နှစ်ယောက် လိုတာ မပြောင်းဘူး။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [27](../algorithm-design-review.html#27) · [28](../algorithm-design-review.html#28)

## Intractability & Coping Toolkit

| နည်းလမ်း                                 | သင်္ချာအာမခံချက် / စည်းမျဉ်း                                                                                                  | Production အသုံးချရာ                                            |
| :------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| **NP-completeness**                    | Show that a yes-certificate is checkable in polynomial time. Reduce a known NP-complete decision problem to the target. | The reduction must preserve both yes and no instances.        |
| **LP duality**                         | Feasible primal and dual objectives bound each other. Equality certifies optimality.                                    | When both optima exist, strong duality gives equality.        |
| **Lower-Bound Approx**                 | OPT မသိဘဲ $\text{ALG} \le \rho \cdot \text{LB} \le \rho \cdot \text{OPT}$ သက်သေပြ                                          | 2-Approx VC, $H_n$ Set Cover, 1.5-Approx Metric TSP           |
| **Randomization and parameterization** | For three distinct variables per clause the expected number satisfied is $7m/8$.                                        | Vertex cover with budget $k$ can branch on an uncovered edge. |

---

## Problem 1 · Complexity Class Discipline & Diagnosing Reduction Bugs

ပြန်ကြည့်ဖို့ [27](../algorithm-design-review.html#notes/27)

_Kleinberg & Tardos_ §8.1 & §8.4 · _CLRS 4e_ §34.1–34.3 · _Sipser_ Ch. 7

အောက်ပါ Engineer များ၏ မှတ်ချက် ၄ ခုတွင် တစ်ခုစီ၌ မှားယွင်းသော ယုတ္တိဗေဒအချက် (Fallacy) ကို ထောက်ပြပြီး မှန်ကန်အောင် ပြင်ဆင်ပါ —

1. _"ကျွန်တော့်ရဲ့ Optimization problem $X$ ကို 3-SAT အဖြစ် Polynomial time နဲ့ ပြောင်းနိုင်တယ် ($X \le_P \text{3-SAT}$), ဒါကြောင့် $X$ ဟာ NP-Hard ဖြစ်ပါတယ်။"_
2. _"0/1 Knapsack ကို $O(nW)$ DP နဲ့ ဖြေရှင်းနိုင်ပြီမို့ 0/1 Knapsack ဟာ $P$ ထဲ ဝင်သွားပြီး $P = NP$ သက်သေပြပြီးသား ဖြစ်သွားပြီ!"_
3. _"NP ဆိုတာ Non-Polynomial (Polynomial မဟုတ်သော) ပြဿနာတွေကို ခေါ်တာပါ။"_
4. _"3-SAT $\le_P$ Independent Set မှာ Conflict edges တွေ မထည့်ဘဲ တြိဂံ $k$ ခုပဲ ဆွဲရင်လည်း Satisfying assignment တိုင်းက Independent Set $k$ ခု ပေးတာမို့ Reduction မှန်ပါတယ်။"_

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $X \le_P \text{3-SAT}$ သည် "$X$ သည် 3-SAT ထက် ပိုမခက်ဘူး ($X \in NP$)" ဟုသာ ပြသည်။
2. Input size သည် $W$ ၏ တန်ဖိုးမဟုတ် — $W$ ၏ bit အရေအတွက် $\log_2 W$ ဖြစ်သည်!
3. NP = **Nondeterministic Polynomial** (= Polynomial-time Verifiable), ထို့ကြောင့် $P \subseteq NP$!
4. Reduction သည် **နှစ်ဖက်လုံး ($\text{YES}\_A \iff \text{YES}\_B$)** မှန်ရမည် — Conflict edge မရှိလျှင် UNSAT ဖော်မြူလာ $(x_1) \land (\neg x_1)$ တွင်ပင် IS(2) ထွက်သွားမည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Reduction ၄ ချက်လုံးသည် CLRS Ch. 34 နှင့် KT Ch. 8 ၏ စာမေးပွဲ/အင်တာဗျူး အမှားအများဆုံး ထောင်ချောက် ၄ ခု ဖြစ်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

1. **Wrong Reduction Direction:** $X \le_P \text{3-SAT}$ only proves $X \in NP$ (even Sorting reduces to 3-SAT!). To prove NP-Hardness, you must reduce a **known NP-Complete problem TO $X$**: $\text{3-SAT} \le_P X$.
2. **Pseudo-Polynomial Confusion:** $O(nW) = O(n \cdot 2^{\log_2 W})$ is exponential in the bit-length of $W$, so 0/1 Knapsack is Weakly NP-Complete and NOT known to be in $P$.
3. **Acronym Myth:** $NP$ stands for **Nondeterministic Polynomial time** (equivalently, polynomial-time verifiable), NOT "Non-Polynomial". Every problem in $P$ (including Binary Search and MST) is inside $NP$!
4. **Missing Converse Direction ($\Leftarrow$):** Omitting conflict edges preserves $\text{YES}(\text{3-SAT}) \Rightarrow \text{YES}(\text{IS})$, but **breaks** $\text{YES}(\text{IS}) \Rightarrow \text{YES}(\text{3-SAT})$: an UNSAT formula like $(x_1 \lor x_1 \lor x_1) \land (\neg x_1 \lor \neg x_1 \lor \neg x_1)$ would falsely produce a size-2 Independent Set $\{x_1, \neg x_1\}$! $\blacksquare$

</details>

---

## Problem 2 · Completing Karp's Chain: $\text{Vertex Cover} \le_P \text{Set Cover}$ & Certifier

ပြန်ကြည့်ဖို့ [27](../algorithm-design-review.html#notes/27)

_Kleinberg & Tardos_ §8.1–8.2 · _CLRS 4e_ §34.5 · _Karp (1972)_

1. **$\text{Vertex Cover} \le_P \text{Set Cover}$ Reduction Proof:** Graph $G = (V, E)$ နှင့် Budget $k$ ပေးထားသော Vertex Cover instance ကို Set Cover instance $(U, \mathcal{S}, k)$ (Universe $U$, Subsets $\mathcal{S}$, budget $k$) အဖြစ် Polynomial time ဖြင့် ပြောင်းပြီး နှစ်ဖက်လုံး ($\text{YES}_{\text{VC}} \iff \text{YES}_{\text{SC}}$) သက်သေပြပါ။
2. **Executable Reduction + Certifier:** Graph မှ Set Cover instance ထုတ်ပေးသော `reduceVCtoSetCover(V, edges)` နှင့် $O(|U| \cdot k)$ Set Cover Polynomial Verifier `verifySetCover(U, subsets, chosenIndices, k)` ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

- Universe $U = E$ (ဖုံးအုပ်ရမည့် အရာများမှာ Edge များဖြစ်သည်!)
- Vertex $v \in V$ တစ်ခုစီအတွက် Subset $S_v = \{e \in E : e \text{ is incident to } v\}$ တည်ဆောက်ပါ!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Vertex subset $C \subseteq V$ ($|C| \le k$) သည် Edge တိုင်းကို ထိနေခြင်း $\iff \bigcup_{v \in C} S_v = E = U$! တည်ဆောက်ချိန် $O(V + E)$ (Polynomial!) ဖြစ်ပြီး Set Cover $\in NP$ လည်း ရှင်းလင်းသဖြင့် Set Cover သည် NP-Complete ဖြစ်သည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Formal Proof: $\text{Vertex Cover} \le_P \text{Set Cover}$ (KT §8.1)

1. **$\text{Set Cover} \in NP$:** Given witness subset indices $I$ with $|I| \le k$, mark elements in $\bigcup_{i \in I} S_i$ in $O(\sum |S_i|)$ polynomial time and check that all of $U$ is covered.
2. **Polynomial Reduction $f(G, k) = (U, \mathcal{S}, k)$:** Set universe $U = E$, and for each vertex $v \in V$ create subset $S_v = \{e \in E : v \in e\}$. Total construction time is $O(V + E)$.
3. **Both Directions ($\iff$):**
   - ($\Rightarrow$) If $C \subseteq V$ is a Vertex Cover of size $\le k$, every edge $e \in E$ has at least one endpoint $v \in C$, so $e \in S_v$. Thus $\{S_v : v \in C\}$ covers $U = E$ using $\le k$ sets.
   - ($\Leftarrow$) Conversely, if $\{S_v : v \in C\}$ covers $U = E$ with $|C| \le k$, every edge $e \in E$ lies in some $S_v$ ($v \in C$), meaning $v$ is an endpoint of $e$. Hence $C$ is a Vertex Cover of size $\le k$.
     Since Vertex Cover is NP-Complete, Set Cover is NP-Complete! $\blacksquare$

### Reference Implementation

```js
function reduceVCtoSetCover(numV, edges) {
  const U = edges.map((_, idx) => idx);
  const subsets = Array.from({ length: numV }, () => []);
  edges.forEach(([u, v], eIdx) => {
    subsets[u].push(eIdx);
    subsets[v].push(eIdx);
  });
  return { U, subsets };
}

function verifySetCover(U, subsets, chosenIndices, k) {
  if (chosenIndices.length > k) return false;
  const covered = new Set();
  for (const idx of chosenIndices) {
    for (const elem of subsets[idx]) covered.add(elem);
  }
  return U.every((e) => covered.has(e));
}

// Lesson 28 8-node graph: exact VC OPT = {1, 2, 5} (size 3)
const edges = [
  [1, 2],
  [1, 0],
  [1, 3],
  [2, 4],
  [5, 6],
  [5, 4],
  [5, 7],
  [2, 5],
];
const { U, subsets } = reduceVCtoSetCover(8, edges);
console.assert(verifySetCover(U, subsets, [1, 2, 5], 3), "VC {1,2,5} -> valid Set Cover of size 3");
console.assert(!verifySetCover(U, subsets, [1, 5], 2), "Size 2 cannot cover edge (2,4)");
```

</details>

---

## Problem 3 · LP Strong Duality, Complementary Slackness & LP Formulation of Max-Flow

ပြန်ကြည့်ဖို့ [28](../algorithm-design-review.html#notes/28)

_DPV_ Ch. 7 (§7.1–7.4) · _CLRS 4e_ Ch. 29

1. **General LP Weak Duality Proof:** Primal $\max c^T x$ s.t. $Ax \le b, x \ge 0$ နှင့် Dual $\min b^T y$ s.t. $A^T y \ge c, y \ge 0$ အတွက် မည်သည့် Feasible pair $(x, y)$ မဆို $c^T x \le b^T y$ ဖြစ်ကြောင်း စာကြောင်း ၁ ကြောင်းတည်းဖြင့် သက်သေပြပါ။
2. **LP Certificate Verifier:** General Matrix LP Primal/Dual Verifier `verifyLPPrimalDual(A, b, c, x, y)` ကို ရေးပြီး (က) Primal feasibility, (ခ) Dual feasibility, (ဂ) Strong Duality $|c^T x - b^T y| < 10^{-9}$, နှင့် (ဃ) Complementary Slackness $y_i (b_i - (Ax)_i) = 0$ အားလုံးကို Lab LP ($z^{\star} = 36$) နှင့် 4-Node Diamond Max-Flow LP ($|f^{\star}| = 20$) နှစ်ခုလုံးပေါ်တွင် အတည်ပြုပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Weak Duality ၁ ကြောင်းတည်း သက်သေပြချက်:
$$c^T x \le (A^T y)^T x = y^T A x \le y^T b = b^T y$$
_(ဘာကြောင့် မညီမျှခြင်း ၂ ခုလုံး မှန်သနည်း? $x \ge 0$ နှင့် $A^T y \ge c$ ကြောင့် ပထမတစ်ခုမှန်၊ $y \ge 0$ နှင့် $Ax \le b$ ကြောင့် ဒုတိယတစ်ခုမှန်!)_

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Complementary Slackness: Primal $c^T x = b^T y$ ဖြစ်ခြင်း $\iff$ နှစ်ဖက်လုံးရှိ ညီမျှခြင်းမဟုတ်သော Inequality များတွင် တွဲဖက် Variable သည် $0$ ဖြစ်ခြင်း: $y_i (b_i - (Ax)_i) = 0$ နှင့် $x_j ((A^T y)_j - c_j) = 0$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### One-Line LP Weak Duality Proof (DPV §7.4)

Let $x \ge 0$ satisfy $Ax \le b$, and $y \ge 0$ satisfy $A^T y \ge c$. Taking inner products preserves inequalities under non-negative multipliers:
$$c^T x \;\le\; (A^T y)^T x \;=\; y^T (Ax) \;\le\; y^T b \;=\; b^T y \quad \blacksquare$$
Equality $c^T x = b^T y$ holds iff BOTH inequalities are equalities — which yields **Complementary Slackness**: every non-tight primal constraint ($b_i - (Ax)_i > 0$) must have zero dual shadow price ($y_i = 0$), and every positive primal variable ($x_j > 0$) must have a tight dual constraint ($(A^T y)_j = c_j$).

### Reference Implementation (General LP Primal/Dual + Complementary Slackness Verifier)

```js
function verifyLPPrimalDual(A, b, c, x, y, eps = 1e-9) {
  const m = A.length;
  const n = c.length;
  const primalFeas =
    x.every((v) => v >= -eps) &&
    A.every((row, i) => row.reduce((s, aij, j) => s + aij * x[j], 0) <= b[i] + eps);
  const dualFeas =
    y.every((v) => v >= -eps) &&
    c.every((cj, j) => A.reduce((s, row, i) => s + row[j] * y[i], 0) >= cj - eps);
  const zPrimal = c.reduce((s, cj, j) => s + cj * x[j], 0);
  const wDual = b.reduce((s, bi, i) => s + bi * y[i], 0);
  const compSlack = A.every((row, i) => {
    const slack = b[i] - row.reduce((s, aij, j) => s + aij * x[j], 0);
    return Math.abs(y[i] * slack) <= eps;
  });
  return {
    primalFeas,
    dualFeas,
    zPrimal,
    wDual,
    strongDuality: primalFeas && dualFeas && Math.abs(zPrimal - wDual) <= eps,
    compSlack,
  };
}

// 1) Lesson 28 Lab LP: max 3x1 + 5x2 s.t. x1<=4, 2x2<=12, 3x1+2x2<=18
const r1 = verifyLPPrimalDual(
  [
    [1, 0],
    [0, 2],
    [3, 2],
  ],
  [4, 12, 18],
  [3, 5],
  [2, 6],
  [0, 1.5, 1],
);
console.assert(
  r1.strongDuality && r1.compSlack && r1.zPrimal === 36,
  "LP Strong Duality z*=w*=36 verified",
);

// 2) Parallel-Pipe Max-Flow as LP: max f1 + f2 s.t. f1 <= 10, f2 <= 10 -> Dual cut y=(1,1), w*=20!
const r2 = verifyLPPrimalDual(
  [
    [1, 0],
    [0, 1],
  ],
  [10, 10],
  [1, 1],
  [10, 10],
  [1, 1],
);
console.assert(
  r2.strongDuality && r2.zPrimal === 20,
  "Max-Flow = Min-Cut is a special case of LP Duality!",
);
```

</details>

---

## Problem 4 · Provable Approximations: Why Greedy Max-Degree Fails VC, Greedy $H_n$ Set Cover & 2-Approx Metric TSP

ပြန်ကြည့်ဖို့ [28](../algorithm-design-review.html#notes/28)

_CLRS 4e_ §35.1–35.3 · _Vazirani_ Ch. 1–3 · _Williamson & Shmoys_ Ch. 1–2

1. **Highest-degree rule.** For $k\ge2$, put $k$ vertices on the left. For each $j=2,\ldots,k$ make a right layer of $\lfloor k/j\rfloor$ vertices. In that layer give each right vertex a separate block of $j$ left neighbors. Use no other edges. Show why repeatedly picking a highest remaining degree can use $\Omega(\log k)$ times the optimum.
2. **Greedy $H_n$-Approx Set Cover & MST 2-Approx Metric TSP:** နှစ်ခုလုံးကို ရေးသားပြီး Approximation ratio $\le H_{|U|}$ နှင့် $\le 2 \cdot \text{OPT}$ ဖြစ်ကြောင်း Test Assertions ဖြင့် စမ်းသပ်ပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

- At stage $j$, all layers above $j$ have been removed. How many layers remain on the right? A vertex on the left can have at most one neighbor per surviving layer.
- Metric TSP 2-Approx: MST တည်ဆောက် ($w(\text{MST}) \le \text{OPT}$ — tour ထဲမှ edge 1 ကြောင်း ဖြုတ်လိုက်လျှင် Spanning Tree ဖြစ်သောကြောင့်!) $\to$ DFS Preorder walk ယူပြီး ထပ်ရောက်သော မြို့များကို Shortcut ကျော်ပါ (Triangle Inequality အရ ပိုမရှည်သွား $\implies \text{tour} \le 2 \cdot w(\text{MST}) \le 2 \cdot \text{OPT}$!)။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

MST 2-Approx TSP တွင် Complete Metric graph ၏ Prim/Kruskal MST ကို တည်ဆောက်ပြီး Root `0` မှ DFS Preorder list `[0, ..., last, 0]` ထုတ်ယူလိုက်ရုံဖြင့် Shortcut လုပ်ပြီးသား Hamiltonian Cycle ရသည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Proof Highlights

- **Highest degree.** At stage $j$ each left vertex has degree at most $j-1$. Every remaining vertex in layer $j$ still has degree $j$. Greedy therefore removes that whole layer before moving down. It picks $\sum_{j=2}^k\lfloor k/j\rfloor$ vertices. Since $\lfloor k/j\rfloor\ge k/(2j)$, this is at least $k(H_k-1)/2$. All $k$ left vertices form a cover, so dividing by $k$ already gives a logarithmic lower bound on the ratio. The total number of vertices lies between $k$ and $k^2$, so the bound is logarithmic in that number as well.
- **Greedy Set Cover ($\le H_n \cdot \text{OPT}$):** Suppose OPT uses $k^{\star}$ sets. When $r$ elements remain uncovered, the $k^{\star}$ optimal sets cover all $r$ of them, so by averaging at least one set covers $\ge r / k^{\star}$ uncovered elements. Charging $1 / (\text{newly covered count})$ to each element when first covered ensures the $j$-th-from-last element is charged at most $k^{\star} / j$. Summing over $j = 1 \dots n$ gives $|\text{ALG}| \le k^{\star} \sum_{j=1}^n \frac{1}{j} = H_n \cdot \text{OPT}$. $\blacksquare$
- **Metric TSP 2-Approx:** Deleting any single edge from an optimal TSP tour produces a spanning tree, so $w(\text{MST}) \le \text{OPT}$. Doubling MST edges gives an Eulerian tour of length $2 \cdot w(\text{MST})$. Taking DFS preorder shortcuts skips repeated vertices; by the Triangle Inequality $d(u, w) \le d(u, v) + d(v, w)$, shortcutting never increases cost $\implies w(\text{ALG}) \le 2 \cdot w(\text{MST}) \le 2 \cdot \text{OPT}$. $\blacksquare$

### Reference Implementation (Greedy Set Cover + MST 2-Approx Metric TSP)

```js
function greedySetCover(universeSize, subsets) {
  const uncovered = new Set(Array.from({ length: universeSize }, (_, i) => i));
  const picked = [];
  while (uncovered.size > 0) {
    let bestIdx = -1;
    let bestGain = -1;
    for (let i = 0; i < subsets.length; i += 1) {
      let gain = 0;
      for (const e of subsets[i]) if (uncovered.has(e)) gain += 1;
      if (gain > bestGain) {
        bestGain = gain;
        bestIdx = i;
      }
    }
    if (bestGain <= 0) throw new Error("No valid cover exists");
    picked.push(bestIdx);
    for (const e of subsets[bestIdx]) uncovered.delete(e);
  }
  return picked;
}

function metricTsp2Approx(dist) {
  const n = dist.length;
  // Build MST via Prim O(n^2)
  const inMst = new Uint8Array(n);
  const key = new Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  key[0] = 0;
  let mstWeight = 0;
  for (let step = 0; step < n; step += 1) {
    let u = -1;
    for (let i = 0; i < n; i += 1) if (!inMst[i] && (u === -1 || key[i] < key[u])) u = i;
    inMst[u] = 1;
    mstWeight += key[u];
    for (let v = 0; v < n; v += 1) {
      if (!inMst[v] && dist[u][v] < key[v]) {
        key[v] = dist[u][v];
        parent[v] = u;
      }
    }
  }
  const tree = Array.from({ length: n }, () => []);
  for (let v = 1; v < n; v += 1) {
    tree[parent[v]].push(v);
    tree[v].push(parent[v]);
  }

  const tour = [];
  const vis = new Uint8Array(n);
  (function dfs(u) {
    vis[u] = 1;
    tour.push(u);
    for (const v of tree[u]) if (!vis[v]) dfs(v);
  })(0);
  tour.push(0);

  let tourCost = 0;
  for (let i = 0; i < tour.length - 1; i += 1) tourCost += dist[tour[i]][tour[i + 1]];
  return { tour, tourCost, mstWeight };
}

// Set Cover test: U = {0..7}, OPT = 2 sets ([0,1,2,3] & [4,5,6,7]), greedy trap sets
const sc = greedySetCover(8, [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [0, 1, 4, 5],
  [2, 6],
  [3, 7],
]);
const H8 = Array.from({ length: 8 }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
console.assert(sc.length <= Math.ceil(2 * H8), `Set Cover size ${sc.length} <= 2*H8`);

// Metric 2D Euclidean cities
const pts = [
  [0, 0],
  [0, 3],
  [4, 0],
  [4, 3],
  [2, 1.5],
];
const dMat = pts.map(([x1, y1]) => pts.map(([x2, y2]) => Math.hypot(x1 - x2, y1 - y2)));
const tsp = metricTsp2Approx(dMat);
console.assert(
  tsp.tour.length === 6 && tsp.tourCost <= 2 * tsp.mstWeight + 1e-9,
  "2-Approx Metric TSP guaranteed",
);
```

</details>

---

## Problem 5 · Derandomized $7/8$ MAX-3-SAT & Exact $O(2^k (V+E))$ FPT Vertex Cover

ပြန်ကြည့်ဖို့ [28](../algorithm-design-review.html#notes/28)

_Kleinberg & Tardos_ §10.1 & §13.4 · _Roughgarden_ Pt. 4 · _Vazirani_

1. Use exactly three distinct variables in each clause, with either sign. By fixing one variable at a time, find an assignment satisfying at least $\lceil 7m/8\rceil$ out of $m$ clauses. Explain why a repeated variable invalidates the initial probability argument.
2. **Exact Fixed-Parameter Tractable (FPT) Vertex Cover ($O(2^k (V + E))$):** မဖုံးရသေးသော Edge $(u, v)$ တစ်ကြောင်း တွေ့တိုင်း Vertex Cover သည် $u$ သို့မဟုတ် $v$ အနည်းဆုံးတစ်ခု မဖြစ်မနေ ယူရမည်ဖြစ်၍ ၂ လမ်းခွဲ Branch လုပ်ကာ Depth $k$ တွင် ရပ်သော `fptVertexCover(edges, k)` ကို ရေးပြီး Exact OPT size 3 ကို ရှာဖွေအတည်ပြုပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Conditional Expectation: Clause $C$ ထဲတွင် `True` ဖြစ်ပြီးသား Literal ပါလျှင် $\Pr[C \text{ sat}] = 1$။ မပါသေးဘဲ Unassigned literal $u$ ခု ကျန်နေလျှင် $\Pr[C \text{ sat}] = 1 - 2^{-u}$ ($u = 0$ ဆိုလျှင် $0$)။ Law of Total Expectation အရ $\mathbb{E}[W] = \frac{1}{2}\mathbb{E}[W \mid x_i = T] + \frac{1}{2}\mathbb{E}[W \mid x_i = F]$ ဖြစ်၍ နှစ်ခုထဲမှ အကြီးဆုံးသည် အမြဲ $\ge \mathbb{E}[W]$!
2. FPT Vertex Cover: မဖုံးရသေးသော Edge `(u, v)` မရှိတော့လျှင် **SUCCESS** (`[]`)။ `k === 0` ဖြစ်ပြီး Edge ကျန်နေသေးလျှင် **FAIL** (`null`)။ မဟုတ်လျှင် Branch 1: `u` ကို ယူပြီး `u` မပါသော Edge များပေါ် `k - 1` ဖြင့် ရှာ၊ မရမှ Branch 2: `v` ကို ယူပြီး `v` မပါသော Edge များပေါ် `k - 1` ဖြင့် ရှာ!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Branching Tree တွင် Node တိုင်း ကလေးအများဆုံး 2 ခုနှင့် အမြင့်အများဆုံး $k$ ရှိသဖြင့် Recursive calls $\le 2^{k+1}$! $n = 100{,}000$ ဖြစ်သော်လည်း $k \le 15$ ဆိုလျှင် မီလီစက္ကန့်ပိုင်းအတွင်း **Exact Optimal** ဖြေရှင်းနိုင်သည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Proof of Method of Conditional Expectations (KT §13.4)

Each clause is false in exactly one of eight equally likely assignments to its three distinct variables. Initially $\mathbb{E}[W]=7m/8$ by linearity of expectation. Clauses can share variables. At step $i$ write $F$ for the assignments already fixed.
$$\mathbb{E}[W\mid F]=\tfrac12\mathbb{E}[W\mid F,x_i=T]+\tfrac12\mathbb{E}[W\mid F,x_i=F].$$
Thus picking whichever branch gives higher conditional expectation maintains the invariant $\mathbb{E}[W \mid x_1,\dots,x_i] \ge \frac{7}{8}m$ at every step, terminating in a **deterministic assignment** satisfying at least $\lceil \frac{7}{8}m \rceil$ clauses! $\blacksquare$

### Reference Implementation (Derandomized $7/8$ MAX-3-SAT + Exact FPT Vertex Cover)

```js
function derandMax3SAT(numVars, clauses) {
  if (
    clauses.some(
      (c) =>
        c.length !== 3 ||
        new Set(c.map(Math.abs)).size !== 3 ||
        !c.every((v) => Number.isInteger(v) && Math.abs(v) >= 1 && Math.abs(v) <= numVars),
    )
  ) {
    throw new RangeError("Supply three distinct variables per clause");
  }
  const val = new Array(numVars + 1).fill(null); // 1-indexed: true | false | null
  const expectedSat = () => {
    let total = 0;
    for (const clause of clauses) {
      let alreadyTrue = false;
      let free = 0;
      for (const lit of clause) {
        const v = Math.abs(lit);
        if (val[v] === null) free += 1;
        else if ((lit > 0 && val[v]) || (lit < 0 && !val[v])) {
          alreadyTrue = true;
          break;
        }
      }
      if (alreadyTrue) total += 1;
      else if (free > 0) total += 1 - Math.pow(0.5, free);
    }
    return total;
  };

  for (let v = 1; v <= numVars; v += 1) {
    val[v] = true;
    const eTrue = expectedSat();
    val[v] = false;
    const eFalse = expectedSat();
    val[v] = eTrue >= eFalse;
  }
  return { assignment: val.slice(1), satisfied: expectedSat() };
}

function fptVertexCover(edges, k) {
  if (edges.length === 0) return [];
  if (k === 0) return null;
  const [u, v] = edges[0];
  const dropU = edges.filter(([a, b]) => a !== u && b !== u);
  const resU = fptVertexCover(dropU, k - 1);
  if (resU !== null) return [u, ...resU];
  const dropV = edges.filter(([a, b]) => a !== v && b !== v);
  const resV = fptVertexCover(dropV, k - 1);
  if (resV !== null) return [v, ...resV];
  return null;
}

// 8-clause full 3-SAT cube (every 3-var truth assignment leaves exactly 1 clause false -> OPT = 7 = 7/8 * 8!)
const cubeClauses = [
  [1, 2, 3],
  [1, 2, -3],
  [1, -2, 3],
  [1, -2, -3],
  [-1, 2, 3],
  [-1, 2, -3],
  [-1, -2, 3],
  [-1, -2, -3],
];
const m3 = derandMax3SAT(3, cubeClauses);
console.assert(m3.satisfied >= 7, `Derandomized MAX-3-SAT hit exact 7/8 = ${m3.satisfied}/8`);

// Exact FPT Vertex Cover on Lesson 28 8-node graph: k=2 impossible, k=3 exact OPT {1,2,5}!
const g28 = [
  [1, 2],
  [1, 0],
  [1, 3],
  [2, 4],
  [5, 6],
  [5, 4],
  [5, 7],
  [2, 5],
];
console.assert(fptVertexCover(g28, 2) === null, "No VC of size 2 exists");
const optVC = fptVertexCover(g28, 3);
console.assert(optVC !== null && optVC.length === 3, `FPT found exact OPT VC: ${optVC}`);
```

</details>

---

## Module 8 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] NP-Complete သက်သေပြချက်တွင် Direction ($A \le_P X$) နှင့် Two-way equivalence ($\iff$) ကို အမှားမရှိ ရေးတတ်ပြီ။
- [ ] $\text{3-SAT} \le_P \text{IS} \le_P \text{VC} \le_P \text{Set Cover}$ Reduction chain တစ်ခုလုံးကို အလွတ်သက်သေပြနိုင်ပြီ။
- [ ] LP Weak/Strong Duality နှင့် Complementary Slackness Shadow Prices ကို တွက်ချက်ရှင်းပြနိုင်ပြီ။
- [ ] Lower-Bound Approximation Proof (2-Approx VC, $H_n$ Set Cover, 2-Approx Metric TSP) များကို သက်သေပြနိုင်ပြီ။
- [ ] Production NP-Hard ပြဿနာများကို FPT Branching, Derandomization နှင့် Solver Modeling ဖြင့် လက်တွေ့ ဖြေရှင်းတတ်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
