# -*- coding: utf-8 -*-
"""포트폴리오 최종 차트 데이터.
소스: D102_전체매출_홍해진.xlsx (통계 시트 = 월별 결제합계, 전체매출 시트 = 주문수, 마켓별 시트 = 채널)
주의: 결제합계는 '수수료 반영(정산)' 기준. 실거래액(GMV)은 더 높다.
"""
import openpyxl, re, json, os, collections, warnings
warnings.filterwarnings("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
P = r"C:\Users\asone\OneDrive\D102\D102_전체매출_홍해진.xlsx"
wb = openpyxl.load_workbook(P, read_only=True, data_only=True)
num = lambda v: v if isinstance(v, (int, float)) and not isinstance(v, bool) else None

# 1) 통계 시트 → 월별 결제합계 (정본)
months = {}
for row in wb["통계"].iter_rows(min_row=1, max_col=12, values_only=True):
    for c in range(0, 11, 2):
        a, b = row[c], row[c + 1]
        if isinstance(a, str):
            m = re.match(r"^(\d{2})년\s*(\d{1,2})월", a.strip())
            if m and num(b):
                months[(2000 + int(m.group(1)), int(m.group(2)))] = b

# 2) 전체매출 시트 → 주문수 / 최초 기록
orders, first = {}, None
for row in wb["전체매출"].iter_rows(min_row=5, max_col=5, values_only=True):
    m = re.match(r"^(\d{4})년\s*(\d{1,2})월", str(row[0] or "").strip())
    if not m:
        continue
    y, mo = int(m.group(1)), int(m.group(2))
    if num(row[1]):
        orders[(y, mo)] = num(row[1])
    if num(row[3]) and first is None:
        first = (y, mo, num(row[3]), num(row[1]))

# 3) 마켓별 → 연도별 실제 판매 채널 (집계행·비채널 제외)
NOT_CHANNEL = {"합계", "프로모션", "취소", "광고", "목표 금액", "달성률", "ROAS", "마켓", "금액"}
chan = collections.defaultdict(dict)
cur = None
for r in wb["마켓별"].iter_rows(min_row=1, max_col=17, values_only=True):
    a = r[0]
    if isinstance(a, (int, float)) and 2018 <= a <= 2030:
        cur = int(a); continue
    if not cur or not isinstance(a, str):
        continue
    n = a.strip()
    if n in NOT_CHANNEL or not n:
        continue
    s = sum(num(c) or 0 for c in r[1:14])
    if s > 0:
        chan[cur][n] = chan[cur].get(n, 0) + s
wb.close()

yearly = collections.Counter(); ycnt = collections.Counter(); yord = collections.Counter()
for (y, m), v in months.items():
    yearly[y] += v; ycnt[y] += 1
for (y, m), v in orders.items():
    yord[y] += v

years = sorted(yearly)
COMMISSION_NOTE = 0.30  # GS·SSG 등 수수료 수준 (표기용, 계산에는 쓰지 않음)

data = {
    "source": "D102_전체매출_홍해진.xlsx",
    "basis": "결제합계 = 수수료 반영(정산) 기준. 실제 거래액은 이보다 높음.",
    "firstSale": {"year": first[0], "month": first[1], "amount": round(first[2]), "orders": round(first[3] or 0)} if first else None,
    "revenueByYear": [
        {"year": y, "revenue": round(yearly[y]), "months": ycnt[y], "partial": ycnt[y] < 12,
         "orders": round(yord[y]) if yord[y] else None}
        for y in years
    ],
    "peak": {"year": max(years, key=lambda y: yearly[y]), "revenue": round(max(yearly.values()))},
    "channelsByYear": [
        {"year": y, "count": len(chan[y]),
         "top": [{"name": k, "pct": round(100 * v / sum(chan[y].values()), 1)}
                 for k, v in sorted(chan[y].items(), key=lambda kv: -kv[1])[:4]]}
        for y in sorted(chan)
    ],
    "totalOrders": round(sum(yord.values())),
    "monthsTracked": len(months),
}
json.dump(data, open(os.path.join(HERE, "final_sales.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

print("[연도별 결제합계]")
for e in data["revenueByYear"]:
    print("  %d  %14s원  %2d개월%s  주문 %s" % (
        e["year"], "{:,.0f}".format(e["revenue"]), e["months"],
        " (부분)" if e["partial"] else "      ", "{:,}".format(e["orders"]) if e["orders"] else "-"))
print("\n최초 판매: %d년 %d월  %s원 (%d건)" % (
    data["firstSale"]["year"], data["firstSale"]["month"],
    "{:,.0f}".format(data["firstSale"]["amount"]), data["firstSale"]["orders"]))
print("정점: %d년 %s원" % (data["peak"]["year"], "{:,.0f}".format(data["peak"]["revenue"])))
print("\n[채널 수]")
for c in data["channelsByYear"]:
    print("  %d  %2d개  %s" % (c["year"], c["count"], ", ".join("%s %.0f%%" % (t["name"], t["pct"]) for t in c["top"])))
print("\n-> final_sales.json")
