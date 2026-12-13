/**
 * 자취생 머니노트 — 계산 엔진 단위 테스트
 * 실행: node tests/calc.test.js
 * 근거: 공인중개사법 시행규칙 별표 1·2, 조세특례제한법 제95조의2 (2026-12-14 확인)
 *       청년월세 지원: 국토교통부 2026. 3. 18. 보도자료·정부24 서비스 안내(2026. 5. 8.)·복지로 2026년 신청 안내
 */
"use strict";

const assert = require("assert");
const calc = require("../calc.js");

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
}

const MAN = 10000;

/* ==========================================================================
   A. 월세 → 거래금액 환산 (보증금 + 월세×100, 5천만 미만이면 ×70)
   ========================================================================== */
console.log("\n[A] 월세 거래금액 환산");
test("보증금 1,000만 + 월세 60만 → 7,000만 원 (×100)", () => {
  const r = calc.convertWolseDealAmount({ depositWon: 1000 * MAN, monthlyRentWon: 60 * MAN });
  assert.strictEqual(r.dealAmountWon, 7000 * MAN);
  assert.strictEqual(r.multiplier, 100);
  assert.strictEqual(r.usedSpecialRule, false);
});

test("보증금 500만 + 월세 40만 → 100배 합계 4,500만(<5천만)이므로 ×70 → 3,300만 원", () => {
  const r = calc.convertWolseDealAmount({ depositWon: 500 * MAN, monthlyRentWon: 40 * MAN });
  assert.strictEqual(r.by100Won, 4500 * MAN);
  assert.strictEqual(r.dealAmountWon, 3300 * MAN);
  assert.strictEqual(r.multiplier, 70);
  assert.strictEqual(r.usedSpecialRule, true);
});

test("경계: 100배 합계가 정확히 5,000만 원이면 특례 미적용(×100)", () => {
  const r = calc.convertWolseDealAmount({ depositWon: 0, monthlyRentWon: 500000 });
  assert.strictEqual(r.by100Won, 50000000);
  assert.strictEqual(r.dealAmountWon, 50000000);
  assert.strictEqual(r.usedSpecialRule, false);
});

test("경계: 100배 합계 4,999만 원이면 특례 적용(×70)", () => {
  const r = calc.convertWolseDealAmount({ depositWon: 0, monthlyRentWon: 499900 });
  assert.strictEqual(r.dealAmountWon, 499900 * 70);
  assert.strictEqual(r.usedSpecialRule, true);
});

/* ==========================================================================
   B. 주택 매매 중개보수 구간·한도
   ========================================================================== */
console.log("\n[B] 주택 매매·교환 상한요율");
test("매매 4,000만 원 → 0.6%, 한도 25만 원 적용(240,000원은 한도 이내)", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 4000 * MAN, vatMode: "none" });
  assert.strictEqual(r.rate, 0.006);
  assert.strictEqual(r.feeWon, 240000);
  assert.strictEqual(r.capApplied, false);
});

test("매매 4,999만 9,999원 → 0.6% 계산액 299,999원 > 한도 25만 원 → 250,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 49999999, vatMode: "none" });
  assert.strictEqual(r.rate, 0.006);
  assert.strictEqual(r.feeWon, 250000);
  assert.strictEqual(r.capApplied, true);
});

test("경계: 매매 정확히 5,000만 원 → 0.5% 구간, 250,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 50000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 250000);
});

test("매매 1억 8,000만 원 → 0.5% 계산 90만 원이나 한도 80만 원 → 800,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 18000 * MAN, vatMode: "none" });
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 800000);
  assert.strictEqual(r.capApplied, true);
});

test("경계: 매매 정확히 2억 원 → 0.4% 구간, 800,000원(한도 없음)", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 200000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.capWon, null);
  assert.strictEqual(r.feeWon, 800000);
});

test("경계: 매매 9억 원 → 0.5% 구간, 4,500,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 900000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 4500000);
});

