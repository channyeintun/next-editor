# Module 7 Companion Workbook — Network Flows, Strings, Number Theory & FFT

> **သက်ဆိုင်ရာ သင်ခန်းစာများ:** `algo-24-max-flow-min-cut` · `algo-25-string-matching-kmp-tries` · `algo-26-number-theory-fft`
> **အဓိက ကျမ်းကိုးစာအုပ်များ:** Kleinberg & Tardos (_Algorithm Design_, Ch. 7) · CLRS 4e (Ch. 24, 30, 31, 32) · DPV (_Algorithms_, Ch. 1, §2.6, §7.2) · Jeff Erickson (_Algorithms_, Ch. 10–11) · Sedgewick & Wayne (_Algorithms_ 4e, Ch. 5) · Knuth (_TAOCP_ Vol. 2) · Knuth–Morris–Pratt (1977)
> **အကြံပြု လေ့လာချိန်:** ၄ – ၅ နာရီ

---

## Pre-Flight Theorem & Complexity Quick-Reference

| Domain               | အဓိက သီအိုရီ / ဖော်မြူလာ                                                                      | Complexity                                    |
| :------------------- | :------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **Max-Flow Min-Cut** | No $s$-$t$ path in $G_f \iff                                                           | f^*                                           | = c(A, B)$ ($A = \text{reach}_{G_f}(s)$) | Edmonds-Karp $O(VE^2)$ · Dinic $O(V^2E)$ / $O(E\sqrt{V})$ |
| **Rabin-Karp & KMP** | $H_{s+1} = (d(H_s - T[s]d^{m-1}) + T[s+m]) \bmod q$ · Potential $\Phi = q$             | RK Exp $O(n+m)$ · KMP Worst **$\Theta(n+m)$** |
| **Euclid & RSA**     | $ax + by = \gcd(a,b)$ · $ed \equiv 1 \pmod{\phi(N)} \implies (m^e)^d \equiv m \pmod N$ | GCD & `modPow`: **$O(\log b)$**               |
| **Cooley-Tukey FFT** | $A(x) = E(x^2) + x O(x^2)$ at $\omega_n^k = e^{2\pi i k/n}$ (Halving + Negation)       | **$O(n \log n)$** convolution                 |

---

## Problem 1 (`★☆☆☆☆` — Max-Flow Min-Cut Duality Proof & CLRS Fig. 24.1 Verification)

**Reference:** _Kleinberg & Tardos_ §7.2 · _CLRS 4e_ §24.2 & Fig. 24.1 · _DPV_ §7.2

1. **Weak Duality Proof:** မည်သည့် Feasible Flow $f$ နှင့် မည်သည့် $s$-$t$ Cut $(A, B)$ မဆိုအတွက် $|f| = f^{\text{out}}(A) - f^{\text{in}}(A) \le c(A, B)$ ဖြစ်ကြောင်း Flow Conservation ကို $v \in A \setminus \{s\}$ အားလုံးပေါ် ပေါင်းခြင်းဖြင့် သက်သေပြပါ။
2. **Strong Duality Proof:** $G_f$ တွင် Augmenting Path မရှိတော့ချိန် $A = \{v : v \text{ reachable from } s \text{ in } G_f\}$ ထားလျှင် $A \to B$ edge တိုင်း $f(e) = c(e)$ နှင့် $B \to A$ edge တိုင်း $f(e) = 0$ ဖြစ်ရမည်ဖြစ်၍ $|f| = c(A, B)$ ဖြစ်ကြောင်း သက်သေပြပါ။
3. CLRS Fig. 24.1 (`S→A:16, S→B:13, A→C:12, B→A:4, B→D:14, C→B:9, C→T:20, D→C:7, D→T:4`) တွင် BFS ၃ ကြိမ်ပြီးနောက် ဘာကြောင့် `C→B (cap 9)` ကို Min-Cut capacity ထဲ မပေါင်းရသနည်း ရှင်းပြပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

