# 아카데미 UTM 유입 추적

쓰레드 등 외부 채널 링크의 `utm_*` 값을 방문 시점에 저장하고, 과정 탭 이동 뒤에도 유지한 다음 신청 제출 데이터에 함께 보냅니다.

## 저장소 구조

- 허브와 과정 안내, 신청 폼은 모두 `index.html` 한 페이지입니다. `#cmt`, `#ifc`, `#real` 해시로 과정을 바꿉니다.
- 별도 과정 서브페이지나 외부 신청 페이지는 없습니다. 신청은 페이지 안 폼 6개가 처리합니다.
- 제출은 Google Apps Script 웹앱으로 갑니다. 백엔드 코드는 이 저장소에 없습니다.
- GA4 측정 ID와 기존 방문 집계 엔드포인트는 페이지에 없습니다.

## 동작

1. 방문 URL의 쿼리와 해시 앞·뒤에서 `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`을 읽습니다.
2. 최초 유입(`first`)과 최근 유입(`last`)을 `sessionStorage`에 저장하고, 같은 값을 14일 동안 `localStorage`에도 보관합니다.
3. 탭 이동처럼 파라미터가 빠져도 세션 안에서는 저장된 값을 유지합니다.
4. 같은 사이트 링크에는 저장된 UTM을 다시 붙입니다.
5. 신청 제출 시 기존 필드에 더해 UTM 필드를 전송합니다. 폼의 자기기입 `유입 경로`(`source`)는 그대로 둡니다.

예시 링크:

- `https://breezefeel.github.io/academy/?utm_source=threads&utm_medium=social&utm_content=reply_link#real`
- `https://breezefeel.github.io/academy/?utm_source=threads&utm_medium=social&utm_content=main_link#cmt`

## GA4 측정 ID 1분 설정

방문 클릭 수를 GA4에서 보려면 측정 ID가 필요합니다. 저장소에는 값을 넣지 않았습니다.

1. [Google Analytics](https://analytics.google.com)에서 관리 → 데이터 스트림 → 웹을 엽니다.
2. 측정 ID(`G-`로 시작)를 복사합니다.
3. `js/academy-tracking-config.js`의 `ga4MeasurementId`에 붙여 넣고 배포합니다.

```js
window.ACADEMY_TRACKING = {
  ga4MeasurementId: 'G-XXXXXXXX',
  visitEndpoint: '',
  visitAction: 'logAcademyVisit',
  localTtlDays: 14
};
```

측정 ID가 비어 있으면 GA 스크립트를 불러오지 않습니다.

## 방문 로그를 시트에 남기려면

신청까지 가지 않은 클릭도 시트에서 세려면:

1. `js/academy-tracking-config.js`의 `visitEndpoint`에 기존 신청 웹앱 URL을 넣습니다.
2. Apps Script `doPost`에 `logAcademyVisit` 분기를 추가합니다. `docs/apps-script-utm-snippet.gs`의 `academyLogVisit_`를 사용하면 됩니다.
3. 웹앱을 다시 배포합니다.

`visitEndpoint`가 비어 있으면 방문 POST는 보내지 않습니다.

## Apps Script / 시트 반영

백엔드는 이 저장소 밖에 있습니다. 프론트는 기존 `submitAcademyApply` 필드에 UTM 키만 추가하므로, 스크립트가 모르는 키를 무시하면 기존 신청은 그대로 접수됩니다. 시트에 남기려면 아래를 적용한 뒤 웹앱을 다시 배포해야 합니다.

1. 운영 시트 `전문가과정` 탭은 기존 열을 그대로 둡니다.
2. `docs/apps-script-utm-snippet.gs`를 Apps Script 프로젝트에 추가합니다.
3. `submitAcademyApply`에서 기존 행을 기록한 다음 `academyWriteUtmFields_(sheet, row, data)`를 호출합니다.
4. 웹앱을 새 버전으로 다시 배포합니다.

헤더 이름으로 기록하므로 기존 열 순서는 바뀌지 않습니다. UTM 열이 없으면 맨 끝에만 추가합니다.

신청 알림 본문에는 `UTM: threads / social / reply_link`처럼 요약이 붙습니다. 시트 열을 아직 추가하지 않아도 알림에서 유입을 확인할 수 있습니다.

## 검증

```bash
node tests/utm-attribution.test.js
node tests/verify-page-integration.js
```