test("경계: 매매 8억 9,999만 원 → 0.4% 구간, 3,599,960원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 899990000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 3599960);
});

test("경계: 매매 12억 → 0.6%, 15억 → 0.7%", () => {
  const a = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 1200000000, vatMode: "none" });
  const b = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 1500000000, vatMode: "none" });
  assert.strictEqual(a.rate, 0.006);
  assert.strictEqual(b.rate, 0.007);
  assert.strictEqual(b.feeWon, 10500000);
});

/* ==========================================================================
   C. 주택 임대차(전세·월세) 중개보수
   ========================================================================== */
console.log("\n[C] 주택 임대차 상한요율");
test("전세 3억 원 → 0.3%, 900,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 300000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.003);
  assert.strictEqual(r.feeWon, 900000);
});

test("경계: 전세 1억 원 → 0.3% 구간(1억 이상), 300,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 100000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.003);
  assert.strictEqual(r.feeWon, 300000);
});

test("경계: 전세 9,999만 9,999원 → 0.4% 계산 399,999원 > 한도 30만 → 300,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 99999999, vatMode: "none" });
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 300000);
  assert.strictEqual(r.capApplied, true);
});

test("경계: 전세 정확히 5,000만 원 → 0.4% 구간, 200,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 50000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 200000);
});

test("경계: 전세 4,999만 원 → 0.5% 계산 249,950원 > 한도 20만 → 200,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 49990000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 200000);
});

test("경계: 전세 6억 원 → 0.4% 구간, 2,400,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 600000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 2400000);
});

test("월세 보증금 1,000만·월 60만 → 7,000만 원, 0.4% = 280,000원(한도 30만 이내)", () => {
  const r = calc.calcBrokerFee({
    dealType: "wolse",
    target: "house",
    depositWon: 1000 * MAN,
    monthlyRentWon: 60 * MAN,
    vatMode: "none",
  });
  assert.strictEqual(r.dealAmountWon, 7000 * MAN);
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 280000);
});

test("월세 보증금 500만·월 40만 → ×70 재산정 3,300만 원, 0.5% = 165,000원(한도 20만 이내)", () => {
  const r = calc.calcBrokerFee({
    dealType: "wolse",
    target: "house",
    depositWon: 500 * MAN,
    monthlyRentWon: 40 * MAN,
    vatMode: "none",
  });
  assert.strictEqual(r.dealAmountWon, 3300 * MAN);
  assert.strictEqual(r.isUnder50mSpecial, true);
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 165000);
});

test("월세 보증금 1,000만·월 100만 → 1억 1,000만 원, 0.3% = 330,000원", () => {
  const r = calc.calcBrokerFee({
    dealType: "wolse",
    target: "house",
    depositWon: 1000 * MAN,
    monthlyRentWon: 100 * MAN,
    vatMode: "none",
  });
  assert.strictEqual(r.dealAmountWon, 11000 * MAN);
  assert.strictEqual(r.rate, 0.003);
  assert.strictEqual(r.feeWon, 330000);
});

/* ==========================================================================
   D. 오피스텔(별표 2) 및 부가세
   ========================================================================== */
console.log("\n[D] 오피스텔 요율 · 부가세");
test("오피스텔 매매 3억 원 → 0.5% = 1,500,000원(한도 없음)", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "officetel", priceWon: 300000000, vatMode: "none" });
  assert.strictEqual(r.rate, 0.005);
  assert.strictEqual(r.feeWon, 1500000);
});

test("오피스텔 월세 보증금 1,000만·월 70만 → 8,000만 원, 0.4% = 320,000원", () => {
  const r = calc.calcBrokerFee({
    dealType: "wolse",
    target: "officetel",
    depositWon: 1000 * MAN,
    monthlyRentWon: 70 * MAN,
    vatMode: "none",
  });
  assert.strictEqual(r.dealAmountWon, 8000 * MAN);
  assert.strictEqual(r.rate, 0.004);
  assert.strictEqual(r.feeWon, 320000);
});

