/**
 * 자취생 머니노트 계산기 허브 — 순수 계산 엔진 (calc.js)
 * ------------------------------------------------------------------
 * 화면(DOM)과 분리된 순수 함수 모음입니다. 같은 함수를 브라우저(app.js)와
 * 단위 테스트(Node.js, tests/calc.test.js)가 함께 사용하므로, 법령 수치만
 * 바꾸면 화면과 테스트가 동시에 검증됩니다.
 *
 * 근거 법령 (2026-12-14 확인)
 *  - 주택 중개보수: 공인중개사법 시행규칙 제20조 및 별표 1(2021. 10. 19. 신설, 현행)
 *                   같은 규칙 별표 2(오피스텔, 2026. 8. 28. 시행)
 *  - 월세 세액공제: 조세특례제한법 제95조의2(2025. 12. 23. 개정, 2026년 과세기간 적용)
 *                   같은 법 시행령 제95조
 *  - 청년월세 지원: 국토교통부 보도자료 2026. 3. 18.(계속사업 전환·청약통장 요건 폐지),
 *                   정부24 「청년월세 지원」 서비스 안내(최종수정 2026. 5. 8.) 선정기준,
 *                   복지로 「2026년 청년월세 지원 신청 안내」(2026. 3. 20.)
 *                   2026년 기준 중위소득: 보건복지부 고시 제2025-135호
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MONEYNOTE_CALC = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EOK = 100000000;
  const MAN = 10000;

  const toWon = (man) => Math.round((Number(man) || 0) * MAN);
  const toMan = (won) => (Number(won) || 0) / MAN;

  /* ======================================================================
     1. 부동산 중개보수(복비) 계산기
     ====================================================================== */

  /**
   * 주택 중개보수 상한요율표 — 공인중개사법 시행규칙 [별표 1]
   * from: 이상(포함) / to: 미만(불포함), 최상위 구간은 to: Infinity
   */
  const HOUSE_SALE_TIERS = [
    { from: 0, to: 50000000, rate: 0.006, capWon: 250000, label: "5천만 원 미만" },
    { from: 50000000, to: 200000000, rate: 0.005, capWon: 800000, label: "5천만 원 이상 ~ 2억 원 미만" },
    { from: 200000000, to: 900000000, rate: 0.004, capWon: null, label: "2억 원 이상 ~ 9억 원 미만" },
    { from: 900000000, to: 1200000000, rate: 0.005, capWon: null, label: "9억 원 이상 ~ 12억 원 미만" },
    { from: 1200000000, to: 1500000000, rate: 0.006, capWon: null, label: "12억 원 이상 ~ 15억 원 미만" },
    { from: 1500000000, to: Infinity, rate: 0.007, capWon: null, label: "15억 원 이상" },
  ];

  const HOUSE_RENT_TIERS = [
    { from: 0, to: 50000000, rate: 0.005, capWon: 200000, label: "5천만 원 미만" },
    { from: 50000000, to: 100000000, rate: 0.004, capWon: 300000, label: "5천만 원 이상 ~ 1억 원 미만" },
    { from: 100000000, to: 600000000, rate: 0.003, capWon: null, label: "1억 원 이상 ~ 6억 원 미만" },
    { from: 600000000, to: 1200000000, rate: 0.004, capWon: null, label: "6억 원 이상 ~ 12억 원 미만" },
    { from: 1200000000, to: 1500000000, rate: 0.005, capWon: null, label: "12억 원 이상 ~ 15억 원 미만" },
    { from: 1500000000, to: Infinity, rate: 0.006, capWon: null, label: "15억 원 이상" },
  ];

  /** 오피스텔 — 별표 2 (전용 85㎡ 이하 + 설비 요건 충족 시). 한도액 없음. */
  const OFFICETEL = {
    sale: { rate: 0.005, capWon: null, label: "오피스텔 매매·교환 (별표 2)" },
    rent: { rate: 0.004, capWon: null, label: "오피스텔 임대차 등 (별표 2)" },
  };

  /** 월세 거래금액 환산: 보증금 + 월세×100, 그 합이 5천만 원 미만이면 보증금 + 월세×70 */
  function convertWolseDealAmount({ depositWon, monthlyRentWon }) {
    const deposit = Math.max(0, Number(depositWon) || 0);
    const rent = Math.max(0, Number(monthlyRentWon) || 0);
    const by100 = deposit + rent * 100;
    if (by100 < 50000000) {
      return {
        dealAmountWon: deposit + rent * 70,
        multiplier: 70,
        usedSpecialRule: true,
        by100Won: by100,
      };
    }
    return { dealAmountWon: by100, multiplier: 100, usedSpecialRule: false, by100Won: by100 };
  }

  function findTier(tiers, amountWon) {
    for (let i = 0; i < tiers.length; i += 1) {
      const t = tiers[i];
      if (amountWon >= t.from && amountWon < t.to) return t;
    }
    return tiers[tiers.length - 1];
  }

  /**
   * 중개보수 상한액 계산
   * @param {object} input
   *   dealType: "sale" | "jeonse" | "wolse"
   *   target:   "house" | "officetel"
   *   priceWon, depositWon, monthlyRentWon: 원 단위
   *   vatMode:  "general"(10%) | "simplified"(4%) | "none"(0%)
   *   vatIncluded: boolean — 표시 금액이 부가세 포함인지 여부(계산에는 영향 없음)
   */
  function calcBrokerFee(input) {
    const dealType = input.dealType === "jeonse" || input.dealType === "wolse" ? input.dealType : "sale";
    const target = input.target === "officetel" ? "officetel" : "house";
    const vatMode =
      input.vatMode === "simplified" || input.vatMode === "none" ? input.vatMode : "general";

    let dealAmountWon = 0;
    let conversion = null;

    if (dealType === "sale") {
      dealAmountWon = Math.max(0, Math.round(Number(input.priceWon) || 0));
    } else if (dealType === "jeonse") {
      dealAmountWon = Math.max(0, Math.round(Number(input.depositWon) || 0));
    } else {
      conversion = convertWolseDealAmount({
        depositWon: input.depositWon,
        monthlyRentWon: input.monthlyRentWon,
      });
      dealAmountWon = conversion.dealAmountWon;
    }

    let rate;
    let capWon = null;
    let tierLabel;
    let tableLabel;

    if (target === "officetel") {
      const row = dealType === "sale" ? OFFICETEL.sale : OFFICETEL.rent;
      rate = row.rate;
      capWon = row.capWon;
      tierLabel = dealType === "sale" ? "오피스텔 매매·교환" : "오피스텔 임대차 등";
      tableLabel = "공인중개사법 시행규칙 별표 2 (오피스텔)";
    } else {
      const tiers = dealType === "sale" ? HOUSE_SALE_TIERS : HOUSE_RENT_TIERS;
      const tier = findTier(tiers, dealAmountWon);
      rate = tier.rate;
      capWon = tier.capWon;
      tierLabel = tier.label;
      tableLabel = dealType === "sale" ? "별표 1 주택 매매·교환" : "별표 1 주택 임대차 등";
    }

    const feeByRateWon = dealAmountWon * rate;
    const capApplied = capWon != null && feeByRateWon > capWon;
    // 상한액이므로 원 미만은 버림(내림) — 실제 지급액은 이 금액 이하에서 협의
    const feeWon = Math.floor(capApplied ? capWon : feeByRateWon);

    const vatRate = vatMode === "general" ? 0.1 : vatMode === "simplified" ? 0.04 : 0;
    const vatWon = vatMode === "none" ? 0 : Math.floor(feeWon * vatRate);
    const totalWon = feeWon + vatWon;

    return {
      dealType,
      target,
      vatMode,
      dealAmountWon,
      conversion,
      rate,
      capWon,
      capApplied,
      feeByRateWon: Math.floor(feeByRateWon),
      feeWon,
      vatRate,
      vatWon,
      totalWon,
      tierLabel,
      tableLabel,
      isUnder50mSpecial: Boolean(conversion && conversion.usedSpecialRule),
    };
  }

  /* ======================================================================
     2. 월세 세액공제 환급액 계산기 (조세특례제한법 제95조의2)
     ====================================================================== */

  const RENT_CREDIT = {
    annualLimitWon: 10000000, // 연간 공제대상 월세 한도 1,000만 원
    salaryLowWon: 55000000, // 총급여 5,500만 원 이하 → 17%
    salaryHighWon: 80000000, // 총급여 8,000만 원 이하 → 15%
    rateLow: 0.17,
    rateHigh: 0.15,
    otherIncomeLowWon: 45000000, // 종합소득금액 4,500만 원 이하 → 17%
    otherIncomeHighWon: 70000000, // 종합소득금액 7,000만 원 초과 → 공제 불가
    localIncomeTaxRate: 0.1, // 지방소득세 = 소득세의 10%
    claimYears: 5, // 경정청구 기한 5년
    maxAreaSqm: 85,
    maxStandardPriceWon: 400000000,
  };

  /**
   * @param {object} input
   *   salaryWon: 총급여 (원)
   *   otherIncomeBand: "none"(4,500만 이하) | "mid"(4,500만 초과~7,000만) | "high"(7,000만 초과)
   *   monthlyRentWon: 월세 (원)
   *   months: 지급 개월 수 (1~12)
   *   includeLocalTax: boolean — 지방소득세 10%까지 반영
   *   requirements: { noHouse, addressMatch, houseQualified, worker }
   */
  function calcRentTaxCredit(input) {
    const salaryWon = Math.max(0, Math.round(Number(input.salaryWon) || 0));
    const band = input.otherIncomeBand === "mid" || input.otherIncomeBand === "high" ? input.otherIncomeBand : "none";
    const monthlyRentWon = Math.max(0, Math.round(Number(input.monthlyRentWon) || 0));
    const months = Math.min(12, Math.max(0, Math.round(Number(input.months) || 0)));
    const includeLocalTax = input.includeLocalTax !== false;
    const req = input.requirements || {};
    const noHouse = req.noHouse !== false;
    const addressMatch = req.addressMatch !== false;
    const houseQualified = req.houseQualified !== false;
    const worker = req.worker !== false;

    // 공제율 결정
    let rate = 0;
    let rateNote;
    if (band === "high") {
      rate = 0;
      rateNote = "종합소득금액 7,000만 원 초과 — 공제 대상 아님";
    } else if (salaryWon > RENT_CREDIT.salaryHighWon) {
      rate = 0;
      rateNote = "총급여 8,000만 원 초과 — 공제 대상 아님";
    } else if (salaryWon <= RENT_CREDIT.salaryLowWon && band !== "mid") {
      rate = RENT_CREDIT.rateLow;
      rateNote = "총급여 5,500만 원 이하 · 종합소득 4,500만 원 이하 → 17%";
    } else if (band === "mid") {
      rate = RENT_CREDIT.rateHigh;
      rateNote = "종합소득금액 4,500만 원 초과 → 15% 적용";
    } else {
      rate = RENT_CREDIT.rateHigh;
      rateNote = "총급여 5,500만 원 초과 ~ 8,000만 원 이하 → 15%";
    }

    const annualRentWon = monthlyRentWon * months;
    const eligibleRentWon = Math.min(annualRentWon, RENT_CREDIT.annualLimitWon);
    const limitApplied = annualRentWon > RENT_CREDIT.annualLimitWon;

    const creditWon = Math.floor(eligibleRentWon * rate);
    const localTaxWon = includeLocalTax ? Math.floor(creditWon * RENT_CREDIT.localIncomeTaxRate) : 0;
    const totalWon = creditWon + localTaxWon;

    const missing = [];
    if (!noHouse) missing.push("무주택 세대주(또는 세대원) 요건");
    if (!addressMatch) missing.push("임대차계약서 주소 = 주민등록 주소(전입신고)");
    if (!houseQualified) missing.push("국민주택규모(전용 85㎡ 이하) 또는 기준시가 4억 원 이하");
    if (!worker) missing.push("근로소득자 요건");
    if (rate === 0 && band !== "high" && salaryWon > RENT_CREDIT.salaryHighWon) {
      missing.push("총급여 8,000만 원 이하");
    }
    if (band === "high") missing.push("종합소득금액 7,000만 원 이하");

    const eligible = rate > 0 && missing.length === 0;
    const status = eligible ? "pass" : rate === 0 ? "fail" : "warn";

    return {
      salaryWon,
      otherIncomeBand: band,
      monthlyRentWon,
      months,
      annualRentWon,
      eligibleRentWon,
      limitApplied,
      rate,
      rateNote,
      creditWon,
      localTaxWon,
      totalWon,
      monthlyEquivalentWon: months > 0 ? Math.floor(creditWon / 12) : 0,
      includeLocalTax,
      missing,
      status,
      eligible,
      limits: RENT_CREDIT,
    };
  }

  /* ======================================================================
     3. 청년월세 지원 자가진단 (국토교통부 2026년 계속사업 기준)
     ====================================================================== */

  /**
   * 2026년 「청년월세 지원사업」 선정기준
   *  - 임차보증금 5,000만 원 이하 + 월세 60만 원 이하
   *  - 월세가 60만 원을 넘으면 (보증금 × 연 2.5% ÷ 12) + 월세 ≤ 70만 원이면 지원 가능
   *    (2.5% = 주택임대차보호법 제7조의2 제2호의 한국은행 기준금리)
   *  - 청년가구: 중위소득 60% 이하 / 재산 1억 2,200만 원 이하
   *  - 원가구: 중위소득 100% 이하 / 재산 4억 7,000만 원 이하
   *  - 청약통장 가입 요건은 2026년 신규 모집부터 삭제됨
   */
  const YOUTH_RENT = {
    programName: "청년월세 지원",
    referenceYear: 2026,
    minAge: 19,
    maxAge: 34,
    maxMonthlySupportWon: 200000, // 실제 납부 월세 범위 내 월 최대 20만 원
    maxMonths: 24, // 최대 24회(생애 1회)
    youthMedianIncomeRatio: 0.6, // 청년가구 기준 중위소득 60%
    originalMedianIncomeRatio: 1.0, // 원가구 기준 중위소득 100%
    youthAssetLimitWon: 122000000, // 청년가구 재산 1억 2,200만 원
    originalAssetLimitWon: 470000000, // 원가구 재산 4억 7,000만 원
    maxDepositWon: 50000000, // 임차보증금 5,000만 원 이하
    maxMonthlyRentWon: 600000, // 월세 60만 원 이하
    rentConversionRate: 0.025, // 월세 초과 시 보증금 환산율 (연 2.5%)
    maxCombinedMonthlyWon: 700000, // 보증금 월세환산액 + 월세 70만 원 이하
    independentExemptionAge: 30, // 만 30세 이상은 원가구 소득·재산 미고려
    independentIncomeRatio: 0.5, // 만 30세 미만이어도 중위 50% 이상 소득이면 독립 인정
    subscriptionAccountRequired: false, // 2026년 신규 모집부터 청약통장 요건 폐지
  };

  /**
   * 청년월세 지원 자가진단 — 요건별 충족 여부만 판정하는 순수 함수
   * @param {object} input
   *   age: 만 나이
   *   incomeWon: 청년가구 월 소득평가액 (원)
   *   depositWon / rentWon: 임차보증금·월세 (원)
   *   independentRent: 부모와 별도 거주하는 무주택 임차 여부
   *   meetsOriginalHouseholdRule: 원가구 소득·재산 기준 충족 체크 여부
   *   hasSubscriptionAccount: 청약통장 가입 여부 (2026년부터 요건 아님, 참고값)
   *   youthMedianIncomeWon: 1인 가구 기준 중위소득 (원)
   *   criteria: YOUTH_RENT 기본값을 덮어쓸 기준값 (테스트·기준 변경용)
   * @param {object} [overrides] 두 번째 인자로 기준값을 바로 덮어쓸 수도 있습니다.
   */
  function evaluateYouthRentSupport(input, overrides) {
    const criteria = Object.assign({}, YOUTH_RENT, (input && input.criteria) || {}, overrides || {});
    const src = input || {};
    const age = Math.max(0, Math.round(Number(src.age) || 0));
    const incomeWon = Math.max(0, Math.round(Number(src.incomeWon) || 0));
    const depositWon = Math.max(0, Math.round(Number(src.depositWon) || 0));
    const rentWon = Math.max(0, Math.round(Number(src.rentWon) || 0));
    const youthMedianIncomeWon = Math.max(0, Math.round(Number(src.youthMedianIncomeWon) || 0));

    const ageOk = age >= criteria.minAge && age <= criteria.maxAge;
    const residenceOk = src.independentRent === true;
    const incomeLimitWon = youthMedianIncomeWon * criteria.youthMedianIncomeRatio;
    // 중위소득을 넘기지 않으면 소득 심사는 생략(불리하게 판정하지 않음)
    const incomeOk = youthMedianIncomeWon > 0 ? incomeWon <= incomeLimitWon : true;

    // 보증금을 월세로 환산 (연 2.5% ÷ 12개월)
    const depositConvertedMonthly = (depositWon * criteria.rentConversionRate) / 12;
    const combinedMonthly = depositConvertedMonthly + rentWon;
    const depositOk = depositWon <= criteria.maxDepositWon;
    const rentDirectOk = rentWon <= criteria.maxMonthlyRentWon;
    const rentCombinedOk = combinedMonthly <= criteria.maxCombinedMonthlyWon;
    const housingOk = depositOk && (rentDirectOk || rentCombinedOk);

    const autoIndependent =
      age >= criteria.independentExemptionAge ||
      (youthMedianIncomeWon > 0 && incomeWon >= youthMedianIncomeWon * criteria.independentIncomeRatio);
    const originalHouseholdOk = autoIndependent || src.meetsOriginalHouseholdRule !== false;
    const subscriptionOk = !criteria.subscriptionAccountRequired || src.hasSubscriptionAccount !== false;

    const hardPass = ageOk && residenceOk && incomeOk && housingOk && originalHouseholdOk;
    const eligible = hardPass && subscriptionOk;
    const estimatedMonthlyWon = Math.min(rentWon, criteria.maxMonthlySupportWon);

    return {
      criteria,
      age,
      incomeWon,
      depositWon,
      rentWon,
      incomeLimitWon,
      ageOk,
      residenceOk,
      incomeOk,
      depositOk,
      rentDirectOk,
      rentCombinedOk,
      housingOk,
      depositConvertedMonthly,
      combinedMonthly,
      autoIndependent,
      originalHouseholdOk,
      subscriptionOk,
      hardPass,
      eligible,
      estimatedMonthlyWon,
      estimatedTotalWon: estimatedMonthlyWon * criteria.maxMonths,
    };
  }

  /** 이자·이용료 없이 안전하게 숫자 포맷 (테스트용) */
  function formatWon(won) {
    return `${Math.round(Number(won) || 0).toLocaleString("ko-KR")}원`;
  }

  return {
    EOK,
    MAN,
    toWon,
    toMan,
    formatWon,
    HOUSE_SALE_TIERS,
    HOUSE_RENT_TIERS,
    OFFICETEL,
    RENT_CREDIT,
    YOUTH_RENT,
    evaluateYouthRentSupport,
    convertWolseDealAmount,
    calcBrokerFee,
    calcRentTaxCredit,
  };
});
