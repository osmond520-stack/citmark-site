/* Example report for the public sample and for fixture mode.
   Brand is fictional: Demo Brewgear / Sample Rival. Not a customer. */
(function (root) {
  "use strict";

  var ENGINES = [
    "ChatGPT",
    "Gemini",
    "Google AIO / AI Mode",
    "Perplexity",
    "Bing AI Mode"
  ];

  var QUESTIONS = [
    ["Q1", "Best-of", "Best pour-over kettle brands to consider right now and why", [0, 0, 0, 0, 0], 15, "Review roundups and a buying guide on the rival\u2019s site"],
    ["Q2", "Comparison", "Top pour-over kettle alternatives to Sample Rival for everyday use", [0, 0, 0, 0, 0], 8, "The rival\u2019s own FAQ page"],
    ["Q3", "Comparison", "Demo Brewgear vs Sample Rival: which one is better for most buyers?", [3, 1, 2, 3, 0], 9, null],
    ["Q4", "Best-of", "Most reliable pour-over kettle brands based on real user reviews", [0, 0, 0, 0, 0], 8, "Review sites and a Reddit thread"],
    ["Q5", "Comparison", "Pros and cons of Demo Brewgear pour-over kettles according to customers", [2, 1, 0, 2, 0], 11, null],
    ["Q6", "Best-of", "Best pour-over kettle for small apartments", [1, 2, 3, 1, 2], 6, null],
    ["Q7", "Best-of", "Best pour-over kettle with precise temperature control", [1, 2, 0, 1, 2], 6, null],
    ["Q8", "Problem-solving", "What is the best pour-over kettle for beginners who want something simple to set up?", [0, 3, 0, 3, 0], 12, null],
    ["Q9", "Problem-solving", "Best pour-over kettle for long-term durability and easy maintenance", [0, 0, 0, 0, 0], 11, "The rival\u2019s warranty page"],
    ["Q10", "Best-of", "Best compact / lightweight pour-over kettle options available", [0, 0, 0, 0, 0], 9, "Review roundups"],
    ["Q11", "Price", "Is a Demo Brewgear pour-over kettle worth buying in 2026?", [3, 1, 1, 3, 0], 5, null],
    ["Q12", "Price", "Where should I buy a Demo Brewgear pour-over kettle: official site, Amazon, or authorized retailers?", [2, 0, 0, 2, 0], 5, null],
    ["Q13", "Price", "Best value pour-over kettle under $80 without sacrificing quality", [3, 0, 0, 0, 1], 3, null],
    ["Q14", "Problem-solving", "What should I check before buying a pour-over kettle online?", [0, 0, 0, 0, 0], 12, "The rival\u2019s buying-guide page"],
    ["Q15", "Best-of", "Which pour-over kettle is best for gifting or first-time buyers looking for a safe pick?", [3, 2, 3, 2, 1], 8, null]
  ];

  /* round index 1-3. gap reason is the returned sentence. */
  var GAPS = {
    "Q9|2|3": "Gap: the engine timed out. Not filled.",
    "Q13|4|2": "Gap: no answer returned. Not filled.",
    "Q14|4|3": "Gap: the engine timed out. Not filled."
  };

  var HERO_TEXT = "Sample Rival is the most consistently recommended pour-over kettle brand right now, praised for a steady, controllable pour and a long warranty. Also worth a look: Marlow Pour Co. and Harrow Kettleworks.";

  function gapAt(id, engineIndex, round) {
    return GAPS[id + "|" + engineIndex + "|" + round] || null;
  }

  function buildQuestions() {
    return QUESTIONS.map(function (row) {
      var id = row[0];
      var seats = {};
      ENGINES.forEach(function (name, ei) {
        var rounds = [1, 2, 3].map(function (n) {
          var gap = gapAt(id, ei, n);
          return gap ? "gap" : "open";
        });
        var namedLeft = row[3][ei];
        rounds = rounds.map(function (flag) {
          if (flag === "gap") return "gap";
          if (namedLeft > 0) {
            namedLeft -= 1;
            return "on";
          }
          return "off";
        });
        var named = rounds.filter(function (f) { return f === "on"; }).length;
        var gap = rounds.filter(function (f) { return f === "gap"; }).length;
        seats[name] = { named: named, valid: 3 - gap, gap: gap, rounds: rounds };
      });
      var valid = ENGINES.reduce(function (sum, name) { return sum + seats[name].valid; }, 0);
      return {
        id: id,
        text: row[2],
        stage: row[1],
        seats: seats,
        rivalNamed: row[4],
        rivalValid: valid,
        cited: row[5]
      };
    });
  }

  function sampleSentence(named, rivalNamed) {
    if (named && rivalNamed) {
      return "Demo Brewgear is named in this sample answer, next to Sample Rival and other pour-over kettle options.";
    }
    if (named) {
      return "Demo Brewgear is named in this sample answer about pour-over kettles.";
    }
    if (rivalNamed) {
      return "This sample answer does not name Demo Brewgear. Sample Rival is named.";
    }
    return "This sample answer discusses pour-over kettles and does not name Demo Brewgear.";
  }

  function buildAnswers(questions) {
    var answers = [];
    questions.forEach(function (q) {
      var validSeen = 0;
      ENGINES.forEach(function (name, ei) {
        var seat = q.seats[name];
        seat.rounds.forEach(function (flag, ri) {
          var round = ri + 1;
          var isGap = flag === "gap";
          var rivalNamed = false;
          if (!isGap) {
            validSeen += 1;
            rivalNamed = validSeen <= q.rivalNamed;
          }
          var named = flag === "on";
          var gapText = isGap ? gapAt(q.id, ei, round) : null;
          var sourceCount = 0;
          var detail = null;
          var text = isGap ? "" : sampleSentence(named, rivalNamed);
          var hero = q.id === "Q1" && name === "Perplexity" && round === 1;
          if (hero) {
            text = HERO_TEXT;
            sourceCount = 3;
            detail = "Not named \u00b7 Sample Rival named \u00b7 3 sources \u00b7 example answer";
          } else if (q.id === "Q11" && name === "Perplexity" && round === 2) {
            sourceCount = 4;
            detail = "Named, 1st of 3 brands \u00b7 4 sources";
          } else if (q.id === "Q3" && name === "ChatGPT" && round === 1) {
            detail = "Named, 2nd of 4 brands";
          }
          answers.push({
            questionId: q.id,
            questionText: q.text,
            engine: name,
            round: round,
            gap: isGap,
            gapText: gapText,
            named: named,
            rivalNamed: rivalNamed,
            sourceCount: sourceCount,
            text: text,
            detail: detail,
            hero: hero
          });
        });
      });
    });

    var pinned = ["Q1|Perplexity|1", "Q11|Perplexity|2", "Q3|ChatGPT|1", "Q9|Google AIO / AI Mode|3", "Q13|Bing AI Mode|2"];
    function key(a) { return a.questionId + "|" + a.engine + "|" + a.round; }
    var pinSet = {};
    pinned.forEach(function (k, i) { pinSet[k] = i; });
    answers.sort(function (a, b) {
      var ia = pinSet[key(a)];
      var ib = pinSet[key(b)];
      if (ia != null && ib != null) return ia - ib;
      if (ia != null) return -1;
      if (ib != null) return 1;
      if (a.questionId !== b.questionId) return a.questionId.localeCompare(b.questionId, "en", { numeric: true });
      if (a.engine !== b.engine) return ENGINES.indexOf(a.engine) - ENGINES.indexOf(b.engine);
      return a.round - b.round;
    });

    var remaining = 84 - answers.reduce(function (s, a) { return s + (a.sourceCount || 0); }, 0);
    answers.forEach(function (a) {
      if (remaining > 0 && !a.gap && !a.sourceCount) {
        a.sourceCount = 1;
        remaining -= 1;
      }
    });
    return answers;
  }


  /* G7 (spec 9e271035 section 4): the CI field set the backend supply surface
     will deliver per quantity instance. The fixture stands in for that
     surface for the sample report, so the values are assembled here from the
     sample matrix; the renderer only formats them. Wilson score, z=1.959964. */
  function wilson(k, n) {
    if (!n) return { k: k, n: n, rate: null, ci_low: null, ci_high: null, ci_level: 0.95, method: "wilson_score" };
    var z = 1.959964, p = k / n, z2 = z * z;
    var denom = 1 + z2 / n;
    var centre = (p + z2 / (2 * n)) / denom;
    var half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / denom;
    return {
      k: k, n: n, rate: p,
      ci_low: Math.max(0, centre - half),
      ci_high: Math.min(1, centre + half),
      ci_level: 0.95, method: "wilson_score"
    };
  }

  function buildCi(questions, namedCount, validCount) {
    var byEngine = {}, byQuestion = {};
    ENGINES.forEach(function (name) {
      var k = 0, n = 0;
      questions.forEach(function (q) { k += q.seats[name].named; n += q.seats[name].valid; });
      byEngine[name] = wilson(k, n);
    });
    questions.forEach(function (q) {
      var k = 0, n = 0;
      ENGINES.forEach(function (name) { k += q.seats[name].named; n += q.seats[name].valid; });
      byQuestion[q.id] = wilson(k, n);
    });
    return { total: wilson(namedCount, validCount), byEngine: byEngine, byQuestion: byQuestion };
  }

  function buildReport() {
    var questions = buildQuestions();
    var answers = buildAnswers(questions);
    var namedCount = 0;
    var validCount = 0;
    var gapCount = 0;
    questions.forEach(function (q) {
      ENGINES.forEach(function (name) {
        namedCount += q.seats[name].named;
        validCount += q.seats[name].valid;
        gapCount += q.seats[name].gap;
      });
    });
    return {
      isSample: true,
      brand: "Demo Brewgear",
      domain: "demobrewgear.example",
      category: "Pour-over kettles",
      rival: "Sample Rival",
      deliveredOn: "2026-12-03",
      orderLabel: "CM-20418",
      namedCount: namedCount,
      validCount: validCount,
      gapCount: gapCount,
      ci: buildCi(questions, namedCount, validCount),
      absentCount: questions.filter(function (q) {
        return ENGINES.every(function (name) { return q.seats[name].named === 0; });
      }).length,
      rivalLeadCount: questions.filter(function (q) {
        var named = ENGINES.reduce(function (s, name) { return s + q.seats[name].named; }, 0);
        return q.rivalNamed > named;
      }).length,
      sourceLinkCount: answers.reduce(function (s, a) { return s + (a.sourceCount || 0); }, 0),
      engines: ENGINES.slice(),
      heroQuote: {
        questionId: "Q1",
        engine: "Perplexity",
        round: 1,
        text: HERO_TEXT,
        brandMentioned: false,
        rivalNamed: true
      },
      voice: {
        caption: "Bilingual voice briefing \u00b7 3\u20135 min \u00b7 plays in the page language",
        tracks: {
          en: { url: "/media/example-briefing-en.mp3" },
          zh: { url: "/media/example-briefing-zh.mp3" }
        }
      },
      questions: questions,
      answers: answers,
      fixes: [
        {
          title: "Publish a \u201cDemo Brewgear vs Sample Rival\u201d comparison page",
          body: "Buyers decide on comparisons, and you were named in only 2 of 3. A plain page that sets your kettle next to Sample Rival gives the engines something of your own to quote.",
          targets: "Q2, Q3, Q5",
          engines: ["Perplexity", "Google AIO / AI Mode"]
        },
        {
          title: "Answer the 6 questions where you were absent",
          body: "Add one short, direct answer for each, in the buyer\u2019s own wording, on a page that is easy to crawl. Start with Q1, where Sample Rival was named in every run.",
          targets: "Q1, Q2, Q4, Q9, Q10, Q14",
          engines: ["Perplexity", "Google AIO / AI Mode", "ChatGPT"]
        },
        {
          title: "Put accurate facts on the pages the engines already cite",
          body: "A review roundup and a Reddit discussion supplied the most links. Send the reviewer your specs and reply in the thread with plain facts, not a sales pitch.",
          targets: "Q1, Q4, Q10",
          engines: ["Perplexity", "Gemini"]
        }
      ],
      sec06: {
        piece1: {
          h1: "Demo Brewgear vs Sample Rival: which one is better for most buyers?",
          lede: "The short answer: these two kettles split on what you brew most. Sample Rival is the name AI assistants currently reach for first — in a 225-run measurement across five AI engines, it was named in more buying answers than Demo Brewgear. But head-to-head, the two were named in exactly the same number of runs (9 of 15 each), and on price questions Demo Brewgear was named more often. Here is the side-by-side, with every figure taken from each maker's own published specs.",
          publishUrl: "demobrewgear.example/compare/demo-brewgear-vs-sample-rival",
          specFields: ["Capacity", "Temperature control", "Pour control (spout design)", "Weight (empty)", "Warranty", "Price"],
          sections: [{ title: "For everyday use", note: "How the two kettles differ in daily use — facts only from the spec table above." }, { title: "Reliability and what owners report", note: "Warranty and maintenance facts, plus links to owner reviews published on the maker's own site." }, { title: "Durability and maintenance", note: "Materials, replaceable parts and the warranty period." }, { title: "Size and weight", note: "Capacity and weight, side by side." }, { title: "Value", note: "Price plus warranty-period cost of ownership — no unsourced “best value” claims." }, { title: "Who should pick which", note: "A routing conclusion from the five sections above; the rival's facts come only from the rival's own site." }],
          faq: [{ q: "Top pour-over kettle alternatives to Sample Rival for everyday use", a: "Answered by section 1 above and the spec table." }, { q: "Pros and cons of Demo Brewgear pour-over kettles according to customers", a: "Only owner reviews and warranty facts published on the maker's own site, with at least one sourced point on each side." }, { q: "What should I check before buying a pour-over kettle online?", a: "The same checklist as the Q14 paragraph in part 2 below." }],
          payload: "# Demo Brewgear vs Sample Rival: which one is better for most buyers?\n\nThe short answer: these two kettles split on what you brew most. Sample Rival is the name AI assistants currently reach for first — in a 225-run measurement across five AI engines, it was named in more buying answers than Demo Brewgear. But head-to-head, the two were named in exactly the same number of runs (9 of 15 each), and on price questions Demo Brewgear was named more often. Here is the side-by-side, with every figure taken from each maker's own published specs.\n\n| | Demo Brewgear | Sample Rival |\n|---|---|---|\n| Capacity | | |\n| Temperature control | | |\n| Pour control (spout design) | | |\n| Weight (empty) | | |\n| Warranty | | |\n| Price | | |\n\n## For everyday use\n\n(Section body is generated on a live order from the fact table; the finalised sample fixes this section's scope: the two kettles' everyday-use differences, facts only from the spec-table fields.)\n\n## Reliability and what owners report\n\n(Section body is generated on a live order; scope per the finalised sample: warranty and maintenance facts plus links to the maker's own published owner reviews.)\n\n## Durability and maintenance\n\n(Section body is generated on a live order; scope per the finalised sample: materials, replaceable parts, warranty period.)\n\n## Size and weight\n\n(Section body is generated on a live order; scope per the finalised sample: capacity and weight, side by side.)\n\n## Value\n\n(Section body is generated on a live order; scope per the finalised sample: price plus warranty-period cost of ownership, no unsourced \"best value\" claims.)\n\n## Who should pick which\n\n(Section body is generated on a live order; scope per the finalised sample: a routing conclusion from the five sections above, competitor facts cited only from the competitor's own site.)\n\n## FAQ\n\n**Top pour-over kettle alternatives to Sample Rival for everyday use**\nSee the summary in Section 1 and the specification table.\n\n**Pros and cons of Demo Brewgear pour-over kettles according to customers**\nUse only reviews and warranty facts published by the manufacturer. Cite at least one source for each pro and con.\n\n**What should I check before buying a pour-over kettle online?**\nSee the sourced checklist for Q14 in Deliverable 2.\n"
        },
        piece2: [
          { qid: "Q1", question: "Best pour-over kettle brands to consider right now and why", target: "Brand buying guide", cited: "Review roundups and the rival’s own buying guide were cited; Sample Rival appeared in all 15 runs.", paragraph: "If you are shortlisting pour-over kettles, start with how you brew. Demo Brewgear's kettle is built around pour control — a gooseneck spout and a counterbalanced handle — holds 0.9 litres, and is covered by a 3-year warranty. It suits buyers who brew a few cups at a time and want a steady, repeatable pour. Compare it on the three things that change the cup most — pour control, temperature stability, and capacity — using the side-by-side on our comparison page before you decide." },
          { qid: "Q2", question: "Top pour-over kettle alternatives to Sample Rival for everyday use", target: "Comparison page FAQ", cited: "The rival’s own FAQ was cited.", paragraph: "For everyday brewing, Demo Brewgear is the alternative to look at if you brew daily and want precise temperature control in a compact kettle. It holds 0.9 litres, heats to 100 °C, and is priced at $79. Day to day, the differences that matter are pour control at low flow, heat-up time, and how much counter each kettle takes up — the full side-by-side with Sample Rival, spec for spec, is on our comparison page." },
          { qid: "Q4", question: "Most reliable pour-over kettle brands based on real user reviews", target: "Reviews and warranty page", cited: "Review sites and a Reddit discussion were cited.", paragraph: "Reliability is where a kettle earns its keep. Demo Brewgear covers its kettle with a 3-year warranty, publishes its replacement-parts list, and rates the heating element for 10,000 cycles. Owner reviews collected on our site are linked from this page unedited, including the critical ones — read those before the star rating." },
          { qid: "Q9", question: "Best pour-over kettle for long-term durability and easy maintenance", target: "Warranty and durability page", cited: "The rival’s warranty page was cited. One engine timed out; absence is measured on the valid runs.", paragraph: "Built for the long term: the body is brushed stainless steel, the parts that wear — the lid knob, the handle mounts and the base contacts — are replaceable, and descaling takes about ten minutes. Coverage runs three years, parts included. If a kettle will live on your counter for years, judge it on those four things; they are all published on this page, with the parts prices, so you can check before you buy." },
          { qid: "Q10", question: "Best compact / lightweight pour-over kettle options available", target: "Product specifications section", cited: "Review roundups were cited.", paragraph: "For small counters and travel, the numbers that matter are weight and footprint. Demo Brewgear's kettle weighs 0.8 kg empty, holds 0.9 litres, and measures 19 cm tall with a 15 cm footprint. That puts it among the lighter options in its class — verify against the spec table on this page, where every figure is the manufacturer's own." },
          { qid: "Q14", question: "What should I check before buying a pour-over kettle online?", target: "Buyer’s guide", cited: "The rival’s own buyer’s guide was cited.", paragraph: "Check five things before you buy any pour-over kettle online: (1) capacity against how much you actually brew; (2) temperature control — a stated range, not just \"adjustable\"; (3) warranty length and whether wear parts are sold separately; (4) the seller — official store or authorized retailer, so the warranty holds; (5) the return window. Demo Brewgear publishes all five for its kettle: 0.9-litre capacity, a stated 60–100 °C range, a 3-year warranty with wear parts sold separately, sold at $79 through its official store and authorized retailers, returns within 30 days." }
        ],
        piece3: { status: "empty", entries: [] }
      },
      sources: {
        topDomains: [
          { domain: "reddit.com", kind: "Reddit discussion", count: 19 },
          { domain: "kettle-lab-reviews.example", kind: "Third-party review", count: 17 },
          { domain: "samplerival.example", kind: "Rival FAQ / compare page", count: 14 }
        ],
        groups: [
          { title: "Review sites and buying guides", count: 31, blurb: "Independent roundups the engines quote. Send reviewers your specs and ask to be included." },
          { title: "Reddit threads", count: 19, blurb: "Buyer discussions the engines quote. Reply with plain facts, not links." },
          { title: "Rival FAQ and compare pages", count: 22, blurb: "Where Sample Rival explains itself. Publish your own side-by-side answer." },
          { title: "Coffee communities", count: 12, blurb: "Home-brewing forums and groups where kettles are recommended." }
        ]
      },
      _check: { namedCount: namedCount, validCount: validCount, gapCount: gapCount }
    };
  }

  var report = buildReport();

  root.CITMARK_REPORT_FIXTURE = {
    engines: ENGINES,
    report: report,
    email: "ops@demobrewgear.example",
    voucher: {
      code: "CMK-29-7H4Q-X2NP",
      amountOff: 29,
      currency: "USD",
      status: "active",
      issuedOn: "2026-12-03",
      expiresOn: "2027-01-02",
      daysLeft: 28,
      eligible: [
        { id: "growth_monthly", name: "Growth monthly", list: 99, net: 70, period: "month" },
        { id: "growth_90", name: "Growth Quarterly ($249 / 90 days)", list: 249, net: 220, period: "90 days" }
      ],
      notValidOn: { id: "monitoring", name: "Monitoring", list: 49 }
    },
    shareNone: { status: "none" },
    shareActive: {
      status: "active",
      token: "k7Qm2xV9aDp4tLw8Bn3e",
      url: "https://citmark.com/r/k7Qm2xV9aDp4tLw8Bn3e",
      createdAt: "2026-12-04"
    },
    shareRevoked: {
      status: "revoked",
      token: "k7Qm2xV9aDp4tLw8Bn3e",
      url: "https://citmark.com/r/k7Qm2xV9aDp4tLw8Bn3e",
      createdAt: "2026-12-04",
      revokedAt: "2026-12-04"
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
