#!/usr/bin/env python3
"""
Pinoy Flix — Automatic YouTube Full Tagalog Movie Cache Builder.

Uses Python's standard library only (no pip install required).
Intended to run on a schedule via GitHub Actions (.github/workflows/cache-movies.yml)
or locally to build/refresh `public/movies-cache.json`.

Environment variables (optional — add as GitHub Repository Secrets):
  - YOUTUBE_API_KEY: Enables searching YouTube for embeddable movies > 1 hour
                     and reading exact video durations.
  - TMDB_API_KEY:    Enriches release year, runtime, genre, director, cast, and synopsis.
"""

from __future__ import annotations

import argparse
import datetime as dt
import difflib
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
CACHE_FILE = ROOT_DIR / "public" / "movies-cache.json"

USER_AGENT = "PinoyFlixCacheBot/1.1 (+https://github.com/sharjahphc-create/pinoy-flix)"
YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")

# Minimum title match threshold (70% word/character similarity)
TITLE_MATCH_THRESHOLD = 0.70

SEED_MOVIES: list[dict[str, Any]] = [
    {
        "youtubeId": "SiZ1hDkjrno",
        "title": "I'm Drunk, I Love You",
        "year": 2017,
        "runtimeMinutes": 109,
        "genre": "Romance",
        "director": "JP Habac",
        "cast": ["Maja Salvador", "Paulo Avelino", "Dominic Roco", "Jasmine Curtis-Smith"],
        "channelName": "TBA Studios",
        "channelUrl": "https://www.youtube.com/@TBAStudios",
        "synopsis": (
            "Days before college graduation, longtime best friends Carson and Dio take one "
            "last road trip to La Union—giving Carson one final chance to confess feelings "
            "kept secret for seven years."
        ),
        "restored": False,
    },
    {
        "youtubeId": "1Ibe48SvM88",
        "title": "Four Sisters and a Wedding",
        "year": 2013,
        "runtimeMinutes": 120,
        "genre": "Drama",
        "director": "Cathy Garcia-Molina",
        "cast": ["Bea Alonzo", "Toni Gonzaga", "Angel Locsin", "Shaina Magdayao", "Enchong Dee"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "Four estranged Salazar sisters reunite in Manila to talk their youngest brother "
            "out of a sudden marriage, uncovering long-buried family grievances along the way."
        ),
        "restored": True,
    },
    {
        "youtubeId": "712Nq_ZY-P8",
        "title": "One More Chance",
        "year": 2007,
        "runtimeMinutes": 117,
        "genre": "Romance",
        "director": "Cathy Garcia-Molina",
        "cast": ["John Lloyd Cruz", "Bea Alonzo", "Derek Ramsay"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "After five years together, Popoy and Basha separate when Basha seeks room to "
            "grow—forcing both to test whether love can survive second chances."
        ),
        "restored": True,
    },
    {
        "youtubeId": "iwWgHnPYENc",
        "title": "Got 2 Believe",
        "year": 2002,
        "runtimeMinutes": 113,
        "genre": "Romance",
        "director": "Olivia M. Lamasan",
        "cast": ["Claudine Barretto", "Rico Yan", "Vhong Navarro", "Dominic Ochoa", "Nikki Valdez"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "A hopeless romantic wedding planner and a cynical wedding photographer clash over "
            "a chaotic string of ceremonies before discovering an unexpected connection."
        ),
        "restored": True,
    },
    {
        "youtubeId": "4MunJeIJOxw",
        "title": "It Takes a Man and a Woman",
        "year": 2013,
        "runtimeMinutes": 127,
        "genre": "Romance",
        "director": "Cathy Garcia-Molina",
        "cast": ["John Lloyd Cruz", "Sarah Geronimo"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "Two years after a painful breakup, Miggy and Laida cross paths again in the "
            "corporate world, forced to collaborate while confronting who they have become."
        ),
        "restored": False,
    },
    {
        "youtubeId": "_Wx8jyoShNU",
        "title": "Haunted Forest",
        "year": 2017,
        "runtimeMinutes": 110,
        "genre": "Horror",
        "director": "Ian Loreños",
        "cast": ["Jane Oineza", "Jameson Blake", "Maris Racal", "Jon Lucas", "Raymart Santiago"],
        "channelName": "Regal Entertainment",
        "channelUrl": "https://www.youtube.com/@RegalEntertainmentInc",
        "synopsis": (
            "A suspended police officer and his teenage daughter move to a quiet provincial "
            "town, only to confront a forest spirit stalking young women in the woods."
        ),
        "restored": False,
    },
    {
        "youtubeId": "fE9rYMvbMZ4",
        "title": "Haunted Mansion",
        "year": 2015,
        "runtimeMinutes": 100,
        "genre": "Horror",
        "director": "Jun Lana",
        "cast": ["Janella Salvador", "Iza Calzado", "Janice de Belen", "Jerome Ponce", "Marlo Mortel"],
        "channelName": "Regal Entertainment",
        "channelUrl": "https://www.youtube.com/@RegalEntertainmentInc",
        "synopsis": (
            "A clairvoyant high school student joins a class retreat at an abandoned mansion, "
            "uncovering a tragic secret that awakens restless spirits."
        ),
        "restored": False,
    },
    {
        "youtubeId": "olCDmjgAFT0",
        "title": "Beauty and the Bestie",
        "year": 2015,
        "runtimeMinutes": 112,
        "genre": "Action",
        "director": "Wenn V. Deramas",
        "cast": ["Vice Ganda", "Coco Martin", "James Reid", "Nadine Lustre"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "A secret agent recruits his estranged childhood best friend—a struggling "
            "photographer—to impersonate a kidnapped pageant contestant in an undercover mission."
        ),
        "restored": False,
    },
    {
        "youtubeId": "O0XWfShrtpM",
        "title": "Malaya",
        "year": 2020,
        "runtimeMinutes": 102,
        "genre": "Drama",
        "director": "Concepcion Macatuno",
        "cast": ["Lovi Poe", "Zanjoe Marudo"],
        "channelName": "iWantTFC",
        "channelUrl": "https://www.youtube.com/@iwant",
        "synopsis": (
            "Set in Puglia, Italy, an overseas Filipina and a charismatic fellow migrant find "
            "solace together while navigating undocumented life and uncertain futures."
        ),
        "restored": False,
    },
    {
        "youtubeId": "7oaJrIDUfPo",
        "title": "Milan",
        "year": 2004,
        "runtimeMinutes": 130,
        "genre": "Drama",
        "director": "Olivia M. Lamasan",
        "cast": ["Claudine Barretto", "Piolo Pascual", "Ryan Eigenmann"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "In search of his missing wife in Italy, Lino crosses paths with Jenny, a guarded "
            "Filipino migrant working multiple jobs who opens her world to him."
        ),
        "restored": True,
    },
    {
        "youtubeId": "w7VHBwKxmMQ",
        "title": "The Amazing Praybeyt Benjamin",
        "year": 2014,
        "runtimeMinutes": 108,
        "genre": "Action",
        "director": "Wenn V. Deramas",
        "cast": ["Vice Ganda", "Richard Yap", "Alex Gonzaga", "Bimby Aquino-Yap"],
        "channelName": "ABS-CBN Star Cinema",
        "channelUrl": "https://www.youtube.com/@ABSstarcinema",
        "synopsis": (
            "Unlikely hero Benjamin Santos VIII goes undercover as a nanny to protect a boy "
            "whose father holds the key to disarming a bomb threat across Paris and Manila."
        ),
        "restored": False,
    },
]

