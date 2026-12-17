# Algorithm Analysis & Design (Burmese Masterclass) — Companion Proof & Coding Workbooks

> **Master Syllabus:** [algorithm-design-course.md](../algorithm-design-course.md) (42 narrated lessons across Modules 0–8: 14 focused Module 0 math lessons + 28 core algorithm masterclasses)
> **Workbook Suite:** **9 Workbooks · 45 Graded Problems** (5 per module: `★` Warm-Up $\to$ `★★` Formal Proof $\to$ `★★★` Coding & Invariants $\to$ `★★★★` CS Honors Challenge $\to$ `★★★★★` Senior Production Engineering)

---

## ဘယ်လို လေ့ကျင့်မလဲ — The 3-Pass Mastery Protocol (6-YOE Engineer Edition)

ဗီဒီယို သင်ခန်းစာများ ကြည့်ရုံဖြင့် သင်္ချာသက်သေပြချက်နှင့် Algorithm Design ကို ကျွမ်းကျင်မလာပါ။ Module တစ်ခုစီ၏ Studio သင်ခန်းစာများ ပြီးဆုံးတိုင်း သက်ဆိုင်ရာ Workbook ကို အောက်ပါ စည်းမျဉ်းဖြင့် ဖြေဆိုပါ —

1. **Pen & Paper First (၂၀ မိနစ် စည်းမျဉ်း):** ပုစ္ဆာတစ်ပုဒ်ချင်းစီကို Hint မဖွင့်ဘဲ စာရွက်ပေါ်တွင် ဂဏန်းချတွက်ခြင်း၊ Counterexample ရှာခြင်း၊ Invariant ရေးခြင်း အနည်းဆုံး ၂၀ မိနစ် ကြိုးစားပါ။
2. **Graduated Scaffolding:** ပိတ်မိမှ `💡 Hint 1` ကို ဖွင့်ပါ — `🧭 Hint 2` မဖွင့်ခင် ၁၀ မိနစ် ထပ်စဉ်းစားပါ။
3. **Run & Break the Code:** ကုဒ်ပုစ္ဆာတိုင်းကို `bun` သို့မဟုတ် `node` ဖြင့် ကိုယ်တိုင် ရေးစမ်းပြီး Edge case များ (empty input, all-equal keys, negative weights, disconnected graphs, overflow) ကို ဖျက်ကြည့်ပြီးမှ `✅ Full Solution` နှင့် တိုက်ဆိုင်စစ်ဆေးပါ။

---

## Complete 9-Workbook Index (45 Graded Problems)

