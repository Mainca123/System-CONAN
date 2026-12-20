import re
from dataclasses import replace

from rag.generator import generate
from rag.query_parser import ARCS, CHARACTERS, FORMATS, fold, mentions, parse_query
from rag.scoring import Candidate, score, tokens


def candidates(book, query):
    text = fold(book.text)
    if query.characters and not all(mentions(text, CHARACTERS[c]) for c in query.characters):
        return []
    if not all(mentions(text, ARCS[arc]) for arc in query.arcs):
        return []
    title_volume = re.search(r"\btap\s+(\d+)", fold(book.title))
    result = []
    for variant in book.variants or [None]:
        volume = variant.volume if variant else None
        if volume is None and title_volume:
            volume = int(title_volume[1])
        if query.volumes and volume not in query.volumes:
            continue
        if query.formats and not any(mentions(fold(variant.format if variant else ""), FORMATS[f])
                                     for f in query.formats):
            continue
        cost = variant.cost if variant else book.minEffectivePrice
        if cost is None and not variant:
            cost = book.minPrice
        if query.min_price is not None and (cost is None or cost < query.min_price + query.strict_min):
            continue
        if query.max_price is not None and (cost is None or cost > query.max_price - query.strict_max):
            continue
        available = variant.remaining if variant else None
        if query.in_stock and (available is None or available <= 0):
            continue
        promoted = variant.promoted if variant else book.hasPromotion
        if query.promotion is not None and query.promotion != promoted:
            continue
        result.append(Candidate(book, variant, cost, available, promoted, volume))
    return result


def retrieve(store, query, metrics, limit):
    with metrics.stage("metadata_filter"):
        eligible = {}
        for key, book in store.catalog.items():
            matches = candidates(book, query)
            if matches:
                eligible[key] = matches
        # An explicit title takes precedence over a merely similar book.
        named = {k for k, book in store.catalog.items() if mentions(query.text, (fold(book.title),))}
        if named:
            eligible = {k: v for k, v in eligible.items() if k in named}
    with metrics.stage("vector_search"):
        hits = store.books.search(query.text, list(eligible))
    with metrics.stage("rerank"):
        ranked = []
        terms = tokens(query.text)
        constrained = (query.characters or query.arcs or query.formats or query.volumes or named
                       or query.min_price is not None or query.max_price is not None or query.promotion is not None)
        for key, sim in hits:
            if terms and not constrained and sim < 0.37 and not terms.intersection(tokens(store.catalog[key].text)):
                continue
            variants = [score(query, c, sim) for c in eligible[key]]
            best = max(variants, key=lambda c: (c.score, -(c.price or 0)))
            best.matching_variants = len(variants)
            ranked.append(best)
        return sorted(ranked, key=lambda c: (-c.score, c.book.id))[:limit]


def run(store, request, settings, http, metrics, history):
    with metrics.stage("parse"):
        query = parse_query(request.question)
        if mentions(query.text, ("tap nay", "cuon nay", "bo nay", "truyen do", "cuon do", "ban nay")):
            previous = next((t["content"] for t in reversed(history) if t["role"] == "user"), "")
            if previous:
                context = parse_query(previous)
                query = replace(query, text=f"{query.text} {context.text}",
                                characters=query.characters or context.characters,
                                arcs=query.arcs or context.arcs,
                                volumes=query.volumes or context.volumes, formats=query.formats or context.formats)
    chosen, docs, missing = [], [], []
    with store.lock:
        if query.intent == "compare" and len(query.targets) > 1:
            for target in query.targets[:4]:
                parsed = parse_query(target)
                part = replace(query, text=target, characters=parsed.characters, arcs=parsed.arcs, formats=parsed.formats,
                               volumes=parsed.volumes)
                result = retrieve(store, part, metrics, 1)
                if result:
                    chosen.extend(result)
                else:
                    missing.append(target)
        elif query.intent != "policy":
            chosen = retrieve(store, query, metrics, 3)
        if query.intent in ("policy", "plot_character") or not chosen:
            with metrics.stage("vector_search"):
                hits = store.knowledge.search(query.text, list(store.knowledge.data), 3)
                for key, similarity in hits:
                    doc = store.knowledge.data[key]
                    if similarity >= 0.18 and tokens(query.text) & tokens(doc["title"] + " " + doc["body"]):
                        docs.append((doc, min(1, similarity)))
    with metrics.stage("generate"):
        return generate(query, chosen, docs, missing, settings, http, store, fold(request.question))
