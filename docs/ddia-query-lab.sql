-- DDIA 009–018, 025, 029, 032
-- SQLite 3 မှာ စမ်းကြည့်ပါ။ ယာယီဇယားတွေကို သုံးပြီး နောက်ဆုံးမှာ ပြန်ရုပ်သိမ်းမယ်။
BEGIN;
CREATE TEMP TABLE writers(id INTEGER PRIMARY KEY, pen_name TEXT NOT NULL);
CREATE TEMP TABLE books(id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TEMP TABLE credits(
    book INTEGER REFERENCES books(id),
    writer INTEGER REFERENCES writers(id),
    PRIMARY KEY (book, writer)
);
INSERT INTO writers VALUES (7,'May'), (9,'Ko');
INSERT INTO books VALUES (8,'Rain'), (11,'River');
INSERT INTO credits VALUES (8,7), (11,7), (11,9);

-- ၁။ မေရဲ့ ကလောင်အမည်ကို တစ်နေရာတည်း ပြင်ရင် ဘယ်အတန်းတွေ ပြောင်းမလဲ။
UPDATE writers SET pen_name = 'Moe' WHERE id = 7;
SELECT b.title, w.pen_name
FROM books AS b JOIN credits AS c ON c.book = b.id
JOIN writers AS w ON c.writer = w.id
ORDER BY b.id, w.id;

-- ၂။ ဆိုင်တိုင်းဟာ တိုင်းတစ်ခုအောက်မှာ ရှိရမယ်။ ကြားခံအဆင့် အရေအတွက်တော့ မတူဘူး။
CREATE TEMP TABLE inside(place TEXT, parent TEXT, PRIMARY KEY (place,parent));
INSERT INTO inside VALUES ('city','R'), ('ward','city'), ('A','ward'), ('B','city');
WITH RECURSIVE area(place) AS (
    VALUES ('R')
    UNION
    SELECT i.place FROM inside AS i JOIN area AS a ON i.parent = a.place
)
SELECT place FROM area WHERE place IN ('A','B') ORDER BY place;

-- ၃။ ရက်နဲ့ ဆိုင်ကို အတူသိမ်းရင် ဘယ်အမေးက အညွှန်းရဲ့ ရှေ့ဆုံးတိုင်ကို သုံးသလဲ။
CREATE TEMP TABLE sales(
    sale INTEGER PRIMARY KEY, shop TEXT, day TEXT, book INTEGER, kyat INTEGER
);
INSERT INTO sales VALUES
    (1,'A','2026-01-01',8,600), (2,'A','2026-01-01',8,600),
    (3,'B','2026-01-01',11,900), (4,'A','2026-01-02',11,200);
CREATE INDEX sales_lookup ON sales(shop, day, kyat);
EXPLAIN QUERY PLAN SELECT sum(kyat) FROM sales WHERE shop='A' AND day='2026-01-01';
EXPLAIN QUERY PLAN SELECT sum(kyat) FROM sales WHERE day='2026-01-01';

-- ၄။ နှစ်ယောက်တွဲရေးတဲ့ စာအုပ်ရဲ့ တန်ဖိုးကို နှစ်ခါပေါင်းမိသလား။
SELECT sum(kyat) FROM sales;
SELECT sum(s.kyat) FROM sales AS s JOIN credits AS c ON s.book = c.book;
SELECT sum(s.kyat) FROM sales AS s
WHERE EXISTS (SELECT 1 FROM credits AS c WHERE c.book=s.book);

-- ၅။ ကြိုပေါင်းထားတဲ့ မိတ္တူနဲ့ လက်ရှိစာရင်း ဘယ်အချိန်မှာ ကွာသွားသလဲ။
CREATE TEMP VIEW daily AS SELECT shop, day, sum(kyat) AS amount
FROM sales GROUP BY shop, day;
CREATE TEMP TABLE saved AS SELECT * FROM daily;
INSERT INTO sales VALUES (5,'A','2026-01-01',8,300);
SELECT shop, day, saved.amount, daily.amount
FROM daily JOIN saved USING (shop,day)
WHERE saved.amount <> daily.amount;
ROLLBACK;
