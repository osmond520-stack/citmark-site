// Fictional data for the explicit report preview only. Never used with a real report ID.
export const previewReport = (() => {
  const engines = ["ChatGPT", "Gemini", "Google AIO / AI Mode", "Perplexity", "DeepSeek"];
  const questions = [
    "Which hiking jackets handle steady rain?",
    "What are the best alternatives to Example Ridge jackets?",
    "Example Trail vs Example Ridge: which is easier to pack?",
    "Which waterproof jackets are the most durable?",
    "What are the trade-offs of a lightweight rain shell?",
    "What jacket should I take on a weekend hike?",
    "What rain shell has adjustable underarm vents?",
    "How should a first-time hiker choose a shell?",
    "Which jacket needs the least maintenance?",
    "Which shells pack down small enough for a day bag?",
    "Are Example Trail jackets worth buying?",
    "Where can I buy an Example Trail jacket?",
    "What is the best-value rain shell under $100?",
    "What size rain jacket should I buy over a fleece?",
    "Which rain jackets make a good gift for a new hiker?"
  ].map((text, i) => {
    const rounds = [["10100", "10110", "10100"], ["01100", "00101", "01100"], ["00000", "00000", "00000"]][i % 3];
    return {
      label: `Q${String(i + 1).padStart(2, "0")}`,
      text,
      category: Math.floor(i / 5),
      rounds,
      comp: { name: i % 2 ? "Example Ridge" : "Example Summit", stable: i % 3 ? 2 : 1 },
      cells: rounds.map((r) => [...r].map((hit) => ({ domains: hit === "1" ? ["trail-reviews.example.com"] : [] })))
    };
  });
  return {
    brand: "Example Trail",
    category: "Outdoor gear",
    competitor: "Example Ridge",
    engines,
    engineShort: ["ChatGPT", "Gemini", "AIO / Mode", "Perplexity", "DeepSeek"],
    roundCount: 3,
    recordCount: 225,
    answerCount: 225,
    answerCounts: Object.fromEntries(engines.map((engine) => [engine, 45])),
    externalSourcesTotal: 51,
    topSourceDomains: [
      { domain: "trail-reviews.example.com", count: 21 },
      { domain: "gear-guide.example.com", count: 17 },
      { domain: "weekend-hikes.example.com", count: 13 }
    ],
    actionCards: [{
      channel: "核对雨衣选购引用",
      channelEn: "Review rain-shell buying citations",
      action: "检查测评如何描述防水性能，把可核验的测试条件写入产品页。",
      actionEn: "Check how reviews describe waterproofing. Put verifiable test conditions on the product page.",
      source: "trail-reviews.example.com"
    }],
    fixes: [
      ["补充防水测试", "Add waterproofing tests", "公开有测试条件的对比数据。", "Publish comparable results with test conditions."],
      ["回答收纳尺寸问题", "Answer pack-size questions", "列明每个尺码收纳后的尺寸。", "List packed dimensions by size."],
      ["复测长尾买主提问", "Re-test buyer questions", "更新后用同一题库复测。", "Re-run the same questions once the changes are live."]
    ].map(([title, titleEn, body, bodyEn]) => ({ title, titleEn, body, bodyEn })),
    questions
  };
})();
