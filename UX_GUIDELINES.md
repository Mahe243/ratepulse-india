# RatePulse India — UX & Design Guidelines

## 1. Visual Direction & Tone
RatePulse India is a **calm, authoritative, high-trust financial utility**.
- **Palette:** Clean off-white canvas (`#F8FAFC`), crisp white data surfaces (`#FFFFFF`), deep slate ink (`#0F172A`), muted slate secondary text (`#475569`), and a restrained indigo/cobalt primary accent (`#1D4ED8`).
- **Semantic Status Colours (Status, Never Decoration):**
  - **Officially Verified:** Emerald (`#065F46` text on `#ECFDF5` surface, `#A7F3D0` border)
  - **Reported by Media:** Amber (`#92400E` text on `#FFFBEB` surface, `#FDE68A` border)
  - **Borrower Reported / Awaiting Verification:** Slate-Blue (`#1E40AF` text on `#EFF6FF` surface)
  - **Rate Cut (Favorable to Borrowers / Lower Yield for Depositors):** Clearly labelled with directional arrows and bps (`-25 bps`), avoiding ambiguous green/red assumptions since a rate hike helps FD depositors while hurting floating-rate borrowers.
- **Typography:** Inter / system sans-serif for prose, `tabular-nums` (`font-variant-numeric: tabular-nums`) on **all** percentages, EMIs, currency amounts, and dates so columns align cleanly.

---

## 2. Applying Nielsen's 10 Usability Heuristics
1. **Visibility of System Status:** Every rate table and homepage panel displays *"Last checked: [timestamp]"* and explicit verification badges. When no revision is found, show *"No verified rate revision found in the sources monitored as of [timestamp]"*.
2. **Match Between System and Real World:** Use Indian financial conventions (`₹1,00,000`, Lakhs/Crores helpers, "Floating vs. Fixed", "Reset Frequency") with plain-English tooltips.
3. **User Control & Freedom:** Calculators update instantaneously, support quick reset, and allow switching between "Adjust EMI" and "Extend Tenure" without losing inputs.
4. **Consistency & Standards:** Identical verification badge styles, date formats (`DD MMM YYYY`), and bps notation (`+25 bps`, `-25 bps`) across all 8 pages.
5. **Error Prevention:** Input bounds, inline validation, and explicit PII warnings on the Borrower Report form prevent invalid rates or accidental PAN/Aadhaar entry.
6. **Recognition Rather Than Recall:** Bank selectors pre-populate known benchmarks (EBLR/RLLR/MCLR) and latest verified rates when selected.
7. **Flexibility & Efficiency:** Quick bps scenario chips (`+10`, `+25`, `+50`, `+75`, `+100 bps`) alongside custom rate inputs.
8. **Aesthetic & Minimalist Design:** No decorative sparklines, no flashing stock-ticker animations, no cluttered KPI card walls.
9. **Help Users Recognize & Recover from Errors:** Clear inline error states with corrective guidance (e.g., *"Tenure extension is not possible when monthly interest exceeds your current EMI — an EMI increase is required."*).
10. **Contextual Help & Documentation:** Inline collapsible "How this works" explainers on EBLR vs. MCLR, spread, and FD compounding, plus a dedicated Methodology page.

---

## 3. Gestalt & Behavioural UX Principles
- **Progressive Disclosure:** The Loan Calculator asks for 4 essentials first (Loan Amount, Current Rate, Remaining Tenure, Loan Type), placing Benchmark, Spread, and Next Reset Date in an expandable "Loan Details & Reset Assumptions" section.
- **Common Region & Proximity:** Visually separate **RBI Policy**, **Official Bank Rates**, **Media Reports**, and **Community Reports** into distinct, clearly labelled regions.
- **Mobile-First & WCAG 2.2 AA:**
  - Minimum `44x44px` touch targets on buttons, tabs, and filter chips.
  - Contrast ratio >= 4.5:1 for all text and badges.
  - Responsive tables convert cleanly to stacked summary cards on `< 768px` viewports.
