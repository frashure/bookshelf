import difflib
import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

_DATA_PATH = Path(__file__).parent.parent / "data" / "bisac_codes.json"


@dataclass(frozen=True)
class BisacEntry:
    code: str
    heading: str
    label: str


def _normalize(text: str) -> str:
    # Collapses whitespace (including the non-breaking spaces BISG's own labels use
    # between the top-level heading and the first "/" segment) and strips the
    # trailing "*" some BISAC labels use to mark a deprecated/superseded code, none
    # of which is meaningful for text matching.
    text = text.replace("\xa0", " ").strip().rstrip("*").strip()
    return re.sub(r"\s+", " ", text).lower()


@lru_cache
def _entries() -> list[BisacEntry]:
    with open(_DATA_PATH, encoding="utf-8") as f:
        data = json.load(f)
    return [BisacEntry(code=c["code"], heading=c["heading"], label=c["label"]) for c in data["codes"]]


@lru_cache
def _by_normalized_label() -> dict[str, BisacEntry]:
    return {_normalize(entry.label): entry for entry in _entries()}


@lru_cache
def _by_heading_general() -> dict[str, BisacEntry]:
    # A bare genre word ("Cooking", "Biography") usually means "this whole
    # top-level heading", not any particular subheading. Each of the 53 headings
    # has a "<HEADING> / General" catch-all entry (code ending "000000") that's
    # the natural resolution target for that case.
    result: dict[str, BisacEntry] = {}
    for entry in _entries():
        if entry.code.endswith("000000"):
            result[_normalize(entry.heading)] = entry
    return result


# When a genre word is genuinely ambiguous across top-level headings at the same
# depth (e.g. "Science Fiction" appears as both "FICTION / Science Fiction /
# General" and "COMICS & GRAPHIC NOVELS / Science Fiction / General"), prefer the
# plain adult heading over these more specialized variants — it's the overwhelmingly
# common-case interpretation of a bare genre tag from general book metadata.
_SPECIALIZED_HEADINGS = {
    "Juvenile Fiction",
    "Juvenile Nonfiction",
    "Young Adult Fiction",
    "Young Adult Nonfiction",
    "Comics & Graphic Novels",
}


@lru_cache
def _by_segment_general() -> dict[str, BisacEntry]:
    # A bare genre word ("Fantasy", "Mystery") most often means the catch-all leaf
    # under that subgenre ("FICTION / Fantasy / General", not any of its more
    # specific children like "... / Fantasy / Action & Adventure"). Keep the
    # shallowest entry when more than one path ends in "General" under the same
    # immediate parent segment (e.g. also "... / Mystery & Detective / Cozy /
    # General"); when equally-shallow entries tie across different top-level
    # headings, prefer a non-specialized heading (see _SPECIALIZED_HEADINGS) — and
    # only if that still doesn't resolve it, drop the key as genuinely ambiguous
    # rather than arbitrarily picking one.
    best: dict[str, BisacEntry] = {}
    depth: dict[str, int] = {}
    tied: dict[str, list[BisacEntry]] = {}
    for entry in _entries():
        parts = entry.label.split("/")
        if len(parts) < 2 or _normalize(parts[-1]) != "general":
            continue
        key = _normalize(parts[-2])
        if key not in best or len(parts) < depth[key]:
            best[key] = entry
            depth[key] = len(parts)
            tied[key] = [entry]
        elif len(parts) == depth[key]:
            tied[key].append(entry)

    result: dict[str, BisacEntry] = {}
    for key, candidates in tied.items():
        if len(candidates) == 1:
            result[key] = candidates[0]
            continue
        non_specialized = [c for c in candidates if c.heading not in _SPECIALIZED_HEADINGS]
        if len(non_specialized) == 1:
            result[key] = non_specialized[0]
        # else: still ambiguous even after de-prioritizing specialized headings — drop.
    return result


@lru_cache
def _by_unique_segment() -> dict[str, BisacEntry]:
    # A label like "FICTION / Science Fiction / General" is usually looked up by one
    # of its "/"-separated segments, not the full hierarchical string (e.g. Google
    # Books' raw "Science Fiction" tag, or a user typing "Thrillers"). Segments that
    # repeat across many entries ("General" alone appears once per top-level heading)
    # are ambiguous and deliberately excluded — only segments that pin down exactly
    # one BISAC code are safe to match on directly. The bare "general" segment itself
    # is also excluded here since it's handled by _by_heading_general instead.
    counts: dict[str, int] = {}
    first_hit: dict[str, BisacEntry] = {}
    for entry in _entries():
        for segment in entry.label.split("/"):
            key = _normalize(segment)
            if not key or key == "general":
                continue
            counts[key] = counts.get(key, 0) + 1
            first_hit.setdefault(key, entry)
    return {key: entry for key, entry in first_hit.items() if counts[key] == 1}


def get_by_code(code: str) -> BisacEntry | None:
    for entry in _entries():
        if entry.code == code:
            return entry
    return None


def all_entries() -> list[BisacEntry]:
    return _entries()


def _prefix_match(normalized: str, candidates: dict[str, BisacEntry]) -> BisacEntry | None:
    # A word like "Biography" or "Mystery" should resolve to "Biography &
    # Autobiography" / "Mystery & Detective" even though it's not the full
    # candidate string — a plain prefix check is higher-precision than fuzzy
    # matching here (no risk of an unrelated candidate scoring deceptively high
    # on character overlap alone). Guarded by a minimum length so short/generic
    # words can't prefix-match too eagerly.
    if len(normalized) < 4:
        return None
    for key, entry in candidates.items():
        if key.startswith(normalized) and (len(key) == len(normalized) or key[len(normalized)] in " &/"):
            return entry
    return None


def match_heading(text: str) -> BisacEntry | None:
    """Exact/prefix match (normalized for case/whitespace) against a full BISAC
    label, a top-level heading, a subgenre's own catch-all leaf (e.g. "Fantasy" ->
    "FICTION / Fantasy / General"), or one of its unambiguous "/"-separated
    segments."""
    normalized = _normalize(text)
    return (
        _by_normalized_label().get(normalized)
        or _by_heading_general().get(normalized)
        or _prefix_match(normalized, _by_heading_general())
        or _by_segment_general().get(normalized)
        or _prefix_match(normalized, _by_segment_general())
        or _by_unique_segment().get(normalized)
    )


def fuzzy_match(text: str, threshold: float = 0.85) -> BisacEntry | None:
    """Best-effort fallback for text that isn't a verbatim BISAC label, heading,
    or segment (e.g. Open Library folksonomy subjects, or free-typed genre input).
    Tries the smallest/most specific candidate pools first (53 headings, then
    subgenre catch-alls, then unique segments) before the full label pool, since
    fuzzy-matching a short word against a long multi-segment label produces poor,
    low-signal ratios.
    """
    normalized = _normalize(text)
    for candidates in (_by_heading_general(), _by_segment_general(), _by_unique_segment(), _by_normalized_label()):
        matches = difflib.get_close_matches(normalized, candidates.keys(), n=1, cutoff=threshold)
        if matches:
            return candidates[matches[0]]
    return None