test("일반과세자 부가세 10%: 전세 3억 상한 90만 원 → 부가세 90,000원, 총 990,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 300000000, vatMode: "general" });
  assert.strictEqual(r.feeWon, 900000);
  assert.strictEqual(r.vatWon, 90000);
  assert.strictEqual(r.totalWon, 990000);
});

test("간이과세자 4%: 전세 3억 상한 90만 원 → 부가세 36,000원, 총 936,000원", () => {
  const r = calc.calcBrokerFee({ dealType: "jeonse", target: "house", depositWon: 300000000, vatMode: "simplified" });
  assert.strictEqual(r.vatWon, 36000);
  assert.strictEqual(r.totalWon, 936000);
});

test("부가세 미청구: 부가세 0원", () => {
  const r = calc.calcBrokerFee({ dealType: "sale", target: "house", priceWon: 300000000, vatMode: "none" });
  assert.strictEqual(r.vatWon, 0);
  assert.strictEqual(r.totalWon, r.feeWon);
});

/* ==========================================================================
   E. 월세 세액공제
   ========================================================================== */
console.log("\n[E] 월세 세액공제 (조세특례제한법 제95조의2)");
test("총급여 5,000만·월세 70만×12 → 840만 × 17% = 1,428,000원", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 700000,
    months: 12,
    includeLocalTax: false,
    requirements: {},
  });
  assert.strictEqual(r.rate, 0.17);
  assert.strictEqual(r.annualRentWon, 8400000);
  assert.strictEqual(r.creditWon, 1428000);
  assert.strictEqual(r.status, "pass");
});

test("지방소득세 10% 포함 → 1,428,000 + 142,800 = 1,570,800원", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 700000,
    months: 12,
    includeLocalTax: true,
    requirements: {},
  });
  assert.strictEqual(r.localTaxWon, 142800);
  assert.strictEqual(r.totalWon, 1570800);
});

test("경계: 총급여 정확히 5,500만 원 → 17% 구간", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 55000000,
    otherIncomeBand: "none",
    monthlyRentWon: 500000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0.17);
});

test("경계: 총급여 5,500만 1원 → 15% 구간", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 55000001,
    otherIncomeBand: "none",
    monthlyRentWon: 500000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0.15);
});

test("경계: 총급여 정확히 8,000만 원 → 15% 구간", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 80000000,
    otherIncomeBand: "none",
    monthlyRentWon: 500000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0.15);
});

test("총급여 8,000만 원 초과 → 공제 대상 아님(0원, fail)", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 80000001,
    otherIncomeBand: "none",
    monthlyRentWon: 500000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0);
  assert.strictEqual(r.creditWon, 0);
  assert.strictEqual(r.status, "fail");
});

test("종합소득금액 4,500만 초과 구간이면 총급여 5,500만 이하라도 15%", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "mid",
    monthlyRentWon: 700000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0.15);
  assert.strictEqual(r.creditWon, 1260000);
});

test("종합소득금액 7,000만 초과 → 공제 불가", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 40000000,
    otherIncomeBand: "high",
    monthlyRentWon: 700000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.rate, 0);
  assert.strictEqual(r.status, "fail");
  assert.ok(r.missing.some((m) => m.includes("종합소득금액")));
});

test("연간 월세 1,500만 → 1,000만 원 한도 적용, 17% = 1,700,000원", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 1250000,
    months: 12,
    includeLocalTax: false,
  });
  assert.strictEqual(r.annualRentWon, 15000000);
  assert.strictEqual(r.eligibleRentWon, 10000000);
  assert.strictEqual(r.limitApplied, true);
  assert.strictEqual(r.creditWon, 1700000);
});

test("경계: 연간 월세 정확히 1,000만 원(월 100만×10개월) → 한도 초과 아님, 15% = 1,500,000원", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 60000000,
    otherIncomeBand: "none",
    monthlyRentWon: 1000000,
    months: 10,
    includeLocalTax: false,
  });
  assert.strictEqual(r.annualRentWon, 10000000);
  assert.strictEqual(r.limitApplied, false);
  assert.strictEqual(r.creditWon, 1500000);
});

