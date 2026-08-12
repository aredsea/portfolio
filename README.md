# 홍해진 포트폴리오

이직·구직용 단일 페이지 포트폴리오. 빌드 도구 없이 정적 파일로 동작한다.

```
index.html            내용 + 차트 데이터(인라인)
assets/styles.css     디자인 토큰 · 레이아웃
assets/app.js         인라인 SVG 차트 · 테마 · 모션
assets/chartdata.json 차트 원본 데이터(참조용)
scripts/build_data.py 업무 문서 메타데이터 → chartdata.json
docs/superpowers/specs/  설계 문서
```

## 로컬에서 보기

```bash
python -m http.server 5210
```

## 차트 데이터

`assets/chartdata.json`은 2016~2026년 업무 문서 **4,679건**의 파일명·작성일
메타데이터만 집계한 것이다. **원본 문서는 회사 자료라 이 저장소에 없고 공개하지도 않는다.**

재생성하려면 원본 폴더가 있는 PC에서:

```bash
python scripts/build_data.py
```

## 설계 원칙

- 색은 눈으로 고르지 않았다. `dataviz` 검증기(색각이상 분리도·명도 밴드·채도 하한·대비)를
  통과한 조합만 쓴다. 라이트/다크가 서로 다른 값이다.
- 라이트 모드는 대비 경고 대상이라 **직접 라벨 + 표 보기**가 필수다(선택 아님).
- 외부 라이브러리 0. 폰트 CDN 1건 외 네트워크 요청 없음.
- 모션은 히어로 1회 + 지표 카운트업뿐. `prefers-reduced-motion` 존중.

상세 근거는 [설계 문서](docs/superpowers/specs/2026-08-12-portfolio-design.md) 참조.