1. $|f| = f^{\text{out}}(s) - f^{\text{in}}(s) + \sum_{v \in A \setminus \{s\}} \underbrace{(f^{\text{out}}(v) - f^{\text{in}}(v))}_{=0}$။ $A$ အတွင်းရှိ Edge $(u, w)$ ($u, w \in A$) သည် $u$ ၌ $+f$ နှင့် $w$ ၌ $-f$ ဖြစ်၍ အချင်းချင်း ကျေသွားမည်!
2. $u \in A, v \in B$ တွင် $f(u, v) < c(u, v)$ ဖြစ်နေလျှင် Forward residual $(u, v)$ ရှိနေ၍ $v \in A$ ဖြစ်သွားမည် (Contradiction!)။ $w \in B, u \in A$ တွင် $f(w, u) > 0$ ဖြစ်နေလျှင် Backward residual $(u, w)$ ရှိနေ၍ $w \in A$ ဖြစ်သွားမည် (Contradiction!)။

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

CLRS Fig. 24.1 တွင် $A = \{S, A, B, D\}$, $B = \{C, T\}$ ဖြစ်သဖြင့် `C→B` သည် **$B$ မှ $A$ သို့ ပြန်ဝင်သော edge** ဖြစ်သည်။ Cut capacity $c(A, B)$ သည် $A \to B$ သွားသော edge များ (`A→C=12`, `D→C=7`, `D→T=4`) ကိုသာ ပေါင်း၍ $12 + 7 + 4 = 23$ ဖြစ်သည်!

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် သက်သေပြချက်</summary>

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

## Problem 2 (`★★☆☆☆` — Maximum Bipartite Matching via Edmonds-Karp Reduction)

**Reference:** _Kleinberg & Tardos_ §7.5 · _CLRS 4e_ §24.3 · _Erickson_ Ch. 11

Ride-hailing Platform တစ်ခုတွင် Driver $L = \{0, \dots, m-1\}$ နှင့် Rider $R = \{0, \dots, k-1\}$ ကြား လိုက်ဖက်သော Edge list `pairs` ပေးထားသည်။

1. Super-source $S$ (edge $S \to \ell$, cap $1$) နှင့် Super-sink $T$ (edge $r \to T$, cap $1$), compatibility edges $\ell \to r$ (cap $1$) တည်ဆောက်ပြီး **Integrality Theorem** ကြောင့် Integer Max-Flow သည် Exact Maximum Bipartite Matching နှင့် ညီမျှကြောင်း ရှင်းပြပါ။
2. `maxBipartiteMatching(numL, numR, pairs)` ကို Edmonds-Karp ဖြင့် ရေးသားပြီး Greedy matching ကျရှုံးသော 4-node Z-graph (`L0-R0, L0-R1, L1-R0`) တွင် Backward residual undo ဖြင့် Size **2** (Perfect matching) ရှာနိုင်ကြောင်း စမ်းသပ်ပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

Node indexing: `S = 0`, Left `l` = `1 + l`, Right `r` = `1 + numL + r`, `T = 1 + numL + numR`။ Edmonds-Karp ပြီးနောက် `l -> r` တွင် Residual forward capacity `0` ဖြစ်နေသော (သို့မဟုတ် reverse edge `cap[rNode][lNode] === 1` ဖြစ်နေသော) အတွဲများသည် Matched pairs များဖြစ်သည်!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

Z-graph (`L0-R0, L0-R1, L1-R0`): Greedy က `L0-R0` ကို အရင်တွဲလိုက်လျှင် `L1` ကျန်သွားသော်လည်း Max-Flow တွင် `S -> L1 -> R0 ->(backward undo) L0 -> R1 -> T` ဖြင့် `L0-R0` ကို ဖျက်ပြီး `{L0-R1, L1-R0}` Perfect Matching ၂ တွဲ ရသည်!

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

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

## Problem 3 (`★★★☆☆` — KMP Amortized Potential Proof, Zero-Backtrack Matcher & Trie Prefix Engine)

