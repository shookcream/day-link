# 데이링크 (Day Link)

가까운 사람들 일정을 하나로 묶어 보는 서비스.

데이링크는 가족·친구·연인끼리 “언제 가능해?”를 매번 묻고 채팅으로만 짜다 헷갈리는 번거로움을, 함께 보는 일정표로 묶어 줍니다.

매일 쓰는 캘린더가 아니라, **약속을 잡는 그 순간에만** 가능·불가·미정을 눌러 한 건을 맞추는 웹입니다.

## 이번 MVP

흐름은 세 화면입니다. **만들기 → 누르기 → 언제 되는지 보기.**

1. **약속 만들기** — 이번 주 날짜·시간 칸을 만들고 이름을 적습니다.
2. **3버튼 응답** — 각 칸에 가능 / 불가 / 미정 중 하나만 고릅니다.
3. **결과 보기** — 함께 되는 칸과 아직 안 누른 사람을 확인합니다.

달력 일정은 Supabase에 저장됩니다. 구글 계정으로 로그인한 뒤, 공유 링크(`?room=코드`)로 같은 달력을 볼 수 있습니다. 일정 메모에는 작성자 이름이 붙습니다. 약속 조율 화면은 아직 이 브라우저의 localStorage를 씁니다.

## 실행

`.env.example`을 복사해 `.env.local`을 만들고, Supabase 프로젝트 URL과 publishable key를 넣습니다.

```bash
npm install
npm run dev
```

브라우저에서 안내된 주소(보통 `http://localhost:5173`)를 엽니다.

Vercel에 올릴 때는 같은 두 변수를 Project Settings > Environment Variables에 넣고 **Redeploy**합니다. Vite는 빌드 시점에 값을 넣기 때문에, 변수만 추가하고 다시 빌드하지 않으면 빈 화면이 됩니다. 배포 주소(`https://day-link.vercel.app`)는 Supabase Redirect URLs와 Google OAuth JavaScript 원본에도 추가합니다.
