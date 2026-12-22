/**
 * 아카데미 유입 집계 설정.
 * 키는 하드코딩하지 않습니다. 원장님이 아래 빈 칸만 채우면 됩니다.
 *
 * GA4 측정 ID 1분 설정:
 * 1. https://analytics.google.com 에서 속성 → 데이터 스트림 → 웹 스트림을 엽니다.
 * 2. 측정 ID(G-로 시작)를 복사합니다.
 * 3. 아래 ga4MeasurementId 따옴표 안에 붙여 넣고 저장·배포합니다.
 *
 * 방문 로그를 구글 시트에도 남기려면 visitEndpoint에 기존 Apps Script 웹앱 URL을 넣고,
 * Apps Script에 logAcademyVisit 액션을 추가한 뒤 웹앱을 다시 배포합니다.
 * 자세한 내용은 docs/utm-tracking.md 를 참고하세요.
 */
window.ACADEMY_TRACKING = {
  ga4MeasurementId: '',
  visitEndpoint: '',
  visitAction: 'logAcademyVisit',
  localTtlDays: 14
};
