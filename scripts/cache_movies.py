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

USER_AGENT = "PinoyFlixCacheBot/1.0 (+https://github.com/sharjahphc-create/pinoy-flix)"
YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")

# Starter seed IDs (verified embeddable full Tagalog movies on official channels).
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

SEARCH_QUERIES = [
    "Star Cinema FULL MOVIE",
    "Regal Entertainment Full Movie",
    "Cinema One FULL MOVIE",
    "TBA Studios Full Movie",
    "Tagalog full movie restored",
]

SKIP_TITLE_KEYWORDS = re.compile(
    r"\b(trailer|teaser|highlights|reaction|review|soundtrack|music video|behind the scenes|"
    r"interview|mediacon|presscon|scene|clip|compilation|live stream|episode|part\s*\d+)\b",
    re.IGNORECASE,
)


def fetch_json(url: str, timeout: int = 8) -> Any | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                return None
            return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, json.JSONDecodeError):
        return None


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:64] or "film"


def clean_youtube_title(raw_title: str) -> tuple[str, int | None]:
    extracted_year: int | None = None
    year_match = re.search(r"\b(19[5-9]\d|20[0-3]\d)\b", raw_title)
    if year_match:
        extracted_year = int(year_match.group(1))

    title = re.sub(r"\[[^\]]*\]", " ", raw_title)
    title = re.sub(
        r"\([^)]*(?:full\s*movie|hd|4k|restored|tagalog|eng\s*sub|official)[^)]*\)",
        " ",
        title,
        flags=re.IGNORECASE,
    )
    title = re.sub(r"\(\s*(?:19[5-9]\d|20[0-3]\d)\s*\)", " ", title)

    parts = [p.strip() for p in re.split(r"\s*[|•]\s*", title) if p.strip()]
    # Cinema One sometimes puts a tagline in part 0 and the real title + FULL MOVIE in part 1.
    full_movie_part = next(
        (p for p in parts if re.search(r"\bfull\s*movie\b", p, re.IGNORECASE) and len(p) >= 6),
        None,
    )
    if full_movie_part:
        title = full_movie_part
    elif parts and len(parts[0]) >= 2:
        title = parts[0]

    colon_parts = title.split(":")
    if len(colon_parts) == 2 and "," in colon_parts[1]:
        title = colon_parts[0]

    title = re.sub(
        r"\b(?:full\s*tagalog\s*movie|full\s*movie|digitally\s*restored|remastered|"
        r"tagalog\s*movie|eng\s*sub|with\s*english\s*subtitles)\b",
        " ",
        title,
        flags=re.IGNORECASE,
    )
    title = re.sub(r"\s{2,}", " ", title)
    title = title.strip(" \t\n\r-:|'\"‘’“”")

    return (title or raw_title.strip(), extracted_year)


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
    if any(k in lower for k in ("horror", "thriller", "supernatural")):
        return "Horror"
    if any(k in lower for k in ("action", "adventure")):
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
    if not candidates:
        return False

    norm_target = re.sub(r"[^a-z0-9]", "", movie["title"].lower())

    def score_candidate(c: dict[str, Any]) -> float:
        s = 0.0
        if c.get("original_language") in ("tl", "fil"):
            s += 100
        norm = re.sub(r"[^a-z0-9]", "", (c.get("title") or "").lower())
        if norm == norm_target:
            s += 40
        if title_year and str(c.get("release_date") or "").startswith(str(title_year)):
            s += 30
        s += min(float(c.get("popularity") or 0), 20.0)
        return s

    best = max(candidates, key=score_candidate)
    tmdb_id = best.get("id")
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
    if isinstance(details.get("runtime"), int) and details["runtime"] > 0:
        movie["runtimeMinutes"] = details["runtime"]
    if details.get("overview"):
        movie["synopsis"] = details["overview"].strip()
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
    cast_names = [
        c["name"] for c in (credits.get("cast") or [])[:5] if c.get("name")
    ]
    if cast_names:
        movie["cast"] = cast_names
    return True


def enrich_with_wikipedia(movie: dict[str, Any]) -> bool:
    if movie.get("synopsis") and movie.get("director") and movie.get("cast"):
        return False
    query = urllib.parse.quote(f"{movie['title']} Filipino film")
    search_url = (
        f"https://en.wikipedia.org/w/api.php?action=query&list=search"
        f"&srsearch={query}&srlimit=1&format=json"
    )
    search_data = fetch_json(search_url, timeout=6)
    hits = ((search_data or {}).get("query") or {}).get("search") or []
    if not hits:
        return False
    page_title = hits[0].get("title")
    if not page_title:
        return False

    summary_url = (
        "https://en.wikipedia.org/api/rest_v1/page/summary/"
        + urllib.parse.quote(page_title.replace(" ", "_"), safe="")
    )
    summary = fetch_json(summary_url, timeout=6) or {}
    extract = str(summary.get("extract") or "")
    desc = str(summary.get("description") or "")
    if not re.search(r"film|movie|philippine|filipino|directed|starring", f"{desc} {extract}", re.IGNORECASE):
        return False

    updated = False
    if extract and not movie.get("synopsis"):
        movie["synopsis"] = extract[:360].strip()
        updated = True
    if not movie.get("genre"):
        mapped = map_genre(f"{desc} {extract}")
        if mapped:
            movie["genre"] = mapped
            updated = True
    return updated


