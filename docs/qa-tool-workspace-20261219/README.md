# Tool workspace review

Base at start: 2e3d091. The merged public shell is reused; these screenshots show only the updated tool work areas. The example inputs shown are synthetic and used only in the local browser.

| Page | Light 390 | Dark 390 | Light 1280 | Dark 1280 | Real interaction |
| --- | --- | --- | --- | --- | --- |
| FAQ schema generator | [View](faq-light-390.jpg) | [View](faq-dark-390.jpg) | [View](faq-light-1280.jpg) | [View](faq-dark-1280.jpg) | [Generated and copied JSON-LD](faq-real-result-1280.jpg) |
| AI crawler robots checker | [View](robots-light-390.jpg) | [View](robots-dark-390.jpg) | [View](robots-light-1280.jpg) | [View](robots-dark-1280.jpg) | [Five root-path results](robots-real-result-1280.jpg) |

[Tools index and the two tool pages side by side](tools-index-comparison.jpg)

Local Chromium checked 320, 360, 390, 768, and 1280 CSS px in both themes on both pages (20 cases). In each case the document fit the viewport before and after the interaction, headings had no one-word closing line, the page and title used the existing theme tokens, and no page errors occurred. The FAQ action added a second question, generated two intact FAQPage entries and verified the clipboard contents. The robots action blocked GPTBot at the root, did not treat a wildcard disallow of /internal/ as a root block, and rendered five crawler rows. External requests were blocked during this check. The footer links match the Tools index.

Static source checks confirm untouched schema.mjs and check.mjs, byte-identical inline tool modules, equal existing content text and DOM IDs, and no CJK characters on either English page. This is layout scope; pre-existing English product wording is deliberately unchanged.