**Reference:** _CLRS 4e_ §32.4 · _Sedgewick & Wayne_ §5.2–5.3 · _Knuth–Morris–Pratt (1977)_

1. **KMP Potential Proof ($\Phi = q$):** `kmpSearch` တွင် `for (i = 0 .. n-1)` အတွင်း `while (q > 0 && P[q] !== T[i]) q = pi[q-1]` ပါဝင်နေသော်လည်း စုစုပေါင်း Character comparisons သည် $2n + 2m = \Theta(n + m)$ ထက် ဘယ်တော့မှ မကျော်ကြောင်း Potential Function $\Phi = q \ge 0$ ဖြင့် သက်သေပြပါ။
2. **KMP + Trie Production Kit:** (က) Pattern ၏ Overlapping occurrences အားလုံး (ဥပမာ `"AAAA"` ထဲတွင် `"AA"` သည် `[0, 1, 2]` ၃ နေရာ!) ကို ရှာပေးသော `kmpFindAll(text, pat)` နှင့် (ခ) $O(L)$ prefix autocomplete ပေးသော `PrefixTrie` class ကို ရေးသားစမ်းသပ်ပါ။

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

- KMP overlapping hits: `q === m` ဖြစ်တိုင်း Match မှတ်ပြီး `q = 0` မထားပါနှင့် — **`q = pi[q - 1]`** ထားမှသာ Overlapping match များ မလွတ်မည်!
- Potential Proof: `for` loop တစ်ကြိမ်တွင် `q` သည် အများဆုံး $+1$ သာ တိုးနိုင် (စုစုပေါင်း $+n$)။ `while` jump တစ်ကြိမ်တိုင်း $\pi[q-1] < q$ ဖြစ်၍ `q` သည် အနည်းဆုံး $-1$ ကျဆင်းသည်။ `q >= 0` အမြဲဖြစ်သဖြင့် `while` jumps $\le n$!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

`PrefixTrie`: Node တိုင်းတွင် `{ children: new Map(), isWord: false }` ထားပြီး `autocomplete(prefix)` သည် `prefix` အတိုင်း $O(L)$ ဆင်းသွားကာ ထို Subtree အောက်မှ စကားလုံးအားလုံး DFS စုထုတ်ပေးသည်။

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Amortized Proof ($\Phi = q$, CLRS §32.4)

Let $\Phi = q \ge 0$ (starting at $\Phi_0 = 0$). In each of the $n$ iterations of the text scan:

- Suppose the inner `while` loop executes $t_i \ge 0$ times. Each iteration executes `q = pi[q-1]`, which strictly decreases $q$ by $\ge 1$, so the `while` loop drops $q$ by at least $t_i$.
- Afterwards, `if (P[q] === T[i]) q += 1` increases $q$ by at most $1$ (and if a full match $q = m$ occurs, resetting $q = \pi[m-1]$ only decreases $q$ further!).
- Thus $\Delta \Phi_i \le 1 - t_i$, so the amortized comparison cost of iteration $i$ is $\hat{c}_i = (t_i + 1) + (1 - t_i) = 2$!
  Summing over $n$ iterations gives total scan comparisons $\le 2n$ (and identically $\le 2m$ to compute $\pi$), proving exact worst-case $\Theta(n + m)$! $\blacksquare$

### Reference Implementation (Overlapping KMP + Prefix Trie)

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

## Problem 4 (`★★★★☆` — Lamé's Fibonacci Bound, Extended Euclid & Full BigInt RSA Engine)

**Reference:** _DPV_ §1.2–1.4 · _CLRS 4e_ Ch. 31 · _Knuth TAOCP_ Vol. 2

