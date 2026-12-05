/* Example report for the public sample and for fixture mode.
   Brand is fictional: Demo Brewgear / Sample Rival. Not a customer. */
(function (root) {
  "use strict";

  var ENGINES = [
    "ChatGPT",
    "Gemini",
    "Google AIO / AI Mode",
    "Perplexity",
    "DeepSeek"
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

  var HERO_TEXT = "Sample Rival is the most consistently recommended pour-over kettle brand right now, praised for a steady, controllable pour and a long warranty. Also worth a look: Willowstream Pour Co. and Fairmount Kettleworks.";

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

    var pinned = ["Q1|Perplexity|1", "Q11|Perplexity|2", "Q3|ChatGPT|1", "Q9|Google AIO / AI Mode|3", "Q13|DeepSeek|2"];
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
      deliveredOn: "2026-12-08",
      orderLabel: "CM-20418",
      namedCount: namedCount,
      validCount: validCount,
      gapCount: gapCount,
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
          en: { url: "/media/example-briefing-en.mp3", durationSeconds: 245 },
          zh: { url: "/media/example-briefing-zh.mp3", durationSeconds: 245 }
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
      sources: {
        topDomains: [
          { domain: "reddit.com", kind: "Reddit discussion", count: 21 },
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
      issuedOn: "2026-12-08",
      expiresOn: "2027-01-07",
      daysLeft: 28,
      eligible: [
        { id: "growth_monthly", name: "Growth monthly", list: 99, net: 70, period: "month" },
        { id: "growth_90", name: "Growth \u00b7 90 days", list: 249, net: 220, period: "90 days" }
      ],
      notValidOn: { id: "monitoring", name: "Monitoring", list: 49 }
    },
    shareNone: { status: "none" },
    shareActive: {
      status: "active",
      token: "k7Qm2xV9aDp4tLw8Bn3e",
      url: "https://citmark.com/r/k7Qm2xV9aDp4tLw8Bn3e",
      createdAt: "2026-12-09"
    },
    shareRevoked: {
      status: "revoked",
      token: "k7Qm2xV9aDp4tLw8Bn3e",
      url: "https://citmark.com/r/k7Qm2xV9aDp4tLw8Bn3e",
      createdAt: "2026-12-09",
      revokedAt: "2026-12-11"
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
