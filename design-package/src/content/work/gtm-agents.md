---
title: "The buyer the agent missed"
subtitle: "Northwind checked pricing, requested a demo and placed a larger order. When the seller asked who to call, the agent left Northwind off the list."
date: "2026-10-02"
status: draft
group: professional
order: 3
illustration: agents
figure: ask-account
category: "Enterprise AI"
summary: "A sales agent finds a buyer when it can connect pricing visits, a demo request and a larger order to the same company."
decision: "I linked account activity before the agent saw it, using the same definitions as our revenue reports."
sourceLabel: "Explore the account matching demo"
evidenceLabel: "Enterprise engineering"
evidenceNote: "The demo uses fictional accounts and buying signals."
caption: "The example uses fictional accounts and buying signals."
closing: "A seller should be able to ask “Why this company?” and get an answer they can check."
displayLabel: "Enterprise AI"
---

## How a buyer disappears

Suppose a company visits the pricing page under its trading name. Someone requests a demo under the legal name. A branch places a larger order under a local account.

A seller would want to know all of that before picking up the phone. But if the agent checks each record separately, none shows enough activity to make the call list.

## What I changed

I built sales and marketing agents that answer questions about accounts. The most important decision came before the model received a question. I connected activity to the organization it belonged to, using the same account definitions we used for revenue reporting.

There’s a risk in going too far. A similar name can belong to a different business. That’s why I wanted sellers to see the activity behind each recommendation and check it for themselves.

## What the seller can do next

“Call Northwind” leaves the seller to figure out why. “Northwind asked for a demo after checking pricing” gives them a reason to reach out and a way to open the conversation.

Marketing needs a different answer. When the question is who might be drifting away, the marketing agent looks for slowing orders, unopened emails and an approaching renewal.