test("중간 입주 6개월만 지급 → 6개월분만 공제", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 600000,
    months: 6,
    includeLocalTax: false,
  });
  assert.strictEqual(r.annualRentWon, 3600000);
  assert.strictEqual(r.creditWon, 612000);
});

test("무주택 요건 미충족 → warn + 사유 표시(금액은 참고치로 계산)", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 700000,
    months: 12,
    includeLocalTax: false,
    requirements: { noHouse: false },
  });
  assert.strictEqual(r.status, "warn");
  assert.strictEqual(r.eligible, false);
  assert.strictEqual(r.creditWon, 1428000);
  assert.ok(r.missing[0].includes("무주택"));
});

test("전입신고 미이행 → warn", () => {
  const r = calc.calcRentTaxCredit({
    salaryWon: 50000000,
    otherIncomeBand: "none",
    monthlyRentWon: 700000,
    months: 12,
    requirements: { addressMatch: false },
  });
  assert.strictEqual(r.status, "warn");
  assert.ok(r.missing.some((m) => m.includes("전입신고")));
});

/* ==========================================================================
   F. 청년월세 지원 자가진단 (2026년 국토교통부 계속사업 기준)
   ========================================================================== */
console.log("\n[F] 청년월세 지원 자가진단 (2026 기준)");

const YOUTH = calc.YOUTH_RENT;
const MEDIAN_1 = 2564238; // 2026년 1인 가구 기준 중위소득 (보건복지부 고시 제2025-135호)

/** 2026년 기준 통과하는 기본 입력값 */
function youthInput(over) {
  return Object.assign(
    {
      age: 25,
      incomeWon: 1000000,
      depositWon: 10000000,
      rentWon: 550000,
      independentRent: true,
      meetsOriginalHouseholdRule: true,
      hasSubscriptionAccount: false,
      youthMedianIncomeWon: MEDIAN_1,
    },
    over || {}
  );
}

test("2026 기준 상수: 월세 60만·보증금 5천만·환산 2.5%·합산 70만·지원 20만×24회", () => {
  assert.strictEqual(YOUTH.maxMonthlyRentWon, 600000);
  assert.strictEqual(YOUTH.maxDepositWon, 50000000);
  assert.strictEqual(YOUTH.rentConversionRate, 0.025);
  assert.strictEqual(YOUTH.maxCombinedMonthlyWon, 700000);
  assert.strictEqual(YOUTH.maxMonthlySupportWon, 200000);
  assert.strictEqual(YOUTH.maxMonths, 24);
  assert.strictEqual(YOUTH.minAge, 19);
  assert.strictEqual(YOUTH.maxAge, 34);
});

test("청약통장 요건은 2026년 신규 모집부터 폐지 → 미가입이어도 신청 가능", () => {
  assert.strictEqual(YOUTH.subscriptionAccountRequired, false);
  const r = calc.evaluateYouthRentSupport(youthInput({ hasSubscriptionAccount: false }));
  assert.strictEqual(r.subscriptionOk, true);
  assert.strictEqual(r.eligible, true);
});

test("기본 조건(만 25세·월소득 100만·보증금 1,000만·월세 55만) → 신청 가능, 월 20만 원", () => {
  const r = calc.evaluateYouthRentSupport(youthInput());
  assert.strictEqual(r.eligible, true);
  assert.strictEqual(r.estimatedMonthlyWon, 200000);
  assert.strictEqual(r.estimatedTotalWon, 4800000);
});

test("경계: 월세 정확히 60만 원 → 직접 기준 충족", () => {
  const r = calc.evaluateYouthRentSupport(youthInput({ rentWon: 600000, depositWon: 0 }));
  assert.strictEqual(r.rentDirectOk, true);
  assert.strictEqual(r.housingOk, true);
  assert.strictEqual(r.eligible, true);
});