| Module | Workbook                       | Linked Studio Lessons   | Core Proof & Coding Drills (5 Problems Each)                                                                                                                                                                                                           | Est. Time |
| :----: | :----------------------------- | :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------: |
| **M0** | [module-00.md](./module-00.md) | `algo-00a` – `algo-00n` | Contrapositive & Quantifiers · Strong Induction (3 & 7 Stamps) · Telescoping/Perturbation/Harmonic · Dependent Linearity of Expectation · Safe Modulo / Half-Spaces / Complex Rotation · Sets/Bitmasks / Bounds / Recurrences / Graphs & Trees         |  4–5 hrs  |
| **M1** | [module-01.md](./module-01.md) | `algo-01` – `algo-04`   | Selection Sort Loop Invariant · Explicit $(c_1,c_2,n_0)$ & $\log_2(n!)$ · Overflow-Safe Binary Search & Kadane · Master Theorem Gap $n/\log n$ · Adversary MinMax & LSD Radix Sort                                                                     |  3–4 hrs  |
| **M2** | [module-02.md](./module-02.md) | `algo-05` – `algo-08`   | QuickSort $\frac{2}{j-i+1}$ Proof · 3-Way DNF QuickSort + $O(\log n)$ Stack · BFPRT Group-5 vs Group-3 · Floyd $O(n)$ Build-Heap & $k$-Way Merge · Universal Hashing Proof & FKS Perfect Hash                                                          |  3–4 hrs  |
| **M3** | [module-03.md](./module-03.md) | `algo-09` – `algo-12`   | Dynamic Table Hysteresis (Shrink $1/2$ vs $1/4$) · Two-Stack Queue Potential Proof · RB Black-Height & LLRB Tree · B-Tree Disk I/O & `splitChild` · Union-Find Size-Rank Lemma & Engine                                                                |  3–4 hrs  |
| **M4** | [module-04.md](./module-04.md) | `algo-13` – `algo-15`   | Breaking 3 Plausible Greedy Rules · Stays-Ahead & EDD Exchange Proofs · Huffman Greedy-Choice & Codec · Belady vs $k$-Competitive LRU · Matroid Axioms & DSU Deadline Scheduler                                                                        |  3–4 hrs  |
| **M5** | [module-05.md](./module-05.md) | `algo-16` – `algo-19`   | Longest Simple Path Optimal-Substructure Failure · Weighted Interval Scheduling · $O(\min(m,n))$ Edit Distance & $O(n\log n)$ LIS · 0/1 Knapsack Pseudo-Poly & Matrix Chain · Tree MWIS & Held-Karp TSP                                                |  4–5 hrs  |
| **M6** | [module-06.md](./module-06.md) | `algo-20` – `algo-23`   | DFS Back-Edge $\iff$ Cycle & DAG Post-Order · Kosaraju Lemma & $O(V+E)$ 2-SAT · Cut Property, MST $\ne$ SPT & $k$-Clustering · `+K` Shift Trap & Bellman-Ford FX Arbitrage · Johnson Reweighting & Consistent A*                                       |  4–5 hrs  |
| **M7** | [module-07.md](./module-07.md) | `algo-24` – `algo-26`   | Max-Flow Min-Cut Weak/Strong Duality · Max Bipartite Matching Reduction · KMP $\Phi=q$ Potential Proof & Prefix Trie · Lamé GCD Bound & BigInt RSA Engine · Cooley-Tukey FFT BigInt Multiplier                                                         |  4–5 hrs  |
| **M8** | [module-08.md](./module-08.md) | `algo-27` – `algo-28`   | Diagnosing 4 Complexity Fallacies · $\text{VC} \le_P \text{Set Cover}$ Reduction & Certifier · LP Strong Duality & Complementary Slackness · Greedy VC Failure, $H_n$ Set Cover & 2-Approx TSP · Derandomized $7/8$ MAX-3-SAT & Exact FPT Vertex Cover |  4–5 hrs  |

---

## Suggested 12-Week Study Roadmap (Working Senior Engineer Pace — ~5–6 hrs/week)

- **Weeks 1–2:** Module 0 (`algo-00a`–`00n`) + [Workbook 0](./module-00.md) — Rebuild discrete math & proof fluency step by step from scratch.
- **Weeks 3–4:** Module 1 (`algo-01`–`04`) + [Workbook 1](./module-01.md) — Master invariants, recurrences, and lower bounds.
- **Week 5:** Module 2 (`algo-05`–`08`) + [Workbook 2](./module-02.md) — Randomization, linear selection, heaps, and HashDoS defense.
- **Week 6:** Module 3 (`algo-09`–`12`) + [Workbook 3](./module-03.md) — Potential analysis, RB-trees, B-trees, and Union-Find.
- **Week 7:** Module 4 (`algo-13`–`15`) + [Workbook 4](./module-04.md) — Greedy counterexamples, exchange proofs, and matroids.
- **Weeks 8–9:** Module 5 (`algo-16`–`19`) + [Workbook 5](./module-05.md) — DAG DP, sequences, intervals, trees, and bitmasks.
- **Week 10:** Module 6 (`algo-20`–`23`) + [Workbook 6](./module-06.md) — SCC/2-SAT, MST clustering, Bellman-Ford arbitrage, Johnson & A*.
- **Week 11:** Module 7 (`algo-24`–`26`) + [Workbook 7](./module-07.md) — Max-flow reductions, KMP/Tries, RSA, and FFT.
- **Week 12:** Module 8 (`algo-27`–`28`) + [Workbook 8](./module-08.md) — NP-completeness reductions, LP duality, and provable approximations.
