# Module 7 · Flow, strings and algebra

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/24) · [မှတ်စု](../algorithm-design-review.html#notes/24) · [ပုစ္ဆာစာအုပ်](./README.md)

## တွဲပြီးသားကို ဖြုတ်ပေးမလား

ခင်က စာရင်းသွင်းတာနဲ့ လက်မှတ်ရောင်းတာ နှစ်ခုလုံး လုပ်တတ်တယ်။ ဇော်က လက်မှတ်ပဲ ရောင်းတတ်တယ်။ ခင်က လက်မှတ် ရောင်းနေပြီဆိုရင် ဇော့်အတွက် အလုပ်ကျန်သေးလား။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

လက်ရှိ တာဝန်ကို မပြောင်းရင် သူလုပ်တတ်တဲ့ တစ်နေရာ ပြည့်နေပြီ။ ခင်ကို စာရင်းသွင်းတဲ့ဘက် ပို့လိုက်ရင် ဇော့်အတွက် တစ်နေရာ ရမယ်။ အတွဲဟောင်း တစ်တွဲ ပြန်ဖြုတ်ပြီး အတွဲသစ် နှစ်တွဲ ချိတ်တာ။

</details>

**တစ်ချက် ပြောင်းမယ်။** အလုပ်တစ်ခု အသစ် ထပ်ထည့်ပါ။ လူနှစ်ယောက်ထဲက ဘယ်သူမှ အဲဒီအလုပ် မလုပ်တတ်ရင် စားပွဲ တိုးသွားပေမယ့် အလုပ်ရတဲ့ အရေအတွက် တိုးမလား။

<details>
<summary>ပြောင်းပြီးရင်</summary>

လူနှစ်ယောက်ပဲ ရှိတယ်။ အသစ်ထည့်တဲ့ စားပွဲဆီ သွားနိုင်သူလည်း မရှိဘူး။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [24](../algorithm-design-review.html#24) · [25](../algorithm-design-review.html#25) · [26](../algorithm-design-review.html#26)

## Theorem & Complexity notes

| Domain               | အဓိက သီအိုရီ / ဖော်မြူလာ                                                                                                               | Complexity                                    |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------- |
| **Max-flow min-cut** | For feasible $f$, let $S$ be reachable from $s$ in the residual graph. If $t\notin S$, then $\lvert f\rvert=c(S,V\setminus S)$. | Edmonds–Karp $O(VE^2)$ with adjacency lists   |
| **KMP**              | After a full match return to the longest proper border.                                                                         | $O(n+m)$ time plus output, $O(m)$ extra space |
| **Euclid**           | $\gcd(a,b)=\gcd(b,a\bmod b)$ when $a\ge b>0$                                                                                    | $O(\log(b+1))$ remainder operations           |
| **Cooley-Tukey FFT** | $A(x) = E(x^2) + x O(x^2)$ at $\omega_n^k = e^{2\pi i k/n}$ (Halving + Negation)                                                | **$O(n \log n)$** convolution                 |

---

## Problem 1 · Max-Flow Min-Cut Duality Proof & CLRS Fig. 24.1 Verification

ပြန်ကြည့်ဖို့ [24](../algorithm-design-review.html#notes/24)

_Kleinberg & Tardos_ §7.2 · _CLRS 4e_ §24.2 & Fig. 24.1 · _DPV_ §7.2

1. **Weak Duality Proof:** မည်သည့် Feasible Flow $f$ နှင့် မည်သည့် $s$-$t$ Cut $(A, B)$ မဆိုအတွက် $|f| = f^{\text{out}}(A) - f^{\text{in}}(A) \le c(A, B)$ ဖြစ်ကြောင်း Flow Conservation ကို $v \in A \setminus \{s\}$ အားလုံးပေါ် ပေါင်းခြင်းဖြင့် သက်သေပြပါ။
2. **Strong Duality Proof:** $G_f$ တွင် Augmenting Path မရှိတော့ချိန် $A = \{v : v \text{ reachable from } s \text{ in } G_f\}$ ထားလျှင် $A \to B$ edge တိုင်း $f(e) = c(e)$ နှင့် $B \to A$ edge တိုင်း $f(e) = 0$ ဖြစ်ရမည်ဖြစ်၍ $|f| = c(A, B)$ ဖြစ်ကြောင်း သက်သေပြပါ။
3. CLRS Fig. 24.1 (`S→A:16, S→B:13, A→C:12, B→A:4, B→D:14, C→B:9, C→T:20, D→C:7, D→T:4`) တွင် BFS ၃ ကြိမ်ပြီးနောက် ဘာကြောင့် `C→B (cap 9)` ကို Min-Cut capacity ထဲ မပေါင်းရသနည်း ရှင်းပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $|f| = f^{\text{out}}(s) - f^{\text{in}}(s) + \sum_{v \in A \setminus \{s\}} \underbrace{(f^{\text{out}}(v) - f^{\text{in}}(v))}_{=0}$။ $A$ အတွင်းရှိ Edge $(u, w)$ ($u, w \in A$) သည် $u$ ၌ $+f$ နှင့် $w$ ၌ $-f$ ဖြစ်၍ အချင်းချင်း ကျေသွားမည်!
2. $u \in A, v \in B$ တွင် $f(u, v) < c(u, v)$ ဖြစ်နေလျှင် Forward residual $(u, v)$ ရှိနေ၍ $v \in A$ ဖြစ်သွားမည် (Contradiction!)။ $w \in B, u \in A$ တွင် $f(w, u) > 0$ ဖြစ်နေလျှင် Backward residual $(u, w)$ ရှိနေ၍ $w \in A$ ဖြစ်သွားမည် (Contradiction!)။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

CLRS Fig. 24.1 တွင် $A = \{S, A, B, D\}$, $B = \{C, T\}$ ဖြစ်သဖြင့် `C→B` သည် **$B$ မှ $A$ သို့ ပြန်ဝင်သော edge** ဖြစ်သည်။ Cut capacity $c(A, B)$ သည် $A \to B$ သွားသော edge များ (`A→C=12`, `D→C=7`, `D→T=4`) ကိုသာ ပေါင်း၍ $12 + 7 + 4 = 23$ ဖြစ်သည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Formal Proof of Max-Flow Min-Cut Theorem (KT §7.2 / CLRS Thm. 24.6)

1. **Flow-Cut Identity & Weak Duality:** By flow conservation, $f^{\text{out}}(v) - f^{\text{in}}(v) = 0$ for all $v \in A \setminus \{s\}$. Summing over all $v \in A$:
   $$|f| = \sum_{v \in A} \big(f^{\text{out}}(v) - f^{\text{in}}(v)\big)$$
   Every edge with both endpoints inside $A$ contributes $+f(e)$ at its tail and $-f(e)$ at its head, canceling out! Only cut-crossing edges remain:
   $$|f| = f^{\text{out}}(A) - f^{\text{in}}(A) \le f^{\text{out}}(A) \le \sum_{u \in A,\, v \in B} c(u, v) = c(A, B)$$
2. **Strong Duality:** Suppose $G_f$ has no $s$-$t$ path, and define $A = \{v \in V : s \rightsquigarrow v \text{ in } G_f\}$, $B = V \setminus A$. Since $s \in A$ and $t \in B$, $(A, B)$ is a valid $s$-$t$ cut.
   - For every edge $(u, v)$ with $u \in A, v \in B$: we must have $f(u, v) = c(u, v)$ (else forward residual $c_f(u, v) > 0$ would put $v \in A$).
   - For every edge $(v, u)$ with $v \in B, u \in A$: we must have $f(v, u) = 0$ (else backward residual $c_f(u, v) = f(v, u) > 0$ would put $v \in A$).
     Therefore $|f| = c(A, B) - 0 = c(A, B)$, simultaneously proving $f$ is a maximum flow and $(A, B)$ is a minimum cut! $\blacksquare$

</details>

---

## Problem 2 · Maximum Bipartite Matching via Edmonds-Karp Reduction

ပြန်ကြည့်ဖို့ [24](../algorithm-design-review.html#notes/24)

_Kleinberg & Tardos_ §7.5 · _DPV_ §7.3 · [Erickson, Ch. 11, Applications of Flows and Cuts](https://jeffe.cs.illinois.edu/teaching/algorithms/book/11-maxflowapps.pdf)

Ride-hailing Platform တစ်ခုတွင် Driver $L = \{0, \dots, m-1\}$ နှင့် Rider $R = \{0, \dots, k-1\}$ ကြား လိုက်ဖက်သော Edge list `pairs` ပေးထားသည်။

1. Super-source $S$ (edge $S \to \ell$, cap $1$) နှင့် Super-sink $T$ (edge $r \to T$, cap $1$), compatibility edges $\ell \to r$ (cap $1$) တည်ဆောက်ပြီး **Integrality Theorem** ကြောင့် Integer Max-Flow သည် Exact Maximum Bipartite Matching နှင့် ညီမျှကြောင်း ရှင်းပြပါ။
2. `maxBipartiteMatching(numL, numR, pairs)` ကို Edmonds-Karp ဖြင့် ရေးသားပြီး Greedy matching ကျရှုံးသော 4-node Z-graph (`L0-R0, L0-R1, L1-R0`) တွင် Backward residual undo ဖြင့် Size **2** (Perfect matching) ရှာနိုင်ကြောင်း စမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

Node indexing: `S = 0`, Left `l` = `1 + l`, Right `r` = `1 + numL + r`, `T = 1 + numL + numR`။ Edmonds-Karp ပြီးနောက် `l -> r` တွင် Residual forward capacity `0` ဖြစ်နေသော (သို့မဟုတ် reverse edge `cap[rNode][lNode] === 1` ဖြစ်နေသော) အတွဲများသည် Matched pairs များဖြစ်သည်!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Z-graph (`L0-R0, L0-R1, L1-R0`): Greedy က `L0-R0` ကို အရင်တွဲလိုက်လျှင် `L1` ကျန်သွားသော်လည်း Max-Flow တွင် `S -> L1 -> R0 ->(backward undo) L0 -> R1 -> T` ဖြင့် `L0-R0` ကို ဖျက်ပြီး `{L0-R1, L1-R0}` Perfect Matching ၂ တွဲ ရသည်!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Reference Implementation (Max Bipartite Matching via Edmonds-Karp)

```js
function maxBipartiteMatching(numL, numR, pairs) {
  const S = 0;
  const T = 1 + numL + numR;
  const N = T + 1;
  const cap = Array.from({ length: N }, () => new Int32Array(N));

  for (let l = 0; l < numL; l += 1) cap[S][1 + l] = 1;
  for (let r = 0; r < numR; r += 1) cap[1 + numL + r][T] = 1;
  for (const [l, r] of pairs) cap[1 + l][1 + numL + r] = 1;

  let flow = 0;
  while (true) {
    const parent = new Int32Array(N).fill(-1);
    parent[S] = S;
    const q = [S];
    for (let qi = 0; qi < q.length && parent[T] === -1; qi += 1) {
      const u = q[qi];
      for (let v = 0; v < N; v += 1) {
        if (parent[v] === -1 && cap[u][v] > 0) {
          parent[v] = u;
          q.push(v);
        }
      }
    }
    if (parent[T] === -1) break;
    for (let v = T; v !== S; v = parent[v]) {
      cap[parent[v]][v] -= 1;
      cap[v][parent[v]] += 1;
    }
    flow += 1;
  }

  const matched = [];
  for (const [l, r] of pairs) {
    if (cap[1 + numL + r][1 + l] === 1) matched.push([l, r]);
  }
  return { size: flow, matched };
}

// Z-graph where greedy picking (0,0) gets stuck at 1, while Max-Flow finds exact 2!
const zMatch = maxBipartiteMatching(2, 2, [
  [0, 0],
  [0, 1],
  [1, 0],
]);
console.assert(zMatch.size === 2, `Expected perfect matching 2, got ${zMatch.size}`);

// 4x4 bipartite instance
const m4 = maxBipartiteMatching(4, 4, [
  [0, 0],
  [0, 1],
  [1, 0],
  [2, 1],
  [2, 2],
  [3, 2],
  [3, 3],
]);
console.assert(m4.size === 4, "4x4 perfect matching found");
```

</details>

---

## Problem 3 · KMP Amortized Potential Proof, Zero-Backtrack Matcher & Trie Prefix Engine

ပြန်ကြည့်ဖို့ [25](../algorithm-design-review.html#notes/25)

_CLRS 4e_ §32.4 · _Sedgewick & Wayne_ §5.2–5.3 · _Knuth–Morris–Pratt (1977)_

1. **KMP Potential Proof ($\Phi = q$):** `kmpSearch` တွင် `for (i = 0 .. n-1)` အတွင်း `while (q > 0 && P[q] !== T[i]) q = pi[q-1]` ပါဝင်နေသော်လည်း စုစုပေါင်း Character comparisons သည် $2n + 2m = \Theta(n + m)$ ထက် ဘယ်တော့မှ မကျော်ကြောင်း Potential Function $\Phi = q \ge 0$ ဖြင့် သက်သေပြပါ။
2. **KMP + Trie Production Kit:** (က) Pattern ၏ Overlapping occurrences အားလုံး (ဥပမာ `"AAAA"` ထဲတွင် `"AA"` သည် `[0, 1, 2]` ၃ နေရာ!) ကို ရှာပေးသော `kmpFindAll(text, pat)` နှင့် (ခ) $O(L)$ prefix autocomplete ပေးသော `PrefixTrie` class ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

- KMP overlapping hits: `q === m` ဖြစ်တိုင်း Match မှတ်ပြီး `q = 0` မထားပါနှင့် — **`q = pi[q - 1]`** ထားမှသာ Overlapping match များ မလွတ်မည်!
- Potential Proof: `for` loop တစ်ကြိမ်တွင် `q` သည် အများဆုံး $+1$ သာ တိုးနိုင် (စုစုပေါင်း $+n$)။ `while` jump တစ်ကြိမ်တိုင်း $\pi[q-1] < q$ ဖြစ်၍ `q` သည် အနည်းဆုံး $-1$ ကျဆင်းသည်။ `q >= 0` အမြဲဖြစ်သဖြင့် `while` jumps $\le n$!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

`PrefixTrie`: Node တိုင်းတွင် `{ children: new Map(), isWord: false }` ထားပြီး `autocomplete(prefix)` သည် `prefix` အတိုင်း $O(L)$ ဆင်းသွားကာ ထို Subtree အောက်မှ စကားလုံးအားလုံး DFS စုထုတ်ပေးသည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Amortized Proof ($\Phi = q$, CLRS §32.4)

Let $\Phi = q \ge 0$ (starting at $\Phi_0 = 0$). In each of the $n$ iterations of the text scan:

- Suppose the inner `while` loop executes $t_i \ge 0$ times. Each iteration executes `q = pi[q-1]`, which strictly decreases $q$ by $\ge 1$, so the `while` loop drops $q$ by at least $t_i$.
- Afterwards, `if (P[q] === T[i]) q += 1` increases $q$ by at most $1$ (and if a full match $q = m$ occurs, resetting $q = \pi[m-1]$ only decreases $q$ further!).
- Thus $\Delta \Phi_i \le 1 - t_i$, so the amortized comparison cost of iteration $i$ is $\hat{c}_i = (t_i + 1) + (1 - t_i) = 2$!
  Summing over $n$ iterations gives total scan comparisons $\le 2n$ (and identically $\le 2m$ to compute $\pi$), proving exact worst-case $\Theta(n + m)$! $\blacksquare$

### Overlapping matches and a trie

The matcher reports zero-based JavaScript string offsets and treats the empty pattern as no query. The `for…of` loops in the trie traverse code points. If you want to count what a reader perceives as one character, choose a unit and use it consistently on both inputs.

```js
function kmpFindAll(text, pat) {
  const m = pat.length;
  if (m === 0) return [];
  const pi = new Int32Array(m);
  for (let q = 1, k = 0; q < m; q += 1) {
    while (k > 0 && pat[k] !== pat[q]) k = pi[k - 1];
    if (pat[k] === pat[q]) k += 1;
    pi[q] = k;
  }
  const hits = [];
  for (let i = 0, q = 0; i < text.length; i += 1) {
    while (q > 0 && pat[q] !== text[i]) q = pi[q - 1];
    if (pat[q] === text[i]) q += 1;
    if (q === m) {
      hits.push(i - m + 1);
      q = pi[q - 1]; // Preserve border for overlapping matches!
    }
  }
  return hits;
}

class PrefixTrie {
  constructor() {
    this.root = { children: new Map(), isWord: false };
  }
  insert(word) {
    let cur = this.root;
    for (const ch of word) {
      if (!cur.children.has(ch)) cur.children.set(ch, { children: new Map(), isWord: false });
      cur = cur.children.get(ch);
    }
    cur.isWord = true;
  }
  autocomplete(prefix) {
    let cur = this.root;
    for (const ch of prefix) {
      if (!cur.children.has(ch)) return [];
      cur = cur.children.get(ch);
    }
    const out = [];
    const dfs = (node, path) => {
      if (node.isWord) out.push(path);
      for (const [ch, nxt] of node.children) dfs(nxt, path + ch);
    };
    dfs(cur, prefix);
    return out.sort();
  }
}

console.assert(kmpFindAll("AAAAA", "AA").join(",") === "0,1,2,3", "Overlapping KMP matches");
console.assert(
  kmpFindAll("ABABABABACABA", "ABABACA").join(",") === "4",
  "CLRS Fig 32.11 match @ 4",
);

const trie = new PrefixTrie();
for (const w of ["algo", "algorithm", "align", "alpha", "beta"]) trie.insert(w);
console.assert(trie.autocomplete("alg").join(",") === "algo,algorithm", "O(L) prefix autocomplete");
console.assert(trie.autocomplete("xyz").length === 0, "Unknown prefix returns empty");
```

</details>

---

## Problem 4 · Equal bundles and Euclid's algorithm

ပြန်ကြည့်ဖို့ [26](../algorithm-design-review.html#notes/26)

စာအုပ် ၄၈ အုပ်နဲ့ ကတ် ၁၈ ကတ်ကို တစ်ထုပ်နဲ့ တစ်ထုပ် ပါတဲ့အရေအတွက် တူအောင် ခွဲမယ်။ စာအုပ်ရော ကတ်ပါ အကုန် သုံးရမယ်။ ဘယ်နှထုပ်အထိ ရမလဲ။

1. ၄၈ ထဲက ၁၈ ကို နှစ်ခါ နုတ်ပြီး ၁၂ ကျန်တယ်။ ၁၈ နဲ့ ၁၂ ကို ဆက်တွက်ရင် အဖြေ မပြောင်းတာကို **နှစ်ဖက်စလုံး** ကနေ သက်သေပြပါ။
2. တစ်ခါစားပြီးတိုင်း ကျန်တဲ့ကိန်းက အရင်စားတဲ့ ကိန်းရဲ့ ထက်ဝက်အောက် အမြဲကျသလား။ ၁၇ ကို ၉ နဲ့ စားကြည့်ပါ။ တစ်ကြိမ်နဲ့ အမြဲမရရင် နှစ်ကြိမ် စဉ်းစားပါ။
3. ပစ္စည်း အမျိုးအစား နှစ်ခုထက် ပိုလာရင်လည်း အထုပ်အများဆုံးနဲ့ တစ်ထုပ်စာ အရေအတွက်တွေကို ပြန်ပေးတဲ့ `packFair(counts)` ရေးပါ။ စာရင်းထဲက တစ်မျိုး သုည ဖြစ်နိုင်တယ်။ တစ်ခုမှ မရှိရင် ၀ ထုပ်လို့ သတ်မှတ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

ကိုယ်ရွေးတဲ့ အထုပ်အရေအတွက်နဲ့ ၄၈ ရော ၁၈ ပါ စားပြတ်ရမယ်။ အဲဒီအရေအတွက်နဲ့ $48 - 2\cdot18$ ကို စားကြည့်ပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

$a=qb+r$ လို့ ရေးပါ။ $r$ က $b/2$ ထက် မငယ်ရင် နောက်တစ်ကြိမ် $b$ ကို $r$ နဲ့ စားတဲ့အခါ ဘယ်လောက် ကျန်နိုင်လဲ။

</details>

<details>
<summary>အဖြေနဲ့ စမ်းသပ်ချက်</summary>

$a,b$ နှစ်ခုလုံးကို $d$ နဲ့ စားပြတ်ရင် $r=a-qb$ ကိုလည်း စားပြတ်မယ်။ ပြောင်းပြန်ဘက်က ကြည့်ရင် $b,r$ ကို စားပြတ်တဲ့ $d$ က $a=qb+r$ ကိုလည်း စားပြတ်တယ်။ အများဆုံး တူညီတဲ့ စားကိန်းဟာ အဆင့်တိုင်းမှာ မပြောင်းဘူး။

$$
(48,18)\to(18,12)\to(12,6)\to(6,0).
$$

အထုပ် ၆ ထုပ်၊ တစ်ထုပ်ကို စာအုပ် ၈ အုပ်နဲ့ ကတ် ၃ ကတ်။ စတစ်ကာ ၂၀ ခု ထပ်ထည့်ပြီး စတစ်ကာပါ အညီအမျှ ခွဲရရင် $6$ နဲ့ $20$ ရဲ့ ဘုံစားကိန်းကို ထပ်ရှာရမယ်။

၁၇ ကို ၉ နဲ့ စားရင် အကြွင်း ၈။ ဒါက ၉ ရဲ့ ထက်ဝက်ထက် များတယ်။ အဲဒီနောက် ၉ ကို ၈ နဲ့ စားတော့ အကြွင်း ၁ ပဲ။ ယေဘုယျအားဖြင့် $0<r<b$ ဖြစ်တဲ့အခါ $r<b/2$ ဆို ပထမတစ်ကြိမ်နဲ့ လုံလောက်တယ်။ $r\ge b/2$ ဆိုရင် $b\bmod r\le b-r\le b/2$။ နှစ်ကြိမ်အတွင်း အနည်းဆုံး ထက်ဝက်လျော့တယ်။ $m$ မျိုး၊ အများဆုံး အရေအတွက် $M$ ဆို $O(m\log(M+2))$ ကြိမ်အတွင်း စားပြီးမယ်။ ဒီမှာ စားတဲ့ အကြိမ်ကို ရေထားတယ်။

```js
function gcd(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function packFair(counts) {
  if (!counts.every((x) => Number.isSafeInteger(x) && x >= 0)) {
    throw new RangeError("Use whole, nonnegative counts");
  }
  const packs = counts.reduce(gcd, 0);
  const each = counts.map((x) => (packs === 0 ? 0 : x / packs));
  return { packs, each };
}

for (const [stock, expected] of [
  [[48, 18], 6],
  [[48, 18, 20], 2],
  [[0, 18, 48], 6],
  [[17, 9], 1],
  [[0, 0], 0],
  [[], 0],
]) {
  const { packs, each } = packFair(stock);
  console.assert(packs === expected, "Wrong number of bundles");
  console.assert(each.every((n, i) => Number.isInteger(n) && n * packs === stock[i]));
}
```

</details>

---

## Problem 5 · From book prices to decimal multiplication

ပြန်ကြည့်ဖို့ [26](../algorithm-design-review.html#notes/26)

_DPV_ §2.6 · _CLRS 4e_ Ch. 30 · _Knuth TAOCP_ Vol. 2

သင်ခန်းစာ ၂၆ မှာ ဈေးနှစ်ခု ပေါင်းပြီး ၃ ကျပ်တန် အတွဲတွေကို ရေတွက်ခဲ့တယ်။ $[1,2,3,4]$ နဲ့ $[2,1,0,1]$ မြှောက်ကြည့်ရင် $x^3$ ရဲ့ coefficient က $1\cdot 1+2\cdot 0+3\cdot 1+4\cdot 2=12$။ ဒီ ၁၂ ကို ဈေးပေါင်း ၃ ရတဲ့ အတွဲအရေအတွက် အဖြစ် ဖတ်နိုင်တယ်။ တစ်ဖက်က ဒါတွေကို ဂဏန်းတွေရဲ့ နေရာတန်ဖိုးလို ဖတ်ချင်ရင် ဆယ်ပြည့်တိုင်း အရှေ့ကို တစ်ခု ပို့ပေးရမယ်။

1. Complex Roots of Unity ၏ **Halving Lemma** ($(\omega_n^k)^2 = \omega_{n/2}^{k \bmod (n/2)}$) နှင့် **Negation Lemma** ($\omega_n^{k + n/2} = -\omega_n^k$) နှစ်ခုကြောင့် $T(n) = 2T(n/2) + O(n) = O(n \log n)$ ရကြောင်း အနှစ်ချုပ် သက်သေပြပါ။
2. ဆယ်အခြေပြုစနစ်နဲ့ ရေးထားတဲ့ အနုတ်မဟုတ်သော ကိန်းပြည့် နှစ်ခုကို ဂဏန်းတစ်လုံးစီ ခွဲပြီး `bigIntMultiplyFFT(strA, strB)` ရေးပါ။ အောက်က နမူနာတွေမှာ `BigInt` နဲ့ တိုက်စစ်ပါ။ ဂဏန်း ပိုများလာရင် floating-point rounding ကြောင့် အမြဲတမ်း အတိအကျ ရမယ်လို့ ဘာလို့ ကတိမပေးနိုင်သလဲ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

`"1234"` ကို Polynomial $4 + 3x + 2x^2 + 1x^3$ (least-significant digit first `[4, 3, 2, 1]`) အဖြစ် ပြောင်းပါ။ FFT convolution ပြီးရင် Coefficient တိုင်းကို Round လုပ်ပြီး Base-10 carry (`carry = Math.floor(sum / 10)`, `digit = sum % 10`) ရှေ့သို့ ဆက်ပို့ပေးပါ!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

ပထမစာရင်း အရှည် $a$၊ ဒုတိယစာရင်း အရှည် $b$ ဆို coefficient $a+b-1$ ခုထိ ရနိုင်တယ်။ အဲဒီထက် မငယ်တဲ့ နှစ်ရဲ့ ထပ်ကိန်းအထိ သုည ဖြည့်ပါ။ နောက်ဆုံး carry ကျန်ရင် ဆက်ထည့်ပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### FFT $O(n \log n)$ Proof Summary

Writing $A(x) = A_{\text{even}}(x^2) + x A_{\text{odd}}(x^2)$ and evaluating at $\omega_n^0, \dots, \omega_n^{n-1}$:

1. **Halving:** Squaring the $n$ roots yields only $n/2$ distinct $(n/2)$-th roots of unity, so computing $A_{\text{even}}$ and $A_{\text{odd}}$ requires only **two** recursive FFT calls of size $n/2$.
2. **Negation Butterfly:** For $0 \le k < n/2$, $\omega_n^{k + n/2} = -\omega_n^k$, so a single product $t = \omega_n^k O[k]$ computes both $A(\omega_n^k) = E[k] + t$ and $A(\omega_n^{k+n/2}) = E[k] - t$ in $O(1)$!
   Thus $T(n) = 2T(n/2) + \Theta(n) = \Theta(n \log n)$ by Master Theorem Case 2. $\blacksquare$

### Reference Implementation (Fast Big-Integer Multiplication via FFT)

```js
function fft(a, invert = false) {
  const n = a.length;
  if (n === 1) return [[a[0][0], a[0][1]]];
  const even = fft(
    a.filter((_, i) => i % 2 === 0),
    invert,
  );
  const odd = fft(
    a.filter((_, i) => i % 2 === 1),
    invert,
  );
  const ang = ((2 * Math.PI) / n) * (invert ? -1 : 1);
  const out = new Array(n);
  for (let k = 0; k < n / 2; k += 1) {
    const wr = Math.cos(ang * k);
    const wi = Math.sin(ang * k);
    const tr = wr * odd[k][0] - wi * odd[k][1];
    const ti = wr * odd[k][1] + wi * odd[k][0];
    out[k] = [even[k][0] + tr, even[k][1] + ti];
    out[k + n / 2] = [even[k][0] - tr, even[k][1] - ti];
    if (invert) {
      out[k][0] /= 2;
      out[k][1] /= 2;
      out[k + n / 2][0] /= 2;
      out[k + n / 2][1] /= 2;
    }
  }
  return out;
}

function bigIntMultiplyFFT(strA, strB) {
  if (!/^\d+$/.test(strA) || !/^\d+$/.test(strB)) throw new RangeError("Use decimal digits");
  if (strA === "0" || strB === "0") return "0";
  const da = [...strA].reverse().map(Number);
  const db = [...strB].reverse().map(Number);
  let n = 1;
  while (n < da.length + db.length - 1) n *= 2;
  const fa = Array.from({ length: n }, (_, i) => [da[i] || 0, 0]);
  const fb = Array.from({ length: n }, (_, i) => [db[i] || 0, 0]);
  const ya = fft(fa, false);
  const yb = fft(fb, false);
  const yc = ya.map((v, i) => [
    v[0] * yb[i][0] - v[1] * yb[i][1],
    v[0] * yb[i][1] + v[1] * yb[i][0],
  ]);
  const raw = fft(yc, true).map((v) => Math.round(v[0]));

  const digits = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const sum = raw[i] + carry;
    digits.push(sum % 10);
    carry = Math.floor(sum / 10);
  }
  while (carry > 0) {
    digits.push(carry % 10);
    carry = Math.floor(carry / 10);
  }
  while (digits.length > 1 && digits[digits.length - 1] === 0) digits.pop();
  return digits.reverse().join("");
}

const A = "31415926535897932384626433832795";
const B = "27182818284590452353602874713527";
const prodFFT = bigIntMultiplyFFT(A, B);
const prodExact = (BigInt(A) * BigInt(B)).toString();
console.assert(prodFFT === prodExact, `FFT BigInt mismatch:\n${prodFFT}\n${prodExact}`);
for (const [x, y] of [
  ["9", "9"],
  ["0099", "010"],
  ["4321", "1012"],
  ["0", "4"],
]) {
  console.assert(bigIntMultiplyFFT(x, y) === String(BigInt(x) * BigInt(y)));
}
```

This calculation rounds each real coefficient to the nearest integer. It works only while the absolute numerical error in every coefficient stays below $1/2$. The tests check these examples. They do not bound that error for longer inputs.

</details>

---

## Module 7 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Max-Flow Min-Cut Weak & Strong Duality ကို Residual Reachability $A$ ဖြင့် အလွတ်သက်သေပြနိုင်ပြီ။
- [ ] လက်ရှိ အတွဲ ပြန်ဖျက်ခွင့်ပေးလိုက်ရင် လူတစ်ယောက် ပိုရလာတဲ့ နမူနာ ဆွဲပြနိုင်တယ်။
- [ ] KMP ၏ Potential Function $\Phi = q$ သက်သေပြချက်နှင့် Overlapping Matcher ကို ရေးတတ်ပြီ။
- [ ] ပစ္စည်း အမျိုးအစား သုံးမျိုး အတူခွဲတဲ့အခါ ပထမနှစ်မျိုးရဲ့ GCD ကို ဘာကြောင့် ပြန်သုံးလို့ရသလဲ ပြနိုင်တယ်။
- [ ] Cooley-Tukey FFT $O(n \log n)$ ကို Big-Integer Multiplication တွင် အသုံးချပြနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
