---
subtitle: "An open source probe that tells an agent whether a response is current, not just available."
date: "2026-04-02"
group: personal
order: 2
headline: "freshprobe: a data freshness probe for agents"
role: "I built and published freshprobe, an open source probe."
roleShort: "Built and published freshprobe"
alternatives:
  - "Always pick a side"
  - "Answer UNKNOWN when signals disagree"
outcomes:
  - label: "Share of fresh signals that reads FRESH"
    value: "70%+"
    qualifier: "30% or less reads STALE, and anything between reads UNKNOWN"
    evidence: public
    href: "https://github.com/Sudhan30/freshprobe"
updated: "2026-12-04"
domains:
  - "Data freshness"
  - "Tooling"
  - "Evidence"
figure: fresh-vote
summary: "An agent asks an API for flight prices and gets HTTP 200. The fare changed three hours ago."
decision: "Answer UNKNOWN when the signals disagree, instead of guessing."
source: "https://github.com/Sudhan30/freshprobe"
references:
  - title: "freshprobe repository on GitHub"
    url: "https://github.com/Sudhan30/freshprobe"
---

### Up is not the same as current

Nothing in an HTTP status code says whether the data behind it has changed.

### Four signals, one vote

freshprobe reads the cache headers, fingerprints the body across repeated requests, checks that latency is steady, and compares the data’s age with a policy: 60 seconds for a real-time API, 24 hours for static content. Each signal votes.

### Say UNKNOWN

Between the FRESH and STALE thresholds, freshprobe answers UNKNOWN and lowers its confidence. A probe that always picks a side is easier to use, and it is wrong in exactly the cases that matter.

Try “A static file” above. Two signals vote each way, and the honest answer is that it does not know.

### Built to be called by agents

It is a single Go binary that runs as a command-line tool, an MCP server, or an HTTP service. The same inputs always produce the same verdict, so an agent can build on it.