def search_youtube_movies(yt_key: str, max_per_query: int = 12) -> list[dict[str, Any]]:
    discovered_ids: list[str] = []
    seen: set[str] = set()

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
            raw_title = (item.get("snippet") or {}).get("title") or ""
            if not vid or not YOUTUBE_ID_RE.match(vid) or vid in seen:
                continue
            if SKIP_TITLE_KEYWORDS.search(raw_title):
                continue
            if not re.search(r"\bfull\s*movie\b", raw_title, re.IGNORECASE):
                continue
            seen.add(vid)
            discovered_ids.append(vid)

    results: list[dict[str, Any]] = []
    # Fetch details in batches of 50 (YouTube API limit).
    for i in range(0, len(discovered_ids), 50):
        batch = discovered_ids[i : i + 50]
        details_url = (
            "https://www.googleapis.com/youtube/v3/videos"
            f"?part=snippet,contentDetails&id={urllib.parse.quote(','.join(batch))}"
            f"&key={urllib.parse.quote(yt_key)}"
        )
        details = fetch_json(details_url, timeout=8)
        for item in (details or {}).get("items") or []:
            vid = item.get("id")
            snippet = item.get("snippet") or {}
            content = item.get("contentDetails") or {}
            raw_title = str(snippet.get("title") or "")
            iso_dur = str(content.get("duration") or "")
            runtime = parse_iso_duration_minutes(iso_dur)
            # Strict > 1 hour filter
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
                    "genre": map_genre(raw_title) or "Drama",
                    "director": "",
                    "cast": [],
                    "channelName": str(snippet.get("channelTitle") or "YouTube"),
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
        help="Skip YouTube Data API search and only verify/enrich seed and existing entries.",
    )
    parser.add_argument(
        "--skip-verify",
        action="store_true",
        help="Skip YouTube oEmbed liveness check (faster offline dry run).",
    )
    args = parser.parse_args()

    yt_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    tmdb_key = os.environ.get("TMDB_API_KEY", "").strip()

    catalog: dict[str, dict[str, Any]] = {}

    # 1. Start with existing cache, then ensure seed movies are present.
    catalog.update(load_existing_cache())
    for seed in SEED_MOVIES:
        vid = seed["youtubeId"]
        if vid not in catalog:
            catalog[vid] = dict(seed)

    # 2. Discover new full movies > 1 hour via YouTube Data API if available.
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
                # Keep exact YouTube duration up to date
                catalog[vid]["runtimeMinutes"] = item["runtimeMinutes"]
        print(f"Discovered {len(discovered)} candidates; added {added} new movies.")
    elif not yt_key:
        print("YOUTUBE_API_KEY not set — skipping live YouTube search.")

    # 3. Verify embed availability & enrich metadata.
    final_movies: list[dict[str, Any]] = []
    pruned = 0
    for vid, entry in catalog.items():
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

        title_year = entry.get("year") if isinstance(entry.get("year"), int) else None
        needs_enrichment = not entry.get("synopsis") or not entry.get("director") or not entry.get("cast")
        if needs_enrichment:
            if tmdb_key:
                enrich_with_tmdb(entry, tmdb_key, title_year)
            if not entry.get("synopsis") or not entry.get("genre"):
                enrich_with_wikipedia(entry)

        runtime = entry.get("runtimeMinutes")
        if isinstance(runtime, int) and runtime <= 60:
            continue

        normalized = {
            "id": f"yt-{vid}",
            "youtubeId": vid,
            "title": str(entry.get("title") or "Untitled Film"),
            "year": int(entry["year"]) if isinstance(entry.get("year"), int) else dt.date.today().year,
            "runtimeMinutes": int(runtime) if isinstance(runtime, int) and runtime > 60 else 100,
            "genre": entry.get("genre") if entry.get("genre") in {"Romance", "Drama", "Comedy", "Action", "Horror"} else "Drama",
            "director": str(entry.get("director") or "Independent Release"),
            "cast": list(entry.get("cast") or [])[:5] or ["Featured Filipino Cast"],
            "channelName": str(entry.get("channelName") or "YouTube"),
            "channelUrl": str(entry.get("channelUrl") or f"https://www.youtube.com/watch?v={vid}"),
            "synopsis": str(entry.get("synopsis") or "Full-length Tagalog movie hosted on YouTube."),
            "restored": bool(entry.get("restored", False)),
        }
        final_movies.append(normalized)

    final_movies.sort(key=lambda m: (m["year"], m["title"]), reverse=True)

    CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "minRuntimeMinutes": 61,
        "count": len(final_movies),
        "movies": final_movies,
    }
    CACHE_FILE.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"Wrote {len(final_movies)} verified full movies (> 1 hour) to "
        f"{CACHE_FILE.relative_to(ROOT_DIR)} (pruned {pruned})."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
