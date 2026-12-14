# AI 작품 전시장 운영 안내

Next.js의 `/ai-course/showcase`가 입구, `/ai-course/showcase/{slug}`가 작품 상세, `/admin/showcase`가 관리 화면이다. 기존 홈페이지의 admin/master 계정만 관리할 수 있다. 작품은 1~7번 부스에 하나씩 배치한다. 준비 중인 부스에는 가짜 학생 자료를 넣지 않는다.

## 현재 배포 환경 (2026-11-16)

- 공개 전시장: https://msvch-olive.vercel.app/ai-course/showcase
- 작품 관리: https://msvch-olive.vercel.app/admin/showcase
- 실시간 서버: https://msvch-showcase.msvchphoto.workers.dev
- Vercel 프로젝트: `msvchdev-3652/msvch`. 배포 소스 커밋: `ba0df97`.
- 운영 D1: `showcase`. 실제 작품은 관리자 화면에서 등록한다.
- 요청에 따라 추가 기능 테스트를 생략하고 배포했다. 배포 빌드 완료와 공개 화면·작품 목록 API·Worker health의 HTTP 200 응답만 확인했다.

## 구성

- Next.js: 화면, 익명 HttpOnly 쿠키, 관리자 인증, 서명된 Worker 요청.
- Workers + SQLite Durable Object: 한 공간 최대 30명, 캐릭터 이동, 공개 채팅.
- D1: 작품, 영구 댓글, 4종 이모티콘, 제한 횟수, 운영 설정.
- 기존 R2: 작품 이미지·PDF. Supabase는 기존 관리자 인증만 사용한다.
- 공개 채팅은 최근 50개, 최대 24시간. 댓글·이모티콘은 운영자가 관리하는 영구 데이터다. 익명 쿠키는 30일이며 다른 기기·쿠키 초기화로 새로운 방문자가 된다.

## 로컬 실행

저장소 루트에서 `npm ci`, `npm --prefix workers/showcase ci`를 실행한다. 기존 홈페이지용 `.env.local` 설정도 필요하다. 아래 새 키는 각각 독립적인 무작위 32바이트 이상 값으로 만든다. 실제 값은 커밋하거나 브라우저에 넣지 않는다.

| 변수                      | Next.js `.env.local`    | Worker `.dev.vars` / 운영 secret |
| ------------------------- | ----------------------- | -------------------------------- |
| `SHOWCASE_SERVICE_SECRET` | 동일 값                 | 동일 값                          |
| `SHOWCASE_TICKET_SECRET`  | 동일 값                 | 동일 값                          |
| `SHOWCASE_SESSION_SECRET` | 별도 값                 | 필요 없음                        |
| `SHOWCASE_WORKER_URL`     | `http://127.0.0.1:8787` | 필요 없음                        |

`wrangler.jsonc`에는 운영 D1 ID와 공개 주소가 설정되어 있다. 기본 `wrangler dev`와 `db:local`은 로컬 DB를 사용한다. 로컬 접속을 허용하려면 `.dev.vars`에 `ALLOWED_ORIGINS=http://localhost:3100,http://127.0.0.1:3100`을 추가한다. 이미지 업로드는 기존 Next.js R2 설정을 사용하므로 실제 업로드가 발생한다.

```powershell
npm --prefix workers/showcase run db:local
npm --prefix workers/showcase run dev
# 별도 터미널, 저장소 루트
npm run dev -- --port 3100
```

`http://localhost:3100/ai-course/showcase`로 접속한다. 2개 브라우저 프로필에서 서로 다른 이름으로 입장하면 캐릭터와 채팅을 함께 확인할 수 있다. 같은 프로필의 두 번째 탭 입장은 첫 번째 탭을 교체한다.