OFFICIAL_CHANNELS: list[dict[str, Any]] = [
    {
        "name": "ABS-CBN Star Cinema",
        "handle": "@ABSstarcinema",
        "channelId": "UC1D36wr10qyCfisHulZ5G8Q",
        "uploadsPlaylistId": "UU1D36wr10qyCfisHulZ5G8Q",
    },
    {
        "name": "VIVA Films",
        "handle": "@VIVAFilms",
        "uploadsPlaylistId": "UUNP49xH_JCwxHIfKdN8dCQw",
        "playlistIds": ["PL909iyocC7rQCDTXqwXibfuQWMNZXbAQZ"],
    },
    {
        "name": "Regal Entertainment, Inc.",
        "handle": "@RegalEntertainmentInc",
    },
    {
        "name": "OctoArts Films",
        "handle": "@octoartsfilms",
    },
    {
        "name": "TBA Studios",
        "handle": "@TBAStudios",
    },
    {
        "name": "Cinema One",
        "handle": "@CinemaOne",
    },
    {
        "name": "SOLAR WATCH NOW",
        "handle": "@Solar_Watch_Now",
    },
    {
        "name": "FPJ Productions",
        "handle": "@fpjproductions",
    },
    {
        "name": "CineMo",
        "handle": "@CineMo",
    },
    {
        "name": "iWant",
        "handle": "@iwant",
    },
    {
        "name": "ABS-CBN Entertainment",
        "handle": "@ABSCBNEntertainment",
    },
]

EXCLUDED_VIDEO_IDS: set[str] = {
    "AhAxE6usNKg",  # Telugu Classic Cinema
    "zDxtvcnw30Y",  # TeluguOne
    "GYIn_zqSUn4",  # MovieSphere English action
    "WJ-y4enj2oI",  # Duplicate Bar Boys
    "UzvAKY6Xbno",  # Duplicate Bar Boys
    "qiRllTy1j_A",  # Duplicate Bar Boys
}

EXCLUDED_CHANNEL_RE = re.compile(
    r"\b(telugu|tamil|hindi|bollywood|kannada|malayalam|moviesphere|hollywood)\b",
    re.IGNORECASE,
)

MOVIE_PLAYLIST_INCLUDE_RE = re.compile(
    r"\b(full\s*movies?|full\s*length|superview|restored|free\s*movies?|classic\s*movies?|"
    r"pinoy\s*movies?|tagalog\s*movies?|pelikula|cinema\s*classics?|watch\s*now)\b",
    re.IGNORECASE,
)

MOVIE_PLAYLIST_SKIP_RE = re.compile(
    r"\b(trailers?|teasers?|clips?|highlights?|ost|soundtrack|music|interviews?|"
    r"behind\s*the\s*scenes|teleserye|episodes?|shorts|vlogs?|recaps?|reactions?)\b",
    re.IGNORECASE,
)

SEARCH_QUERIES = [
    "ABS-CBN Star Cinema FULL MOVIE",
    "VIVA Films FULL MOVIE",
    "Regal Entertainment Full Movie",
    "OctoArts Films Full Movie",
    "FPJ Productions full movie",
    "Cinema One FULL MOVIE",
    "CineMo full movie",
    "SOLAR WATCH NOW full movie",
    "ABS-CBN Entertainment Superview full movie",
    "TFC Superview full movie",
    "TBA Studios Full Movie",
    "Tagalog full movie restored",
]

SKIP_TITLE_KEYWORDS = re.compile(
    r"\b(trailer|teaser|highlights|reaction|review|soundtrack|music video|behind the scenes|"
    r"interview|mediacon|presscon|scene|clip|compilation|live stream|episode|part\s*\d+|"
    r"teleserye|marathon|full\s*episode)\b",
    re.IGNORECASE,
)

TITLE_NOISE_RE = re.compile(
    r"\b(?:full\s*tagalog\s*movie|full\s*length\s*movie|full\s*movie|digitally\s*restored|"
    r"4k\s*restored|restored|remastered|tagalog\s*movie|eng\s*sub|with\s*english\s*subtitles|"
    r"supercut|official|hd|4k|uhd|c1|fpj'?s|fpj|tba\s*studios|star\s*cinema|regal|viva\s*films)\b",
    re.IGNORECASE,
)

