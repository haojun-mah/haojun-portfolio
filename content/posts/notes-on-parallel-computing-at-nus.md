---
title: "Notes on Parallel Computing at NUS"
date: "2026-11-20"
author: "Hao Jun"
tags: ["parallel-computing", "nus"]
excerpt: "Reflections on specialising in parallel computing: what makes concurrent code hard, and why the mental models matter more than the syntax."
---

# Notes on Parallel Computing at NUS

Specialising in parallel computing at NUS has been a study in the gap between *correct-looking* and *correct*.

## Why concurrent code is hard

Sequential code fails loudly: an exception, a wrong output. Concurrent code fails quietly, and usually only under load. A race condition can survive thousands of test runs and then surface in production on a Tuesday afternoon.

Some rules of thumb I keep coming back to:

1. **Shared mutable state is the enemy.** Every piece of state two threads can touch at once is a bug waiting for a scheduler.
2. **Reason in invariants, not steps.** Instead of "first A happens, then B", ask what must be true at every instant.
3. **Measure before optimising.** The bottleneck is rarely where intuition puts it.

## Tools of the trade

OpenMP for loop-level parallelism, MPI for distributed memory, and CUDA when the data is embarrassingly parallel and large. Each has the same core lesson: the hard part isn't making things run at the same time — it's making them *coordinate* without stepping on each other.

The syntax is the easy part. The mental models are what take time.
