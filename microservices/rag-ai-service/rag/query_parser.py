import re
import unicodedata
from decimal import Decimal
from dataclasses import dataclass


def fold(text):
    return " ".join("".join(c for c in unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
                            if not unicodedata.combining(c)).split())


CHARACTERS = {
    "Conan": ("conan", "shinichi", "kudo"), "Kaito Kid": ("kaito kid", "kaito", "kid", "sieu trom"),
    "Haibara": ("haibara", "sherry", "shiho"), "Akai": ("akai", "shuichi"),
    "Tổ chức Áo Đen": ("to chuc ao den", "ao den", "black organization"),
    "Ran": ("ran", "mori ran"), "Heiji": ("heiji", "hattori"),
}
FORMATS = {"bìa cứng": ("bia cung",), "bìa mềm": ("bia mem",),
           "boxset": ("boxset", "box set"), "bản đặc biệt": ("ban dac biet", "dac biet", "limited")}
ARCS = {"Tổ chức Áo Đen": ("to chuc ao den", "ao den", "black organization"),
        "Chuyến tàu bí ẩn": ("chuyen tau bi an", "mystery train"),
        "Bourbon": ("bourbon",), "Vermouth": ("vermouth",), "Rum": ("rum",),
        "Sự trở lại đỏ thẫm": ("su tro lai do tham", "scarlet return")}
AMOUNT = r"(\d+(?:[.,]\d+)*)\s*(k|nghin|ngan|trieu|tr\b|vnd|dong|d\b)?"


def money(number, unit):
    if unit in ("k", "nghin", "ngan", "tr", "trieu"):
        parts = re.split(r"[.,]", number)
        amount = Decimal(".".join(parts)) if len(parts) <= 2 else int("".join(parts))
        return round(amount * (1000000 if unit.startswith("tr") else 1000))
    return int(re.sub(r"[.,]", "", number))


def mentions(text, words):
    return any(re.search(r"\b" + re.escape(word) + r"\b", text) for word in words)


@dataclass
class Query:
    text: str
    intent: str
    min_price: int | None
    max_price: int | None
    characters: list[str]
    arcs: list[str]
    volumes: list[int]
    formats: list[str]
    targets: list[str]
    in_stock: bool
    promotion: bool | None
    strict_min: bool
    strict_max: bool


def parse_query(question):
    q = fold(question)
    lo = re.search(r"\b(tu|tren|hon|toi thieu|it nhat)\s+" + AMOUNT, q)
    hi = re.search(r"\b(duoi|den|toi da|khong qua|toi)\s+" + AMOUNT, q)
    low = money(lo[2], lo[3] or (hi[3] if hi else None)) if lo else None
    high = money(hi[2], hi[3]) if hi else None
    people = [c for c, aliases in CHARACTERS.items() if mentions(q, aliases)]
    arcs = [arc for arc, aliases in ARCS.items() if mentions(q, aliases)]
    formats = [f for f, aliases in FORMATS.items() if mentions(q, aliases)]
    volumes = [int(n) for n in re.findall(r"\b(?:tap|vol\.?|volume)\s*#?\s*(\d+)", q)]
    if re.search(r"\b(?:so sanh|vs|khac nhau|hay hon)\b", q):
        intent = "compare"
    elif mentions(q, ("chinh sach", "van chuyen", "giao hang", "doi tra", "hoan tra", "thanh toan", "phi ship")):
        intent = "policy"
    elif mentions(q, ("con hang", "het hang", "con khong", "ton kho", "con bao nhieu", "con sach", "con ban")):
        intent = "stock_check"
    elif mentions(q, ("gia", "bao nhieu tien", "bao nhieu dong")) and not mentions(q, ("goi y", "tim")):
        intent = "price_inquiry"
    elif mentions(q, ("cot truyen", "nhan vat", "noi dung", "la ai", "vu an", "arc", "ke ve")):
        intent = "plot_character"
    else:
        intent = "recommend"
    targets = []
    if intent == "compare":
        fragment = re.sub(r"^.*?\bso sanh\s+(?:giua\s+)?", "", q)
        targets = [p.strip(" ?!.,") for p in re.split(r"\s+(?:voi|va|vs\.?|hay)\s+", fragment) if p.strip()]
    promotion = None
    if mentions(q, ("khuyen mai", "giam gia", "uu dai", "dang sale")):
        promotion = not re.search(r"\bkhong (?:co |duoc )?(?:khuyen mai|giam gia|uu dai)\b", q)
    return Query(q, intent, low, high, people, arcs, volumes, formats, targets,
                 mentions(q, ("chi con hang", "dang con hang", "con san", "san hang", "nao con hang")) or
                 (mentions(q, ("goi y", "liet ke", "tim")) and mentions(q, ("con hang",))) or
                 (intent == "recommend" and "het hang" not in q),
                 promotion,
                 bool(lo and lo[1] in ("tren", "hon")), bool(hi and hi[1] == "duoi"))