1. **Lamé's Theorem Proof:** Euclid's GCD (`gcd(a, b) = gcd(b, a mod b)`) သည် ခြေလှမ်း ၂ ခုတိုင်း $a \bmod b < a / 2$ ဖြစ်ကြောင်း ($a \ge b > 0$) Case split ($b \le a/2$ vs $b > a/2$) ဖြင့် သက်သေပြပြီး Step count $\le 2\log_2 b$ ဖြစ်ကြောင်း ပြပါ။ _(Worst-case input သည် ဆက်တိုက် Fibonacci ကိန်းများ $F\_{k+1}, F_k$ ဖြစ်သည်!)_
2. **BigInt RSA Engine:** `extGcdBigInt(a, b)`, `modPowBigInt(base, exp, mod)` နှင့် `rsaKeygen(p, q, e)` ကို BigInt ဖြင့် ရေးပြီး Large primes $p = 1000003,\; q = 1000033,\; e = 65537$ ဖြင့် Message `m = 20261216n` ကို Encrypt $\to$ Decrypt Round-trip နှင့် Digital Signature Sign/Verify နှစ်ခုလုံး စမ်းသပ်ပါ!

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

1. $a \ge b > 0$ အတွက်:
   - Case 1 ($b \le a/2$): $a \bmod b < b \le a/2$!
   - Case 2 ($b > a/2$): $a = 1 \cdot b + (a - b)$ ဖြစ်၍ $a \bmod b = a - b < a - a/2 = a/2$!
2. Digital Signature: Sender သည် Private key $d$ ဖြင့် $\text{sig} = m^d \bmod N$ ထိုးပြီး၊ Receiver သည် Public key $e$ ဖြင့် $\text{sig}^e \bmod N \stackrel{?}{=} m$ စစ်ဆေးသည်!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

BigInt Extended Euclid တွင် `q = a / b` သည် BigInt floor division အတိအကျ ဖြစ်သည်။ Private key $d = ((x \bmod \phi) + \phi) \bmod \phi$ ကို ပြန်စစ်ရန် `(e * d) % phi === 1n` assert ထည့်ပါ!

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

### Proof that $a \bmod b < a / 2$ (DPV §1.2)

Let $a \ge b > 0$:

- If $b \le a/2$, then by definition of remainder $a \bmod b < b \le a/2$.
- If $b > a/2$, then $b$ fits into $a$ exactly once, so $a \bmod b = a - b < a - a/2 = a/2$.
  Thus after 2 recursive calls `(a, b) → (b, a mod b) → (a mod b, b mod (a mod b))`, **both** arguments shrink by at least half $\implies$ at most $2 \log_2 b + 1 = O(\log b)$ divisions! $\blacksquare$

### Reference Implementation (BigInt Extended Euclid + Large-Prime RSA Encrypt & Sign)

```js
function extGcdBig(a, b) {
  if (b === 0n) return { g: a, x: 1n, y: 0n };
  const r = extGcdBig(b, a % b);
  return { g: r.g, x: r.y, y: r.x - (a / b) * r.y };
}

function modPowBig(base, exp, mod) {
  let res = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return res;
}

function rsaKeygen(p, q, e = 65537n) {
  const N = p * q;
  const phi = (p - 1n) * (q - 1n);
  const { g, x } = extGcdBig(e, phi);
  if (g !== 1n) throw new Error("e and phi(N) must be coprime");
  const d = ((x % phi) + phi) % phi;
  return { N, e, d, phi };
}

const keys = rsaKeygen(1000003n, 1000033n, 65537n);
console.assert((keys.e * keys.d) % keys.phi === 1n, "Bézout inverse verified");

const msg = 20261216n;
const cipher = modPowBig(msg, keys.e, keys.N);
const plain = modPowBig(cipher, keys.d, keys.N);
console.assert(plain === msg && cipher !== msg, "RSA 12-digit encryption round-trip exact");

// Digital Signature: sign with d, verify with e
const sig = modPowBig(msg, keys.d, keys.N);
console.assert(modPowBig(sig, keys.e, keys.N) === msg, "RSA signature verified");
```

</details>

---

## Problem 5 (`★★★★★` — Cooley-Tukey FFT $O(n \log n)$ Applied to Fast Big-Integer Multiplication)

**Reference:** _DPV_ §2.6 · _CLRS 4e_ Ch. 30 · _Knuth TAOCP_ Vol. 2