## 검증

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm --prefix workers/showcase test
npm --prefix workers/showcase run typecheck
npm --prefix workers/showcase run build
npx playwright install chromium
$env:SHOWCASE_E2E='1'
npx playwright test
node workers/showcase/scripts/load.mjs 60
```

브라우저 테스트는 로컬 Worker에 `local-demo` 작품 하나를 생성/갱신한다. 운영 주소는 거부한다. 부하 스크립트도 로컬만 허용하며 30개 서로 다른 익명 세션이 4Hz 이동, 15초 간격 채팅, heartbeat를 수행한다. 최대 7200초를 지정할 수 있다. 로그에는 입장권·쿠키·서명키를 기록하지 않는다. Playwright trace에는 일회성 입장권이 포함될 수 있으므로 공개하지 않는다.

## 전시장 채팅 서버 자동 배포

[Showcase Worker](../../.github/workflows/showcase-worker.yml)는 PR에서 타입 검사, Worker 테스트, 빌드를 실행한다. `main`에 Worker 소스, 의존성, Wrangler 설정 또는 전시장 공용 코드 변경이 들어오면 검증 후 `msvch-showcase`에 배포하고 `/health` 응답을 확인한다. 화면만 바뀌면 Worker는 재배포하지 않는다.

- GitHub의 `showcase-worker` 환경은 `main` 브랜치만 허용한다. 이 환경의 `CLOUDFLARE_API_TOKEN`에 기존 Worker 편집 권한이 있는 배포용 토큰을 등록한다. 계정과 대상은 `wrangler.jsonc`에 지정되어 있다.
- 처음 연결하거나 토큰을 교체한 후에는 GitHub Actions에서 **Showcase Worker → Run workflow → main**을 실행한다. Cloudflare 배포 메시지에 포함된 커밋 SHA로 반영한 버전을 확인한다.
- 운영 D1 마이그레이션, Worker의 기존 서명 키 변경, Vercel 배포는 이 워크플로에서 실행하지 않는다.

## 운영 환경 최초 구성

이 문서는 배포 절차이며, 운영 리소스 생성·유료 플랜 전환·배포 완료를 의미하지 않는다.

1. 기존 Cloudflare 계정에서 SQLite Durable Objects와 D1 사용 가능 여부 및 현재 무료 한도를 확인한다. R2 버킷만으로 실시간 서버를 대체할 수는 없다.
2. `workers/showcase`에서 `npx wrangler login`, `npx wrangler d1 create showcase`를 실행하고 반환된 실제 ID를 `wrangler.jsonc`의 `database_id`에 넣는다.
3. `ALLOWED_ORIGINS`를 정확한 홈페이지 HTTPS origin으로 지정한다. 여러 주소는 쉼표로 구분한다. `workers_dev`를 사용한다면 `true`로 변경하거나 Worker custom domain을 연결한다. 기본값 `false`는 의도치 않은 공개를 막는다.
4. `npx wrangler secret put SHOWCASE_SERVICE_SECRET`, `npx wrangler secret put SHOWCASE_TICKET_SECRET`로 서로 다른 키를 저장한다. Next.js 운영 환경에도 같은 두 값과 별도의 `SHOWCASE_SESSION_SECRET`을 저장한다.
5. `npx wrangler d1 migrations apply showcase --remote`를 실행한 뒤 `npx wrangler deploy`한다. 새 DB에 적용하는 마이그레이션이며 기존 Supabase 테이블에는 영향이 없다.
6. Next.js 운영 `SHOWCASE_WORKER_URL`을 실제 Worker HTTPS 주소로 설정하고 빌드·배포한다. CSP는 이 주소의 WebSocket origin만 추가한다. 변경 시 재빌드가 필요하다.
7. 기존 R2 환경변수(`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`)와 `/cdn` rewrite, 업로드 CORS에 홈페이지 origin이 있는지 확인한다. Worker에 R2 키를 복제할 필요는 없다.
8. 관리자 화면에서 실제 6~7개 작품을 등록한다. 웹앱·발표자료 주소는 HTTPS만 허용한다. 파일 규칙은 [ASSETS.md](ASSETS.md)를 따른다.
9. 실제 발표회 네트워크, 데스크톱, Android Chrome, iOS Safari에서 리허설한다. 30명 2시간, 모바일 키보드·앱 전환·재입장·정원 초과·방 닫기를 확인한다. 로컬 Chromium 테스트를 실제 기기 성능이나 운영 무료 한도 검증으로 간주하지 않는다.

## 행사 운영과 복구

- 평상시: WASD/방향키, 모바일 조이스틱으로 이동한다. 부스 클릭 또는 근처 E 버튼으로 작품을 연다. 글 입력·모달 표시 중 이동은 멈춘다.
- 회선 문제: 지수 backoff로 재접속하고 새 snapshot을 받는다. 채팅과 댓글 전송 실패 시 원문을 유지한다. 채팅 재시도는 같은 메시지 ID, 댓글 재시도는 같은 요청 ID를 사용한다.
- 작품 목록/상세는 실시간 방과 독립적이다. 관리자 `실시간 전시장 열기`를 끄면 연결을 종료하고 목록 관람을 유지한다. Worker/D1 장애 시에는 이미 불러온 공개 작품의 웹앱 링크를 안내와 함께 열 수 있다. 서버가 404/비공개를 응답하면 이전 자료로 우회하지 않는다. 새로 접속한 방문자는 목록을 못 받을 수 있으므로 행사 전 별도로 작품 링크 목록도 보관한다.
- 관리 화면에서 댓글 숨김/복원, 채팅 숨김, 방문자 10분 음소거가 가능하다. 목록은 수동 새로고침이다. 채팅 숨김은 영구 댓글 숨김과 별개다.
- 제한: 댓글 분당 3개, 반응 분당 30개, 채팅 초당 1개/분당 10개. 방문자 기준 제한과 공유 Wi-Fi용 IP 제한을 구분한다. 완전한 익명 서비스이므로 쿠키를 지우는 악성 사용자를 영구 차단하는 기능은 없다.
- 장애 조사 시 토큰 query, 쿠키, 전체 Authorization 헤더를 로그에 남기지 않는다. Wrangler observability 기본값은 꺼져 있다.
- 발표 전 D1을 `npx wrangler d1 export showcase --remote --output=showcase-backup.sql`로 백업하고 접근이 제한된 위치에 보관한다. R2 원본도 유지한다. 백업 SQL은 공개 저장소에 넣지 않는다.
- 사용량은 Cloudflare 대시보드에서 Workers/DO 요청·duration·SQL 읽기/쓰기·저장량, D1 및 R2 작업 수로 확인한다. 무료 한도와 알림을 실제 계정에서 확인하며 자동 유료 전환을 전제하지 않는다.
- 롤백은 Next.js와 Worker 배포를 함께 이전 버전으로 되돌린다. D1/R2 데이터를 삭제하지 않는다. 프로토콜 v1과 D1 스키마 호환성을 먼저 확인한다.


## 검증 환경 분리

별도 검증 환경이 필요하면 검증용 Worker 이름(`msvch-showcase-staging`)과 D1(`showcase-staging`)을 만든다. 검증용 Wrangler 설정은 별도 파일 또는 `env.staging`으로 관리하고, D1 binding, Durable Object binding, ALLOWED_ORIGINS 및 secret을 해당 환경에 명시한다. 검증용 Next.js 배포는 검증 Worker URL/키만 사용한다. 운영 DB·방 namespace·키를 검증 환경에 공유하지 않는다. 현재 운영 리소스는 배포되어 있으며 별도 검증 리소스는 생성하지 않았다.

## 로컬 검증 기록 (2026-11-15)

30개 익명 세션, 60초, 4Hz 이동에서 30개 연결 유지, roster30, 오류0, 이동 반영 p95 276ms(4979개 표본)를 확인했다. 송신7320, 수신8189, 채팅 전달2700이었다. 단일 개발 PC의 로컬 결과이며 실제 행사 회선·무료 한도·모바일 FPS 또는 2시간 리허설의 증거는 아니다.

