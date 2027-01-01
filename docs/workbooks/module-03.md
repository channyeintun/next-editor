# Module 3 · Data structures

[သင်ခန်းစာမြေပုံ](../algorithm-design-course.md) · [စမ်းမယ်](../algorithm-design-review.html#lab/09) · [မှတ်စု](../algorithm-design-review.html#notes/09) · [ပုစ္ဆာစာအုပ်](./README.md)

## ကိုးခုမြောက်မှာ ဘာလို့ ကြာတာလဲ

ပထမနေရာ တစ်ကွက် ရှိတယ်။ နေရာပြည့်တိုင်း အသစ်ထည့်ဖို့ အရွယ် နှစ်ဆ တိုးပြီး အဟောင်းတွေ အကုန် ကူးတယ်။ အသစ် ရေးတာ တစ်မှတ်၊ အဟောင်းတစ်ခု ကူးတာ တစ်မှတ်။ ရှစ်ခုအထိ စုစုပေါင်း ကုန်ထားတာနဲ့ ကိုးခုမြောက် တစ်ခုတည်းအတွက် ကုန်တာကို ခွဲတွက်ပါ။

<details>
<summary>အရင် ခန့်မှန်းပြီးမှ ဖွင့်ပါ</summary>

ရှစ်ခုအထိ အသစ်ရေးတာ ၈၊ အဟောင်းကူးတာ ၁ + ၂ + ၄။ စုစုပေါင်း ၁၅။ ကိုးခုမြောက်အတွက် အဟောင်း ၈ ခုနဲ့ အသစ် ၁ ခုမို့ ၉ မှတ် ထပ်ကုန်မယ်။ စုစုပေါင်း ၂၄။ တစ်ခါတည်း ၉ မှတ် ကုန်တာနဲ့ ကိုးခါပေါင်း ပျမ်းမျှ ၃ မှတ်အောက်ပဲ ကျတာ နှစ်ခုလုံး မှန်တယ်။

</details>

**တစ်ချက် ပြောင်းမယ်။** တစ်ဆယ့်ခြောက်ခုအထိ ကူးခ ထပ်ကုန်ဦးမလား။ အရွယ်ကို တစ်ကွက်စီပဲ တိုးမယ်ဆိုရင် ကိုးခုအထိ ဘယ်နှခါ ကူးရမလဲ။

<details>
<summary>ပြောင်းပြီးရင်</summary>

လက်ရှိ ၁၆ နေရာရသွားပြီ။ တစ်ကွက်စီပဲ တိုးခဲ့ရင် ၁ ကနေ ၈ အထိ ပေါင်း၊ ၃၆ ခါ ကူးရမယ်။

</details>

**ကိုယ်တိုင် စမ်းဖို့** [09](../algorithm-design-review.html#09) · [10](../algorithm-design-review.html#10) · [11](../algorithm-design-review.html#11) · [12](../algorithm-design-review.html#12)

## Proof & Complexity notes

| Data Structure / Method        | အဓိက သီအိုရီ / Potential Function                                             | Amortized vs Worst-Case                                                        |
| :----------------------------- | :----------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| **Potential Method**           | $\hat{c}_i = c_i + \Phi(D_i) - \Phi(D_{i-1})$, $\Phi(D_n) \ge \Phi(D_0)$ | $\sum c_i \le \sum \hat{c}_i$ (Telescoping!)                                   |
| **Dynamic Table**              | Expand $2\times$ at $n = \text{cap}$, Shrink $1/2$ at $n = \text{cap}/4$ | $O(1)$ amortized (Shrink at $1/2$ thrashes $O(n)$!)                            |
| **Red-Black Trees**            | Subtree size $\ge 2^{bh(x)} - 1 \implies h \le 2\log_2(n+1)$             | $O(\log n)$ worst-case search/insert/delete                                    |
| **B-tree, minimum degree $t$** | $h \le \log_t ((n+1)/2)$ counts edges.                                   | A root-to-leaf search reads at most $h+1$ pages, or $h$ if the root is cached. |
| **Union–find**                 | Path compression with union by rank or size                              | $O(n+m\,\alpha(n))$ for setup and $m$ operations. This is a sequence bound.    |

---

## Problem 1 · Dynamic Table Hysteresis: Why Shrink-at-$1/2$ Thrashes vs Shrink-at-$1/4$

ပြန်ကြည့်ဖို့ [09](../algorithm-design-review.html#notes/09)

_CLRS 4e_ §16.4 · _Tarjan (1985)_

Dynamic Array (`std::vector` / Java `ArrayList`) တွင် `push` နှင့် `pop` နှစ်ခုလုံး ထောက်ပံ့မည် ဆိုပါစို့။

1. **Thrashing Counterexample:** Table ပြည့်လျှင် $2\times$ ချဲ့ပြီး တစ်ဝက် ($n = \text{cap}/2$) ရောက်တာနှင့် $1/2$ ပြန်ချုံ့မည့် Policy သည် $n = 2^k$ အနားတွင် Operation $m$ ကြိမ် လုပ်ရုံဖြင့် $\Theta(m \cdot n)$ ကျဆင်းသွားမည့် Adversarial Sequence ကို ရေးပြပါ။
2. **Potential Proof for Shrink-at-$1/4$:** Table ကို $n = \text{cap}$ တွင် $2\times$ ချဲ့ပြီး $n = \text{cap}/4$ တွင် $1/2$ ချုံ့သော Hysteresis Policy အတွက် Piecewise Potential Function:
   $$\Phi(n, c) = \begin{cases} 2n - c & \text{if } n \ge c/2 \\ c/2 - n & \text{if } n < c/2 \end{cases}$$
   ကို သုံး၍ `push` (expanding နှင့် non-expanding) နှင့် `pop` (shrinking နှင့် non-shrinking) ၄ မျိုးလုံး၏ Amortized Cost $\hat{c}_i \le 3 = O(1)$ ဖြစ်ကြောင်း သက်သေပြပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. $n = \text{cap} = 2^k$ ပြည့်နေချိန်တွင် `push` $\to$ expand to $2^{k+1}$ (copy $2^k$)၊ ချက်ချင်း `pop` $\to$ $n = 2^k = \text{cap}/2$ ဖြစ်၍ shrink to $2^k$ (copy $2^k$)၊ ထပ် `push` $\to$ expand... တစ်လှည့်စီ ပြန်လုပ်ပါ!
2. Shrink ဖြစ်ချိန် ($n = c/4$ မှ $n' = c/4 - 1$ သို့မဟုတ် $n = c/4$ တွင် $c' = c/2$ ပြောင်းချိန်) ၌ $\Phi$ သည် $c/4$ မှ $0$ သို့ ကျဆင်းသွားပြီး copy cost $c/4$ ကို အပြည့်အဝ ပေးချေပေးသည်။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

$\Phi(n, c)$ သည် $n = c/2$ တွင် တိတိကျကျ $0$ ဖြစ်ပြီး နေရာတိုင်းတွင် $\Phi \ge 0$ ဖြစ်သည်။ Expand ဖြစ်ပြီးချိန် ($n' = c+1, c' = 2c$) တွင် $n' \approx c'/2$ ဖြစ်၍ $\Phi \approx 0$၊ Shrink ဖြစ်ပြီးချိန် ($n' = c/4, c' = c/2$) တွင်လည်း $n' = c'/2$ ဖြစ်၍ $\Phi = 0$! နှစ်ဖက်လုံး၌ Resize ပြီးတာနှင့် Buffer အသစ် $c'/4$ အကွာအဝေး ရသွားသည်။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### (1) Thrashing Attack on Shrink-at-$1/2$

Fill table to $n = c = 2^k$. Then repeat `push`, `pop`, `pop`, `push`? Even simpler:

- Start at $n = 2^k, c = 2^k$.
- `push`: $n = 2^k + 1$, triggers expand $c \to 2^{k+1}$ (cost $2^k + 1$).
- `pop`: $n = 2^k = c/2$, triggers shrink $c \to 2^k$ (cost $2^k + 1$).
- Alternating `push`, `pop` $m$ times triggers a resize on **every single step**, costing $\Theta(m \cdot 2^k) = \Theta(mn)$!

### (2) Potential Function Proof for Shrink-at-$1/4$

Use capacities that are powers of two, with minimum capacity 2. Start empty with $\Phi=1$. The potential is nonnegative, so the total actual cost is at most the sum of the amortized costs plus one.

- **Case A (`push`, no resize, $n \ge c/2$):** $c_i = 1$, $\Delta \Phi = 2(n+1) - c - (2n - c) = +2 \implies \hat{c}_i = 1 + 2 = 3$.
- **Case B (push below half, no resize).** For even $c$, the new load is at most one half. The potential falls by 1 and the amortized cost is zero.
- **Case C (`push`, expand at $n = c$):** $c_i = n + 1$, new state $(n+1, 2c)$ has $\Phi' = 2(n+1) - 2n = 2$, old $\Phi = 2n - n = n$. Thus $\hat{c}_i = (n + 1) + (2 - n) = 3$!
- **Case D (pop without resizing).** Starting above half full lowers the potential by 2, for amortized cost $-1$. Starting at or below half full raises it by 1, for cost $2$.
- **Case E (pop and shrink).** Before the operation $n=c/4+1$ with $c\ge4$, so $\Phi=c/4-1$. Removing one and halving the capacity leaves $c/4$ items in $c/2$ slots and $\Phi_{new}=0$. The actual cost is $1+c/4$, so the amortized cost is $1+c/4-(c/4-1)=2$.
  Thus $m$ operations cost at most $3m+1$ units. For example, a pop from 5 items in 16 slots costs 5 but releases 3 units of potential.

</details>

---

## Problem 2 · Two-Stack FIFO Queue with Exact Potential Proof

ပြန်ကြည့်ဖို့ [09](../algorithm-design-review.html#notes/09)

_CLRS 4e_ §16.3 · [Erickson, extra notes 9, Amortized Analysis](https://jeffe.cs.illinois.edu/teaching/algorithms/notes/09-amortize.pdf)

LIFO Stack နှစ်ခု (`inStack`, `outStack`) ကိုသာ အသုံးပြုပြီး FIFO Queue (`enqueue`, `dequeue`) တစ်ခု တည်ဆောက်မည်။

1. Potential Function $\Phi = 2 \cdot |\text{inStack}|$ ကို သတ်မှတ်ပြီး `enqueue` နှင့် `dequeue` (transfer ဖြစ်ချိန်အပါအဝင်) နှစ်ခုလုံး၏ Amortized Cost သည် $O(1)$ ဖြစ်ကြောင်း တိတိကျကျ သက်သေပြပါ။
2. `TwoStackQueue` class ကို JavaScript ဖြင့် ရေးသားပြီး `totalStackOps <= 3 * totalQueueOps` ဖြစ်ကြောင်း Test Assertions ဖြင့် အတည်ပြုပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

`dequeue` လုပ်ချိန် `outStack` ဗလာဖြစ်နေလျှင် `inStack` ထဲမှ ဒြပ်စင် $k$ ခုလုံးကို `pop` လုပ်ပြီး `outStack` ထဲ `push` ပြောင်းထည့် (actual cost = $2k$ stack ops + $1$ final pop = $2k + 1$)။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

- `enqueue`: actual cost $c_i = 1$, $\Delta \Phi = 2(m+1) - 2m = +2 \implies \hat{c}_i = 3$.
- `dequeue` (no transfer): actual cost $c_i = 1$, $\Delta \Phi = 0 \implies \hat{c}_i = 1$.
- `dequeue` (transfer $k$ items): actual cost $c_i = 2k + 1$, $\Delta \Phi = 0 - 2k = -2k \implies \hat{c}_i = (2k + 1) - 2k = 1$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Potential Function Proof ($\Phi = 2 \cdot |\text{inStack}|$)

Clearly $\Phi \ge 0$ always and $\Phi_0 = 0$. Count each elementary stack `push` or `pop` as $1$ unit of work:

1. **`enqueue(x)`:** Pushes `x` onto `inStack` ($c_i = 1$), increasing $|\text{inStack}|$ by $1$ ($\Delta\Phi = +2$). Amortized cost: $\hat{c}_i = 1 + 2 = 3$.
2. **`dequeue()` when `outStack` non-empty:** Pops from `outStack` ($c_i = 1$), $\Delta\Phi = 0$. Amortized cost: $\hat{c}_i = 1$.
3. **`dequeue()` when `outStack` empty (`inStack` has $k \ge 1$ items):** Pops $k$ items from `inStack` and pushes $k$ items to `outStack` ($2k$ ops), then pops $1$ item from `outStack` ($c_i = 2k + 1$). Meanwhile $|\text{inStack}|$ drops from $k$ to $0$, so $\Delta\Phi = 0 - 2k = -2k$. Amortized cost:
   $$\hat{c}_i = (2k + 1) - 2k = 1$$
   Since $\sum_{i=1}^m c_i \le \sum_{i=1}^m \hat{c}_i \le 3m$, every operation is $O(1)$ amortized! $\blacksquare$

### Reference Implementation

```js
class TwoStackQueue {
  constructor() {
    this.inStack = [];
    this.outStack = [];
    this.stackOps = 0;
  }
  enqueue(x) {
    this.inStack.push(x);
    this.stackOps += 1;
  }
  dequeue() {
    if (this.outStack.length === 0) {
      if (this.inStack.length === 0) return undefined;
      while (this.inStack.length > 0) {
        this.outStack.push(this.inStack.pop());
        this.stackOps += 2;
      }
    }
    this.stackOps += 1;
    return this.outStack.pop();
  }
}

const q = new TwoStackQueue();
let ops = 0;
for (let i = 1; i <= 50; i += 1) {
  q.enqueue(i);
  ops += 1;
}
for (let i = 1; i <= 25; i += 1) {
  console.assert(q.dequeue() === i, "FIFO order 1");
  ops += 1;
}
for (let i = 51; i <= 80; i += 1) {
  q.enqueue(i);
  ops += 1;
}
for (let i = 26; i <= 80; i += 1) {
  console.assert(q.dequeue() === i, "FIFO order 2");
  ops += 1;
}
console.assert(q.stackOps <= 3 * ops, `Amortized bound violated: ${q.stackOps} > ${3 * ops}`);
```

</details>

---

## Problem 3 · Red-Black Tree Height Theorem & Left-Leaning Red-Black Tree Implementation

ပြန်ကြည့်ဖို့ [10](../algorithm-design-review.html#notes/10)

_CLRS 4e_ §13.1 Lemma 13.1 · _Sedgewick & Wayne_ §3.3

1. **Height Proof:** Red-Black Tree ၏ မည်သည့် Node $x$ အောက်မှ Subtree မဆို အနည်းဆုံး $2^{bh(x)} - 1$ Internal Nodes ရှိကြောင်း Induction ဖြင့် သက်သေပြပြီး၊ ထိုမှတစ်ဆင့် $n$-node Red-Black Tree ၏ အမြင့်သည် $h \le 2\log_2(n + 1)$ ဖြစ်ကြောင်း ဆွဲထုတ်ပါ။
2. **LLRB Implementation:** Sedgewick ၏ 2-3 Tree Isomorphism အခြေခံ **Left-Leaning Red-Black Tree (`insert` + `rotateLeft` + `rotateRight` + `flipColors`)** ကို ရေးသားပြီး Sorted order `1..255` ထည့်သွင်းသည့်တိုင် (Naive BST တွင် height 255 ဖြစ်မည့် worst case!) Tree height $\le 2\log_2(256) = 16$ ဖြစ်ပြီး Black-height တူညီကြောင်း Verifier ဖြင့် စစ်ဆေးပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Induction on height of $x$: ကလေးတစ်ဦးချင်းစီ၏ Black-height သည် $x$ ၏ Black-height ထက် အနည်းဆုံး $bh(x) - 1$ ရှိသည် (ကလေး Red ဆိုလျှင် $bh(x)$၊ Black ဆိုလျှင် $bh(x)-1$)။ ထို့ကြောင့် $1 + 2(2^{bh(x)-1} - 1) = 2^{bh(x)} - 1$!
2. LLRB fix-up ၃ ကြောင်းတည်းသာ လိုသည်: (1) Right red & left black $\to$ `rotateLeft`၊ (2) Left red & left-left red $\to$ `rotateRight`၊ (3) Both children red $\to$ `flipColors`!

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

Red node နှစ်ခု ဆက်တိုက်မရှိရ (No Red-Red) စည်းမျဉ်းကြောင့် Root မှ Leaf သွားသော အရှည်ဆုံးလမ်း၏ အနည်းဆုံး ထက်ဝက်သည် Black nodes ဖြစ်ရမည် $\implies bh(\text{root}) \ge h / 2 \implies n \ge 2^{h/2} - 1 \implies h \le 2 \log_2(n+1)$!

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Formal Black-Height Induction Proof (CLRS Lemma 13.1)

**Claim:** Every subtree rooted at $x$ contains at least $2^{bh(x)} - 1$ internal nodes.

- **Base case:** If $x$ is a NIL leaf, $bh(x) = 0$ and internal nodes $= 0 = 2^0 - 1$.
- **Inductive step:** For an internal node $x$ with children $L, R$, each child has black-height either $bh(x)$ (if the child is Red) or $bh(x) - 1$ (if Black), hence $\ge bh(x) - 1$. By IH:
  $$|T(x)| = 1 + |T(L)| + |T(R)| \ge 1 + (2^{bh(x)-1} - 1) + (2^{bh(x)-1} - 1) = 2^{bh(x)} - 1$$
- **Height bound:** Since no two Red nodes are adjacent, along any root-to-leaf path of length $h$, at least $h/2$ nodes (excluding root) are Black, so $bh(\text{root}) \ge h/2$. Thus $n \ge 2^{h/2} - 1 \implies h \le 2\log_2(n + 1)$. $\blacksquare$

### Reference Implementation (LLRB Tree + Invariant Verifier)

```js
const RED = true;
const BLACK = false;
const isRed = (h) => Boolean(h && h.color === RED);

function rotateLeft(h) {
  const x = h.right;
  h.right = x.left;
  x.left = h;
  x.color = h.color;
  h.color = RED;
  return x;
}

function rotateRight(h) {
  const x = h.left;
  h.left = x.right;
  x.right = h;
  x.color = h.color;
  h.color = RED;
  return x;
}

function flipColors(h) {
  h.color = RED;
  h.left.color = BLACK;
  h.right.color = BLACK;
}

function putNode(h, key) {
  if (!h) return { key, color: RED, left: null, right: null };
  if (key < h.key) h.left = putNode(h.left, key);
  else if (key > h.key) h.right = putNode(h.right, key);
  if (isRed(h.right) && !isRed(h.left)) h = rotateLeft(h);
  if (isRed(h.left) && isRed(h.left.left)) h = rotateRight(h);
  if (isRed(h.left) && isRed(h.right)) flipColors(h);
  return h;
}

function insertLLRB(root, key) {
  const next = putNode(root, key);
  next.color = BLACK;
  return next;
}

function verifyRB(node) {
  if (!node) return { ok: true, bh: 1, height: 0, count: 0 };
  if (isRed(node.right)) return { ok: false };
  if (isRed(node) && isRed(node.left)) return { ok: false };
  const L = verifyRB(node.left);
  const R = verifyRB(node.right);
  if (!L.ok || !R.ok || L.bh !== R.bh) return { ok: false };
  return {
    ok: true,
    bh: L.bh + (node.color === BLACK ? 1 : 0),
    height: 1 + Math.max(L.height, R.height),
    count: 1 + L.count + R.count,
  };
}

let root = null;
for (let k = 1; k <= 255; k += 1) root = insertLLRB(root, k);
const audit = verifyRB(root);
console.assert(audit.ok && audit.count === 255, "All RB & BST invariants hold");
console.assert(audit.height <= 2 * Math.log2(256), `Height ${audit.height} exceeds 2*log2(256)=16`);
```

</details>

---

## Problem 4 · B-Tree Disk I/O Math & Split-Child Implementation

ပြန်ကြည့်ဖို့ [11](../algorithm-design-review.html#notes/11)

_CLRS 4e_ Ch. 18 (§18.1–18.2) · _Knuth TAOCP_ Vol. 3 §6.2.4

1. စာမျက်နှာ တစ်ခုကို 16 KiB လို့ ယူပါ။ နမူနာတွက်ဖို့ အခြား အသုံးစရိတ် ခဏချန်ပြီး key နဲ့ pointer တစ်တွဲကို 16 bytes သတ်မှတ်ရင် $2t=1024$ ဖြစ်မယ်။ $N=10^{12}$ ခုမှာ အမြစ်ကနေ အရွက်အထိ အများဆုံး ဘယ်နှဆင့် ဆင်းရမလဲ။ အမြစ်ကို ကြိုမဖတ်ထားရင်ရော၊ ဖတ်ထားရင်ရော disk page ဘယ်နှခုအထိ ဖတ်ရမလဲ။
2. အခု စာရွက်ပေါ်မှာ ဆွဲဖို့ minimum degree $t=3$ ထားပါ။ ၁ ကနေ ၆၀ အထိ တစ်ခုချင်း ထည့်ပြီး `insert`၊ `splitChild`၊ `search` ကို စမ်းပါ။ ခွဲပြီးတိုင်း key တွေ စီလျက်သား ဖြစ်ရမယ်။ သားအရေအတွက်၊ အနည်းဆုံးနဲ့ အများဆုံး key အရေအတွက်၊ အရွက်တွေ အနက်တူမတူပါ စစ်ပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. အမြစ်ကို အနက် သုညက စရေပါ။ $\log_2 512 = 9$။ အမြစ်ပါ ဖတ်ရင် အနက်ထက် တစ်မျက်နှာ ပိုမယ်။
2. CLRS §18.2 Single-pass proactive split: Root ပြည့်နေလျှင် (`keys.length === 2*t - 1`) Root အသစ်တည်ဆောက်ပြီး `splitChild(newRoot, 0)` လုပ်ပါ။ ဆင်းသွားချိန် ကလေးပြည့်နေတိုင်း အရင်ခွဲပြီးမှ ဆင်းပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

`splitChild(parent, i)` တွင် ပြည့်နေသော Child `y` (`2t-1` keys) ၏ အလယ် key `y.keys[t - 1]` ကို `parent.keys` ထဲ `i` နေရာသို့ တင်ပေးပြီး၊ ညာဘက် `t-1` keys (နှင့် internal ဖြစ်လျှင် ညာဘက် `t` children) ကို Node အသစ် `z` ထဲ ပြောင်းထည့်ပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Disk I/O Height Bound Proof (CLRS Theorem 18.1)

Each non-root node holds at least $t-1$ keys. Each non-root internal node has at least $t$ children. A nonempty root holds at least one key and an internal root has at least two children. At each depth $1\le d\le h$, there are at least $2t^{d-1}$ nodes.
$$N \ge 1 + (t - 1) \sum_{d=1}^{h} 2 t^{d-1} = 1 + 2(t^h - 1) = 2t^h - 1 \implies h \le \log_t \left(\frac{N + 1}{2}\right)$$
With $t=512$ and $N=10^{12}$, the bound is about $4.32$, so the integer height is at most 4. That means at most five page reads on a cold path or four with a cached root. Actual page traffic depends on the storage layout and cache.

### Reference Implementation (CLRS B-Tree Insert + Split + Audit)

```js
class BTree {
  constructor(t = 2) {
    if (!Number.isInteger(t) || t < 2) throw new RangeError("Minimum degree must be at least 2");
    this.t = t;
    this.root = { leaf: true, keys: [], children: [] };
  }
  splitChild(parent, i) {
    const t = this.t;
    const y = parent.children[i];
    const z = { leaf: y.leaf, keys: y.keys.splice(t), children: [] };
    const median = y.keys.pop(); // index t - 1
    if (!y.leaf) z.children = y.children.splice(t);
    parent.keys.splice(i, 0, median);
    parent.children.splice(i + 1, 0, z);
  }
  insertNonFull(x, k) {
    let i = x.keys.length - 1;
    if (x.leaf) {
      while (i >= 0 && k < x.keys[i]) i -= 1;
      x.keys.splice(i + 1, 0, k);
    } else {
      while (i >= 0 && k < x.keys[i]) i -= 1;
      i += 1;
      if (x.children[i].keys.length === 2 * this.t - 1) {
        this.splitChild(x, i);
        if (k > x.keys[i]) i += 1;
      }
      this.insertNonFull(x.children[i], k);
    }
  }
  insert(k) {
    if (this.search(k)) return; // This exercise stores a set of distinct keys.
    const r = this.root;
    if (r.keys.length === 2 * this.t - 1) {
      const s = { leaf: false, keys: [], children: [r] };
      this.root = s;
      this.splitChild(s, 0);
      this.insertNonFull(s, k);
    } else {
      this.insertNonFull(r, k);
    }
  }
  search(k, x = this.root) {
    let i = 0;
    while (i < x.keys.length && k > x.keys[i]) i += 1;
    if (i < x.keys.length && k === x.keys[i]) return true;
    return x.leaf ? false : this.search(k, x.children[i]);
  }
  audit(x = this.root, depth = 0, lo = -Infinity, hi = Infinity) {
    const count = x.keys.length;
    const min = x === this.root ? (x.leaf ? 0 : 1) : this.t - 1;
    console.assert(count >= min && count <= 2 * this.t - 1, "Key count invariant");
    for (const [i, key] of x.keys.entries()) {
      console.assert((x.keys[i - 1] ?? lo) < key && key < hi, "Subtree order");
    }
    console.assert(x.children.length === (x.leaf ? 0 : count + 1), "Child count");
    if (x.leaf) return depth;
    const depths = x.children.map((child, i) =>
      this.audit(child, depth + 1, x.keys[i - 1] ?? lo, x.keys[i] ?? hi),
    );

    console.assert(
      depths.every((d) => d === depths[0]),
      "All leaves at uniform depth",
    );
    return depths[0];
  }
}

const bt = new BTree(3);
for (let k = 1; k <= 60; k += 1) {
  bt.insert(k);
  bt.audit();
}
bt.insert(20);
const h = bt.audit();
console.assert(h <= Math.floor(Math.log(30.5) / Math.log(3)), `B-Tree height bound h=${h}`);
for (let k = 1; k <= 60; k += 1) console.assert(bt.search(k), `Missing ${k}`);
console.assert(!bt.search(61), "Non-existent rejected");
```

</details>

---

## Problem 5 · Union-Find Size-Rank Lemma & Dynamic Connected-Components Engine

ပြန်ကြည့်ဖို့ [12](../algorithm-design-review.html#notes/12)

_CLRS 4e_ Ch. 19 · _Tarjan (1983)_ Ch. 2 · _Sedgewick & Wayne_ §1.5

1. **Size-Rank Induction Lemma:** Union by Rank (Path Compression မပါသေးဘဲတောင်) တွင် Rank $r$ ရှိသော Root တိုင်း၏ Tree တွင် Node အနည်းဆုံး $2^r$ ခု ရှိကြောင်း Induction ဖြင့် သက်သေပြပြီး၊ ထို့ကြောင့် မည်သည့် Tree ၏ အမြင့်မဆို $\le \lfloor \log_2 n \rfloor$ ဖြစ်ကြောင်း ပြပါ။
2. **Production DSU Engine:** Iterative Path Compression (Stack overflow ကင်းစေရန် Two-pass halving/compression) + Union by Rank ဖြင့် `DisjointSet` class ကို ရေးပြီး Dynamic Connectivity query (Kruskal MST / Network Partition detection / Accounts Merge) တွင် Connected Components အရေအတွက်ကို $O(\alpha(n))$ amortized ဖြင့် အချိန်နှင့်တစ်ပြေးညီ ခြေရာခံပါ။

<details>
<summary>အရိပ်အမြွက် ၁</summary>

1. Rank သည် တူညီသော Rank $r-1$ ရှိသည့် Root နှစ်ခု ပေါင်းမှသာ $r$ သို့ တိုးသည်။ Induction Hypothesis အရ တစ်ခုစီတွင် Node $\ge 2^{r-1}$ ရှိသဖြင့် ပေါင်းလဒ် $\ge 2^{r-1} + 2^{r-1} = 2^r$!
2. Iterative Path Compression: `let r = x; while (parent[r] !== r) r = parent[r];` ဖြင့် Root `r` ကို အရင်ရှာပြီး၊ ဒုတိယ loop ဖြင့် `x` မှ `r` လမ်းတစ်လျှောက် Node တိုင်း၏ `parent` ကို `r` တိုက်ရိုက် ချိတ်ပေးပါ။

</details>

<details>
<summary>အရိပ်အမြွက် ၂</summary>

`components` counter ကို `n` မှ စထားပြီး `union(a, b)` တွင် `ra !== rb` ဖြစ်၍ တကယ်ပေါင်းလိုက်မှ `components -= 1` လုပ်ပါ။

</details>

<details>
<summary>ကိုယ်တိုင် စမ်းပြီးမှ အဖြေ ကြည့်ပါ</summary>

### Size-Rank Induction Proof (CLRS Lemma 19.4)

**Claim:** Every tree root of rank $r$ has at least $2^r$ nodes.

- **Base case ($r = 0$):** A freshly created singleton set has $1 = 2^0$ node.
- **Inductive step:** A root's rank increases ONLY when two distinct trees of equal rank $r - 1$ are united (and path compression never changes ranks or removes nodes from a root's set). By IH, each tree has $\ge 2^{r-1}$ nodes, so the combined tree has $\ge 2^{r-1} + 2^{r-1} = 2^r$ nodes.
- **Height bound:** Since total nodes $n \ge 2^r$, every rank satisfies $r \le \lfloor \log_2 n \rfloor$. Adding Path Compression drops $m$ operations from $O(m \log n)$ all the way down to Tarjan's $O(m \, \alpha(n))$, where $\alpha(n) \le 4$ for every $n \le 2^{65536}$! $\blacksquare$

### Reference Implementation (Iterative Path Compression + Union by Rank)

```js
class DisjointSet {
  constructor(n) {
    this.parent = Int32Array.from({ length: n }, (_, i) => i);
    this.rank = new Uint8Array(n);
    this.components = n;
  }
  find(x) {
    let r = x;
    while (this.parent[r] !== r) r = this.parent[r];
    while (this.parent[x] !== r) {
      const next = this.parent[x];
      this.parent[x] = r;
      x = next;
    }
    return r;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return false;
    if (this.rank[ra] < this.rank[rb]) this.parent[ra] = rb;
    else if (this.rank[ra] > this.rank[rb]) this.parent[rb] = ra;
    else {
      this.parent[rb] = ra;
      this.rank[ra] += 1;
    }
    this.components -= 1;
    return true;
  }
  connected(a, b) {
    return this.find(a) === this.find(b);
  }
}

const dsu = new DisjointSet(8);
console.assert(dsu.union(0, 1) && dsu.union(1, 2) && dsu.union(2, 3), "Merge 0..3");
console.assert(!dsu.union(0, 3), "Cycle detected & rejected");
console.assert(dsu.components === 5, "5 components left");
console.assert(dsu.union(4, 5) && dsu.union(3, 4), "Bridge clusters");
console.assert(dsu.connected(0, 5) && !dsu.connected(0, 7), "Exact connectivity");
console.assert(dsu.parent[0] === dsu.find(5), "Path compression flattened parent pointer");
```

</details>

---

## Module 3 · ကိုယ့်ကိုယ်ကို စစ်မယ်

- [ ] Dynamic Table တွင် Shrink-at-$1/2$ ဘာကြောင့် Thrash ဖြစ်ပြီး Shrink-at-$1/4$ က ဘာကြောင့် $O(1)$ Amortized ဖြစ်ကြောင်း Potential Function ဖြင့် သက်သေပြနိုင်ပြီ။
- [ ] Potential Method ဖြင့် Two-Stack Queue သို့မဟုတ် Binary Counter ကို ကိုယ်တိုင် ခွဲခြမ်းစိတ်ဖြာနိုင်ပြီ။
- [ ] Red-Black Tree Black-Height Induction နှင့် Left-Leaning Red-Black Insertion ကို ရေးနိုင်ပြီ။
- [ ] B-tree အမြင့်နဲ့ အမြစ် ကြိုဖတ်ထားမှုအပေါ် မူတည်ပြီး စာမျက်နှာ ဘယ်နှခု ဖတ်ရမလဲ တွက်နိုင်တယ်။
- [ ] Union-Find Iterative Path Compression + Rank Lemma ကို ကိုယ်တိုင် အလွတ်ရေးနိုင်ပြီ။

[အပတ်စဉ် အစီအစဉ်](./README.md) · [စာအုပ်ပွဲ](./festival.md) · [မူရင်း ဖတ်စရာ](../algorithm-design-reference.md)
