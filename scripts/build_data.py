# -*- coding: utf-8 -*-
"""worklog.tsv -> portfolio chart data (JSON). Numbers must be reproducible from metadata only."""
import csv, re, collections, io, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "worklog.tsv")
rows = list(csv.DictReader(io.open(P, encoding="utf-8"), delimiter="\t"))

CATS = [
    ("매출·실적 분석",    r"매출|실적|정산|결산|분석|통계|판매|현황|추이|편차|성사율"),
    ("보고·기획서",       r"보고|리포트|기획안|제안서|계획|전략|주간|월간"),
    ("기획전·이벤트",     r"기획전|이벤트|프로모션|행사|특가|세일|공동구매|런칭"),
    ("상품·가격·재고",    r"가격|단가|원가|시세|재고|발주|사입|매입|샘플|신상"),
    ("상세페이지·콘텐츠", r"상세|콘텐츠|문안|카피|사이즈|가이드|후기|리뷰"),
    ("촬영·모델",         r"촬영|모델|스튜디오|보정|룩북|화보|컷"),
    ("배너·비주얼",       r"배너|메인|상단이미지|썸네일|팝업|비주얼|시안|아이콘|로고"),
    ("사이트 UI/UX 개선", r"개선|리뉴얼|레이아웃|메뉴바|햄버거|구매버튼|진열|리스팅|카테고리\s*개편|url\s*변경|모바일_|pc메뉴|재수정"),
    ("입점·채널",         r"입점|제휴|gs|ssg|쿠팡|위메프|스마트스토어|11번가|롯데|cj|h몰|아몬즈|퀸잇|오픈마켓"),
    ("광고·퍼포먼스",     r"광고|캠페인|키워드|파워링크|roas|노출|cpc|퍼포먼스|바이럴|인플루언서|체험단"),
    ("쿠폰·CRM",          r"쿠폰|적립|등급|문자|sms|카톡|카카오|발송|리텐션|재구매"),
]
# UI/UX must win over generic words, so evaluate it before the broad buckets.
ORDER = [7, 2, 10, 6, 4, 5, 9, 8, 3, 0, 1]

cat_total = collections.Counter()
by_company = collections.defaultdict(collections.Counter)
by_year = collections.Counter()
year_company = collections.defaultdict(collections.Counter)

for r in rows:
    n = r["rel"].lower()
    co = "ILB" if r["src"] == "GNA" else "D102"
    y = int(r["year"])
    by_year[y] += 1
    year_company[y][co] += 1
    for i in ORDER:
        name, pat = CATS[i]
        if re.search(pat, n):
            cat_total[name] += 1
            by_company[co][name] += 1
            break

years = sorted(by_year)
data = {
    "totalDocs": len(rows),
    "spanFrom": years[0],
    "spanTo": years[-1],
    "partialYear": years[-1],  # 2026 is through August only
    "byYear": [
        {"year": y, "ilb": year_company[y].get("ILB", 0), "d102": year_company[y].get("D102", 0),
         "total": by_year[y]}
        for y in years
    ],
    "categories": [
        {"name": n, "count": cat_total[n]}
        for n, _ in sorted(CATS, key=lambda c: -cat_total[c[0]]) if cat_total[n]
    ],
    "companies": {},
}
for co, label in (("ILB", "아이러브비키니 2016–2018"), ("D102", "D102 2018–현재")):
    tot = sum(by_company[co].values())
    top = by_company[co].most_common(6)
    data["companies"][co] = {
        "label": label,
        "total": tot,
        "top": [{"name": k, "count": v, "pct": round(100.0 * v / tot, 1)} for k, v in top],
    }

out = os.path.join(HERE, "chartdata.json")
io.open(out, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=1))

print("총 문서 %d건  %d~%d" % (data["totalDocs"], data["spanFrom"], data["spanTo"]))
print("\n[연도별]")
for e in data["byYear"]:
    print("  %d  총%-4d ILB %-4d D102 %-4d" % (e["year"], e["total"], e["ilb"], e["d102"]))
print("\n[카테고리 상위]")
for c in data["categories"]:
    print("  %-18s %5d" % (c["name"], c["count"]))
print("\n[회사별 업무 구성]")
for co in ("ILB", "D102"):
    c = data["companies"][co]
    print("  %s (총 %d)" % (c["label"], c["total"]))
    for t in c["top"]:
        print("     %-18s %4d  %4.1f%%" % (t["name"], t["count"], t["pct"]))
print("\n-> %s" % out)
