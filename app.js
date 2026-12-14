/**
 * 자취생 머니노트 계산기 허브 — 메인 인터랙션 및 계산 엔진 (app.js)
 * 모든 법령·요율 상수는 ./config.js (window.MONEYNOTE_CONFIG)에서 불러옵니다.
 */

(function () {
  "use strict";

  const CFG = window.MONEYNOTE_CONFIG;
  if (!CFG) {
    console.error("MONEYNOTE_CONFIG가 로드되지 않았습니다. config.js를 확인하세요.");
    return;
  }

  /* ========================================================================
     Formatting & Helper Utilities
     ======================================================================== */
  const fmtInt = (n) => Math.round(n).toLocaleString("ko-KR");
  const fmtWon = (n) => `${fmtInt(n)}원`;
  const fmtMan = (won) => {
    const man = won / 10000;
    if (Math.abs(man) >= 10000) {
      const eok = Math.floor(man / 10000);
      const rem = Math.round(man % 10000);
      return rem > 0 ? `${eok}억 ${fmtInt(rem)}만 원` : `${eok}억 원`;
    }
    return `${Number.isInteger(man) ? fmtInt(man) : man.toFixed(1)}만 원`;
  };
  const numVal = (id, fallback = 0) => {
    const el = document.getElementById(id);
    if (!el) return fallback;
    const parsed = parseFloat(el.value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };
  const fmtRate = (rate, digits = 1) => `${(rate * 100).toFixed(digits)}%`;
  const CALC = window.MONEYNOTE_CALC;
  if (!CALC) {
    console.error("MONEYNOTE_CALC가 로드되지 않았습니다. calc.js를 확인하세요.");
    return;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast("계산 결과를 클립보드에 복사했어요");
    } catch {
      showToast("복사에 실패했어요. 직접 선택해 주세요");
    }
  }

  function scrollToResultOnMobile(el) {
    if (!el) return;
    if (window.innerWidth < 900) {
      const y = el.getBoundingClientRect().top + window.scrollY - 116;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  }

  /* ========================================================================
     Hydrate Dynamic Statutory Labels from config.js
     ======================================================================== */
  function hydrateConfigBindings() {
    const jw = CFG.jeonseWolse;
    const hs = CFG.housingSupport;
    const pt = CFG.partTimePay;
    const med1 = hs.medianIncomeMonthlyWon[1];

    const bindings = {
      "site.referenceYear": String(CFG.site.referenceYear),
      "site.brandName": CFG.site.brandName,
      "site.lastUpdated": CFG.site.lastUpdated,
      "site.contactEmail": CFG.site.contactEmail,

      "jw.annualLimitMan": fmtInt(jw.rentTaxCredit.annualLimitWon / 10000),
      "jw.lowMaxMan": fmtInt(jw.rentTaxCredit.tiers.low.maxSalaryWon / 10000),
      "jw.midMaxMan": fmtInt(jw.rentTaxCredit.tiers.mid.maxSalaryWon / 10000),
      "jw.maxAreaSqm": String(jw.rentTaxCredit.maxHouseAreaSqm),
      "jw.maxPriceEok": String(jw.rentTaxCredit.maxStandardPriceWon / 100000000),

      "hs.minAge": String(hs.youthMonthlyRent.minAge),
      "hs.maxAge": String(hs.youthMonthlyRent.maxAge),
      "hs.ymMaxSupportMan": fmtInt(hs.youthMonthlyRent.maxMonthlySupportWon / 10000),
      "hs.ymMaxMonths": String(hs.youthMonthlyRent.maxMonths),
      "hs.ymLimitMan": fmtInt((med1 * hs.youthMonthlyRent.youthMedianIncomeRatio) / 10000),
      "hs.hbLimitMan": fmtInt((med1 * hs.housingBenefit.medianIncomeRatio) / 10000),
      "hs.hbRatioPct": String(Math.round(hs.housingBenefit.medianIncomeRatio * 100)),
      "hs.youthAssetEok": (hs.youthMonthlyRent.youthAssetLimitWon / 100000000).toFixed(2),
      "hs.origAssetEok": (hs.youthMonthlyRent.originalAssetLimitWon / 100000000).toFixed(2),
      "hs.maxDepositMan": fmtInt(hs.youthMonthlyRent.maxDepositWon / 10000),
      "hs.maxRentMan": fmtInt(hs.youthMonthlyRent.maxMonthlyRentWon / 10000),
      "hs.convRatePct": (hs.youthMonthlyRent.rentConversionRate * 100).toFixed(1),
      "hs.maxCombinedMan": fmtInt(hs.youthMonthlyRent.maxCombinedMonthlyWon / 10000),
      "hs.tier1Man": (hs.housingBenefit.standardRent1PersonWon.tier1.amount / 10000).toFixed(1),
      "hs.sepMinAge": String(hs.housingBenefit.separatePaymentMinAge),
      "hs.sepMaxAge": String(hs.housingBenefit.separatePaymentMaxAge),
      "hs.indepAge": String(hs.youthMonthlyRent.independentExemptionAge),

      "pt.minWageWon": fmtInt(pt.minimumWageWon),
      "pt.weeksPerMonth": String(pt.weeksPerMonth),
    };

    document.querySelectorAll("[data-cfg]").forEach((node) => {
      const key = node.getAttribute("data-cfg");
      if (Object.prototype.hasOwnProperty.call(bindings, key)) {
        node.textContent = bindings[key];
      }
    });

    // Update 4-insurance combined rate badge
    const fi = pt.deductions.fourInsurance;
    const totalFourRate =
      (fi.nationalPensionRate +
        fi.healthInsuranceRate +
        fi.healthInsuranceRate * fi.longTermCareOfHealthRate +
        fi.employmentInsuranceRate) *
      100;
    const fourLabel = document.getElementById("pt-four-ins-rate-label");
    if (fourLabel) {
      fourLabel.textContent = `약 ${totalFourRate.toFixed(2)}%`;
    }
  }

  /* ========================================================================
     Tab Navigation (with URL Hash Deep-Linking: #jeonse / #support / #alba)
     ======================================================================== */
  const VALID_TABS = ["jeonse", "support", "alba", "broker", "rentcredit"];

  /* 공통 CTA 분기: 주거(전세·월세, 중개보수) → housing / 월세지원·급여·공제 → budget */
  const HUB_CTA_MODE = {
    jeonse: "housing",
    broker: "housing",
    support: "budget",
    alba: "budget",
    rentcredit: "budget",
  };

  function syncHubCta(tabName) {
    if (typeof window.setHubCta === "function") {
      window.setHubCta(HUB_CTA_MODE[tabName] || "housing");
    }
  }

  function activateTab(tabName, updateHash = true) {
    const target = VALID_TABS.includes(tabName) ? tabName : "jeonse";
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isActive = btn.dataset.tab === target;
      btn.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".tool-panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `panel-${target}`);
    });
    syncHubCta(target);
    if (updateHash && window.location.hash !== `#${target}`) {
      try {
        history.replaceState(null, "", `#${target}`);
      } catch {
        window.location.hash = target;
      }
    }
  }

  function initTabs() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activateTab(btn.dataset.tab, true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const initialHash = window.location.hash.replace("#", "").trim();
    if (VALID_TABS.includes(initialHash)) {
      activateTab(initialHash, false);
    }

    window.addEventListener("hashchange", () => {
      const h = window.location.hash.replace("#", "").trim();
      if (VALID_TABS.includes(h)) activateTab(h, false);
    });
  }

  /* ========================================================================
     TOOL 1: 전세 vs 월세 실제 손익 비교기
     ======================================================================== */
  let jwTaxTier = CFG.jeonseWolse.defaults.taxCreditTier;
  let jwLastSummary = "";

  function initJeonseWolse() {
    const d = CFG.jeonseWolse.defaults;
    document.getElementById("jw-jeonse-deposit").value = d.jeonseDepositMan;
    document.getElementById("jw-jeonse-loan").value = d.jeonseLoanMan;
    document.getElementById("jw-loan-rate").value = d.jeonseLoanRate;
    document.getElementById("jw-jeonse-maint").value = d.jeonseMaintMan;
    document.getElementById("jw-wolse-deposit").value = d.wolseDepositMan;
    document.getElementById("jw-wolse-rent").value = d.wolseRentMan;
    document.getElementById("jw-wolse-maint").value = d.wolseMaintMan;
    document.getElementById("jw-opp-rate").value = d.opportunityRate;
    document.getElementById("jw-local-tax").checked = d.includeLocalTax;

    // Render preset chips
    const presetContainer = document.getElementById("jw-presets");
    CFG.jeonseWolse.presets.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === 0 ? "chip-btn is-active" : "chip-btn";
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        presetContainer.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        document.getElementById("jw-jeonse-deposit").value = p.jeonseDepositMan;
        document.getElementById("jw-jeonse-loan").value = p.jeonseLoanMan;
        document.getElementById("jw-loan-rate").value = p.jeonseLoanRate;
        document.getElementById("jw-jeonse-maint").value = p.jeonseMaintMan;
        document.getElementById("jw-wolse-deposit").value = p.wolseDepositMan;
        document.getElementById("jw-wolse-rent").value = p.wolseRentMan;
        document.getElementById("jw-wolse-maint").value = p.wolseMaintMan;
        document.getElementById("jw-opp-rate").value = p.opportunityRate;
        calculateJeonseWolse();
      });
      presetContainer.appendChild(btn);
    });

    // Tax tier segmented buttons
    const tierGroup = document.getElementById("jw-tax-tier-group");
    tierGroup.querySelectorAll(".segment-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        jwTaxTier = opt.dataset.value;
        tierGroup.querySelectorAll(".segment-option").forEach((b) => {
          const sel = b === opt;
          b.classList.toggle("is-selected", sel);
          b.setAttribute("aria-pressed", String(sel));
        });
        calculateJeonseWolse();
      });
    });

    // Live recalculation on input change
    [
      "jw-jeonse-deposit",
      "jw-jeonse-loan",
      "jw-loan-rate",
      "jw-jeonse-maint",
      "jw-wolse-deposit",
      "jw-wolse-rent",
      "jw-wolse-maint",
      "jw-opp-rate",
      "jw-local-tax",
    ].forEach((id) => {
      document.getElementById(id).addEventListener("input", calculateJeonseWolse);
      document.getElementById(id).addEventListener("change", calculateJeonseWolse);
    });

    document.getElementById("btn-calc-jw").addEventListener("click", () => {
      calculateJeonseWolse();
      scrollToResultOnMobile(document.getElementById("jw-result-card"));
    });

    document.getElementById("btn-copy-jw").addEventListener("click", () => copyText(jwLastSummary));

    calculateJeonseWolse();
  }

  function calculateJeonseWolse() {
    const jDepositWon = numVal("jw-jeonse-deposit") * 10000;
    const rawLoanWon = numVal("jw-jeonse-loan") * 10000;
    const jLoanWon = Math.min(rawLoanWon, jDepositWon);
    const jOwnCapitalWon = Math.max(0, jDepositWon - jLoanWon);
    const loanRate = numVal("jw-loan-rate") / 100;
    const jMaintWon = numVal("jw-jeonse-maint") * 10000;

    const wDepositWon = numVal("jw-wolse-deposit") * 10000;
    const wRentWon = numVal("jw-wolse-rent") * 10000;
    const wMaintWon = numVal("jw-wolse-maint") * 10000;
    const oppRate = numVal("jw-opp-rate") / 100;
    const includeLocal = document.getElementById("jw-local-tax").checked;

    // Update own capital badge
    const ownBadge = document.getElementById("jw-own-capital-badge");
    if (rawLoanWon > jDepositWon) {
      ownBadge.textContent = "대출금이 보증금 초과 (보증금 한도 반영)";
    } else {
      ownBadge.textContent = `내 자금 ${fmtMan(jOwnCapitalWon)}`;
    }

    // Monthly Jeonse real cost
    const jMonthlyLoanInterest = (jLoanWon * loanRate) / 12;
    const jMonthlyOppCost = (jOwnCapitalWon * oppRate) / 12;
    const jMonthlyTotal = jMonthlyLoanInterest + jMonthlyOppCost + jMaintWon;

    // Monthly Wolse real cost
    const wMonthlyOppCost = (wDepositWon * oppRate) / 12;
    const taxCfg = CFG.jeonseWolse.rentTaxCredit;
    const tierInfo = taxCfg.tiers[jwTaxTier] || taxCfg.tiers.none;
    const eligibleAnnualRent = Math.min(wRentWon * 12, taxCfg.annualLimitWon);
    const localMult = includeLocal ? taxCfg.localIncomeTaxMultiplier : 1.0;
    const annualCreditWon = eligibleAnnualRent * tierInfo.rate * localMult;
    const monthlyCreditWon = annualCreditWon / 12;

    const wMonthlyTotal = Math.max(0, wRentWon + wMonthlyOppCost + wMaintWon - monthlyCreditWon);

    // Difference
    const diffMonthly = Math.abs(jMonthlyTotal - wMonthlyTotal);
    const diff2Year = diffMonthly * 24;

    const highlight = document.getElementById("jw-highlight");
    const badge = document.getElementById("jw-winner-badge");
    const headline = document.getElementById("jw-headline");
    const subline = document.getElementById("jw-subline");

    highlight.classList.remove("is-success", "is-warning");
    if (diffMonthly < 1000) {
      badge.textContent = "거의 동일";
      headline.innerHTML = `전세와 월세 부담이 <strong>거의 같아요</strong>`;
      subline.textContent = "보증금 안전성과 초기 현금 유동성을 기준으로 선택해 보세요";
    } else if (jMonthlyTotal < wMonthlyTotal) {
      badge.textContent = "전세 유리";
      headline.innerHTML = `전세가 월 <strong>${fmtWon(diffMonthly)}</strong> 유리해요`;
      subline.textContent = `2년(24개월) 계약 기준 총 ${fmtWon(diff2Year)} 절약 예상`;
    } else {
      highlight.classList.add("is-success");
      badge.textContent = "월세 유리";
      headline.innerHTML = `월세가 월 <strong>${fmtWon(diffMonthly)}</strong> 유리해요`;
      subline.textContent = `2년(24개월) 계약 기준 총 ${fmtWon(diff2Year)} 절약 예상`;
    }

    // Bars
    const maxBar = Math.max(jMonthlyTotal, wMonthlyTotal, 1);
    document.getElementById("jw-bar-jeonse-val").textContent = fmtWon(jMonthlyTotal);
    document.getElementById("jw-bar-wolse-val").textContent = fmtWon(wMonthlyTotal);
    document.getElementById("jw-bar-jeonse").style.width = `${Math.max(6, (jMonthlyTotal / maxBar) * 100)}%`;
    document.getElementById("jw-bar-wolse").style.width = `${Math.max(6, (wMonthlyTotal / maxBar) * 100)}%`;

    // Conversion Rate KPI
    const depositDiff = jDepositWon - wDepositWon;
    const convEl = document.getElementById("jw-conversion-rate");
    const legalRate =
      CFG.jeonseWolse.legalConversionRate.bokBaseRate +
      CFG.jeonseWolse.legalConversionRate.spreadRate;

    let convText = "산출 불가";
    let calloutHtml = "";
    if (depositDiff > 0 && wRentWon > 0) {
      const convPct = ((wRentWon * 12) / depositDiff) * 100;
      convText = `연 ${convPct.toFixed(2)}%`;
      const compareMsg =
        convPct > legalRate
          ? `법정 전월세 전환율 참고치(연 ${legalRate.toFixed(2)}%)보다 높아 보증금 대비 월세가 다소 비싼 편입니다.`
          : `법정 전월세 전환율 참고치(연 ${legalRate.toFixed(2)}%) 이하로 합리적인 수준의 월세 조건입니다.`;
      calloutHtml = `<strong>전환율 인사이트:</strong> 보증금 차액 ${fmtMan(depositDiff)}을 월세 ${fmtWon(wRentWon)}으로 환산하면 연 <strong>${convPct.toFixed(2)}%</strong>입니다. ${compareMsg}`;
    } else {
      calloutHtml = `<strong>참고:</strong> 전세 보증금이 월세 보증금보다 클 때 실질 전월세 전환율이 자동 계산됩니다. 전세 선택 시 보증보험료·중개보수도 함께 고려하세요.`;
    }
    convEl.textContent = convText;
    document.getElementById("jw-annual-credit").textContent =
      annualCreditWon > 0 ? `+${fmtWon(annualCreditWon)}` : "0원";
    document.getElementById("jw-callout").innerHTML = calloutHtml;

    // Breakdown list
    const effectiveRatePct = (tierInfo.rate * localMult * 100).toFixed(1);
    document.getElementById("jw-breakdown").innerHTML = `
      <li class="breakdown-item"><span>[전세] 월 대출이자</span><span class="val">${fmtWon(jMonthlyLoanInterest)}</span></li>
      <li class="breakdown-item"><span>[전세] 내 돈 기회비용</span><span class="val">${fmtWon(jMonthlyOppCost)}</span></li>
      <li class="breakdown-item"><span>[전세] 월 관리비</span><span class="val">${fmtWon(jMaintWon)}</span></li>
      <li class="breakdown-item is-total"><span>전세 월 실질 부담</span><span class="val">${fmtWon(jMonthlyTotal)}</span></li>
      <li class="breakdown-item"><span>[월세] 월세 + 관리비</span><span class="val">${fmtWon(wRentWon + wMaintWon)}</span></li>
      <li class="breakdown-item"><span>[월세] 보증금 기회비용</span><span class="val">${fmtWon(wMonthlyOppCost)}</span></li>
      <li class="breakdown-item is-plus"><span>[월세] 세액공제 절감 (${effectiveRatePct}%)</span><span class="val">-${fmtWon(monthlyCreditWon)}</span></li>
      <li class="breakdown-item is-total"><span>월세 월 실질 부담</span><span class="val">${fmtWon(wMonthlyTotal)}</span></li>
    `;

    const winnerLabel =
      diffMonthly < 1000
        ? "전세와 월세 거의 동일"
        : jMonthlyTotal < wMonthlyTotal
          ? `전세가 월 ${fmtWon(diffMonthly)} (2년 ${fmtWon(diff2Year)}) 유리`
          : `월세가 월 ${fmtWon(diffMonthly)} (2년 ${fmtWon(diff2Year)}) 유리`;

    jwLastSummary =
      `[자취생 머니노트 전세 vs 월세 비교]\n` +
      `• 결과: ${winnerLabel}\n` +
      `• 전세 월 실질 부담: ${fmtWon(jMonthlyTotal)} (대출이자 ${fmtWon(jMonthlyLoanInterest)} + 기회비용 ${fmtWon(jMonthlyOppCost)} + 관리비 ${fmtWon(jMaintWon)})\n` +
      `• 월세 월 실질 부담: ${fmtWon(wMonthlyTotal)} (월세+관리비 ${fmtWon(wRentWon + wMaintWon)} + 기회비용 ${fmtWon(wMonthlyOppCost)} - 세액공제 ${fmtWon(monthlyCreditWon)})\n` +
      `• 환산 전월세 전환율: ${convText}`;
  }

  /* ========================================================================
     TOOL 2: 청년월세 · 주거급여 3초 자가진단기
     ======================================================================== */
  let hsResidence = CFG.housingSupport.defaults.residenceType;
  let hsLastSummary = "";

  function initHousingSupport() {
    const d = CFG.housingSupport.defaults;
    document.getElementById("hs-age").value = d.age;
    document.getElementById("hs-income").value = d.monthlyIncomeMan;
    document.getElementById("hs-deposit").value = d.depositMan;
    document.getElementById("hs-rent").value = d.monthlyRentMan;
    document.getElementById("hs-region").value = d.regionTier;
    document.getElementById("hs-orig-rule").checked = d.meetsOriginalHouseholdRule;

    // Age quick chips
    const ageChips = document.getElementById("hs-age-chips");
    ageChips.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        ageChips.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        document.getElementById("hs-age").value = btn.dataset.age;
        calculateHousingSupport();
      });
    });

    // Residence type segment
    const resGroup = document.getElementById("hs-residence-group");
    resGroup.querySelectorAll(".segment-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        hsResidence = opt.dataset.value;
        resGroup.querySelectorAll(".segment-option").forEach((b) => {
          const sel = b === opt;
          b.classList.toggle("is-selected", sel);
          b.setAttribute("aria-pressed", String(sel));
        });
        calculateHousingSupport();
      });
    });

    ["hs-age", "hs-income", "hs-deposit", "hs-rent", "hs-region", "hs-orig-rule"].forEach(
      (id) => {
        document.getElementById(id).addEventListener("input", calculateHousingSupport);
        document.getElementById(id).addEventListener("change", calculateHousingSupport);
      }
    );

    document.getElementById("btn-calc-hs").addEventListener("click", () => {
      calculateHousingSupport();
      scrollToResultOnMobile(document.getElementById("hs-result-card"));
    });

    document.getElementById("btn-copy-hs").addEventListener("click", () => copyText(hsLastSummary));

    calculateHousingSupport();
  }

  function calculateHousingSupport() {
    const hsCfg = CFG.housingSupport;
    const ym = hsCfg.youthMonthlyRent;
    const hb = hsCfg.housingBenefit;
    const med1 = hsCfg.medianIncomeMonthlyWon[1];

    const age = numVal("hs-age");
    const incomeWon = numVal("hs-income") * 10000;
    const depositWon = numVal("hs-deposit") * 10000;
    const rentWon = numVal("hs-rent") * 10000;
    const regionKey = document.getElementById("hs-region").value;
    const meetsOrigRule = document.getElementById("hs-orig-rule").checked;

    const ymIncomeLimit = med1 * ym.youthMedianIncomeRatio;
    const hbIncomeLimit = med1 * hb.medianIncomeRatio;
    const regionInfo = hb.standardRent1PersonWon[regionKey] || hb.standardRent1PersonWon.tier1;

    // --- 1) 청년월세 지원 진단 (calc.js 의 2026년 기준으로 요건만 판정) ---
    const ymEval = CALC.evaluateYouthRentSupport({
      age,
      incomeWon,
      depositWon,
      rentWon,
      independentRent: hsResidence === "independent_rent",
      meetsOriginalHouseholdRule: meetsOrigRule,
      youthMedianIncomeWon: med1,
      criteria: ym,
    });
    const {
      ageOk: ymAgeOk,
      residenceOk: ymResOk,
      incomeOk: ymIncomeOk,
      depositOk: ymDepositOk,
      rentDirectOk: ymRentDirectOk,
      rentCombinedOk: ymRentCombinedOk,
      housingOk: ymHousingOk,
      depositConvertedMonthly,
      combinedMonthly,
      autoIndependent: isAutoIndependent,
    } = ymEval;
    const ymHardPass = ymEval.hardPass;
    const ymIncomeRatioPct = Math.round(ym.youthMedianIncomeRatio * 100);

    const ymChecks = [
      {
        state: ymAgeOk ? "ok" : "no",
        text: ymAgeOk
          ? `만 ${age}세 (기준: 만 ${ym.minAge}~${ym.maxAge}세 충족)`
          : `만 ${age}세 (기준: 만 ${ym.minAge}~${ym.maxAge}세 미충족)`,
      },
      {
        state: ymResOk ? "ok" : "no",
        text: ymResOk
          ? "부모님과 별도 거주 무주택 임차 조건 충족"
          : "부모님과 별도 거주하는 무주택 임차 청년만 신청 가능",
      },
      {
        state: ymIncomeOk ? "ok" : "no",
        text: ymIncomeOk
          ? `월 소득 ${fmtWon(incomeWon)} ≤ 중위 ${ymIncomeRatioPct}%(${fmtWon(ymIncomeLimit)})`
          : `월 소득 ${fmtWon(incomeWon)} > 중위 ${ymIncomeRatioPct}%(${fmtWon(ymIncomeLimit)}) 초과`,
      },
      {
        state: ymHousingOk ? "ok" : "no",
        text: !ymDepositOk
          ? `보증금 ${fmtMan(depositWon)} > 한도 ${fmtMan(ym.maxDepositWon)} 초과`
          : ymRentDirectOk
            ? `보증금 ${fmtMan(depositWon)} · 월세 ${fmtWon(rentWon)} 기준 충족 (월세 ${fmtMan(ym.maxMonthlyRentWon)} 이하)`
            : ymRentCombinedOk
              ? `월세 ${fmtMan(ym.maxMonthlyRentWon)} 초과이나 보증금 환산 ${fmtWon(depositConvertedMonthly)} + 월세 = ${fmtWon(combinedMonthly)} ≤ ${fmtWon(ym.maxCombinedMonthlyWon)} 충족`
              : `보증금 환산액+월세 합계 ${fmtWon(combinedMonthly)} > ${fmtWon(ym.maxCombinedMonthlyWon)} 초과`,
      },
      {
        state: ymEval.originalHouseholdOk ? "ok" : "no",
        text: isAutoIndependent
          ? `만 ${ym.independentExemptionAge}세 이상 또는 독립소득 인정 구간 (원가구 심사 제외 가능)`
          : ymEval.originalHouseholdOk
            ? "원가구 소득·재산 기준 충족 체크됨"
            : "원가구(부모님) 소득·재산 기준 초과 체크됨",
      },
    ];

    let ymStatus = "fail";
    let ymPill = "미해당";
    let ymAmountText = "현재 조건에서는 신청이 어렵습니다";
    const ymEstMonthly = ymEval.estimatedMonthlyWon;
    const ymEstTotal = ymEval.estimatedTotalWon;

    if (ymHardPass) {
      ymStatus = "pass";
      ymPill = "신청 가능성 높음";
      ymAmountText =
        rentWon > 0
          ? `예상 월 ${fmtWon(ymEstMonthly)} (최대 ${ym.maxMonths}개월 · 총 ${fmtWon(ymEstTotal)})`
          : `월 최대 ${fmtWon(ym.maxMonthlySupportWon)} (실제 월세 한도 내)`;
    }

    // --- 2) 주거급여(임차가구) 진단 ---
    const hbResOk = hsResidence === "independent_rent";
    const hbIncomeOk = incomeWon <= hbIncomeLimit;
    const isSeparateYouth =
      age >= hb.separatePaymentMinAge &&
      age <= hb.separatePaymentMaxAge &&
      hsResidence === "independent_rent";

    const hbChecks = [
      {
        state: hbResOk ? "ok" : "no",
        text: hbResOk
          ? "무주택 임차 가구 조건 충족"
          : hsResidence === "with_parents"
            ? "부모님과 동거 시 부모님 가구 전체 소득인정액으로 합산 심사"
            : "자가 거주자는 임차급여가 아닌 수선유지급여 대상",
      },
      {
        state: hbIncomeOk ? "ok" : "no",
        text: hbIncomeOk
          ? `월 소득 ${fmtWon(incomeWon)} ≤ 중위 48%(${fmtWon(hbIncomeLimit)})`
          : `월 소득 ${fmtWon(incomeWon)} > 중위 48%(${fmtWon(hbIncomeLimit)}) 초과`,
      },
      {
        state: "ok",
        text: `${regionInfo.label} 1인 기준임대료 상한: 월 ${fmtWon(regionInfo.amount)}`,
      },
    ];

    if (isSeparateYouth) {
      hbChecks.push({
        state: "warn",
        text: `만 ${hb.separatePaymentMinAge}~${hb.separatePaymentMaxAge}세 청년: 부모님이 주거급여 수급가구이고 시·군이 다르면 '청년 분리지급' 가능`,
      });
    }

    let hbStatus = "fail";
    let hbPill = "미해당";
    let hbAmountText = "기준 중위소득 48% 초과 또는 임차 조건 미충족";
    const hbEstMonthly = Math.min(rentWon, regionInfo.amount);

    if (hbResOk && hbIncomeOk) {
      hbStatus = "pass";
      hbPill = "대상 가능성 높음";
      hbAmountText =
        rentWon > 0
          ? `월 최대 ${fmtWon(hbEstMonthly)} (${regionInfo.label} 한도 내, 자기부담분 차감 전)`
          : `월 최대 ${fmtWon(regionInfo.amount)} (${regionInfo.label} 기준임대료)`;
    } else if (hsResidence === "with_parents" && hbIncomeOk) {
      hbStatus = "warn";
      hbPill = "가구 합산 확인";
      hbAmountText = "부모님 포함 전체 가구 소득인정액이 중위 48% 이하면 신청 가능";
    }

    // --- Render Overall Summary ---
    const highlight = document.getElementById("hs-highlight");
    const badge = document.getElementById("hs-summary-badge");
    const headline = document.getElementById("hs-headline");
    const subline = document.getElementById("hs-subline");

    highlight.classList.remove("is-success", "is-warning", "is-danger");

    if (ymStatus === "pass" && hbStatus === "pass") {
      highlight.classList.add("is-success");
      badge.textContent = "2개 제도 모두 해당 가능";
      headline.innerHTML = `<strong>주거급여 + 청년월세</strong> 모두 확인해 보세요`;
      subline.textContent = "주거급여 수급 시 주거급여액만큼 차감된 차액이 청년월세로 지원됩니다";
    } else if (ymStatus === "pass") {
      highlight.classList.add("is-success");
      badge.textContent = "청년월세 추천";
      headline.innerHTML = `청년월세 월 <strong>${fmtWon(ymEstMonthly)}</strong> 신청 가능성 높음`;
      subline.textContent = `최대 ${ym.maxMonths}개월 수령 시 총 ${fmtWon(ymEstTotal)} 주거비 절감`;
    } else if (hbStatus === "pass") {
      highlight.classList.add("is-success");
      badge.textContent = "주거급여 추천";
      headline.innerHTML = `주거급여 월 최대 <strong>${fmtWon(hbEstMonthly)}</strong> 대상 가능`;
      subline.textContent = `${regionInfo.label} 1인 기준임대료(${fmtWon(regionInfo.amount)}) 적용`;
    } else if (ymStatus === "warn" || hbStatus === "warn") {
      highlight.classList.add("is-warning");
      badge.textContent = "조건 보완 시 가능";
      headline.innerHTML = `<strong>간단한 요건 보완</strong> 후 신청할 수 있어요`;
      subline.textContent = "아래 노란색 안내 항목을 확인해 주세요";
    } else {
      highlight.classList.add("is-danger");
      badge.textContent = "기본 기준 초과";
      headline.innerHTML = `현재 조건은 <strong>기본 기준을 초과</strong>했어요`;
      subline.textContent = "대신 '전세 vs 월세' 탭에서 연말정산 월세 세액공제(최대 17%)를 챙겨보세요";
    }

    const renderChecks = (list) =>
      list
        .map((item) => {
          const symbol = item.state === "ok" ? "✓" : item.state === "warn" ? "!" : "✕";
          return `<li><span class="check-dot ${item.state}" aria-hidden="true">${symbol}</span><span>${item.text}</span></li>`;
        })
        .join("");

    document.getElementById("hs-diag-stack").innerHTML = `
      <div class="diag-card status-${ymStatus}">
        <div class="diag-top">
          <span class="diag-name">① ${ym.programName}</span>
          <span class="status-pill ${ymStatus}">${ymPill}</span>
        </div>
        <p class="diag-amount">${ymAmountText}</p>
        <ul class="check-list">${renderChecks(ymChecks)}</ul>
      </div>
      <div class="diag-card status-${hbStatus}">
        <div class="diag-top">
          <span class="diag-name">② ${hb.programName}</span>
          <span class="status-pill ${hbStatus}">${hbPill}</span>
        </div>
        <p class="diag-amount">${hbAmountText}</p>
        <ul class="check-list">${renderChecks(hbChecks)}</ul>
      </div>
    `;

    hsLastSummary =
      `[자취생 머니노트 청년월세·주거급여 자가진단]\n` +
      `• 입력조건: 만 ${age}세 / 월소득 ${fmtMan(incomeWon)} / 보증금 ${fmtMan(depositWon)} / 월세 ${fmtWon(rentWon)} / ${regionInfo.label}\n` +
      `• 청년월세 지원: [${ymPill}] ${ymAmountText}\n` +
      `• 주거급여(임차): [${hbPill}] ${hbAmountText}`;
  }

  /* ========================================================================
     TOOL 3: 알바 주휴수당 · 실수령액 계산기
     ======================================================================== */
  let ptTaxMode = CFG.partTimePay.defaults.taxMode;
  let ptLastSummary = "";

  function initPartTimePay() {
    const pt = CFG.partTimePay;
    const d = pt.defaults;
    document.getElementById("pt-hourly-wage").value = d.hourlyWageWon;
    document.getElementById("pt-daily-hours").value = d.dailyHours;
    document.getElementById("pt-work-days").value = d.workDaysPerWeek;
    document.getElementById("pt-include-holiday").checked = d.includeHolidayPay;

    // Presets
    const presetRow = document.getElementById("pt-presets");
    pt.presets.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === 2 ? "chip-btn is-active" : "chip-btn";
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        presetRow.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        document.getElementById("pt-daily-hours").value = p.dailyHours;
        document.getElementById("pt-work-days").value = p.workDaysPerWeek;
        calculatePartTimePay();
      });
      presetRow.appendChild(btn);
    });

    // Apply min wage quick button
    document.getElementById("btn-apply-min-wage").addEventListener("click", () => {
      document.getElementById("pt-hourly-wage").value = pt.minimumWageWon;
      calculatePartTimePay();
      showToast(`${CFG.site.referenceYear} 최저시급 ${fmtWon(pt.minimumWageWon)} 적용`);
    });

    // Tax mode segment
    const taxGroup = document.getElementById("pt-tax-group");
    taxGroup.querySelectorAll(".segment-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        ptTaxMode = opt.dataset.value;
        taxGroup.querySelectorAll(".segment-option").forEach((b) => {
          const sel = b === opt;
          b.classList.toggle("is-selected", sel);
          b.setAttribute("aria-pressed", String(sel));
        });
        calculatePartTimePay();
      });
    });

    ["pt-hourly-wage", "pt-daily-hours", "pt-work-days", "pt-include-holiday"].forEach((id) => {
      document.getElementById(id).addEventListener("input", calculatePartTimePay);
      document.getElementById(id).addEventListener("change", calculatePartTimePay);
    });

    document.getElementById("btn-calc-pt").addEventListener("click", () => {
      calculatePartTimePay();
      scrollToResultOnMobile(document.getElementById("pt-result-card"));
    });

    document.getElementById("btn-copy-pt").addEventListener("click", () => copyText(ptLastSummary));

    calculatePartTimePay();
  }

  function calculatePartTimePay() {
    const pt = CFG.partTimePay;
    const hourlyWage = numVal("pt-hourly-wage");
    const dailyHours = Math.min(24, numVal("pt-daily-hours"));
    const workDays = Math.min(7, numVal("pt-work-days"));
    const includeHolidayToggle = document.getElementById("pt-include-holiday").checked;

    const weeklyHours = dailyHours * workDays;
    const monthlyHours = weeklyHours * pt.weeksPerMonth;

    // Weekly holiday hours
    const eligibleForHoliday = weeklyHours >= pt.weeklyHolidayMinHours && includeHolidayToggle;
    const cappedHours = Math.min(weeklyHours, pt.weeklyHolidayMaxHours);
    const weeklyHolidayHours = eligibleForHoliday ? (cappedHours / 40) * 8 : 0;

    // Weekly pay
    const weeklyBasePay = hourlyWage * weeklyHours;
    const weeklyHolidayPay = hourlyWage * weeklyHolidayHours;
    const weeklyGross = weeklyBasePay + weeklyHolidayPay;

    // Monthly pay (4.345 weeks)
    const monthlyBasePay = weeklyBasePay * pt.weeksPerMonth;
    const monthlyHolidayPay = weeklyHolidayPay * pt.weeksPerMonth;
    const monthlyGross = weeklyGross * pt.weeksPerMonth;

    // Effective hourly wage
    const effectiveHourly = weeklyHours > 0 ? weeklyGross / weeklyHours : 0;

    // Deductions
    let deductionItems = [];
    let totalMonthlyDeduction = 0;

    if (ptTaxMode === "freelance33") {
      const f = pt.deductions.freelance;
      const inc = monthlyGross * f.incomeTaxRate;
      const loc = monthlyGross * f.localIncomeTaxRate;
      totalMonthlyDeduction = inc + loc;
      deductionItems = [
        { label: `사업소득세 (${(f.incomeTaxRate * 100).toFixed(1)}%)`, amount: inc },
        { label: `지방소득세 (${(f.localIncomeTaxRate * 100).toFixed(1)}%)`, amount: loc },
      ];
    } else if (ptTaxMode === "fourInsurance") {
      const fi = pt.deductions.fourInsurance;
      const np = monthlyGross * fi.nationalPensionRate;
      const hi = monthlyGross * fi.healthInsuranceRate;
      const ltc = hi * fi.longTermCareOfHealthRate;
      const ei = monthlyGross * fi.employmentInsuranceRate;
      totalMonthlyDeduction = np + hi + ltc + ei;
      deductionItems = [
        { label: `국민연금 (${(fi.nationalPensionRate * 100).toFixed(2)}%)`, amount: np },
        { label: `건강보험 (${(fi.healthInsuranceRate * 100).toFixed(3)}%)`, amount: hi },
        { label: `장기요양 (건보의 ${(fi.longTermCareOfHealthRate * 100).toFixed(2)}%)`, amount: ltc },
        { label: `고용보험 (${(fi.employmentInsuranceRate * 100).toFixed(1)}%)`, amount: ei },
      ];
    }

    const monthlyNet = Math.max(0, monthlyGross - totalMonthlyDeduction);
    const weeklyNet = monthlyNet / pt.weeksPerMonth;

    // Update weekly hours badge
    const hoursBadge = document.getElementById("pt-weekly-hours-badge");
    const hoursStr = Number.isInteger(weeklyHours) ? weeklyHours : weeklyHours.toFixed(1);
    if (weeklyHours < pt.weeklyHolidayMinHours) {
      hoursBadge.textContent = `주 ${hoursStr}시간 · 주휴수당 미발생`;
      hoursBadge.className = "group-tag";
    } else if (!includeHolidayToggle) {
      hoursBadge.textContent = `주 ${hoursStr}시간 · 주휴수당 제외`;
      hoursBadge.className = "group-tag";
    } else {
      hoursBadge.textContent = `주 ${hoursStr}시간 · 주휴 +${weeklyHolidayHours.toFixed(1)}h`;
      hoursBadge.className = "group-tag green";
    }

    // Highlight card
    const highlight = document.getElementById("pt-highlight");
    const statusBadge = document.getElementById("pt-status-badge");
    const headline = document.getElementById("pt-headline");
    const subline = document.getElementById("pt-subline");

    highlight.classList.remove("is-success", "is-warning");
    if (eligibleForHoliday) {
      highlight.classList.add("is-success");
      statusBadge.textContent = `주휴수당 포함 · 주 ${weeklyHolidayHours.toFixed(1)}시간 추가`;
    } else {
      highlight.classList.add("is-warning");
      statusBadge.textContent =
        weeklyHours < pt.weeklyHolidayMinHours
          ? `주 ${pt.weeklyHolidayMinHours}시간 미만 (주휴수당 미발생)`
          : "주휴수당 미포함 설정";
    }

    headline.innerHTML = `월 예상 실수령 <strong>${fmtWon(monthlyNet)}</strong>`;
    subline.textContent = `주휴수당 포함 실질 시급 ${fmtWon(effectiveHourly)} (세전 기준)`;

    document.getElementById("pt-kpi-holiday").textContent =
      monthlyHolidayPay > 0 ? `+${fmtWon(monthlyHolidayPay)}` : "0원";
    document.getElementById("pt-kpi-weekly-net").textContent = fmtWon(weeklyNet);

    // Breakdown receipt
    let rowsHtml = `
      <li class="breakdown-item"><span>월 기본급 (${monthlyHours.toFixed(1)}시간)</span><span class="val">${fmtWon(monthlyBasePay)}</span></li>
      <li class="breakdown-item is-plus"><span>월 주휴수당 (주 ${fmtWon(weeklyHolidayPay)})</span><span class="val">+${fmtWon(monthlyHolidayPay)}</span></li>
      <li class="breakdown-item"><span>월 세전 급여 합계</span><span class="val">${fmtWon(monthlyGross)}</span></li>
    `;

    if (deductionItems.length > 0) {
      deductionItems.forEach((d) => {
        rowsHtml += `<li class="breakdown-item is-minus"><span>${d.label}</span><span class="val">-${fmtWon(d.amount)}</span></li>`;
      });
    } else {
      rowsHtml += `<li class="breakdown-item"><span>세금 · 4대보험 공제</span><span class="val">0원</span></li>`;
    }

    rowsHtml += `<li class="breakdown-item is-total"><span>월 예상 실수령액</span><span class="val">${fmtWon(monthlyNet)}</span></li>`;
    document.getElementById("pt-breakdown").innerHTML = rowsHtml;

    // Contextual callout
    const tips = [];
    if (hourlyWage > 0 && hourlyWage < pt.minimumWageWon) {
      tips.push(
        `입력한 시급(${fmtWon(hourlyWage)})이 ${CFG.site.referenceYear} 최저시급(${fmtWon(pt.minimumWageWon)})보다 낮습니다.`
      );
    }
    if (weeklyHours >= 13 && weeklyHours < pt.weeklyHolidayMinHours) {
      const gap = (pt.weeklyHolidayMinHours - weeklyHours).toFixed(1);
      tips.push(
        `주 ${gap}시간만 더 근무해 주 15시간을 채우면 매달 약 ${fmtWon(hourlyWage * 3 * pt.weeksPerMonth)}의 주휴수당이 새로 발생합니다.`
      );
    }
    if (weeklyHours > pt.weeklyHolidayMaxHours) {
      tips.push(
        `주 40시간을 초과한 ${(weeklyHours - 40).toFixed(1)}시간은 5인 이상 사업장 기준 연장근로 가산(1.5배) 대상이며, 주휴시간은 최대 8시간으로 고정됩니다.`
      );
    }
    if (ptTaxMode === "fourInsurance" && monthlyHours < pt.shortTimeInsuranceHoursMonth) {
      tips.push(
        `월 근무시간이 ${pt.shortTimeInsuranceHoursMonth}시간 미만(초단시간 근로자)이므로 실제로는 국민연금·건강보험 가입이 제외될 수 있습니다.`
      );
    }
    if (tips.length === 0) {
      tips.push(
        `4대보험은 기준소득월액·비과세 수당·원단위 절사 규정에 따라 실제 급여명세서와 수천 원 내외 차이가 발생할 수 있습니다.`
      );
    }
    document.getElementById("pt-callout").innerHTML = `<strong>체크포인트:</strong> ${tips.join(" ")}`;

    const taxModeLabel =
      ptTaxMode === "none" ? "세전(미적용)" : ptTaxMode === "freelance33" ? "3.3% 공제" : "4대보험 공제";
    ptLastSummary =
      `[자취생 머니노트 알바 주휴·실수령 계산]\n` +
      `• 조건: 시급 ${fmtWon(hourlyWage)} / 주 ${hoursStr}시간 (${dailyHours}h × ${workDays}일) / ${taxModeLabel}\n` +
      `• 월 예상 실수령액: ${fmtWon(monthlyNet)} (주 실수령 ${fmtWon(weeklyNet)})\n` +
      `• 월 기본급 ${fmtWon(monthlyBasePay)} + 월 주휴수당 ${fmtWon(monthlyHolidayPay)} - 공제 ${fmtWon(totalMonthlyDeduction)}\n` +
      `• 주휴수당 포함 실질 시급: ${fmtWon(effectiveHourly)}`;
  }

  /* ========================================================================
     TOOL 4: 부동산 중개보수(복비) 상한 계산기
     ======================================================================== */
  let bfDealType = CFG.brokerFee.defaults.dealType;
  let bfTarget = CFG.brokerFee.defaults.target;
  let bfVat = CFG.brokerFee.defaults.vatMode;
  let bfLastSummary = "";

  function selectSegment(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.querySelectorAll(".segment-option").forEach((btn) => {
      const sel = btn.dataset.value === value;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", String(sel));
    });
  }

  function bindSegment(groupId, onChange) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.querySelectorAll(".segment-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectSegment(groupId, btn.dataset.value);
        onChange(btn.dataset.value);
      });
    });
  }

  function syncBrokerFields() {
    ["sale", "jeonse", "wolse"].forEach((type) => {
      const el = document.getElementById(`bf-field-${type}`);
      if (el) el.hidden = type !== bfDealType;
    });
    const label = document.getElementById("bf-deal-label");
    if (label) {
      label.textContent =
        bfDealType === "sale" ? "매매·교환 계약" : bfDealType === "jeonse" ? "전세(임대차) 계약" : "월세(임대차) 계약";
    }
  }

  function initBrokerFee() {
    const d = CFG.brokerFee.defaults;
    document.getElementById("bf-price").value = d.priceMan;
    document.getElementById("bf-jeonse-deposit").value = 30000;
    document.getElementById("bf-wolse-deposit").value = d.depositMan;
    document.getElementById("bf-wolse-rent").value = d.rentMan;

    bfDealType = d.dealType;
    bfTarget = d.target;
    bfVat = d.vatMode;
    selectSegment("bf-deal-group", bfDealType);
    selectSegment("bf-target-group", bfTarget);
    selectSegment("bf-vat-group", bfVat);
    syncBrokerFields();

    bindSegment("bf-deal-group", (value) => {
      bfDealType = value;
      syncBrokerFields();
      calculateBrokerFee();
    });
    bindSegment("bf-target-group", (value) => {
      bfTarget = value;
      calculateBrokerFee();
    });
    bindSegment("bf-vat-group", (value) => {
      bfVat = value;
      calculateBrokerFee();
    });

    const presetRow = document.getElementById("bf-presets");
    CFG.brokerFee.presets.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === 0 ? "chip-btn is-active" : "chip-btn";
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        presetRow.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        bfDealType = p.dealType;
        bfTarget = p.target;
        if (p.priceMan) document.getElementById("bf-price").value = p.priceMan;
        if (p.dealType === "jeonse" && p.depositMan) {
          document.getElementById("bf-jeonse-deposit").value = p.depositMan;
        }
        if (p.dealType === "wolse") {
          if (p.depositMan != null) document.getElementById("bf-wolse-deposit").value = p.depositMan;
          if (p.rentMan != null) document.getElementById("bf-wolse-rent").value = p.rentMan;
        }
        selectSegment("bf-deal-group", bfDealType);
        selectSegment("bf-target-group", bfTarget);
        syncBrokerFields();
        calculateBrokerFee();
      });
      presetRow.appendChild(btn);
    });

    ["bf-price", "bf-jeonse-deposit", "bf-wolse-deposit", "bf-wolse-rent"].forEach((id) => {
      document.getElementById(id).addEventListener("input", calculateBrokerFee);
      document.getElementById(id).addEventListener("change", calculateBrokerFee);
    });

    document.getElementById("btn-calc-bf").addEventListener("click", () => {
      calculateBrokerFee();
      scrollToResultOnMobile(document.getElementById("bf-result-card"));
    });

    document.getElementById("btn-copy-bf").addEventListener("click", () => copyText(bfLastSummary));

    calculateBrokerFee();
  }

  function calculateBrokerFee() {
    const isJeonse = bfDealType === "jeonse";
    const res = CALC.calcBrokerFee({
      dealType: bfDealType,
      target: bfTarget,
      priceWon: numVal("bf-price") * 10000,
      depositWon: (isJeonse ? numVal("bf-jeonse-deposit") : numVal("bf-wolse-deposit")) * 10000,
      monthlyRentWon: numVal("bf-wolse-rent") * 10000,
      vatMode: bfVat,
    });

    const vatLabel =
      bfVat === "general" ? "일반과세자 부가세 10%" : bfVat === "simplified" ? "간이과세자 부가세 4%" : "부가세 미청구";
    const dealLabel = bfDealType === "sale" ? "매매" : bfDealType === "jeonse" ? "전세" : "월세";

    const highlight = document.getElementById("bf-highlight");
    highlight.classList.remove("is-success", "is-warning", "is-danger");

    document.getElementById("bf-badge").textContent = `${dealLabel} · 상한요율 ${fmtRate(res.rate)}`;
    document.getElementById("bf-headline").innerHTML = `상한 중개보수 <strong>${fmtWon(res.feeWon)}</strong>`;
    document.getElementById("bf-subline").textContent =
      bfVat === "none"
        ? "부가세 별도 · 실제 지급액은 이 금액 이하에서 협의로 정해집니다"
        : `부가세 포함 총 ${fmtWon(res.totalWon)} · 실제 지급액은 이 금액 이하에서 협의`;

    document.getElementById("bf-kpi-deal").textContent = fmtWon(res.dealAmountWon);
    document.getElementById("bf-kpi-rate").textContent = fmtRate(res.rate);
    document.getElementById("bf-kpi-cap").textContent = res.capWon ? fmtWon(res.capWon) : "한도 없음";
    document.getElementById("bf-kpi-vat").textContent =
      bfVat === "none" ? "미청구" : `${fmtWon(res.vatWon)} (${fmtRate(res.vatRate, 0)})`;

    const conversionRow = res.conversion
      ? `<li class="breakdown-item"><span>거래금액 (보증금 + 월세×${res.conversion.multiplier}${res.conversion.usedSpecialRule ? " · 5천만 미만 특례" : ""})</span><span class="val">${fmtWon(res.dealAmountWon)}</span></li>`
      : `<li class="breakdown-item"><span>거래금액 (${dealLabel} ${fmtMan(res.dealAmountWon)})</span><span class="val">${fmtWon(res.dealAmountWon)}</span></li>`;

    document.getElementById("bf-breakdown").innerHTML = `
      ${conversionRow}
      <li class="breakdown-item"><span>적용 구간</span><span class="val">${res.tierLabel}</span></li>
      <li class="breakdown-item"><span>요율 계산액 (${fmtRate(res.rate)})</span><span class="val">${fmtWon(res.feeByRateWon)}</span></li>
      <li class="breakdown-item"><span>한도액</span><span class="val">${res.capWon ? fmtWon(res.capWon) + (res.capApplied ? " (적용)" : " (미적용)") : "없음"}</span></li>
      <li class="breakdown-item is-total"><span>상한 중개보수 (부가세 별도)</span><span class="val">${fmtWon(res.feeWon)}</span></li>
      <li class="breakdown-item"><span>부가세 (${vatLabel})</span><span class="val">${bfVat === "none" ? "0원" : "+" + fmtWon(res.vatWon)}</span></li>
      <li class="breakdown-item is-total"><span>부가세 포함 합계</span><span class="val">${fmtWon(res.totalWon)}</span></li>
    `;

    const tips = [];
    if (res.isUnder50mSpecial) {
      tips.push(
        `월세 거래금액은 <strong>보증금 + (월세 × 100)</strong>으로 계산하되, 그 합계가 5천만 원 미만이면 <strong>월세 × 70</strong>으로 다시 계산합니다. 이번 계산은 70배가 적용되어 ${fmtMan(res.dealAmountWon)}이 되었습니다.`
      );
    }
    tips.push(
      "표의 요율·한도액은 중개사무소가 넘을 수 없는 <strong>상한</strong>입니다. 실제 금액은 상한 이하에서 협의하며, 시·도 조례로 요율한도가 더 낮을 수 있습니다."
    );
    if (bfVat !== "none") {
      tips.push(
        `부가세는 일반과세자 10%, 간이과세자는 업종별 부가율(부동산 중개업 20%)에 따라 4% 수준입니다. 현금영수증·세금계산서 발급 여부에 따라 청구되지 않을 수도 있습니다.`
      );
    }
    if (res.target === "officetel") {
      tips.push(
        "오피스텔은 전용면적 85㎡ 이하이면서 전용 부엌·수세식 화장실·목욕시설을 갖춘 경우에만 별표 2 요율(매매 0.5%·임대차 0.4%)이 적용되고, 요건을 갖추지 못하면 거래금액의 0.9% 이내에서 협의합니다."
      );
    }
    document.getElementById("bf-callout").innerHTML = `<strong>확인하세요:</strong> ${tips.join(" ")}`;

    bfLastSummary =
      `[자취생 머니노트 중개보수 계산]\n` +
      `• 거래: ${dealLabel}${res.target === "officetel" ? " · 오피스텔(85㎡ 이하)" : " · 주택"} / 거래금액 ${fmtWon(res.dealAmountWon)}\n` +
      `• 적용 상한요율: ${fmtRate(res.rate)} (${res.tierLabel})${res.capApplied ? " · 한도액 적용" : ""}\n` +
      `• 상한 중개보수: ${fmtWon(res.feeWon)} (부가세 별도)\n` +
      `• ${vatLabel}: ${fmtWon(res.vatWon)} → 부가세 포함 ${fmtWon(res.totalWon)}\n` +
      `• 실제 지급액은 상한 이하에서 협의로 정해집니다. (${CFG.brokerFee.legalBasis})`;
  }

  /* ========================================================================
     TOOL 5: 월세 세액공제 환급액 계산기 (조세특례제한법 제95조의2)
     ======================================================================== */
  let rcLastSummary = "";

  function initRentCredit() {
    const d = CFG.rentCredit.defaults;
    document.getElementById("rc-salary").value = d.salaryMan;
    document.getElementById("rc-rent").value = d.monthlyRentMan;
    document.getElementById("rc-months").value = d.months;
    document.getElementById("rc-other-income").value = d.otherIncomeBand;
    document.getElementById("rc-local-tax").checked = d.includeLocalTax;
    document.getElementById("rc-req-nohouse").checked = d.noHouse;
    document.getElementById("rc-req-address").checked = d.addressMatch;
    document.getElementById("rc-req-house").checked = d.houseQualified;
    document.getElementById("rc-req-worker").checked = d.worker;

    const chipRow = document.getElementById("rc-salary-chips");
    CFG.rentCredit.salaryChips.forEach((man) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = man === d.salaryMan ? "chip-btn is-active" : "chip-btn";
      btn.textContent = `총급여 ${fmtInt(man)}만`;
      btn.addEventListener("click", () => {
        chipRow.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        document.getElementById("rc-salary").value = man;
        calculateRentCredit();
      });
      chipRow.appendChild(btn);
    });

    const presetRow = document.getElementById("rc-presets");
    CFG.rentCredit.presets.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        presetRow.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        document.getElementById("rc-salary").value = p.salaryMan;
        chipRow.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("is-active"));
        calculateRentCredit();
      });
      presetRow.appendChild(btn);
    });

    [
      "rc-salary",
      "rc-rent",
      "rc-months",
      "rc-other-income",
      "rc-local-tax",
      "rc-req-nohouse",
      "rc-req-address",
      "rc-req-house",
      "rc-req-worker",
    ].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener("input", calculateRentCredit);
      el.addEventListener("change", calculateRentCredit);
    });

    document.getElementById("btn-calc-rc").addEventListener("click", () => {
      calculateRentCredit();
      scrollToResultOnMobile(document.getElementById("rc-result-card"));
    });

    document.getElementById("btn-copy-rc").addEventListener("click", () => copyText(rcLastSummary));

    calculateRentCredit();
  }

  function calculateRentCredit() {
    const res = CALC.calcRentTaxCredit({
      salaryWon: numVal("rc-salary") * 10000,
      otherIncomeBand: document.getElementById("rc-other-income").value,
      monthlyRentWon: numVal("rc-rent") * 10000,
      months: numVal("rc-months"),
      includeLocalTax: document.getElementById("rc-local-tax").checked,
      requirements: {
        noHouse: document.getElementById("rc-req-nohouse").checked,
        addressMatch: document.getElementById("rc-req-address").checked,
        houseQualified: document.getElementById("rc-req-house").checked,
        worker: document.getElementById("rc-req-worker").checked,
      },
    });

    const highlight = document.getElementById("rc-highlight");
    highlight.classList.remove("is-success", "is-warning", "is-danger");

    if (res.status === "pass") {
      highlight.classList.add("is-success");
      document.getElementById("rc-badge").textContent = `연말정산 세액공제 ${Math.round(res.rate * 100)}%`;
      document.getElementById("rc-headline").innerHTML = `예상 세액공제 <strong>${fmtWon(res.creditWon)}</strong>`;
      document.getElementById("rc-subline").textContent = res.includeLocalTax
        ? `지방소득세 10% 포함 총 ${fmtWon(res.totalWon)} 절감 · 월 평균 ${fmtWon(res.monthlyEquivalentWon)}`
        : `연 1회 연말정산에서 소득세 ${fmtWon(res.creditWon)} 감소 (지방소득세 별도)`;
    } else if (res.status === "warn") {
      highlight.classList.add("is-warning");
      document.getElementById("rc-badge").textContent = "요건 확인 필요";
      document.getElementById("rc-headline").innerHTML = res.rate > 0 ? `조건 충족 시 <strong>${fmtWon(res.creditWon)}</strong> 공제 가능` : `현재 조건은 <strong>공제 대상이 아니에요</strong>`;
      document.getElementById("rc-subline").textContent = res.missing.length
        ? `미충족 항목: ${res.missing.join(", ")}`
        : "아래 체크리스트를 확인해 주세요";
    } else {
      highlight.classList.add("is-danger");
      document.getElementById("rc-badge").textContent = "공제 대상 아님";
      document.getElementById("rc-headline").innerHTML = `현재 소득 기준은 <strong>공제 대상이 아니에요</strong>`;
      document.getElementById("rc-subline").textContent = res.rateNote;
    }

    document.getElementById("rc-kpi-rate").textContent = res.rate > 0 ? `${Math.round(res.rate * 100)}%` : "0%";
    document.getElementById("rc-kpi-eligible").textContent = fmtWon(res.eligibleRentWon);
    document.getElementById("rc-kpi-annual").textContent = fmtWon(res.annualRentWon);
    document.getElementById("rc-kpi-limit").textContent = res.limitApplied ? "한도 적용됨" : "한도 이내";

    document.getElementById("rc-breakdown").innerHTML = `
      <li class="breakdown-item"><span>연간 지급 월세 (${fmtInt(res.months)}개월)</span><span class="val">${fmtWon(res.annualRentWon)}</span></li>
      <li class="breakdown-item"><span>공제 대상 월세 (연 1,000만 원 한도)</span><span class="val">${fmtWon(res.eligibleRentWon)}</span></li>
      <li class="breakdown-item"><span>적용 공제율</span><span class="val">${res.rate > 0 ? Math.round(res.rate * 100) + "%" : "해당 없음"}</span></li>
      <li class="breakdown-item is-total"><span>소득세 세액공제액</span><span class="val">${fmtWon(res.creditWon)}</span></li>
      <li class="breakdown-item"><span>지방소득세 절감 (소득세의 10%)</span><span class="val">${res.includeLocalTax ? "+" + fmtWon(res.localTaxWon) : "미반영"}</span></li>
      <li class="breakdown-item is-total"><span>총 절감액</span><span class="val">${fmtWon(res.totalWon)}</span></li>
    `;

    const reqs = [
      {
        state: res.salaryWon > 0 && res.salaryWon <= CALC.RENT_CREDIT.salaryHighWon ? "ok" : "no",
        text: `총급여 ${fmtInt(res.salaryWon / 10000)}만 원 ${res.salaryWon <= CALC.RENT_CREDIT.salaryHighWon ? "(8,000만 원 이하 충족)" : "(8,000만 원 초과)"}`,
      },
      {
        state: res.otherIncomeBand === "none" ? "ok" : res.otherIncomeBand === "mid" ? "warn" : "no",
        text:
          res.otherIncomeBand === "none"
            ? "근로소득 외 종합소득금액 4,500만 원 이하 (17% 구간 유지)"
            : res.otherIncomeBand === "mid"
              ? "종합소득금액 4,500만 원 초과 — 17% 대신 15% 적용"
              : "종합소득금액 7,000만 원 초과 — 공제 불가",
      },
      { state: document.getElementById("rc-req-nohouse").checked ? "ok" : "no", text: "과세기간 종료일(12월 31일) 현재 무주택 세대주 또는 세대원" },
      { state: document.getElementById("rc-req-address").checked ? "ok" : "no", text: "임대차계약서 주소와 주민등록등본 주소 일치(전입신고 필수)" },
      { state: document.getElementById("rc-req-house").checked ? "ok" : "no", text: "국민주택규모(전용 85㎡ 이하) 또는 기준시가 4억 원 이하 주택(오피스텔·고시원 포함)" },
      { state: document.getElementById("rc-req-worker").checked ? "ok" : "no", text: "근로소득이 있는 근로자(사업소득만 있으면 대상 아님)" },
    ];

    document.getElementById("rc-checks").innerHTML = `
      <div class="diag-card status-${res.status === "pass" ? "pass" : res.status === "warn" ? "warn" : "fail"}">
        <div class="diag-top">
          <span class="diag-name">공제 요건 체크리스트</span>
          <span class="status-pill ${res.status === "pass" ? "pass" : res.status === "warn" ? "warn" : "fail"}">${res.status === "pass" ? "충족" : res.status === "warn" ? "보완 필요" : "미해당"}</span>
        </div>
        <ul class="check-list">
          ${reqs
            .map((item) => {
              const symbol = item.state === "ok" ? "✓" : item.state === "warn" ? "!" : "✕";
              return `<li><span class="check-dot ${item.state}" aria-hidden="true">${symbol}</span><span>${item.text}</span></li>`;
            })
            .join("")}
        </ul>
      </div>
    `;

    const tips = [];
    if (res.limitApplied) {
      tips.push("월세가 연 1,000만 원을 넘어 초과분은 공제되지 않았습니다. 세대주와 배우자가 따로 살며 각자 월세를 낸다면 두 사람 월세 합계로 1,000만 원까지 나눠 공제받을 수 있습니다(2026년 과세기간부터).");
    }
    if (res.creditWon > 0) {
      tips.push("세액공제는 '산출세액'에서 빼는 방식이라, 결정세액이 공제액보다 적으면 실제 환급액은 줄어듭니다. 결정세액이 0원에 가까운 저소득 구간이라면 현금영수증 소득공제나 청년월세 지원을 함께 살펴보세요.");
    }
    if (numVal("rc-months") < 12 && numVal("rc-months") > 0) {
      tips.push("연중 입주·이사한 경우에는 그해 실제로 산 기간(일수)만큼만 월세액을 일수로 나눠 계산합니다. 이 계산기는 입력한 개월 수로 단순 환산했습니다.");
    }
    tips.push("놓친 과거 연도분은 국세기본법상 <strong>5년</strong> 이내에 홈택스에서 경정청구로 돌려받을 수 있습니다.");
    document.getElementById("rc-callout").innerHTML = `<strong>확인하세요:</strong> ${tips.join(" ")}`;

    const bandLabel = { none: "4,500만 이하", mid: "4,500만 초과~7,000만", high: "7,000만 초과" }[res.otherIncomeBand];
    rcLastSummary =
      `[자취생 머니노트 월세 세액공제 계산]\n` +
      `• 총급여 ${fmtInt(res.salaryWon / 10000)}만 원 (종합소득금액 ${bandLabel}) → 공제율 ${res.rate > 0 ? Math.round(res.rate * 100) + "%" : "해당 없음"}\n` +
      `• 연간 월세 ${fmtWon(res.annualRentWon)} → 공제 대상 ${fmtWon(res.eligibleRentWon)}${res.limitApplied ? " (1,000만 원 한도 적용)" : ""}\n` +
      `• 예상 세액공제 ${fmtWon(res.creditWon)}${res.includeLocalTax ? ` + 지방소득세 ${fmtWon(res.localTaxWon)} = 총 ${fmtWon(res.totalWon)}` : ""}\n` +
      `• 판정: ${res.status === "pass" ? "요건 충족" : res.status === "warn" ? "요건 보완 필요" : "공제 대상 아님"}`;
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", () => {
    hydrateConfigBindings();
    initTabs();
    initJeonseWolse();
    initHousingSupport();
    initPartTimePay();
    initBrokerFee();
    initRentCredit();
  });
})();
