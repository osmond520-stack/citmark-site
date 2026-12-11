/** Build a FAQPage JSON-LD document from visible questions and answers. */

export function buildFaqPage(pairs) {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    throw new Error("Add at least one question and answer.");
  }
  const mainEntity = pairs.map((pair, index) => {
    const name = String(pair?.question ?? "").trim();
    const text = String(pair?.answer ?? "").trim();
    if (!name || !text) {
      throw new Error(`Row ${index + 1} needs both a question and an answer.`);
    }
    return {
      "@type": "Question",
      name,
      acceptedAnswer: { "@type": "Answer", text },
    };
  });
  return JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity,
    },
    null,
    2,
  );
}

export function faqScript(json) {
  const safe = String(json).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">\n${safe}\n</script>`;
}
