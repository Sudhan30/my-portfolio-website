---
subtitle: "How I built the customer identity foundation that turns tens of millions of source records into one picture of 1.8 million organizations."
date: "2026-10-02"
group: professional
order: 1
headline: "Customer identity resolution"
role: "I built the customer identity foundation and treated retention and deletion as part of the same system as matching. More than 150 people across sales, marketing, and fraud work from it, and the go-to-market agents stand on it."
roleShort: "Built the customer identity foundation"
alternatives:
  - "Loose matching, where two different businesses with similar names become one customer"
  - "Strict matching, where the same company stays split by an abbreviation or an old address"
  - "A balanced setting that keeps both mistakes rare"
outcomes:
  - label: "Distinct organizations"
    value: "1.8M"
    qualifier: "from tens of millions of source records"
    evidence: self-reported
  - label: "People who work from the shared picture"
    value: "150+"
    qualifier: "across sales, marketing, and fraud"
    evidence: self-reported
updated: "2026-12-04"
domains:
  - "Data architecture"
  - "Identity"
  - "Governance"
figure: resolve-records
summary: "Every team had its own version of the same company, and they did not agree on how many customers the business had. I built the customer identity foundation that brings those pieces together."
decision: "Treat matching as a dial with two kinds of mistake, and make deletion part of the same system. Wrongly merging two businesses is worse than leaving a duplicate, because nobody notices it."
---

### The same company, written five ways

Northwind Traders Inc. in one system. NORTHWIND TRADERS in another. Northwind Trading Co. at a new address after a move.

### One golden record

Tens of millions of source records resolve into 1.8 million distinct organizations, and more than 150 people across sales, marketing, and fraud work from that shared picture.

It is also the base the go-to-market agents stand on.

### The judgment: where to draw the line

Matching is a dial, not a switch. Set it loose and two different businesses with similar names become one customer. That mistake is worse than a duplicate, because nobody notices it. Set it strict and the same company stays split by an abbreviation or an old address.

Try the strictness control above. The right setting keeps both mistakes rare, and the cost of each one decides which way to lean.

### Identity is a lifecycle

A record keeps changing after its first match. Companies move, merge, and ask to be forgotten. When a source record has to go, the shared picture has to change with it.

### Making it useful

Industry classification, lead segmentation, and routing sit on top of the identity. They answer everyday questions: which team should follow up, what an account needs, and where an opportunity belongs.
