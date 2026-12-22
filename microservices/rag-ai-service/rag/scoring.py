import re
from dataclasses import dataclass

from models import Book, Variant
from rag.query_parser import ARCS, CHARACTERS, Query, fold, mentions

STOP = set("toi cho minh co con bao nhieu duoi tu den nha sach truyen tap gia tim goi y muon hay nao cua voi va "
           "mua them vao gio hang quyen cuon ban mo xem chi tiet san pham vui long dang khong so sanh giua".split())


def tokens(text):
    return {w for w in re.findall(r"[a-z]{2,}", fold(text)) if w not in STOP}


@dataclass
class Candidate:
    book: Book
    variant: Variant | None
    price: int | None
    available: int | None
    promoted: bool
    volume: int | None
    score: float = 0.0
    matching_variants: int = 1

    @property
    def edition(self):
        return self.variant.format if self.variant else ""

    def product(self):
        return dict(bookId=self.book.id, title=self.book.title, bookTitle=self.book.title,
                    variantId=self.variant.id if self.variant else None, format=self.edition, edition=self.edition,
                    volume=self.volume, price=self.price, available=self.available, availableStock=self.available,
                    listPrice=self.variant.original_price if self.variant else self.book.minPrice,
                    promoted=self.promoted, score=self.score, hasPromotion=self.promoted, confidenceScore=self.score)


def score(query: Query, candidate: Candidate, similarity):
    book = candidate.book
    text = fold(book.text)
    terms = tokens(query.text)
    lexical = len(terms & tokens(text)) / max(1, len(terms))
    character = sum(mentions(text, CHARACTERS[c]) for c in query.characters) / max(1, len(query.characters))
    # Normalize by the weights of the signals applicable to this question.
    signals = [(0.40, min(1, max(0, similarity))), (0.22, lexical),
               (0.07, bool(candidate.available)), (0.03, candidate.promoted)]
    if query.characters:
        signals.append((0.28, character))
    if query.arcs:
        signals.append((0.20, all(mentions(text, ARCS[arc]) for arc in query.arcs)))
    if query.max_price is not None and candidate.price is not None:
        # All candidates satisfy the budget. Prefer editions leaving more of it available.
        span = max(1, query.max_price - (query.min_price or 0))
        savings = min(1, (query.max_price - candidate.price) / span)
        signals.append((0.18, 0.7 + 0.3 * savings))
    elif query.min_price is not None:
        signals.append((0.18, candidate.price is not None))
    if query.formats:
        signals.append((0.16, bool(candidate.edition)))
    if query.volumes:
        signals.append((0.16, candidate.volume in query.volumes))
    if mentions(query.text, (fold(book.title),)):
        signals.append((0.35, True))
    candidate.score = round(sum(w*v for w, v in signals) / sum(w for w, _ in signals), 4)
    return candidate
