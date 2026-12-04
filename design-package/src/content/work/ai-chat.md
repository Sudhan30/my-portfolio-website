---
subtitle: "A self-hosted chat agent that checks whether it needs live data before it speaks, and keeps its database tools behind a boundary."
date: "2026-09-27"
references:
  - title: "Building an AI Chat System with Practical Memory, Search, and Multimodal Intelligence"
    url: "https://blog.sudharsana.dev/post/building-ai-chat-system"
    date: "2026-02-05"
figure: decide-answer
group: personal
order: 1
headline: "Grounded AI chat agent"
role: "I built this self-hosted chat agent and run it myself."
roleShort: "Built it and run it myself"
alternatives:
  - "Answer from the model alone"
  - "Require a tool for live questions"
outcomes:
  - label: "Score that requires a tool"
    value: "3"
    qualifier: "when a live subject fires"
    evidence: self-reported
updated: "2026-12-04"
domains:
  - "Agents"
  - "Grounding"
  - "SQL boundaries"
summary: "I asked my own chat app for the CPU temperature of my server and got a neat table of five pods. Every row was invented."
decision: "Decide whether a tool is needed before the model answers, in plain code that can be tested."
---

### The answer that started it

I asked my own chat app for the CPU temperature of my server. It replied with a neat table of five pods, their namespaces, and their restart counts. Every row was invented. No tool had been called, and nothing in the system had asked whether one should be.

### A gate before the model speaks

Now every question is scored before any model call. A live subject or a metric adds two points. Words like “my” or “right now” add two. State verbs add one. Framing like “explain” takes two away. A tool is required when a live subject fires and the score reaches three.

It is a word list and some arithmetic, with no network calls, so it can be tested exhaustively for free.

The threshold leans toward calling a tool on purpose. An unnecessary call costs a fraction of a second. A confident, invented answer about my own infrastructure costs far more.

### Knowing what it cannot see

Some questions point at things no tool can read. Asked how many alerts fired last week, the agent says it has no tool that can see alerts, instead of answering with pod counts. That refusal is a designed path in the graph, not a model’s mood.

### A boundary the model cannot talk its way past

The SQL tool began as a separate text-to-SQL experiment and is now one of the agent’s tools. Its boundary lives outside the model: SELECT or WITH only, no comments, no stacked statements, every query wrapped with a row limit, all of it inside a read-only transaction with a ten second timeout. Rows are redacted before the model reads them.

Asked to delete spam comments, the model can propose the query. The boundary turns it down.

### Memory with a budget

Long conversations get a rolling summary every ten messages: detailed at first, briefer after fifty. Recent messages stay close. The model gets enough to keep going without the whole history on every turn.

### Measured, not assumed

Changes run against a tiered set of test questions. Some have a checkable right answer. Some have no tool that could answer them, where saying so is correct. Some are plain conversation, where calling a tool is wrong. Scoring follows fixed rules, not another model’s opinion.
