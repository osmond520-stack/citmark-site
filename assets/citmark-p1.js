import {revealOnScroll, springIn} from "./citmark-interactions.js";

const page = document.querySelector(".cm-p1");
if (page) {
  springIn(page.querySelector(".cm-hero"), {distance: 8});
  revealOnScroll(page.querySelectorAll("[data-reveal]"));
}

const search = document.querySelector("[data-board-search]");
if (search) {
  const input = search.querySelector("input");
  const status = search.querySelector("[role=status]");
  const rows = Array.from(document.querySelectorAll("#brand-board tbody tr"), (row) => ({
    element: row,
    text: row.cells[1].textContent.toLowerCase(),
    aggregate: row.cells[1].colSpan > 1,
  }));
  function filterBrands() {
    const query = input.value.trim().toLowerCase();
    let matches = 0;
    for (const row of rows) {
      row.element.hidden = query !== "" && (row.aggregate || !row.text.includes(query));
      if (!row.element.hidden && !row.aggregate) matches += 1;
    }
    status.textContent = query ? (matches ? matches + (matches === 1 ? " matching brand" : " matching brands") : "No matching brands") : "";
  }
  input.addEventListener("input", filterBrands);
  search.hidden = false;
}
