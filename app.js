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
  const VALID_TABS = ["jeonse", "support", "alba"];

  function activateTab(tabName, updateHash = true) {
    const target = VALID_TABS.includes(tabName) ? tabName : "jeonse";
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isActive = btn.dataset.tab === target;
      btn.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".tool-panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `panel-${target}`);
    });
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
    document.getElementById("hs-sub-account").checked = d.hasSubscriptionAccount;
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

    ["hs-age", "hs-income", "hs-deposit", "hs-rent", "hs-region", "hs-sub-account", "hs-orig-rule"].forEach(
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
    const hasSubAccount = document.getElementById("hs-sub-account").checked;
    const meetsOrigRule = document.getElementById("hs-orig-rule").checked;

    const ymIncomeLimit = med1 * ym.youthMedianIncomeRatio;
    const hbIncomeLimit = med1 * hb.medianIncomeRatio;
    const regionInfo = hb.standardRent1PersonWon[regionKey] || hb.standardRent1PersonWon.tier1;

    // --- 1) 청년월세 지원 진단 ---
    const ymAgeOk = age >= ym.minAge && age <= ym.maxAge;
    const ymResOk = hsResidence === "independent_rent";
    const ymIncomeOk = incomeWon <= ymIncomeLimit;

    const depositConvertedMonthly = (depositWon * ym.rentConversionRate) / 12;
    const combinedMonthly = depositConvertedMonthly + rentWon;
    const ymDepositOk = depositWon <= ym.maxDepositWon;
    const ymRentDirectOk = rentWon <= ym.maxMonthlyRentWon;
    const ymRentCombinedOk = combinedMonthly <= ym.maxCombinedMonthlyWon;
    const ymHousingOk = ymDepositOk && (ymRentDirectOk || ymRentCombinedOk);

    const isAutoIndependent = age >= ym.independentExemptionAge || incomeWon >= med1 * 0.5;
    const ymOrigOk = isAutoIndependent || meetsOrigRule;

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
          ? `월 소득 ${fmtWon(incomeWon)} ≤ 중위 60%(${fmtWon(ymIncomeLimit)})`
          : `월 소득 ${fmtWon(incomeWon)} > 중위 60%(${fmtWon(ymIncomeLimit)}) 초과`,
      },
      {
        state: ymHousingOk ? "ok" : "no",
        text: !ymDepositOk
          ? `보증금 ${fmtMan(depositWon)} > 한도 ${fmtMan(ym.maxDepositWon)} 초과`
          : ymRentDirectOk
            ? `보증금 ${fmtMan(depositWon)} · 월세 ${fmtWon(rentWon)} 기준 충족`
            : ymRentCombinedOk
              ? `월세 70만 초과이나 환산합계 ${fmtWon(combinedMonthly)} ≤ ${fmtWon(ym.maxCombinedMonthlyWon)} 충족`
              : `보증금 환산액+월세 합계 ${fmtWon(combinedMonthly)} > ${fmtWon(ym.maxCombinedMonthlyWon)} 초과`,
      },
      {
        state: hasSubAccount ? "ok" : "warn",
        text: hasSubAccount
          ? "주택청약통장 가입 요건 충족"
          : "청약통장 미가입 (신청 전 신규 가입하면 충족 가능)",
      },
      {
        state: ymOrigOk ? "ok" : "no",
        text: isAutoIndependent
          ? `만 ${ym.independentExemptionAge}세 이상 또는 독립소득 인정 구간 (원가구 심사 제외 가능)`
          : ymOrigOk
            ? "원가구 소득·재산 기준 충족 체크됨"
            : "원가구(부모님) 소득·재산 기준 초과 체크됨",
      },
    ];

    const ymHardPass = ymAgeOk && ymResOk && ymIncomeOk && ymHousingOk && ymOrigOk;
    let ymStatus = "fail";
    let ymPill = "미해당";
    let ymAmountText = "현재 조건에서는 신청이 어렵습니다";
    const ymEstMonthly = Math.min(rentWon, ym.maxMonthlySupportWon);
    const ymEstTotal = ymEstMonthly * ym.maxMonths;

    if (ymHardPass && hasSubAccount) {
      ymStatus = "pass";
      ymPill = "신청 가능성 높음";
      ymAmountText =
        rentWon > 0
          ? `예상 월 ${fmtWon(ymEstMonthly)} (최대 ${ym.maxMonths}개월 · 총 ${fmtWon(ymEstTotal)})`
          : `월 최대 ${fmtWon(ym.maxMonthlySupportWon)} (실제 월세 한도 내)`;
    } else if (ymHardPass && !hasSubAccount) {
      ymStatus = "warn";
      ymPill = "청약가입 후 가능";
      ymAmountText = `청약통장 가입 시 예상 월 ${fmtWon(ymEstMonthly)} 지원 가능`;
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
     Bootstrap
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", () => {
    hydrateConfigBindings();
    initTabs();
    initJeonseWolse();
    initHousingSupport();
    initPartTimePay();
  });
})();