test("경계: 월세 60만 1원 → 직접 기준 미달, 보증금 환산 후 합산 70만 이하라 통과", () => {
  const r = calc.evaluateYouthRentSupport(youthInput({ rentWon: 600001, depositWon: 10000000 }));
  assert.strictEqual(r.rentDirectOk, false);
  assert.strictEqual(r.rentCombinedOk, true);
  assert.strictEqual(r.housingOk, true);
  assert.strictEqual(r.estimatedMonthlyWon, 200000);
});

test("환산율 2.5%: 보증금 2,000만·월세 65만 → 41,667+650,000=691,667원으로 통과 (5.5%였다면 741,667원으로 탈락)", () => {
  const r = calc.evaluateYouthRentSupport(youthInput({ rentWon: 650000, depositWon: 20000000 }));
  assert.strictEqual(Math.round(r.depositConvertedMonthly), 41667);
  assert.strictEqual(Math.round(r.combinedMonthly), 691667);
  assert.strictEqual(r.housingOk, true);
});

test("합산 70만 원 초과 → 주택 요건 미충족", () => {
  const r = calc.evaluateYouthRentSupport(youthInput({ rentWon: 650000, depositWon: 30000000 }));
  assert.strictEqual(Math.round(r.combinedMonthly), 712500);
  assert.strictEqual(r.housingOk, false);
  assert.strictEqual(r.eligible, false);
});

test("보증금 5,000만 원 초과 → 월세가 낮아도 탈락", () => {
  const r = calc.evaluateYouthRentSupport(youthInput({ rentWon: 300000, depositWon: 51000000 }));
  assert.strictEqual(r.depositOk, false);
  assert.strictEqual(r.housingOk, false);
  assert.strictEqual(r.eligible, false);
});

test("연령 경계: 만 19세·34세는 가능, 18세·35세는 불가", () => {
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ age: 19 })).ageOk, true);
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ age: 34 })).ageOk, true);
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ age: 18 })).eligible, false);
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ age: 35 })).eligible, false);
});

test("소득 경계: 중위 60%(1,538,542.8원) 이하면 충족, 1,538,543원은 초과 (만 25세는 독립소득 미달)", () => {
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ incomeWon: 1538000 })).incomeOk, true);
  const over = calc.evaluateYouthRentSupport(youthInput({ incomeWon: 1538543 }));
  assert.strictEqual(over.incomeOk, false);
  assert.strictEqual(over.eligible, false);
});

test("만 30세 이상은 원가구 심사 제외 → 원가구 미충족이어도 통과", () => {
  const young = calc.evaluateYouthRentSupport(youthInput({ age: 25, meetsOriginalHouseholdRule: false }));
  assert.strictEqual(young.autoIndependent, false);
  assert.strictEqual(young.eligible, false);
  const thirty = calc.evaluateYouthRentSupport(
    youthInput({ age: 31, incomeWon: 900000, meetsOriginalHouseholdRule: false })
  );
  assert.strictEqual(thirty.autoIndependent, true);
  assert.strictEqual(thirty.eligible, true);
});

test("부모와 동거·자가 거주는 신청 대상 아님", () => {
  assert.strictEqual(calc.evaluateYouthRentSupport(youthInput({ independentRent: false })).eligible, false);
});

test("criteria를 넘기면 기준값을 덮어쓸 수 있다(기준 변경 대응)", () => {
  const r = calc.evaluateYouthRentSupport(
    youthInput({ rentWon: 650000, depositWon: 0 }),
    { maxMonthlyRentWon: 700000 }
  );
  assert.strictEqual(r.rentDirectOk, true);
  assert.strictEqual(r.eligible, true);
});

console.log(`\n결과: ${passed}개 통과, ${failures.length}개 실패`);
if (failures.length > 0) {
  failures.forEach((f) => console.log(` - ${f.name}: ${f.message}`));
  process.exit(1);
}