STOP_WORDS = {"the", "a", "an", "of", "and", "in", "on", "at", "to", "for", "with"}


def fetch_json(url: str, timeout: int = 8) -> Any | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                return None
            return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, json.JSONDecodeError):
        return None


def strip_noise_from_segment(segment: str) -> str:
    cleaned = re.sub(r"\[[^\]]*\]", " ", segment)
    cleaned = re.sub(
        r"\([^)]*(?:full\s*movie|hd|4k|restored|remastered|tagalog|eng\s*sub|official|19\d\d|20\d\d)[^)]*\)",
        " ",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = TITLE_NOISE_RE.sub(" ", cleaned)
    cleaned = re.sub(r"\b(?:19[5-9]\d|20[0-3]\d)\b", " ", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    cleaned = cleaned.strip(" \t\n\r-:|•/'\"‘’“”")
    return cleaned


def clean_youtube_title(raw_title: str) -> tuple[str, int | None]:
    extracted_year: int | None = None
    year_match = re.search(r"\b(19[5-9]\d|20[0-3]\d)\b", raw_title)
    if year_match:
        extracted_year = int(year_match.group(1))

    # Normalize weird separator patterns like "BIRDSHOT I I John Arcilla" (require >= 2 I's so
    # titles like "I'm Drunk, I Love You" are never split).
    normalized_raw = re.sub(r"\s+I\s+I(?:\s+I)*\s+", " | ", raw_title)
    normalized_raw = re.sub(r"\s+[-–—]\s+(?=full\s*movie|hd\b|4k\b|restored)", " | ", normalized_raw, flags=re.IGNORECASE)

    # Split on pipes / bullets and keep segments that still contain real title text
    raw_parts = [p.strip() for p in re.split(r"\s*[|•]\s*", normalized_raw) if p.strip()]

    chosen = ""
    # Priority 1: A segment that mentions "FULL MOVIE" AND still has a real title after stripping noise.
    # (Fixes Cinema One titles like "Tagline | ‘Mariposa: Sa Hawla ng Gabi’ FULL MOVIE | Cast".)
    for part in raw_parts:
        if re.search(r"\bfull\s*movie\b", part, re.IGNORECASE):
            candidate = strip_noise_from_segment(part)
            if len(re.sub(r"[^A-Za-z0-9]", "", candidate)) >= 3:
                chosen = candidate
                break

    # Priority 2: First segment that isn't purely noise (e.g. "Write About Love | Full Movie | ...")
    if not chosen:
        for part in raw_parts:
            candidate = strip_noise_from_segment(part)
            if len(re.sub(r"[^A-Za-z0-9]", "", candidate)) >= 2:
                chosen = candidate
                break

    if not chosen:
        chosen = strip_noise_from_segment(raw_title)

    # Handle Regal Entertainment title patterns:
    #   "MOVIE TITLE: Actor1, Actor2 & Actor3"
    #   "MOVIE TITLE: Actor1 | Actor2 | Actor3 | Full Movie"
    if ":" in chosen:
        left, right = chosen.split(":", 1)
        left_clean = left.strip()
        right_clean = right.strip()
        subtitle_cues = re.compile(
            r"\b(?:ang|sa|ng|ni|part|book|chapter|volume|edition|special|story|returns|revenge|legend|alamat)\b",
            re.IGNORECASE,
        )
        name_like = (
            1 <= len(right_clean.split()) <= 5
            and not subtitle_cues.search(right_clean)
            and bool(re.match(r"^[A-Z][A-Za-z.'\-]*(?:\s+(?:de|del|las|los|la|van|von|[A-Z][A-Za-z.'\-]*))*$", right_clean))
        )
        next_part = strip_noise_from_segment(raw_parts[1]) if len(raw_parts) >= 2 else ""
        next_is_actor = (
            bool(next_part)
            and len(next_part.split()) in (2, 3, 4)
            and not re.search(r"\bfull\s*movie\b", raw_parts[1], re.IGNORECASE)
            and not subtitle_cues.search(next_part)
        )
        if len(left_clean) >= 2 and (
            "," in right_clean
            or "&" in right_clean
            or (name_like and next_is_actor)
        ):
            chosen = left_clean

    chosen = re.sub(r"\s{2,}", " ", chosen).strip(" \t\n\r-:|•/'\"‘’“”")
    # Remove lingering trailing "HD" or "4K"
    chosen = re.sub(r"\s+(?:HD|4K|UHD)$", "", chosen, flags=re.IGNORECASE).strip()

    # Convert ALL CAPS titles (> 4 chars) to clean Title Case (keeps acronyms like FPJ / CIS)
    if len(chosen) > 4 and chosen == chosen.upper() and re.search(r"[A-Z]", chosen):
        chosen = chosen.title()
        for small in ("Of", "And", "The", "In", "On", "At", "To", "Ng", "Ni", "Sa", "Ang", "Na"):
            chosen = re.sub(rf"(?<!^)\b{small}\b", small.lower(), chosen)

    return (chosen or raw_title.strip(), extracted_year)


def tokenize_title(text: str) -> list[str]:
    # Remove parenthetical disambiguation like "(2017 film)" or "(film)"
    text = re.sub(r"\([^)]*\)", " ", text)
    # Strip apostrophes inside words so "D'Ninang" / "K'na" match cleanly
    text = re.sub(r"['’`]", "", text.lower())
    # Keep letters and numbers
    tokens = re.findall(r"[a-z0-9]+", text)
    return [t for t in tokens if len(t) >= 1]


def compute_title_similarity(query_title: str, candidate_title: str) -> float:
    """
    Returns similarity in [0.0, 1.0] combining:
      1. Word/token overlap ratio (weighted by significant words)
      2. SequenceMatcher ratio on normalized strings
    """
    q_tokens = tokenize_title(query_title)
    c_tokens = tokenize_title(candidate_title)
    if not q_tokens or not c_tokens:
        return 0.0

    q_str = " ".join(q_tokens)
    c_str = " ".join(c_tokens)
    if q_str == c_str:
        return 1.0

    # Significant words (drop short English stop words unless title is made only of them)
    q_sig = [t for t in q_tokens if t not in STOP_WORDS] or q_tokens
    c_sig = [t for t in c_tokens if t not in STOP_WORDS] or c_tokens

    q_set = set(q_sig)
    c_set = set(c_sig)

    # Exact word overlap + fuzzy per-word match (handles spelling variants like "Ninang" / "D'Ninang")
    matched = 0
    for qw in q_set:
        if qw in c_set:
            matched += 1
        elif any(difflib.SequenceMatcher(None, qw, cw).ratio() >= 0.84 for cw in c_set):
            matched += 1

    # Recall of query words (so a 2-word match inside a 2-word title is 1.0,
    # while "May Love Be Restored" vs "Agila ng Maynila" is 0.0).
    recall = matched / len(q_set)
    precision = matched / len(c_set)
    f1_word = (2 * recall * precision / (recall + precision)) if (recall + precision) > 0 else 0.0

    # Character similarity on full normalized strings
    seq_ratio = difflib.SequenceMatcher(None, q_str, c_str).ratio()

    return max(f1_word, seq_ratio)


def is_title_match(query_title: str, *candidate_titles: str, threshold: float = TITLE_MATCH_THRESHOLD) -> tuple[bool, float]:
    best_score = 0.0
    for cand in candidate_titles:
        if not cand:
            continue
        score = compute_title_similarity(query_title, cand)
        if score > best_score:
            best_score = score
    return (best_score >= threshold, best_score)


def parse_iso_duration_minutes(iso: str) -> int | None:
    match = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", iso, re.IGNORECASE)
    if not match:
        return None
    hours = int(match.group(1)) if match.group(1) else 0
    mins = int(match.group(2)) if match.group(2) else 0
    secs = int(match.group(3)) if match.group(3) else 0
    total = hours * 60 + mins + round(secs / 60)
    return total if total > 0 else None


def map_genre(name: str) -> str | None:
    lower = name.lower()
    if any(k in lower for k in ("horror", "thriller", "supernatural", "slasher")):
        return "Horror"
    if any(k in lower for k in ("action", "adventure", "martial")):
        return "Action"
    if any(k in lower for k in ("romantic", "romance")):
        return "Romance"
    if "comedy" in lower:
        return "Comedy"
    if any(k in lower for k in ("drama", "family")):
        return "Drama"
    return None


def verify_oembed(youtube_id: str) -> dict[str, Any] | None:
    url = (
        "https://www.youtube.com/oembed?url="
        + urllib.parse.quote(f"https://www.youtube.com/watch?v={youtube_id}", safe="")
        + "&format=json"
    )
    return fetch_json(url, timeout=6)


def clean_wiki_value(raw: str) -> str:
    text = re.sub(r"<!--[\s\S]*?-->", "", raw)
    text = re.sub(r"<ref[^>]*>[\s\S]*?</ref>", "", text, flags=re.IGNORECASE)
    text = re.sub(r"<ref[^/>]*/>", "", text, flags=re.IGNORECASE)
    text = re.sub(r"<br\s*/?>", ", ", text, flags=re.IGNORECASE)
    text = re.sub(
        r"\{\{(?:plainlist|plain list|ubl|unbulleted list|hlist|flatlist)\s*\|",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"\{\{[^{}]*\}\}", "", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"'''?", "", text)
    text = text.replace("}}", "")
    text = text.replace("|", ", ")
    text = re.sub(r"^\s*[*#]\s*", ", ", text, flags=re.MULTILINE)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(?:,\s*){2,}", ", ", text)
    return text.strip(" ,")


def extract_infobox_field(wikitext: str, field_name: str) -> str | None:
    match = re.search(
        rf"\|\s*{field_name}\s*=\s*([\s\S]*?)(?=\n\s*\|\s*[a-z_ ]+\s*=|\n\}})",
        wikitext,
        flags=re.IGNORECASE,
    )
    return match.group(1).strip() if match else None


def parse_wiki_infobox(wikitext: str) -> dict[str, Any]:
    director_raw = extract_infobox_field(wikitext, "director")
    starring_raw = extract_infobox_field(wikitext, "starring")
    runtime_raw = extract_infobox_field(wikitext, "runtime")
    released_raw = extract_infobox_field(wikitext, "released")
    short_desc = re.search(r"\{\{short description\|([^}]+)\}\}", wikitext, re.IGNORECASE)

    director = None
    if director_raw:
        first_dir = clean_wiki_value(director_raw).split(",")[0].strip()
        if first_dir and len(first_dir) <= 60:
            director = first_dir

    cast: list[str] = []
    if starring_raw:
        for name in clean_wiki_value(starring_raw).split(","):
            cleaned_name = re.sub(r"\([^)]*\)", "", name).strip()
            if 2 <= len(cleaned_name) <= 50:
                cast.append(cleaned_name)
        cast = cast[:5]

    runtime_minutes = None
    if runtime_raw:
        m = re.search(r"(\d{2,3})\s*(?:min|minute)", runtime_raw, re.IGNORECASE)
        if m:
            val = int(m.group(1))
            if 30 <= val <= 400:
                runtime_minutes = val

    year = None
    if released_raw:
        m = re.search(r"\b(19[3-9]\d|20[0-3]\d)\b", released_raw)
        if m:
            year = int(m.group(1))
    if not year and short_desc:
        m = re.search(r"\b(19[3-9]\d|20[0-3]\d)\b", short_desc.group(1))
        if m:
            year = int(m.group(1))

    genre = map_genre(short_desc.group(1)) if short_desc else None

    return {
        "director": director,
        "cast": cast,
        "runtimeMinutes": runtime_minutes,
        "year": year,
        "genre": genre,
    }


def enrich_with_tmdb(
    movie: dict[str, Any],
    tmdb_key: str,
    title_year: int | None,
) -> bool:
    query = urllib.parse.quote(movie["title"])
    year_param = f"&year={title_year}" if title_year else ""
    search_url = (
        f"https://api.themoviedb.org/3/search/movie?api_key={urllib.parse.quote(tmdb_key)}"
        f"&query={query}{year_param}"
    )
    search_data = fetch_json(search_url)
    candidates = (search_data or {}).get("results") or []
    if not candidates and title_year:
        # Retry once without year constraint if year in video title differed from theatrical release
        fallback_url = (
            f"https://api.themoviedb.org/3/search/movie?api_key={urllib.parse.quote(tmdb_key)}"
            f"&query={query}"
        )
        candidates = (fetch_json(fallback_url) or {}).get("results") or []
    if not candidates:
        return False

    best_candidate: dict[str, Any] | None = None
    best_score = -1.0

    for c in candidates:
        cand_title = str(c.get("title") or "")
        cand_orig = str(c.get("original_title") or "")
        matched, sim = is_title_match(movie["title"], cand_title, cand_orig)
        if not matched:
            continue

        score = sim * 100.0
        if c.get("original_language") in ("tl", "fil"):
            score += 45.0
        if title_year and str(c.get("release_date") or "").startswith(str(title_year)):
            score += 20.0
        score += min(float(c.get("popularity") or 0), 10.0)

        if score > best_score:
            best_score = score
            best_candidate = c

    if not best_candidate:
        return False

    tmdb_id = best_candidate.get("id")
    if not tmdb_id:
        return False

    details_url = (
        f"https://api.themoviedb.org/3/movie/{tmdb_id}"
        f"?api_key={urllib.parse.quote(tmdb_key)}&append_to_response=credits"
    )
    details = fetch_json(details_url)
    if not details:
        return False

    if details.get("title"):
        movie["title"] = details["title"]
    release_date = str(details.get("release_date") or "")
    if len(release_date) >= 4 and release_date[:4].isdigit():
        movie["year"] = int(release_date[:4])
    if isinstance(details.get("runtime"), int) and details["runtime"] > 60:
        movie["runtimeMinutes"] = details["runtime"]
    if details.get("overview"):
        movie["synopsis"] = details["overview"].strip()
    if details.get("poster_path"):
        movie["posterUrl"] = f"https://image.tmdb.org/t/p/w500{details['poster_path']}"
    if details.get("backdrop_path"):
        movie["backdropUrl"] = f"https://image.tmdb.org/t/p/w780{details['backdrop_path']}"
    for g in details.get("genres") or []:
        mapped = map_genre(str(g.get("name") or ""))
        if mapped:
            movie["genre"] = mapped
            break
    credits = details.get("credits") or {}
    for crew in credits.get("crew") or []:
        if crew.get("job") == "Director" and crew.get("name"):
            movie["director"] = crew["name"]
            break
    cast_names = [c["name"] for c in (credits.get("cast") or [])[:5] if c.get("name")]
    if cast_names:
        movie["cast"] = cast_names
    return True


def enrich_with_wikipedia(movie: dict[str, Any]) -> bool:
    query = urllib.parse.quote(f"{movie['title']} Filipino film")
    search_url = (
        f"https://en.wikipedia.org/w/api.php?action=query&list=search"
        f"&srsearch={query}&srlimit=8&format=json"
    )
    search_data = fetch_json(search_url, timeout=6)
    hits = ((search_data or {}).get("query") or {}).get("search") or []
    if not hits:
        return False

    chosen_title: str | None = None
    best_rank = -1.0
    for hit in hits:
        page_title = str(hit.get("title") or "")
        snippet = str(hit.get("snippet") or "")
        if not page_title or page_title.lower().startswith("list of "):
            continue
        matched, sim = is_title_match(movie["title"], page_title)
        if not matched:
            continue
        # Strongly prefer Philippine/Filipino film articles over Korean/Japanese originals
        rank = sim
        if re.search(r"philippine|filipino", f"{page_title} {snippet}", re.IGNORECASE):
            rank += 0.25
        if rank > best_rank:
            best_rank = rank
            chosen_title = page_title

    if not chosen_title:
        return False

    summary_url = (
        "https://en.wikipedia.org/api/rest_v1/page/summary/"
        + urllib.parse.quote(chosen_title.replace(" ", "_"), safe="")
    )
    infobox_url = (
        "https://en.wikipedia.org/w/api.php?action=query&prop=revisions"
        "&rvprop=content&rvslots=main&rvsection=0&titles="
        + urllib.parse.quote(chosen_title)
        + "&format=json"
    )
    summary = fetch_json(summary_url, timeout=6) or {}
    infobox_data = fetch_json(infobox_url, timeout=6) or {}

    extract = str(summary.get("extract") or "").strip()
    desc = str(summary.get("description") or "").strip()

    # Reject list pages and actor biographies
    combined_lead = f"{desc} {extract[:240]}"
    if re.search(r"^(?:this is (?:a|an) (?:incomplete )?list of)", extract, re.IGNORECASE):
        return False
    if re.search(r"\b(?:is|was) a(?:n)? (?:filipino|philippine|american|japanese) (?:actor|actress|singer|comedian|politician|model)", combined_lead, re.IGNORECASE):
        return False
    if not re.search(r"\b(?:film|movie|documentary|cinema)\b", combined_lead, re.IGNORECASE):
        return False

    pages = ((infobox_data.get("query") or {}).get("pages") or {})
    first_page = next(iter(pages.values()), {}) if pages else {}
    revisions = first_page.get("revisions") or []
    wikitext = ""
    if revisions:
        wikitext = str(((revisions[0].get("slots") or {}).get("main") or {}).get("*") or "")

    # Require actual film infobox if we're trusting it as a film match
    has_film_infobox = bool(re.search(r"\{\{Infobox film", wikitext, re.IGNORECASE))
    if not has_film_infobox and not re.search(r"\b(?:film|movie|documentary)\b", desc, re.IGNORECASE):
        return False

    updated = False
    if extract and not movie.get("synopsis"):
        movie["synopsis"] = extract[:380].strip()
        updated = True

    if has_film_infobox:
        parsed = parse_wiki_infobox(wikitext)
        if not movie.get("director") and parsed["director"]:
            movie["director"] = parsed["director"]
            updated = True
        if not movie.get("cast") and parsed["cast"]:
            movie["cast"] = parsed["cast"]
            updated = True
        if not movie.get("runtimeMinutes") and parsed["runtimeMinutes"]:
            movie["runtimeMinutes"] = parsed["runtimeMinutes"]
            updated = True
        if not movie.get("year") and parsed["year"]:
            movie["year"] = parsed["year"]
            updated = True
        if not movie.get("genre") and parsed["genre"]:
            movie["genre"] = parsed["genre"]
            updated = True

    if not movie.get("genre"):
        mapped = map_genre(f"{desc} {extract[:240]}")
        if mapped:
            movie["genre"] = mapped
            updated = True

    return updated


def is_corrupted_entry(entry: dict[str, Any]) -> bool:
    """Detect entries poisoned by raw pipe titles, wrong TMDB matches, or Wikipedia bios/lists."""
    title = str(entry.get("title") or "").strip()
    synopsis = str(entry.get("synopsis") or "")
    director = str(entry.get("director") or "")

    if (
        "|" in title
        or " I I " in title
        or title.endswith(",")
        or re.search(r"\bfull\s*movie\b|\bHD$|\b4K$", title, re.IGNORECASE)
    ):
        return True
    if ":" in title and any(
        k in str(entry.get("channelName") or "").lower() for k in ("regal",)
    ):
        return True
    if "|" in director:
        return True
    if title.lower() in ("may love be restored", "shin godzilla"):
        return True
    if re.search(
        r"\bis a (?:19|20)\d\d (?:south korean|japanese)\b|\bjapanese monster\b|massive, gilled monster",
        synopsis,
        re.IGNORECASE,
    ):
        return True
    if re.search(r"this is (?:a|an) (?:incomplete )?list of|films released in imax", synopsis, re.IGNORECASE):
        return True
    if re.search(r"\b(?:is|was) a(?:n)? filipino (?:former )?(?:actor|actress|comedian)", synopsis, re.IGNORECASE):
        return True
    if not synopsis or synopsis == "Full-length Tagalog movie hosted on YouTube.":
        return True
    if not director or director == "Independent Release":
        return True
    return False


def resolve_channel_info(yt_key: str, handle: str) -> tuple[str | None, str | None]:
    """Return (channel_id, uploads_playlist_id) for a YouTube @handle."""
    clean_handle = handle.lstrip("@").strip()
    if not clean_handle:
        return (None, None)
    url = (
        "https://www.googleapis.com/youtube/v3/channels"
        f"?part=contentDetails&forHandle={urllib.parse.quote(clean_handle)}"
        f"&key={urllib.parse.quote(yt_key)}"
    )
    data = fetch_json(url, timeout=8)
    items = (data or {}).get("items") or []
    if not items:
        return (None, None)
    item = items[0]
    channel_id = item.get("id") or None
    uploads_pl = (
        ((item.get("contentDetails") or {}).get("relatedPlaylists") or {}).get("uploads")
        or None
    )
    return (channel_id, uploads_pl)


def discover_channel_movie_playlists(
    yt_key: str,
    channel_id: str,
    max_playlists: int = 8,
) -> list[str]:
    """Find a studio's dedicated 'Full Movies' playlists (only 1 API quota unit)."""
    url = (
        "https://www.googleapis.com/youtube/v3/playlists"
        f"?part=snippet&channelId={urllib.parse.quote(channel_id)}"
        f"&maxResults=50&key={urllib.parse.quote(yt_key)}"
    )
    data = fetch_json(url, timeout=8)
    matched: list[str] = []
    for item in (data or {}).get("items") or []:
        pl_id = str(item.get("id") or "").strip()
        title = str((item.get("snippet") or {}).get("title") or "")
        if not pl_id or not title:
            continue
        if MOVIE_PLAYLIST_SKIP_RE.search(title):
            continue
        if MOVIE_PLAYLIST_INCLUDE_RE.search(title):
            matched.append(pl_id)
            if len(matched) >= max_playlists:
                break
    return matched


def fetch_playlist_video_ids(
    yt_key: str,
    playlist_id: str,
    max_pages: int = 4,
    require_movie_cue: bool = True,
) -> list[str]:
    """Paginate through a YouTube playlist (50 items/page = 1 quota unit per page)."""
    vids: list[str] = []
    page_token: str | None = None
    for _ in range(max_pages):
        token_param = f"&pageToken={urllib.parse.quote(page_token)}" if page_token else ""
        url = (
            "https://www.googleapis.com/youtube/v3/playlistItems"
            f"?part=snippet&playlistId={urllib.parse.quote(playlist_id)}"
            f"&maxResults=50{token_param}&key={urllib.parse.quote(yt_key)}"
        )
        data = fetch_json(url, timeout=8)
        if not data:
            break
        for item in data.get("items") or []:
            snippet = item.get("snippet") or {}
            raw_title = str(snippet.get("title") or "")
            vid = str((snippet.get("resourceId") or {}).get("videoId") or "")
            if not vid or not YOUTUBE_ID_RE.match(vid) or vid in EXCLUDED_VIDEO_IDS:
                continue
            if SKIP_TITLE_KEYWORDS.search(raw_title):
                continue
            if require_movie_cue and not re.search(
                r"\bfull\s*movie\b|full\s*length|superview|restored",
                raw_title,
                re.IGNORECASE,
            ):
                continue
            vids.append(vid)
        page_token = data.get("nextPageToken")
        if not page_token:
            break
    return vids


def search_youtube_movies(yt_key: str, max_per_query: int = 25) -> list[dict[str, Any]]:
    discovered_ids: list[str] = []
    seen: set[str] = set()

    def register(vid: str) -> None:
        if (
            vid
            and YOUTUBE_ID_RE.match(vid)
            and vid not in seen
            and vid not in EXCLUDED_VIDEO_IDS
        ):
            seen.add(vid)
            discovered_ids.append(vid)

    # 1. Pull deeply from verified official studios (dedicated Full Movie playlists + uploads)
    for ch in OFFICIAL_CHANNELS:
        channel_id: str | None = ch.get("channelId")
        uploads_pl: str | None = ch.get("uploadsPlaylistId")
        if (not channel_id or not uploads_pl) and ch.get("handle"):
            resolved_cid, resolved_uploads = resolve_channel_info(yt_key, ch["handle"])
            channel_id = channel_id or resolved_cid
            uploads_pl = uploads_pl or resolved_uploads

        # Dedicated "Full Movies" playlists (explicit + auto-discovered)
        movie_playlists: list[str] = list(ch.get("playlistIds") or [])
        if channel_id:
            for auto_pl in discover_channel_movie_playlists(yt_key, channel_id):
                if auto_pl not in movie_playlists:
                    movie_playlists.append(auto_pl)

        for pl_id in movie_playlists:
            for vid in fetch_playlist_video_ids(
                yt_key,
                pl_id,
                max_pages=6,
                require_movie_cue=False,
            ):
                register(vid)

        # General studio uploads playlist (paginated 5 pages = 250 latest uploads)
        if uploads_pl:
            for vid in fetch_playlist_video_ids(
                yt_key,
                uploads_pl,
                max_pages=5,
                require_movie_cue=True,
            ):
                register(vid)

    # 2. Supplement with targeted searches (CineMo, ABS-CBN/TFC Superview, indie filmmakers)
    for q in SEARCH_QUERIES:
        url = (
            "https://www.googleapis.com/youtube/v3/search"
            f"?part=snippet&type=video&videoDuration=long&videoEmbeddable=true"
            f"&maxResults={max_per_query}&q={urllib.parse.quote(q)}"
            f"&key={urllib.parse.quote(yt_key)}"
        )
        data = fetch_json(url, timeout=8)
        for item in (data or {}).get("items") or []:
            vid = (item.get("id") or {}).get("videoId")
            snippet = item.get("snippet") or {}
            raw_title = snippet.get("title") or ""
            ch_title = str(snippet.get("channelTitle") or "")
            if not vid or not YOUTUBE_ID_RE.match(vid) or vid in seen or vid in EXCLUDED_VIDEO_IDS:
                continue
            if EXCLUDED_CHANNEL_RE.search(ch_title):
                continue
            if SKIP_TITLE_KEYWORDS.search(raw_title):
                continue
            if not re.search(r"\bfull\s*movie\b|superview", raw_title, re.IGNORECASE):
                continue
            register(vid)

    results: list[dict[str, Any]] = []
    for i in range(0, len(discovered_ids), 50):
        batch = discovered_ids[i : i + 50]
        details_url = (
            "https://www.googleapis.com/youtube/v3/videos"
            f"?part=snippet,contentDetails,status&id={urllib.parse.quote(','.join(batch))}"
            f"&key={urllib.parse.quote(yt_key)}"
        )
        details = fetch_json(details_url, timeout=8)
        for item in (details or {}).get("items") or []:
            vid = item.get("id")
            snippet = item.get("snippet") or {}
            content = item.get("contentDetails") or {}
            status = item.get("status") or {}
            if status.get("embeddable") is False:
                continue
            if status.get("privacyStatus") and status.get("privacyStatus") != "public":
                continue
            ch_title = str(snippet.get("channelTitle") or "YouTube")
            if EXCLUDED_CHANNEL_RE.search(ch_title):
                continue
            raw_title = str(snippet.get("title") or "")
            if SKIP_TITLE_KEYWORDS.search(raw_title):
                continue
            iso_dur = str(content.get("duration") or "")
            runtime = parse_iso_duration_minutes(iso_dur)
            if not vid or not runtime or runtime <= 60:
                continue

            clean_title, extracted_year = clean_youtube_title(raw_title)
            restored = bool(re.search(r"restored|remastered|4k", raw_title, re.IGNORECASE))
            results.append(
                {
                    "youtubeId": vid,
                    "title": clean_title,
                    "year": extracted_year,
                    "runtimeMinutes": runtime,
                    "genre": map_genre(raw_title) or None,
                    "director": "",
                    "cast": [],
                    "channelName": ch_title,
                    "channelUrl": f"https://www.youtube.com/watch?v={vid}",
                    "synopsis": "",
                    "restored": restored,
                }
            )
    return results


def load_existing_cache() -> dict[str, dict[str, Any]]:
    if not CACHE_FILE.exists():
        return {}
    try:
        payload = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        movies = payload.get("movies") if isinstance(payload, dict) else None
        if not isinstance(movies, list):
            return {}
        return {
            m["youtubeId"]: m
            for m in movies
            if isinstance(m, dict) and YOUTUBE_ID_RE.match(str(m.get("youtubeId") or ""))
        }
    except (OSError, json.JSONDecodeError):
        return {}


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Pinoy Flix YouTube movie cache.")
    parser.add_argument(
        "--skip-search",
        action="store_true",
        help="Skip YouTube Data API search and only verify/clean/enrich existing entries.",
    )
    parser.add_argument(
        "--skip-verify",
        action="store_true",
        help="Skip YouTube oEmbed liveness check (faster offline dry run).",
    )
    args = parser.parse_args()

    yt_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    tmdb_key = os.environ.get("TMDB_API_KEY", "").strip()

    seed_by_id = {seed["youtubeId"]: seed for seed in SEED_MOVIES}
    catalog: dict[str, dict[str, Any]] = {}
    catalog.update(load_existing_cache())
    for vid, seed in seed_by_id.items():
        if vid not in catalog or is_corrupted_entry(catalog[vid]):
            catalog[vid] = dict(seed)

    if yt_key and not args.skip_search:
        print("Searching YouTube for embeddable full Tagalog movies (> 1 hour)...")
        discovered = search_youtube_movies(yt_key)
        added = 0
        for item in discovered:
            vid = item["youtubeId"]
            if vid not in catalog:
                catalog[vid] = item
                added += 1
            else:
                catalog[vid]["runtimeMinutes"] = item["runtimeMinutes"]
        print(f"Discovered {len(discovered)} candidates; added {added} new movies.")
    elif not yt_key:
        print("YOUTUBE_API_KEY not set — skipping live YouTube search.")

    final_movies: list[dict[str, Any]] = []
    pruned = 0
    recleaned = 0

    for vid, entry in catalog.items():
        if vid in EXCLUDED_VIDEO_IDS or EXCLUDED_CHANNEL_RE.search(
            str(entry.get("channelName") or "")
        ):
            pruned += 1
            continue

        corrupted = is_corrupted_entry(entry)
        oembed = None

        if not args.skip_verify:
            oembed = verify_oembed(vid)
            if oembed is None:
                print(f"Pruning unavailable/non-embeddable video: {vid} ({entry.get('title')})")
                pruned += 1
                continue
            if oembed.get("author_name") and not entry.get("channelName"):
                entry["channelName"] = oembed["author_name"]
            if oembed.get("author_url"):
                entry["channelUrl"] = oembed["author_url"]

        if corrupted:
            recleaned += 1
            old_synopsis = str(entry.get("synopsis") or "")
            raw_yt_title = (oembed or {}).get("title") or str(entry.get("title") or "")
            cleaned_title, extracted_year = clean_youtube_title(raw_yt_title)
            entry["title"] = cleaned_title
            # Reset poisoned metadata so clean 70% matching can refill it properly
            entry["synopsis"] = ""
            entry["director"] = ""
            entry["cast"] = []
            entry["genre"] = map_genre(raw_yt_title)
            existing_yr = entry.get("year")
            if extracted_year:
                entry["year"] = extracted_year
            elif isinstance(existing_yr, int) and existing_yr >= dt.date.today().year:
                # Drop upload-year placeholders (e.g. 2026) before matching real film year
                entry["year"] = None
            elif re.search(
                r"south korean|japanese monster|massive, gilled monster|a tragic love story",
                old_synopsis,
                re.IGNORECASE,
            ) or existing_yr == 1980:
                entry["year"] = None

        title_year = (
            entry.get("year")
            if isinstance(entry.get("year"), int) and entry.get("year", 0) > 1900
            else None
        )
        needs_enrichment = (
            corrupted
            or not entry.get("synopsis")
            or not entry.get("director")
            or not entry.get("cast")
            or not entry.get("genre")
            or (bool(tmdb_key) and (not entry.get("posterUrl") or not entry.get("backdropUrl")))
        )
        if needs_enrichment:
            if tmdb_key:
                enrich_with_tmdb(entry, tmdb_key, title_year)
            if not entry.get("synopsis") or not entry.get("director") or not entry.get("cast"):
                enrich_with_wikipedia(entry)

        runtime = entry.get("runtimeMinutes")
        if isinstance(runtime, int) and runtime <= 60:
            continue

        year_val = entry.get("year")
        cast_val = [c for c in (entry.get("cast") or []) if c and c != "Featured Filipino Cast"]
        genre_val = entry.get("genre")
        if genre_val not in {"Romance", "Drama", "Comedy", "Action", "Horror"}:
            genre_val = "Drama"

        normalized = {
            "id": f"yt-{vid}",
            "youtubeId": vid,
            "title": str(entry.get("title") or "Untitled Film"),
            "year": int(year_val) if isinstance(year_val, int) and year_val > 1900 else 0,
            "runtimeMinutes": int(runtime) if isinstance(runtime, int) and runtime > 60 else 100,
            "genre": genre_val,
            "director": str(entry.get("director") or "Independent Release"),
            "cast": cast_val[:5] if cast_val else ["Featured Filipino Cast"],
            "channelName": str(entry.get("channelName") or "YouTube"),
            "channelUrl": str(entry.get("channelUrl") or f"https://www.youtube.com/watch?v={vid}"),
            "synopsis": str(entry.get("synopsis") or "Full-length Tagalog movie hosted on YouTube."),
            "restored": bool(entry.get("restored", False)),
            **({"posterUrl": str(entry["posterUrl"])} if entry.get("posterUrl") else {}),
            **({"backdropUrl": str(entry["backdropUrl"])} if entry.get("backdropUrl") else {}),
        }
        final_movies.append(normalized)

    final_movies.sort(key=lambda m: (m["year"], m["title"]), reverse=True)

    CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "minRuntimeMinutes": 61,
        "matchThreshold": TITLE_MATCH_THRESHOLD,
        "count": len(final_movies),
        "movies": final_movies,
    }
    CACHE_FILE.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"Wrote {len(final_movies)} verified full movies (> 1 hour) to "
        f"{CACHE_FILE.relative_to(ROOT_DIR)} (pruned {pruned}, re-cleaned {recleaned})."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
