# Module 6 · Graphs

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/21) · [မှတ်စု](../algorithm-design-review.html#notes/21) · [ပုစ္ဆာစာအုပ်](./README.md)

## သုံးနေရာ၊ မေးခွန်း နှစ်ခု

အိမ်ကနေ ကျောင်းကို ၂၊ ကျောင်းကနေ ဈေးကို ၂၊ အိမ်ကနေ ဈေးကို တိုက်ရိုက် ၃။ လမ်းတစ်ယူနစ် မီးထွန်းရင် တစ်ကျပ်။ လမ်းတစ်ယူနစ် လျှောက်ရင် တစ်မိနစ်။ သုံးနေရာလုံး ဆက်မိဖို့ မီးဖိုး အနည်းဆုံးနဲ့ အိမ်ကနေ ဈေးကို နေ့ခင်းဘက် လမ်းလျှောက်ချိန် အနည်းဆုံး တူသလား။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

သုံးနေရာ ဆက်ဖို့ အနည်းဆုံး လမ်းနှစ်လမ်း လိုတယ်။ အတိုဆုံး နှစ်လမ်းကို မီးထွန်းရင် လေးကျပ်။ နေ့ခင်းဘက် အိမ်ကနေ ဈေးကို သုံးမိနစ်နဲ့ တိုက်ရိုက် သွားလို့ရတယ်။ မီးထွန်းခဲ့တဲ့ လမ်းတွေထဲကပဲ ရွေးမိရင် တစ်မိနစ်ပိုကြာမယ်။

</details>

**တစ်ချက် ပြောင်းမယ်။** တိုက်ရိုက်လမ်းကို ၄ လို့ ပြောင်းပါ။ အမြန်ဆုံး ခရီး ဘယ်နှမျိုး ရမလဲ။ မီးဖိုး အနည်းဆုံး ကွန်ရက် ဘယ်နှမျိုး ရမလဲ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

အမြန်ဆုံး နှစ်လမ်းရှိပြီး မီးထွန်းဖို့ အကောင်းဆုံး ကွန်ရက်က တစ်မျိုးပဲ။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [20](../algorithm-design-review.html#20) · [21](../algorithm-design-review.html#21) · [22](../algorithm-design-review.html#22) · [23](../algorithm-design-review.html#23)

## Graph Algorithm Selector

| ပြဿနာအမျိုးအစား                              | အကောင်းဆုံး Algorithm                | Complexity                                                               | အဓိက သတိပြုချက်                                                                                                 |
| :----------------------------------------- | :-------------------------------- | :----------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| **Unweighted Shortest Hop / Cycles / SCC** | BFS / DFS / Kosaraju or Tarjan    | $O(V + E)$                                                               | Adjacency List သုံးပါ (Matrix ဆို $O(V^2)$!)                                                                    |
| **Minimum Spanning Tree & Clustering**     | Kruskal (DSU) or Prim (Min-Heap)  | $O(E \log V)$                                                            | **MST $\ne$ SPT** (Total wire vs single-source dist!)                                                       |
| **Non-Negative Single-Source SP**          | Dijkstra (Binary Heap)            | $O((V+E)\log V)$                                                         | Negative edge ပါလျှင် မှား! (`+K` offset hack လည်း မှား!)                                                        |
| **DAG / negative edges**                   | Topological pass / Bellman–Ford   | $O(V+E)$ / $O(VE)$ for the relaxation passes                             | A further improvement after $V-1$ passes detects a negative cycle reachable from the source.                |
| **All-pairs and goal-directed search**     | Floyd–Warshall / Johnson / A-star | Floyd–Warshall $O(V^3)$. Johnson $O(VE+V^2\log V)$ with Fibonacci heaps. | Use the intermediate vertex as the outer loop. A consistent heuristic permits closing a vertex permanently. |

---

## Problem 1 · DFS Parenthesis Theorem & Cycle Equivalence in Directed Graphs

ပြန်ကြည့်ဖို့ [20](../algorithm-design-review.html#notes/20)

_CLRS 4e_ §20.3–20.4 · _DPV_ §3.2–3.3

Directed graph $G = (V, E)$ ပေါ်တွင် DFS run ပြီး Vertex $u$ တိုင်း၏ Discovery / Finish time $[\text{pre}[u], \text{post}[u]]$ ကို မှတ်တမ်းတင်ထားသည် ဆိုပါစို့။

1. **Back Edge $\iff$ Cycle Theorem:** $G$ တွင် Directed Cycle ရှိခြင်းသည် DFS forest ၌ **Back Edge** ($(u, v)$ where $v$ is an ancestor of $u$, i.e., $\text{pre}[v] < \text{pre}[u] < \text{post}[u] < \text{post}[v]$) အနည်းဆုံး ၁ ကြောင်း ရှိခြင်းနှင့် တိတိကျကျ ညီမျှ ($\iff$) ကြောင်း သက်သေပြပါ။
2. **DAG Topological Order:** Back edge မရှိသော DAG တွင် Edge $(u, v)$ တိုင်းအတွက် $\text{post}[u] > \text{post}[v]$ ဖြစ်ကြောင်း သက်သေပြပြီး Reverse Post-Order သည် ဘာကြောင့် Valid Topological Sort ဖြစ်ကြောင်း ရှင်းပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

- ($\Leftarrow$) Back edge $(u, v)$ ရှိလျှင် Tree path $v \rightsquigarrow u$ နှင့် $(u, v)$ ပေါင်းလိုက်လျှင် Cycle ချက်ချင်း ဖြစ်သည်။
- ($\Rightarrow$) Directed cycle $C$ တစ်ခု ရှိသည်ဆိုပါစို့။ $C$ ထဲမှ DFS က **ပထမဆုံး တွေ့သော vertex $v$** ကို ကြည့်ပါ။ Cycle ထဲတွင် $v$ သို့ ဝင်လာသော edge $(u, v)$ ရှိရမည် — $v$ ကို စတွေ့ချိန် $u$ သည် White ဖြစ်နေသေးပြီး $v$ မှ $u$ သို့ White path ရှိနေသဖြင့် White-Path Theorem အရ $u$ သည် $v$ ၏ Descendant ဖြစ်လာမည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Edge $(u, v)$ ကို $u$ မှ ကြည့်ချိန် $v$ သည် Gray (active ancestor) ဆိုလျှင် Back edge (Cycle!)။ DAG တွင် Back edge မရှိသဖြင့် $v$ သည် White (descendant $\Rightarrow \text{post}[v] < \text{post}[u]$) သို့မဟုတ် Black (already finished $\Rightarrow \text{post}[v] < \text{pre}[u] < \text{post}[u]$) နှစ်မျိုးသာ ဖြစ်နိုင်သည် $\implies$ အမြဲ $\text{post}[u] > \text{post}[v]$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Cycle $\iff$ Back Edge Proof (CLRS Lemma 20.11 / DPV §3.3)

- **($\Leftarrow$):** If $(u, v)$ is a back edge, $v$ is an ancestor of $u$ in the DFS tree, so there exists a directed tree path $v \rightsquigarrow u$. Appending $(u, v)$ creates a directed cycle.
- **($\Rightarrow$):** Suppose $G$ contains a directed cycle $C$. Let $v$ be the **first** vertex of $C$ discovered by DFS, and let $(u, v)$ be the edge of $C$ entering $v$. At time $\text{pre}[v]$, every vertex of $C \setminus \{v\}$ is still unvisited (White), so there is a directed path of White vertices from $v$ to $u$ along $C$. By the White-Path Theorem, $u$ becomes a descendant of $v$ in the DFS tree — meaning $v$ is still Gray (active) when DFS explores $(u, v)$. Therefore $(u, v)$ is a back edge! $\blacksquare$

### (2) DAG Post-Order Proof

Consider any edge $(u, v)$ in a DAG. When DFS inspects $(u, v)$ from $u$:

- $v$ cannot be Gray (that would be a back edge, contradicting acyclicity).
- If $v$ is White, $v$ becomes a descendant of $u$, so by the Parenthesis Theorem $\text{post}[v] < \text{post}[u]$.
- If $v$ is Black, $v$ already finished before $(u, v)$ was inspected, so $\text{post}[v] < \text{post}[u]$.
  Hence $\text{post}[u] > \text{post}[v]$ for every edge $(u, v)$ — sorting vertices by **decreasing `post` time** puts every source $u$ strictly before every target $v$! $\blacksquare$

</details>

---

## Problem 2 · Kosaraju SCC Proof & Linear-Time $O(V+E)$ 2-SAT Solver

ပြန်ကြည့်ဖို့ [20](../algorithm-design-review.html#notes/20)

_DPV_ §3.4 · _CLRS 4e_ §20.5 · _Tarjan (1972)_

1. **Kosaraju Key Lemma:** Directed graph $G$ ၏ SCC Metagraph တွင် Edge $C \to C'$ ရှိလျှင် $\max_{u \in C} \text{post}[u] > \max_{v \in C'} \text{post}[v]$ ဖြစ်ကြောင်း သက်သေပြပါ။ _(ထို့ကြောင့် $G$ တွင် `post` အကြီးဆုံး Vertex သည် Source SCC တွင် ရှိပြီး၊ Reverse graph $G^T$ တွင်မူ **Sink SCC** ဖြစ်နေ၍ Pass 2 DFS သည် အခြား SCC ထဲ လုံးဝ မယိုစိမ့်ဘဲ ပိတ်မိနေသည်!)_
2. **Linear-Time 2-SAT Solver (`solve2SAT(numVars, clauses)`):** Clause $(a \lor b)$ တိုင်းကို Implication edges $(\neg a \to b)$ နှင့် $(\neg b \to a)$ ပြောင်းပြီး Kosaraju SCC ဖြင့် Satisfiable ဖြစ်မဖြစ် စစ်ကာ **Satisfying Truth Assignment** ကိုပါ $O(V + E)$ ဖြင့် ထုတ်ပေးသော Solver ကို ရေးသားစမ်းသပ်ပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

2-SAT Truth Assignment ထုတ်ယူနည်း: Variable $x_i$ အတွက် Literal $x_i$ နှင့် $\neg x_i$ တို့သည် SCC တစ်ခုတည်း (`comp[x] === comp[notX]`) ကျနေလျှင် **UNSAT**! မဟုတ်လျှင် Kosaraju Pass 2 သည် Source-to-Sink topological order (`comp` id ကြီးလေ Metagraph တွင် နောက်ကျလေ / Sink ဘက်နီးလေ) ဖြင့် SCC များကို ထုတ်ပေးသဖြင့် `assignment[i] = comp[x] > comp[notX]` ဟု ပေးလိုက်ရုံဖြင့် `True -> False` ဘယ်တော့မှ မဖြစ်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Literal encoding: variable $v \in \{0, \dots, n-1\}$ အတွက် `2*v` = $x_v$, `2*v + 1` = $\neg x_v$, Negation = `lit ^ 1`!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Kosaraju Post-Order Lemma Proof (DPV §3.4)

Suppose edge $(u, v)$ goes from SCC $C$ to a distinct SCC $C'$ ($C \to C'$ in the condensation DAG, so there is NO path from $C'$ back to $C$). Consider which component DFS visits first:

- **Case 1 ($C$ visited first at $x \in C$):** Every vertex in $C \cup C'$ is reachable from $x$ and unvisited, so $x$ finishes AFTER all vertices in $C \cup C'$. Hence $\max_{C} \text{post} \ge \text{post}[x] > \max_{C'} \text{post}$.
- **Case 2 ($C'$ visited first at $y \in C'$):** Since $C$ is unreachable from $C'$, DFS explores and finishes ALL of $C'$ before ever touching $C$. Hence $\max_{C'} \text{post} < \min_{C} \text{pre} < \max_{C} \text{post}$.
  In both cases, the globally highest-post vertex lies in a **Source SCC** of $G$, which is a **Sink SCC** of $G^T$ — trapping Pass 2 cleanly inside that single SCC! $\blacksquare$

### Reference Implementation ($O(V + E)$ Kosaraju 2-SAT Solver)

```js
// Clause literal format: +k means x_(k-1) true, -k means NOT x_(k-1) (1-indexed variables)
function solve2SAT(numVars, clauses) {
  const N = 2 * numVars;
  const toNode = (lit) => (lit > 0 ? 2 * (lit - 1) : 2 * (-lit - 1) + 1);
  const adj = Array.from({ length: N }, () => []);
  const radj = Array.from({ length: N }, () => []);
  const addImp = (u, v) => {
    adj[u].push(v);
    radj[v].push(u);
  };

  for (const [a, b] of clauses) {
    const u = toNode(a);
    const v = toNode(b);
    addImp(u ^ 1, v);
    addImp(v ^ 1, u);
  }

  // Pass 1: DFS on G to record post-order
  const vis = new Uint8Array(N);
  const order = [];
  function dfs1(u) {
    vis[u] = 1;
    for (const w of adj[u]) if (!vis[w]) dfs1(w);
    order.push(u);
  }
  for (let i = 0; i < N; i += 1) if (!vis[i]) dfs1(i);

  // Pass 2: Reverse post-order DFS on G^T -> topological order of SCCs
  const comp = new Int32Array(N).fill(-1);
  let cid = 0;
  function dfs2(u, c) {
    comp[u] = c;
    for (const w of radj[u]) if (comp[w] === -1) dfs2(w, c);
  }
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const u = order[i];
    if (comp[u] === -1) dfs2(u, cid++);
  }

  const assignment = new Array(numVars);
  for (let v = 0; v < numVars; v += 1) {
    if (comp[2 * v] === comp[2 * v + 1]) return { sat: false, assignment: null };
    assignment[v] = comp[2 * v] > comp[2 * v + 1];
  }
  return { sat: true, assignment };
}

// SAT instance: (x1 v x2) ^ (~x1 v x3) ^ (~x2 v ~x3)
const satClauses = [
  [1, 2],
  [-1, 3],
  [-2, -3],
];
const s1 = solve2SAT(3, satClauses);
console.assert(s1.sat, "Should be SAT");
for (const [a, b] of satClauses) {
  const va = a > 0 ? s1.assignment[a - 1] : !s1.assignment[-a - 1];
  const vb = b > 0 ? s1.assignment[b - 1] : !s1.assignment[-b - 1];
  console.assert(va || vb, "Every clause satisfied");
}

// UNSAT instance: (x1 v x2) ^ (~x1 v x2) ^ (x1 v ~x2) ^ (~x1 v ~x2)
const unsat = solve2SAT(2, [
  [1, 2],
  [-1, 2],
  [1, -2],
  [-1, -2],
]);
console.assert(!unsat.sat, "Contradictory 2-SAT detected as UNSAT");
```

</details>

---

## Problem 3 · Cut Property Proof, MST $\ne$ SPT & Kruskal Max-Spacing $k$-Clustering

ပြန်ကြည့်ဖို့ [21](../algorithm-design-review.html#notes/21)

_Kleinberg & Tardos_ §4.5–4.7 · _CLRS 4e_ Ch. 21 · _DPV_ §5.1

1. **Cut Property Exchange Proof:** Distinct edge weights ရှိသော Connected undirected graph တွင် မည်သည့် Cut $(S, V \setminus S)$ မဆိုကို ဖြတ်သန်းသည့် အပေါ့ဆုံး Edge $e^{\star}$ သည် **Every MST ထဲတွင် မဖြစ်မနေ ပါဝင်ရမည်** ဖြစ်ကြောင်း Cut-and-Paste ဖြင့် သက်သေပြပါ။
2. **MST $\ne$ SPT:** 3-node triangle `S—A (3), S—B (4), A—B (2)` ပေါ်တွင် MST နှင့် Shortest-Path Tree from `S` ဘာကြောင့် မတူကြောင်း ပြပါ။
3. **Max-Spacing $k$-Clustering (KT §4.7):** Point $n$ ခုကို Cluster $k$ ခု ခွဲရာတွင် Cluster မတူသော အနီးဆုံးအမှတ် ၂ ခုကြား အကွာအဝေး (**Spacing**) အကြီးဆုံးဖြစ်အောင် Kruskal ကို **Cluster $k$ ခု ကျန်ချိန်တွင် ရပ်လိုက်ခြင်း** သည် Global Optimal ဖြစ်ကြောင်း သက်သေပြပြီး `kruskalClustering(n, edges, k)` ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. MST $T$ ထဲ $e^{\star} = (u, v)$ မပါဘူးဟု ယူဆပါ။ $T \cup \{e^{\star}\}$ တွင် Cycle $C$ တစ်ခု ဖြစ်လာမည်။ $e^{\star}$ သည် $S$ မှ $V \setminus S$ ကူးသဖြင့် Cycle $C$ ပြန်ပိတ်ရန် Cut ကို ပြန်ကူးသော အခြား Edge $e' \in T$ အနည်းဆုံး ၁ ကြောင်း ရှိရမည်! $w(e^{\star}) < w(e')$ ဖြစ်၍ $T' = (T \setminus \{e'\}) \cup \{e^{\star}\}$ သည် ပိုပေါ့သော Spanning Tree ဖြစ်ကာ Contradiction!
2. Clustering spacing $d^{\star}$: Kruskal သည် Component $k$ ခု ကျန်ချိန် ရပ်လိုက်သောအခါ **နောက်ထပ် စစ်မည့် မတူသော Cluster ၂ ခုကို ဆက်မည့် အပေါ့ဆုံး Edge ၏ အလေးချိန်** သည် Spacing $d^{\star}$ ဖြစ်သည်။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Max-Spacing Optimality (KT §4.7): အခြား Cluster ခွဲနည်း $\mathcal{C}'$ သည် Kruskal ၏ Cluster $\mathcal{C}$ နှင့် မတူလျှင် Kruskal က ပေါင်းထားသော Cluster တစ်ခုထဲမှ Node နှစ်ခု $p, q$ သည် $\mathcal{C}'$ တွင် ခွဲခံရမည်။ Kruskal tree ထဲက $p \rightsquigarrow q$ လမ်းပေါ်တွင် $\mathcal{C}'$ ၏ Cluster မတူသော နေရာကို ဖြတ်သည့် Edge $e = (x, y)$ ရှိရမည်ဖြစ်ပြီး၊ $e$ သည် Kruskal မရပ်ခင် ပေါင်းခဲ့သော Edge မို့ $w(e) \le d^{\star}$ $\implies \text{spacing}(\mathcal{C}') \le d^{\star}$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Cut Property & MST $\ne$ SPT

- **Cut Property:** Assume distinct edge weights. Suppose MST $T$ omits lightest cut-crossing edge $e^{\star} = (u, v)$. Adding $e^{\star}$ to $T$ creates a unique cycle $C$. Because $u \in S$ and $v \notin S$, $C$ must cross back from $V \setminus S$ to $S$ via some other edge $e' \in T$ with $w(e') > w(e^{\star})$. Replacing $e'$ with $e^{\star}$ keeps the graph connected and acyclic with strictly smaller total weight — contradiction! If the crossing minimum is tied, the same exchange can preserve the weight. Some MST contains the selected light edge. To see why it can be absent from another MST, draw a triangle with all three costs equal to one.
- **MST $\ne$ SPT:** On triangle `S–A(3), S–B(4), A–B(2)`:
  - **MST** picks `{A–B(2), S–A(3)}` (total weight $5$), giving $d_{\text{MST}}(S, B) = 5$.
  - **SPT from $S$** picks `{S–A(3), S–B(4)}` (total weight $7$), giving $d_{\text{SPT}}(S, B) = 4 < 5$.

### Reference Implementation (Kruskal Max-Spacing $k$-Clustering)

```js
function kruskalClustering(n, edges, k) {
  const sorted = [...edges].sort((a, b) => a[2] - b[2]);
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  let comps = n;
  const mstEdges = [];
  let spacing = Infinity;

  for (const [u, v, w] of sorted) {
    const ru = find(u);
    const rv = find(v);
    if (ru === rv) continue;
    if (comps > k) {
      parent[ru] = rv;
      comps -= 1;
      mstEdges.push([u, v, w]);
    } else {
      spacing = w; // First edge connecting two distinct final clusters!
      break;
    }
  }
  const groups = new Map();
  for (let i = 0; i < n; i += 1) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(i);
  }
  return { spacing, clusters: [...groups.values()], mstEdges };
}

// Lesson 21 6-node fiber network -> k = 2 clusters gives exact max-spacing d* = 5!
const edges21 = [
  [0, 1, 2],
  [1, 2, 3],
  [0, 3, 4],
  [2, 4, 4],
  [1, 3, 5],
  [4, 5, 5],
  [3, 4, 6],
  [3, 5, 7],
  [2, 5, 9],
];
const cl = kruskalClustering(6, edges21, 2);
console.assert(
  cl.clusters.length === 2 && cl.spacing === 5,
  `Expected 2 clusters with spacing 5, got ${cl.spacing}`,
);
```

</details>

---

## Problem 4 · Dijkstra vs Offset Hack, Bellman-Ford & FX Arbitrage Negative Cycle Detector

ပြန်ကြည့်ဖို့ [22](../algorithm-design-review.html#notes/22)

_CLRS 4e_ Ch. 22 · _DPV_ Ch. 4 · _Kleinberg & Tardos_ §4.4 & §6.8

1. **Why the `+K` Offset Hack Fails:** Negative edge များ ပျောက်သွားအောင် Edge တိုင်းကို Constant $+K$ ပေါင်းပြီး Dijkstra run ခြင်းသည် ဘာကြောင့် **လုံးဝ မှားယွင်းသနည်း** 3-node counterexample ဖြင့် သက်သေပြပါ။
2. **FX Arbitrage Detector (`detectArbitrage(currencies, rates)`):** Currency exchange rate matrix `rates[u][v]` (1 unit of `u` buys `rates[u][v]` units of `v`) တွင် $r_{c_1 c_2} \cdot r_{c_2 c_3} \cdots r_{c_k c_1} > 1$ ဖြစ်သော **Risk-free Arbitrage Cycle** ရှိမရှိ $-\ln(r_{uv})$ weight ပြောင်းပြီး Bellman-Ford Round $V$ ဖြင့် ရှာဖွေကာ **Actual Arbitrage Cycle** ကိုပါ ပြန်ထုတ်ပေးပါ!

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. 1-hop path `S -> T` (weight 4) နှင့် 2-hop path `S -> A -> T` (weights `5` and `-2`, total `3`) ကို ကြည့်ပါ — Edge တိုင်းကို $+2$ ပေါင်းလိုက်လျှင် 1-hop သည် $4+2 = 6$ ဖြစ်ပြီး 2-hop သည် $(5+2) + (-2+2) = 7 > 6$ ဖြစ်ကာ Shortest path ပြောင်းသွားသည်! (Hop များသောလမ်းက $+K$ ကို ပိုခံရသည်!)
2. $\prod r > 1 \iff \ln(\prod r) = \sum \ln r > 0 \iff \sum (-\ln r) < 0$ — Negative-weight cycle!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Bellman-Ford တွင် `dist` အားလုံးကို `0` မှ စထားလျှင် (Super-source trick!) Graph disconnected ဖြစ်နေလည်း မည်သည့် Negative cycle ကိုမဆို Round $V$ တွင် ဖမ်းမိသည်! Round $V$ ၌ Update ဖြစ်သော node `x` မှ `parent` အတိုင်း $V$ ကြိမ် နောက်ပြန်ဆုတ်လိုက်လျှင် Cycle ထဲ ကျိန်းသေ ရောက်ရှိသွားပြီး ထိုနေရာမှ Cycle loop အတိအကျ ထုတ်ယူနိုင်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Why `+K` Shift Fails

Adding $+K$ to every edge increases a $k$-edge path's weight by $+k \cdot K$ — penalizing multi-hop paths disproportionately! On `S→T (4)` vs `S→A (5) → T (-2)` (optimal $= 3$), adding $K = 2$ transforms weights to `S→T (6)` vs `S→A→T (7 + 0 = 7)`, falsely electing `S→T`! _(Lesson 23's Johnson reweighting $\hat{w}(u,v) = w(u,v) + h(u) - h(v)$ works because intermediate potentials telescope cleanly, changing every $s \rightsquigarrow t$ path by the same constant $h(s) - h(t)$ regardless of hop count!)_

### Reference Implementation (Bellman-Ford FX Arbitrage Cycle Finder)

```js
function detectArbitrage(currencies, rates) {
  const n = currencies.length;
  const edges = [];
  for (let u = 0; u < n; u += 1) {
    for (let v = 0; v < n; v += 1) {
      if (u !== v && rates[u][v] > 0) {
        edges.push([u, v, -Math.log(rates[u][v])]);
      }
    }
  }
  const dist = new Array(n).fill(0); // Super-source at 0 catches ANY cycle
  const parent = new Int32Array(n).fill(-1);
  let lastUpdated = -1;

  for (let round = 0; round < n; round += 1) {
    lastUpdated = -1;
    for (const [u, v, w] of edges) {
      if (dist[u] + w < dist[v] - 1e-12) {
        dist[v] = dist[u] + w;
        parent[v] = u;
        lastUpdated = v;
      }
    }
  }
  if (lastUpdated === -1) return { hasArbitrage: false, cycle: [], multiplier: 1 };

  // Walk back n steps to guarantee landing inside the negative cycle
  let cur = lastUpdated;
  for (let i = 0; i < n; i += 1) cur = parent[cur];
  const cycleIdx = [cur];
  let p = parent[cur];
  while (p !== cur) {
    cycleIdx.push(p);
    p = parent[p];
  }
  cycleIdx.push(cur);
  cycleIdx.reverse();

  let mult = 1;
  for (let i = 0; i < cycleIdx.length - 1; i += 1) {
    mult *= rates[cycleIdx[i]][cycleIdx[i + 1]];
  }
  return { hasArbitrage: true, cycle: cycleIdx.map((i) => currencies[i]), multiplier: mult };
}

// USD -> EUR (0.9) -> GBP (0.85) -> USD (1.35): product = 1.03275 > 1!
const arb = detectArbitrage(
  ["USD", "EUR", "GBP"],
  [
    [1, 0.9, 0.72],
    [1.1, 1, 0.85],
    [1.35, 1.15, 1],
  ],
);
console.assert(
  arb.hasArbitrage && arb.multiplier > 1.03,
  `Arbitrage detected: ${arb.cycle.join("->")} (${arb.multiplier.toFixed(4)}x)`,
);

// Fair arbitrage-free market
const fair = detectArbitrage(
  ["USD", "EUR"],
  [
    [1, 0.8],
    [1.25, 1],
  ],
);
console.assert(!fair.hasArbitrage, "Fair market has no arbitrage");
```

</details>

---

## Problem 5 · Johnson's Reweighting Proof & Consistent A-star Grid Pathfinding

ပြန်ကြည့်ဖို့ [23](../algorithm-design-review.html#notes/23)

[Erickson, Ch. 9, All-Pairs Shortest Paths](https://jeffe.cs.illinois.edu/teaching/algorithms/book/09-apsp.pdf) · [UC Berkeley CS 188, A* and consistent heuristics](https://inst.eecs.berkeley.edu/~cs188/textbook/search/informed.html)

1. **Johnson and A-star.** Potential function $h : V \to \mathbb{R}$ ဖြင့် $\hat{w}(u, v) = w(u, v) + h(u) - h(v)$ ပြောင်းလိုက်လျှင် Path $P = (v_0, v_1, \dots, v_k)$ ၏ Reweighted length သည် $\hat{w}(P) = w(P) + h(v_0) - h(v_k)$ ဖြစ်၍ **Shortest paths များ မပြောင်းလဲကြောင်း** Telescoping sum ဖြင့် သက်သေပြပြီး၊ A-star Search ၏ Consistency condition $h(u) \le w(u, v) + h(v)$ သည် တိတိကျကျ Johnson reweighted edge $\hat{w}(u, v) \ge 0$ (Non-negative!) နှင့် အတူတူဖြစ်ကြောင်း ပြပါ။
2. **Grid search.** Wall obstacle များပါသော 2D grid ပေါ်တွင် Manhattan distance $h(u) = |x_u - x_g| + |y_u - y_g|$ ဖြင့် A-star Search နှင့် Blind Dijkstra နှစ်ခုလုံးကို ရေးပြီး တူညီသော Optimal path length ရသော်လည်း A-star သည် Expanded cells အရေအတွက် သိသိသာသာ နည်းကြောင်း စမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $\sum_{i=1}^{k} \big(w(v_{i-1}, v_i) + h(v_{i-1}) - h(v_i)\big) = w(P) + h(v_0) - h(v_k)$။ A-star တွင် $h_{\text{Johnson}}(u) = -h_{\text{A-star}}(u)$ ထားလျှင် $\hat{w}(u,v) = w(u,v) - h_{\text{A-star}}(u) + h_{\text{A-star}}(v) \ge 0 \iff h_{\text{A-star}}(u) \le w(u,v) + h_{\text{A-star}}(v)$!
2. A-star ၏ Priority key သည် $f(v) = g(v) + h(v)$ ဖြစ်ပြီး Consistent heuristic ကြောင့် Pop လုပ်ပြီးသော Node ကို ဘယ်တော့မှ ပြန်ဖွင့်စရာ မလို (Dijkstra settled-set invariant!)။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

`gridSearch(rows, cols, walls, start, goal, useHeuristic)` တစ်ခုတည်းဖြင့် `useHeuristic = false` (Dijkstra: $h = 0$) နှင့် `useHeuristic = true` (A-star: Manhattan $h$) နှစ်မျိုးလုံးကို ယှဉ်စမ်းနိုင်သည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Telescoping & Consistency Equivalence Proof

For any path $P = (v_0, v_1, \dots, v_k)$ from $s = v_0$ to $t = v_k$:
$$\hat{w}(P) = \sum_{i=1}^{k} \big(w(v_{i-1}, v_i) + h(v_{i-1}) - h(v_i)\big) = w(P) + h(s) - h(t)$$
The endpoint correction is fixed. For A-star with an estimate $q$ satisfying $q(t)=0$, use the potential $h(v)=-q(v)$.
$$\hat{w}(u,v)=w(u,v)+q(v)-q(u)\ge0\iff q(u)\le w(u,v)+q(v).$$
This is consistency. The reweighted distance to $v$ is $g(v)+q(v)-q(s)$, so the queue order agrees with A-star. The example re-sorts its open list, so its search cost differs from a heap implementation.

### Reference Implementation (A-star vs Dijkstra Grid Pathfinding)

```js
function gridSearch(rows, cols, wallList, start, goal, useAStar) {
  const wallSet = new Set(wallList.map(([r, c]) => `${r},${c}`));
  const key = (r, c) => `${r},${c}`;
  const h = (r, c) => (useAStar ? Math.abs(r - goal[0]) + Math.abs(c - goal[1]) : 0);

  const gScore = new Map([[key(start[0], start[1]), 0]]);
  const closed = new Set();
  const open = [{ r: start[0], c: start[1], g: 0, f: h(start[0], start[1]) }];
  let expanded = 0;

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f || a.g - b.g);
    const cur = open.shift();
    const ck = key(cur.r, cur.c);
    if (closed.has(ck)) continue;
    closed.add(ck);
    expanded += 1;
    if (cur.r === goal[0] && cur.c === goal[1]) return { dist: cur.g, expanded };

    for (const [dr, dc] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      const nk = key(nr, nc);
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || wallSet.has(nk) || closed.has(nk))
        continue;
      const ng = cur.g + 1;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        open.push({ r: nr, c: nc, g: ng, f: ng + h(nr, nc) });
      }
    }
  }
  return { dist: Infinity, expanded };
}

// 9x6 obstacle grid matching Lesson 23: S=(2,1) -> G=(2,7), vertical wall at col 4 rows 1..4
const walls = [
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 4],
];
const rDijk = gridSearch(6, 9, walls, [2, 1], [2, 7], false);
const rAStar = gridSearch(6, 9, walls, [2, 1], [2, 7], true);
console.assert(rDijk.dist === 10 && rAStar.dist === 10, "Both find exact optimal path len 10");
console.assert(
  rAStar.expanded < rDijk.expanded,
  `A-star (${rAStar.expanded}) expands fewer cells than Dijkstra (${rDijk.expanded})`,
);
```

</details>

---

## Module 6 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Directed Graph တွင် Cycle ရှိခြင်း $\iff$ DFS Back Edge ရှိခြင်းကို White-Path Theorem ဖြင့် သက်သေပြနိုင်ပြီ။
- [ ] Kosaraju 2-Pass SCC ဘာကြောင့် Pass 2 တွင် Sink SCC ထဲ ပိတ်မိနေသလဲနှင့် 2-SAT $O(V+E)$ ကို ရေးတတ်ပြီ။
- [ ] Cut Property ဖြင့် Kruskal/Prim မှန်ကန်ကြောင်းနှင့် MST $\ne$ SPT ဖြစ်ကြောင်း ဥပမာပြနိုင်ပြီ။
- [ ] `+K` Edge Shift Hack ဘာကြောင့် မှားသလဲနှင့် Bellman-Ford FX Arbitrage Detector ကို ရေးနိုင်ပြီ။
- [ ] Johnson Potential Reweighting နှင့် A-star Consistent Heuristic တို့၏ သင်္ချာတူညီမှုကို သက်သေပြနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
