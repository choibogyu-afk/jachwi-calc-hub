/**
 * 자취생 머니노트 계산기 허브 — 통합 기준 수치 설정 파일 (config.js)
 * ------------------------------------------------------------------
 * 2026년 최신 법령·고시 수치를 한 곳에서 관리하도록 분리되어 있습니다.
 * 아래 숫자만 수정하면 5가지 계산기의 화면 기본값·프리셋과
 * '계산 기준 안내(standards.html)' 페이지의 안내 문구가 자동으로 반영됩니다.
 *
 * ※ 4·5번째 계산기(중개보수·월세 세액공제)의 법정 요율·구간·한도는
 *    단위 테스트(tests/calc.test.js)로 검증하는 순수 계산 엔진 calc.js 에 있습니다.
 *    법령이 바뀌면 calc.js 의 표를 고치고 `node tests/calc.test.js` 로 검증하세요.
 */

window.MONEYNOTE_CONFIG = {
  site: {
    brandName: "자취생 머니노트",
    hubTitle: "자취생 머니노트 계산기 허브",
    tagline: "전월세·중개보수·월세 세액공제·알바 주휴수당까지, 자취 필수 돈 계산을 3초 만에",
    referenceYear: 2026,
    lastUpdated: "2026-12-14",
    /** 배포 후 실제 운영 이메일·도메인으로 변경해 주세요 */
    contactEmail: "choibogyu0127@gmail.com",
    domainUrl: "https://choibogyu-afk.github.io/jachwi-calc-hub",
  },

  /**
   * 1. 전세 vs 월세 실제 손익 비교기 기준
   */
  jeonseWolse: {
    defaults: {
      jeonseDepositMan: 15000,   // 전세 보증금 (만 원)
      jeonseLoanMan: 10000,      // 전세자금대출 금액 (만 원)
      jeonseLoanRate: 3.5,       // 전세대출 연 이자율 (%)
      jeonseMaintMan: 10,        // 전세 월 관리비 (만 원)
      wolseDepositMan: 1000,     // 월세 보증금 (만 원)
      wolseRentMan: 65,          // 월세 (만 원)
      wolseMaintMan: 10,         // 월세 월 관리비 (만 원)
      opportunityRate: 3.0,      // 내 보증금 기회비용 연 이율 (%, 예적금/CMA 기준)
      taxCreditTier: "low",      // 기본 월세 세액공제 구간 ('low' | 'mid' | 'none')
      includeLocalTax: true,     // 지방소득세 10% 추가 환급 반영 여부
    },

    /** 월세 세액공제 기준 (조세특례제한법, 2026년 검수용) */
    rentTaxCredit: {
      annualLimitWon: 10000000,         // 연간 월세 공제 한도: 1,000만 원
      maxHouseAreaSqm: 85,              // 국민주택규모: 전용 85㎡ 이하
      maxStandardPriceWon: 400000000,   // 또는 기준시가 4억 원 이하
      localIncomeTaxMultiplier: 1.1,    // 지방소득세(국세의 10%) 추가 환급 배수
      tiers: {
        low: {
          id: "low",
          label: "총급여 5,500만 이하 (17%)",
          shortLabel: "17% 공제",
          maxSalaryWon: 55000000,
          rate: 0.17,
        },
        mid: {
          id: "mid",
          label: "총급여 8,000만 이하 (15%)",
          shortLabel: "15% 공제",
          maxSalaryWon: 80000000,
          rate: 0.15,
        },
        none: {
          id: "none",
          label: "미적용 (0%)",
          shortLabel: "미적용",
          maxSalaryWon: 0,
          rate: 0,
        },
      },
    },

    /** 법정 전월세 전환율 참고치 (주택임대차보호법: 기준금리 + 2.0%p) */
    legalConversionRate: {
      bokBaseRate: 3.25,   // 한국은행 기준금리 참고치 (%) — 변동 시 수정
      spreadRate: 2.0,     // 법정 가산금리 (%p)
    },

    /** 원클릭 빠른 시나리오 프리셋 */
    presets: [
      {
        label: "서울 원룸 평균",
        jeonseDepositMan: 15000,
        jeonseLoanMan: 10000,
        jeonseLoanRate: 3.5,
        jeonseMaintMan: 10,
        wolseDepositMan: 1000,
        wolseRentMan: 65,
        wolseMaintMan: 10,
        opportunityRate: 3.0,
      },
      {
        label: "청년 버팀목 대출",
        jeonseDepositMan: 18000,
        jeonseLoanMan: 14000,
        jeonseLoanRate: 2.3,
        jeonseMaintMan: 12,
        wolseDepositMan: 1000,
        wolseRentMan: 75,
        wolseMaintMan: 12,
        opportunityRate: 3.0,
      },
      {
        label: "신축 오피스텔",
        jeonseDepositMan: 22000,
        jeonseLoanMan: 16000,
        jeonseLoanRate: 4.1,
        jeonseMaintMan: 18,
        wolseDepositMan: 2000,
        wolseRentMan: 90,
        wolseMaintMan: 18,
        opportunityRate: 3.2,
      },
    ],
  },

  /**
   * 2. 청년월세 · 주거급여 3초 자가진단기 기준
   */
  housingSupport: {
    /** 2026년 기준 중위소득 (보건복지부 고시 기준 — 최종 고시 검수 후 수정) */
    medianIncomeMonthlyWon: {
      1: 2564238, // 1인 가구 기준 중위소득 100%
      2: 4199292, // 2인 가구
      3: 5359036, // 3인 가구
      4: 6494738, // 4인 가구
    },

    /** 청년월세 지원 기준 (국토교통부, 2026년 검수용) */
    youthMonthlyRent: {
      programName: "청년월세 지원",
      minAge: 19,
      maxAge: 34,
      maxMonthlySupportWon: 200000,       // 월 최대 20만 원
      maxMonths: 24,                      // 최대 24개월 (총 480만 원)
      youthMedianIncomeRatio: 0.60,       // 청년독립가구 기준 중위소득 60% 이하
      originalMedianIncomeRatio: 1.00,    // 원가구 기준 중위소득 100% 이하
      youthAssetLimitWon: 122000000,      // 청년가구 재산가액 1억 2,200만 원 이하
      originalAssetLimitWon: 470000000,   // 원가구 재산가액 4억 7,000만 원 이하
      maxDepositWon: 50000000,            // 임차보증금 5,000만 원 이하
      maxMonthlyRentWon: 700000,          // 월세 70만 원 이하
      rentConversionRate: 0.055,          // 월세 초과 시 보증금 환산율 (연 5.5%)
      maxCombinedMonthlyWon: 900000,      // 보증금 월세환산액 + 월세 합계 90만 원 이하
      independentExemptionAge: 30,        // 만 30세 이상 등은 원가구 소득·재산 미고려
      subscriptionAccountRequired: true,  // 청약통장 가입 필수 여부
    },

    /** 주거급여 (임차가구) 기준 (국토교통부, 2026년 검수용) */
    housingBenefit: {
      programName: "주거급여 (임차가구)",
      medianIncomeRatio: 0.48,            // 기준 중위소득 48% 이하
      separatePaymentMinAge: 19,          // 청년 분리지급 최소 만 나이
      separatePaymentMaxAge: 29,          // 청년 분리지급 최대 만 나이 (만 30세 미만 미혼)
      /** 1인 가구 급지별 기준임대료 (월 최대 지원 한도, 2026년 검수용) */
      standardRent1PersonWon: {
        tier1: { id: "tier1", label: "1급지 (서울)", amount: 369000 },
        tier2: { id: "tier2", label: "2급지 (경기·인천)", amount: 300000 },
        tier3: { id: "tier3", label: "3급지 (광역시·세종 등)", amount: 247000 },
        tier4: { id: "tier4", label: "4급지 (그 외 지역)", amount: 212000 },
      },
    },

    defaults: {
      age: 25,
      residenceType: "independent_rent", // 'independent_rent' | 'with_parents' | 'owned'
      monthlyIncomeMan: 140,
      depositMan: 1000,
      monthlyRentMan: 55,
      regionTier: "tier1",
      hasSubscriptionAccount: true,
      meetsOriginalHouseholdRule: true,
    },
  },

  /**
   * 3. 알바 주휴수당 · 실수령액 계산기 기준
   */
  partTimePay: {
    minimumWageWon: 10320,          // 2026년 최저시급 (고용노동부 고시 기준 — 검수 후 수정)
    weeklyHolidayMinHours: 15,      // 주휴수당 발생 최소 주간 소정근로시간 (15시간)
    weeklyHolidayMaxHours: 40,      // 주휴수당 산정 상한 주간 근로시간 (40시간 → 최대 8시간)
    weeksPerMonth: 4.345,           // 월 환산 평균 주수 (365 / 7 / 12 ≈ 4.345)
    overtimeExtraRate: 0.5,         // 5인 이상 사업장 연장·야간·휴일 가산율 (50%)
    shortTimeInsuranceHoursMonth: 60, // 월 60시간 미만 초단시간 근로자 4대보험 예외 참고치

    /** 세금 및 4대보험 근로자 부담 요율 (2026년 검수용) */
    deductions: {
      freelance: {
        incomeTaxRate: 0.03,        // 사업소득세 3.0%
        localIncomeTaxRate: 0.003,  // 지방소득세 0.3% (합계 3.3%)
      },
      fourInsurance: {
        nationalPensionRate: 0.0475,       // 국민연금 근로자 부담분 (4.75% — 2026 요율 검수)
        healthInsuranceRate: 0.03595,      // 건강보험 근로자 부담분 (3.595% — 2026 요율 검수)
        longTermCareOfHealthRate: 0.1314,  // 장기요양보험 (건강보험료의 13.14% — 2026 요율 검수)
        employmentInsuranceRate: 0.009,    // 고용보험 근로자 부담분 (0.9%)
      },
    },

    defaults: {
      hourlyWageWon: 10320,
      dailyHours: 5,
      workDaysPerWeek: 4,
      includeHolidayPay: true,
      taxMode: "freelance33", // 'none' | 'freelance33' | 'fourInsurance'
    },

    presets: [
      { label: "주 14시간 (미발생)", dailyHours: 3.5, workDaysPerWeek: 4 },
      { label: "주 15시간 (딱 발생)", dailyHours: 5, workDaysPerWeek: 3 },
      { label: "주 20시간 (카페·편의점)", dailyHours: 5, workDaysPerWeek: 4 },
      { label: "주 40시간 (풀타임)", dailyHours: 8, workDaysPerWeek: 5 },
    ],
  },

  /**
   * 4. 부동산 중개보수(복비) 계산기 — 화면 기본값·프리셋
   *    법정 상한요율·한도액·부가세율은 calc.js (MONEYNOTE_CALC) 에 있습니다.
   */
  brokerFee: {
    legalBasis:
      "공인중개사법 시행규칙 제20조·별표 1(주택)·별표 2(오피스텔) / 공인중개사법 제32조",
    /** 지방자치단체 조례로 요율한도를 낮출 수 있음 — 시·도 조례 확인 안내용 */
    note: "상한요율·한도액은 넘을 수 없는 최대치이며, 실제 금액은 이 범위 안에서 협의로 정합니다. 시·도 조례로 요율한도가 더 낮을 수 있습니다.",
    defaults: {
      dealType: "wolse", // 'sale' | 'jeonse' | 'wolse'
      target: "house", // 'house' | 'officetel'
      priceMan: 45000, // 매매가 (만 원)
      depositMan: 1000, // 보증금 (만 원)
      rentMan: 60, // 월세 (만 원)
      vatMode: "general", // 'general'(10%) | 'simplified'(4%) | 'none'
    },
    presets: [
      { label: "월세 1,000/60 원룸", dealType: "wolse", target: "house", depositMan: 1000, rentMan: 60 },
      { label: "전세 3억", dealType: "jeonse", target: "house", depositMan: 30000 },
      { label: "매매 4억 5천", dealType: "sale", target: "house", priceMan: 45000 },
      { label: "오피스텔 월세 1,000/70", dealType: "wolse", target: "officetel", depositMan: 1000, rentMan: 70 },
    ],
  },

  /**
   * 5. 월세 세액공제 환급액 계산기 — 화면 기본값·프리셋
   *    공제율·한도·소득 기준은 calc.js (MONEYNOTE_CALC.RENT_CREDIT) 에 있습니다.
   */
  rentCredit: {
    legalBasis: "조세특례제한법 제95조의2·시행령 제95조 (2025. 12. 23. 개정, 2026년 과세기간 적용)",
    note: "2026년 과세기간(2026년에 낸 월세)부터 세대주와 주소를 달리하는 배우자도 각자 공제를 받을 수 있고, 두 사람 월세 합계 1,000만 원이 한도입니다.",
    defaults: {
      salaryMan: 4500, // 총급여 (만 원)
      otherIncomeBand: "none", // 'none' | 'mid' | 'high'
      monthlyRentMan: 65, // 월세 (만 원)
      months: 12, // 그해 지급 개월 수
      includeLocalTax: true, // 지방소득세 10% 반영
      noHouse: true,
      addressMatch: true,
      houseQualified: true,
      worker: true,
    },
    salaryChips: [3000, 4500, 5500, 6500, 8500],
    presets: [
      { label: "사회초년생 3,000만", salaryMan: 3000 },
      { label: "5,500만 경계", salaryMan: 5500 },
      { label: "8,000만 경계", salaryMan: 8000 },
      { label: "8,500만 (대상 아님)", salaryMan: 8500 },
    ],
  },

  /** 계산 기준 안내(standards.html) 하단에 표시할 근거 법령·출처 링크 */
  sources: [
    {
      id: "broker",
      title: "공인중개사법 시행규칙 제20조 및 별표 1·별표 2 (주택·오피스텔 중개보수 상한요율)",
      publisher: "국가법령정보센터",
      url: "https://www.law.go.kr/법령/공인중개사법 시행규칙",
      note: "주택 별표 1은 2021. 10. 19. 신설되어 현행 유지, 오피스텔 별표 2는 2026. 8. 28. 시행 개정 반영",
    },
    {
      id: "broker-vat",
      title: "부가가치세법 제40조·제61조 (일반과세자 10%, 간이과세자 부가율 20% → 4%)",
      publisher: "국가법령정보센터",
      url: "https://www.law.go.kr/법령/부가가치세법",
      note: "간이과세자 부가세율은 업종별 부가율에 따라 달라질 수 있어 계산기에서는 4% 참고치로 안내",
    },
    {
      id: "rent-credit",
      title: "조세특례제한법 제95조의2 (월세액에 대한 세액공제)",
      publisher: "국가법령정보센터",
      url: "https://www.law.go.kr/법령/조세특례제한법",
      note: "2025. 12. 23. 개정 — 2026년 과세기간부터 배우자 추가 공제 신설, 총급여 5,500만 이하 17%·8,000만 이하 15%, 연 1,000만 원 한도",
    },
    {
      id: "rent-credit-nts",
      title: "국세청 연말정산 안내 — 월세액 세액공제 요건과 구비서류",
      publisher: "국세청",
      url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=239025",
      note: "무주택 세대주·전입신고 주소 일치·국민주택규모(85㎡) 또는 기준시가 4억 원 이하 요건",
    },
    {
      id: "minwage",
      title: "2026년 적용 최저임금 고시 (고용노동부 고시 제2025-47호)",
      publisher: "최저임금위원회",
      url: "https://www.minimumwage.go.kr/",
      note: "2026년 시간급 10,320원 (월 209시간 환산 2,156,880원)",
    },
    {
      id: "median",
      title: "2026년 기준 중위소득 고시 (보건복지부 고시 제2025-135호)",
      publisher: "보건복지부",
      url: "https://www.mohw.go.kr/menu.es?mid=a10708010900",
      note: "1인 가구 2,564,238원 / 2인 4,199,292원 / 3인 5,359,036원 / 4인 6,494,738원",
    },
    {
      id: "bok",
      title: "한국은행 기준금리 (2026. 11. 26. 연 3.25%)",
      publisher: "한국은행",
      url: "https://www.bok.or.kr/portal/singl/baseRate/list.do?menuNo=200676",
      note: "법정 전월세 전환율 참고치 = 기준금리 + 2.0%p",
    },
  ],
};