FFT သည် Polynomial မြှောက်ရုံသာမက **ဂဏန်းကြီး (Big Integer) နှစ်ခုကို Base-10 (သို့မဟုတ် Base-$10^3$) Polynomial အဖြစ် ပြောင်းပြီး $O(n \log n)$ ဖြင့် မြှောက်ရာတွင်** (Schönhage-Strassen ၏ အခြေခံ!) တိုက်ရိုက် အသုံးပြုနိုင်သည်။

1. Complex Roots of Unity ၏ **Halving Lemma** ($(\omega_n^k)^2 = \omega_{n/2}^{k \bmod (n/2)}$) နှင့် **Negation Lemma** ($\omega_n^{k + n/2} = -\omega_n^k$) နှစ်ခုကြောင့် $T(n) = 2T(n/2) + O(n) = O(n \log n)$ ရကြောင်း အနှစ်ချုပ် သက်သေပြပါ။
2. Iterative / Recursive Cooley-Tukey FFT ကို အသုံးပြုပြီး Arbitrary-length decimal string နှစ်ခုကို မြှောက်ပေးသော `bigIntMultiplyFFT(strA, strB)` (Carry propagation အပါအဝင်!) ကို ရေးသားပြီး JavaScript `BigInt` multiplication နှင့် ဂဏန်း ၅၀ လုံးကျော်အထိ တိတိကျကျ ကိုက်ညီကြောင်း Verify လုပ်ပါ!

<details>
<summary>💡 အရိပ်အမြွက် ၁ (Hint 1 — လမ်းကြောင်းညွှန်)</summary>

`"1234"` ကို Polynomial $4 + 3x + 2x^2 + 1x^3$ (least-significant digit first `[4, 3, 2, 1]`) အဖြစ် ပြောင်းပါ။ FFT convolution ပြီးရင် Coefficient တိုင်းကို Round လုပ်ပြီး Base-10 carry (`carry = Math.floor(sum / 10)`, `digit = sum % 10`) ရှေ့သို့ ဆက်ပို့ပေးပါ!

</details>

<details>
<summary>🧭 အရိပ်အမြွက် ၂ (Hint 2 — အဓိက သော့ချက်)</summary>

Zero-padding length `n` သည် အနည်းဆုံး `strA.length + strB.length` ဖြစ်သော 2 ပါဝါ ဖြစ်ရမည်။ Carry loop ပြီးလျှင် Leading zeros များကို ဖယ်ပြီး Reverse ပြန်လှန်ပါ (အဖြေ 0 ဖြစ်လျှင် `"0"` ချန်ထားပါ)။

</details>

<details>
<summary>✅ အပြည့်အစုံ ဖြေရှင်းချက်နှင့် Reference Code</summary>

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
  if (strA === "0" || strB === "0") return "0";
  const da = [...strA].reverse().map(Number);
  const db = [...strB].reverse().map(Number);
  let n = 1;
  while (n < da.length + db.length) n <<= 1;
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
```

</details>

---

## Module 7 Mastery Self-Audit

- [ ] Max-Flow Min-Cut Weak & Strong Duality ကို Residual Reachability $A$ ဖြင့် အလွတ်သက်သေပြနိုင်ပြီ။
- [ ] Bipartite Matching နှင့် Baseball Elimination တို့ကို Max-Flow Network အဖြစ် Model လုပ်နိုင်ပြီ။
- [ ] KMP ၏ Potential Function $\Phi = q$ သက်သေပြချက်နှင့် Overlapping Matcher ကို ရေးတတ်ပြီ။
- [ ] Extended Euclid Bézout Identity နှင့် BigInt RSA Encrypt/Decrypt/Sign ကို ကိုယ်တိုင် တည်ဆောက်နိုင်ပြီ။
- [ ] Cooley-Tukey FFT $O(n \log n)$ ကို Big-Integer Multiplication တွင် အသုံးချပြနိုင်ပြီ။
