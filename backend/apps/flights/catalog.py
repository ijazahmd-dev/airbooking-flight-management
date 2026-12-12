"""Curated global airport/airline catalogs and AirLabs-backed suggestion helpers."""

from __future__ import annotations

import hashlib
import logging
import re

from django.conf import settings
from django.core.cache import cache

from apps.flights.models import Flight
from apps.flights.providers.airlabs import AirLabsFlightStatusProvider
from apps.flights.providers.base import ProviderError

logger = logging.getLogger(__name__)

AIRPORT_SUGGEST_CACHE_PREFIX = "airbooking:suggest:airports"
AIRLINE_DIR_CACHE_KEY = "airbooking:suggest:airlines_dir"
AIRPORT_SUGGEST_TTL_SECONDS = 21600  # 6 hours
AIRLINE_DIR_TTL_SECONDS = 86400  # 24 hours

_PARENS_CODE_RE = re.compile(r"\(([A-Za-z0-9]{2,4})\)")
_LEADING_CODE_RE = re.compile(r"^([A-Za-z0-9]{2,4})\s*(?:[-–—:|•]|\s+\()")
_FALLBACK_AIRLINE_RE = re.compile(r"^[A-Za-z0-9]{2,3}\s+Airlines$", re.IGNORECASE)

WORLD_AIRPORTS: list[dict[str, str]] = [
    {"iata_code": "COK", "name": "Cochin International Airport", "city": "Kochi", "country_code": "IN"},
    {"iata_code": "DEL", "name": "Indira Gandhi International Airport", "city": "New Delhi", "country_code": "IN"},
    {"iata_code": "BOM", "name": "Chhatrapati Shivaji Maharaj International Airport", "city": "Mumbai", "country_code": "IN"},
    {"iata_code": "BLR", "name": "Kempegowda International Airport", "city": "Bengaluru", "country_code": "IN"},
    {"iata_code": "MAA", "name": "Chennai International Airport", "city": "Chennai", "country_code": "IN"},
    {"iata_code": "CCU", "name": "Netaji Subhas Chandra Bose International Airport", "city": "Kolkata", "country_code": "IN"},
    {"iata_code": "HYD", "name": "Rajiv Gandhi International Airport", "city": "Hyderabad", "country_code": "IN"},
    {"iata_code": "TRV", "name": "Thiruvananthapuram International Airport", "city": "Thiruvananthapuram", "country_code": "IN"},
    {"iata_code": "CCJ", "name": "Calicut International Airport", "city": "Kozhikode", "country_code": "IN"},
    {"iata_code": "CNN", "name": "Kannur International Airport", "city": "Kannur", "country_code": "IN"},
    {"iata_code": "GOI", "name": "Dabolim Airport", "city": "Goa", "country_code": "IN"},
    {"iata_code": "GOX", "name": "Manohar International Airport", "city": "Goa Mopa", "country_code": "IN"},
    {"iata_code": "AMD", "name": "Sardar Vallabhbhai Patel International Airport", "city": "Ahmedabad", "country_code": "IN"},
    {"iata_code": "PNQ", "name": "Pune Airport", "city": "Pune", "country_code": "IN"},
    {"iata_code": "JAI", "name": "Jaipur International Airport", "city": "Jaipur", "country_code": "IN"},
    {"iata_code": "LKO", "name": "Chaudhary Charan Singh International Airport", "city": "Lucknow", "country_code": "IN"},
    {"iata_code": "ATQ", "name": "Sri Guru Ram Dass Jee International Airport", "city": "Amritsar", "country_code": "IN"},
    {"iata_code": "DXB", "name": "Dubai International Airport", "city": "Dubai", "country_code": "AE"},
    {"iata_code": "AUH", "name": "Zayed International Airport", "city": "Abu Dhabi", "country_code": "AE"},
    {"iata_code": "SHJ", "name": "Sharjah International Airport", "city": "Sharjah", "country_code": "AE"},
    {"iata_code": "DOH", "name": "Hamad International Airport", "city": "Doha", "country_code": "QA"},
    {"iata_code": "RUH", "name": "King Khalid International Airport", "city": "Riyadh", "country_code": "SA"},
    {"iata_code": "JED", "name": "King Abdulaziz International Airport", "city": "Jeddah", "country_code": "SA"},
    {"iata_code": "MCT", "name": "Muscat International Airport", "city": "Muscat", "country_code": "OM"},
    {"iata_code": "KWI", "name": "Kuwait International Airport", "city": "Kuwait City", "country_code": "KW"},
    {"iata_code": "BAH", "name": "Bahrain International Airport", "city": "Manama", "country_code": "BH"},
    {"iata_code": "SIN", "name": "Singapore Changi Airport", "city": "Singapore", "country_code": "SG"},
    {"iata_code": "KUL", "name": "Kuala Lumpur International Airport", "city": "Kuala Lumpur", "country_code": "MY"},
    {"iata_code": "BKK", "name": "Suvarnabhumi Airport", "city": "Bangkok", "country_code": "TH"},
    {"iata_code": "HKG", "name": "Hong Kong International Airport", "city": "Hong Kong", "country_code": "HK"},
    {"iata_code": "ICN", "name": "Incheon International Airport", "city": "Seoul", "country_code": "KR"},
    {"iata_code": "HND", "name": "Tokyo Haneda Airport", "city": "Tokyo", "country_code": "JP"},
    {"iata_code": "NRT", "name": "Narita International Airport", "city": "Tokyo", "country_code": "JP"},
    {"iata_code": "KTM", "name": "Tribhuvan International Airport", "city": "Kathmandu", "country_code": "NP"},
    {"iata_code": "CMB", "name": "Bandaranaike International Airport", "city": "Colombo", "country_code": "LK"},
    {"iata_code": "MLE", "name": "Velana International Airport", "city": "Male", "country_code": "MV"},
    {"iata_code": "LHR", "name": "London Heathrow Airport", "city": "London", "country_code": "GB"},
    {"iata_code": "LGW", "name": "London Gatwick Airport", "city": "London", "country_code": "GB"},
    {"iata_code": "MAN", "name": "Manchester Airport", "city": "Manchester", "country_code": "GB"},
    {"iata_code": "CDG", "name": "Paris Charles de Gaulle Airport", "city": "Paris", "country_code": "FR"},
    {"iata_code": "FRA", "name": "Frankfurt Airport", "city": "Frankfurt", "country_code": "DE"},
    {"iata_code": "MUC", "name": "Munich Airport", "city": "Munich", "country_code": "DE"},
    {"iata_code": "AMS", "name": "Amsterdam Airport Schiphol", "city": "Amsterdam", "country_code": "NL"},
    {"iata_code": "ZRH", "name": "Zurich Airport", "city": "Zurich", "country_code": "CH"},
    {"iata_code": "IST", "name": "Istanbul Airport", "city": "Istanbul", "country_code": "TR"},
    {"iata_code": "FCO", "name": "Leonardo da Vinci–Fiumicino Airport", "city": "Rome", "country_code": "IT"},
    {"iata_code": "MAD", "name": "Adolfo Suarez Madrid–Barajas Airport", "city": "Madrid", "country_code": "ES"},
    {"iata_code": "BCN", "name": "Josep Tarradellas Barcelona–El Prat Airport", "city": "Barcelona", "country_code": "ES"},
    {"iata_code": "VIE", "name": "Vienna International Airport", "city": "Vienna", "country_code": "AT"},
    {"iata_code": "CPH", "name": "Copenhagen Airport", "city": "Copenhagen", "country_code": "DK"},
    {"iata_code": "JFK", "name": "John F. Kennedy International Airport", "city": "New York", "country_code": "US"},
    {"iata_code": "EWR", "name": "Newark Liberty International Airport", "city": "New York", "country_code": "US"},
    {"iata_code": "LAX", "name": "Los Angeles International Airport", "city": "Los Angeles", "country_code": "US"},
    {"iata_code": "SFO", "name": "San Francisco International Airport", "city": "San Francisco", "country_code": "US"},
    {"iata_code": "ORD", "name": "O'Hare International Airport", "city": "Chicago", "country_code": "US"},
    {"iata_code": "IAD", "name": "Washington Dulles International Airport", "city": "Washington, D.C.", "country_code": "US"},
    {"iata_code": "BOS", "name": "Boston Logan International Airport", "city": "Boston", "country_code": "US"},
    {"iata_code": "SEA", "name": "Seattle–Tacoma International Airport", "city": "Seattle", "country_code": "US"},
    {"iata_code": "DFW", "name": "Dallas/Fort Worth International Airport", "city": "Dallas", "country_code": "US"},
    {"iata_code": "MIA", "name": "Miami International Airport", "city": "Miami", "country_code": "US"},
    {"iata_code": "YYZ", "name": "Toronto Pearson International Airport", "city": "Toronto", "country_code": "CA"},
    {"iata_code": "YVR", "name": "Vancouver International Airport", "city": "Vancouver", "country_code": "CA"},
    {"iata_code": "SYD", "name": "Sydney Kingsford Smith Airport", "city": "Sydney", "country_code": "AU"},
    {"iata_code": "MEL", "name": "Melbourne Airport", "city": "Melbourne", "country_code": "AU"},
    {"iata_code": "AKL", "name": "Auckland Airport", "city": "Auckland", "country_code": "NZ"},
    {"iata_code": "JNB", "name": "O. R. Tambo International Airport", "city": "Johannesburg", "country_code": "ZA"},
    {"iata_code": "CAI", "name": "Cairo International Airport", "city": "Cairo", "country_code": "EG"},
    {"iata_code": "GRU", "name": "Sao Paulo/Guarulhos International Airport", "city": "Sao Paulo", "country_code": "BR"},
]

AIRPORT_ALIASES_BY_IATA: dict[str, tuple[str, ...]] = {
    "COK": ("kochi", "cochin", "ernakulam"),
    "DEL": ("delhi", "new delhi", "ncr"),
    "BOM": ("mumbai", "bombay"),
    "BLR": ("bengaluru", "bangalore"),
    "MAA": ("chennai", "madras"),
    "CCU": ("kolkata", "calcutta"),
    "TRV": ("trivandrum", "thiruvananthapuram"),
    "CCJ": ("kozhikode", "calicut"),
    "GOI": ("goa", "dabolim"),
    "GOX": ("goa", "mopa"),
    "JFK": ("new york", "new york city", "nyc"),
    "EWR": ("new york", "newark", "nyc"),
    "LHR": ("london", "heathrow"),
    "LGW": ("london", "gatwick"),
    "IAD": ("washington", "washington dc", "dulles"),
    "ORD": ("chicago", "ohare"),
    "GRU": ("sao paulo", "são paulo"),
}

POPULAR_AIRLINES: list[dict[str, str]] = [
    {"iata_code": "AI", "name": "Air India"},
    {"iata_code": "IX", "name": "Air India Express"},
    {"iata_code": "6E", "name": "IndiGo"},
    {"iata_code": "UK", "name": "Vistara"},
    {"iata_code": "SG", "name": "SpiceJet"},
    {"iata_code": "QP", "name": "Akasa Air"},
    {"iata_code": "EK", "name": "Emirates"},
    {"iata_code": "EY", "name": "Etihad Airways"},
    {"iata_code": "QR", "name": "Qatar Airways"},
    {"iata_code": "FZ", "name": "flydubai"},
    {"iata_code": "G9", "name": "Air Arabia"},
    {"iata_code": "SV", "name": "Saudia"},
    {"iata_code": "WY", "name": "Oman Air"},
    {"iata_code": "KU", "name": "Kuwait Airways"},
    {"iata_code": "GF", "name": "Gulf Air"},
    {"iata_code": "BA", "name": "British Airways"},
    {"iata_code": "VS", "name": "Virgin Atlantic"},
    {"iata_code": "LH", "name": "Lufthansa"},
    {"iata_code": "AF", "name": "Air France"},
    {"iata_code": "KL", "name": "KLM Royal Dutch Airlines"},
    {"iata_code": "LX", "name": "SWISS International Air Lines"},
    {"iata_code": "TK", "name": "Turkish Airlines"},
    {"iata_code": "TP", "name": "TAP Air Portugal"},
    {"iata_code": "A3", "name": "Aegean Airlines"},
    {"iata_code": "AZ", "name": "ITA Airways"},
    {"iata_code": "IB", "name": "Iberia"},
    {"iata_code": "OS", "name": "Austrian Airlines"},
    {"iata_code": "SK", "name": "SAS Scandinavian Airlines"},
    {"iata_code": "AY", "name": "Finnair"},
    {"iata_code": "SQ", "name": "Singapore Airlines"},
    {"iata_code": "MH", "name": "Malaysia Airlines"},
    {"iata_code": "TG", "name": "Thai Airways"},
    {"iata_code": "VN", "name": "Vietnam Airlines"},
    {"iata_code": "CX", "name": "Cathay Pacific"},
    {"iata_code": "JL", "name": "Japan Airlines"},
    {"iata_code": "NH", "name": "ANA All Nippon Airways"},
    {"iata_code": "KE", "name": "Korean Air"},
    {"iata_code": "QF", "name": "Qantas"},
    {"iata_code": "NZ", "name": "Air New Zealand"},
    {"iata_code": "UA", "name": "United Airlines"},
    {"iata_code": "DL", "name": "Delta Air Lines"},
    {"iata_code": "AA", "name": "American Airlines"},
    {"iata_code": "AC", "name": "Air Canada"},
    {"iata_code": "ET", "name": "Ethiopian Airlines"},
    {"iata_code": "MK", "name": "Air Mauritius"},
    {"iata_code": "MS", "name": "EgyptAir"},
    {"iata_code": "UL", "name": "SriLankan Airlines"},
    {"iata_code": "AK", "name": "AirAsia"},
]

AIRPORT_NAMES_MAP: dict[str, str] = {
    item["iata_code"]: f"{item['name']} ({item['city']})" for item in WORLD_AIRPORTS
}

AIRLINE_NAMES_MAP: dict[str, str] = {
    item["iata_code"]: item["name"] for item in POPULAR_AIRLINES
}

POPULAR_AIRPORT_CODES: set[str] = {item["iata_code"] for item in WORLD_AIRPORTS}
POPULAR_AIRLINE_CODES: set[str] = {item["iata_code"] for item in POPULAR_AIRLINES}


def _safe_cache_get(key: str):
    try:
        return cache.get(key)
    except Exception:
        return None


def _safe_cache_set(key: str, value, timeout: int) -> None:
    try:
        cache.set(key, value, timeout=timeout)
    except Exception:
        return


def _airlabs_enabled() -> bool:
    return bool(
        getattr(settings, "AIRLABS_ENABLED", True)
        and getattr(settings, "AIRLABS_API_KEY", "").strip()
    )


def resolve_canonical_airline_name(airline_iata: str, raw_name: str | None) -> str:
    """Prefer catalog airline names over synthetic placeholder strings like 'ET Airlines'."""
    code = (airline_iata or "").strip().upper()
    cleaned = (raw_name or "").strip()
    if cleaned and not _FALLBACK_AIRLINE_RE.match(cleaned):
        return cleaned
    if code in AIRLINE_NAMES_MAP:
        return AIRLINE_NAMES_MAP[code]
    return cleaned or (f"{code} Airlines" if code else "")


def extract_iata_token(raw_value: str) -> str:
    """Extract an explicit IATA token from formatted UI strings like 'Kochi (COK)' or 'COK — Kochi'."""
    cleaned = (raw_value or "").strip()
    if not cleaned:
        return ""
    if re.fullmatch(r"[A-Za-z]{3}", cleaned):
        return cleaned.upper()
    paren = _PARENS_CODE_RE.search(cleaned)
    if paren:
        return paren.group(1).upper()
    lead = _LEADING_CODE_RE.match(cleaned)
    if lead:
        return lead.group(1).upper()
    return ""


def find_matching_airport_iatas(raw_value: str) -> list[str]:
    """Return ordered IATA codes from WORLD_AIRPORTS/aliases matching a user search term."""
    cleaned = (raw_value or "").strip()
    if not cleaned:
        return []
    q_lower = cleaned.lower()

    extracted = extract_iata_token(cleaned)
    matches: list[str] = []
    if len(extracted) == 3 and extracted.isalpha():
        matches.append(extracted)

    exact_matches: list[str] = []
    prefix_matches: list[str] = []
    substring_matches: list[str] = []

    for item in WORLD_AIRPORTS:
        code = item["iata_code"]
        city = item["city"].lower()
        name = item["name"].lower()
        aliases = AIRPORT_ALIASES_BY_IATA.get(code, ())
        search_terms = (code.lower(), city, name, *aliases)

        if any(q_lower == term for term in search_terms):
            exact_matches.append(code)
        elif any(term.startswith(q_lower) for term in search_terms if q_lower):
            prefix_matches.append(code)
        elif len(q_lower) >= 3 and any(q_lower in term or term in q_lower for term in (city, name, *aliases)):
            substring_matches.append(code)

    for bucket in (exact_matches, prefix_matches, substring_matches):
        for code in bucket:
            if code not in matches:
                matches.append(code)
    return matches


def resolve_primary_airport_iata(raw_value: str) -> str:
    """Resolve the single primary IATA hub for AirLabs route syncing."""
    matches = find_matching_airport_iatas(raw_value)
    return matches[0] if matches else ""


def find_matching_airline_iatas(raw_value: str) -> list[str]:
    """Return airline IATA codes matching a carrier name or formatted label."""
    cleaned = (raw_value or "").strip()
    if not cleaned:
        return []
    q_lower = cleaned.lower()

    matches: list[str] = []
    extracted = extract_iata_token(cleaned)
    if extracted and extracted in AIRLINE_NAMES_MAP:
        matches.append(extracted)

    if re.fullmatch(r"[A-Za-z0-9]{2}", cleaned):
        code = cleaned.upper()
        if code not in matches:
            matches.append(code)

    for item in POPULAR_AIRLINES:
        code = item["iata_code"]
        name_lower = item["name"].lower()
        if q_lower == name_lower or (
            len(q_lower) >= 3 and (q_lower in name_lower or name_lower in q_lower)
        ):
            if code not in matches:
                matches.append(code)
    return matches


def _local_airport_codes() -> set[str]:
    codes: set[str] = set()
    for o_code, d_code in Flight.objects.values_list("origin_iata", "destination_iata").distinct():
        if o_code:
            codes.add(o_code.strip().upper())
        if d_code:
            codes.add(d_code.strip().upper())
    return codes


def _local_airline_codes() -> set[str]:
    codes: set[str] = set()
    for code in Flight.objects.values_list("airline_iata", flat=True).distinct():
        if code:
            codes.add(code.strip().upper())
    return codes


def _rank_airport_match(
    item: dict[str, str],
    q_lower: str,
    *,
    local_codes: set[str],
) -> tuple[int, int, int, str] | None:
    code_upper = item["iata_code"].upper()
    code = code_upper.lower()
    city = item.get("city", "").lower()
    name = item.get("name", "").lower()
    aliases = AIRPORT_ALIASES_BY_IATA.get(code_upper, ())
    is_local = 0 if code_upper in local_codes else 1
    is_curated = 0 if code_upper in POPULAR_AIRPORT_CODES else 1

    if not q_lower:
        return (5, is_local, is_curated, item["iata_code"])
    if code == q_lower:
        return (0, is_local, is_curated, item["iata_code"])
    if city == q_lower or any(alias == q_lower for alias in aliases):
        return (1, is_local, is_curated, item["iata_code"])
    if code.startswith(q_lower):
        # Prioritize local-inventory/curated airports whose city/alias also starts with q (e.g. 'k' -> COK Kochi).
        city_starts = 0 if (city.startswith(q_lower) or any(a.startswith(q_lower) for a in aliases)) else 1
        return (2, is_local, is_curated + city_starts, item["iata_code"])
    if city.startswith(q_lower) or any(alias.startswith(q_lower) for alias in aliases):
        return (2, is_local, is_curated, city or item["iata_code"])
    if name.startswith(q_lower):
        return (3, is_local, is_curated, name)
    if any(word.startswith(q_lower) for word in name.split() + city.split()):
        return (4, is_local, is_curated, name or city)
    if q_lower in city or q_lower in name or any(q_lower in alias for alias in aliases):
        return (5, is_local, is_curated, city or name)
    return None


def search_airport_suggestions(
    query: str,
    *,
    limit: int = 8,
    provider: AirLabsFlightStatusProvider | None = None,
) -> list[dict[str, str]]:
    """Return airport suggestions combining curated global airports, DB routes, and AirLabs /suggest."""
    q_clean = (query or "").strip()
    q_lower = q_clean.lower()
    local_codes = _local_airport_codes()

    candidates_by_iata: dict[str, dict[str, str]] = {
        item["iata_code"]: dict(item) for item in WORLD_AIRPORTS
    }

    # Include any airports already in local flights table without overwriting richer curated metadata.
    for o_iata, o_name, d_iata, d_name in (
        Flight.objects.values_list(
            "origin_iata", "origin", "destination_iata", "destination"
        )
        .distinct()[:100]
    ):
        for code, full_name in ((o_iata, o_name), (d_iata, d_name)):
            upper = (code or "").strip().upper()
            if upper and upper not in candidates_by_iata:
                candidates_by_iata[upper] = {
                    "iata_code": upper,
                    "name": full_name,
                    "city": "",
                    "country_code": "",
                }

    # Enrich with AirLabs worldwide /suggest when query has >= 2 chars
    if len(q_clean) >= 2 and _airlabs_enabled():
        query_hash = hashlib.sha256(q_lower.encode("utf-8")).hexdigest()[:24]
        cache_key = f"{AIRPORT_SUGGEST_CACHE_PREFIX}:{query_hash}"
        remote_items = _safe_cache_get(cache_key)
        if remote_items is None:
            try:
                active_provider = provider or AirLabsFlightStatusProvider()
                remote_items = active_provider.fetch_airport_suggestions(q_clean)
                _safe_cache_set(cache_key, remote_items, AIRPORT_SUGGEST_TTL_SECONDS)
            except ProviderError:
                remote_items = []
        for item in remote_items or []:
            code = item.get("iata_code", "").upper()
            if code and code not in candidates_by_iata:
                candidates_by_iata[code] = {
                    "iata_code": code,
                    "name": item.get("name", f"{code} Airport"),
                    "city": item.get("city", ""),
                    "country_code": item.get("country_code", ""),
                }

    ranked: list[tuple[tuple[int, int, int, str], dict[str, str]]] = []
    for item in candidates_by_iata.values():
        score = _rank_airport_match(item, q_lower, local_codes=local_codes)
        if score is not None:
            ranked.append((score, item))

    ranked.sort(key=lambda pair: pair[0])
    return [pair[1] for pair in ranked[:limit]]


def _rank_airline_match(
    item: dict[str, str],
    q_lower: str,
    *,
    local_codes: set[str],
) -> tuple[int, int, int, str] | None:
    code_upper = item["iata_code"].upper()
    code = code_upper.lower()
    name = item["name"].lower()
    is_local = 0 if code_upper in local_codes else 1
    is_popular = 0 if code_upper in POPULAR_AIRLINE_CODES else 1

    if not q_lower:
        return (4, is_local, is_popular, item["name"])
    if code == q_lower:
        return (0, is_local, is_popular, item["name"])
    if name == q_lower:
        return (0, is_local, is_popular, item["name"])
    if name.startswith(q_lower):
        return (1, is_local, is_popular, item["name"])
    if any(word.startswith(q_lower) for word in name.split()):
        return (2, is_local, is_popular, item["name"])
    if code.startswith(q_lower) or q_lower in name:
        return (3, is_local, is_popular, item["name"])
    return None


def search_airline_suggestions(
    query: str,
    *,
    limit: int = 8,
    provider: AirLabsFlightStatusProvider | None = None,
) -> list[dict[str, str]]:
    """Return airline suggestions prioritizing local inventory & curated carriers, enriched by AirLabs /airlines."""
    q_clean = (query or "").strip()
    q_lower = q_clean.lower()
    local_codes = _local_airline_codes()

    candidates_by_key: dict[str, dict[str, str]] = {}
    seen_name_lower: set[str] = set()

    def _register_airline(raw_code: str, raw_name: str, *, allow_duplicate_name: bool = False) -> None:
        clean_code = (raw_code or "").strip().upper()
        canonical_name = resolve_canonical_airline_name(clean_code, raw_name)
        if not canonical_name:
            return
        name_key = canonical_name.lower()
        key = f"{clean_code}:{name_key}"
        if key in candidates_by_key:
            return
        if not allow_duplicate_name and name_key in seen_name_lower:
            return
        seen_name_lower.add(name_key)
        candidates_by_key[key] = {
            "iata_code": clean_code,
            "name": canonical_name,
        }

    # 1. Curated popular airlines first so primary IATA codes (e.g., IX for Air India Express) win dedup.
    for item in POPULAR_AIRLINES:
        _register_airline(item["iata_code"], item["name"])

    # 2. Local DB airlines (synthetic 'XX Airlines' automatically resolved when curated name exists).
    for code, name in Flight.objects.values_list("airline_iata", "airline").distinct()[:100]:
        _register_airline(code or "", name or "")

    # 3. AirLabs directory enrichment for queries >= 2 chars.
    if len(q_clean) >= 2 and _airlabs_enabled():
        remote_dir = _safe_cache_get(AIRLINE_DIR_CACHE_KEY)
        if remote_dir is None:
            try:
                active_provider = provider or AirLabsFlightStatusProvider()
                remote_dir = active_provider.fetch_airlines_directory()
                _safe_cache_set(AIRLINE_DIR_CACHE_KEY, remote_dir, AIRLINE_DIR_TTL_SECONDS)
            except ProviderError:
                remote_dir = []
        for item in remote_dir or []:
            _register_airline(item.get("iata_code", ""), item.get("name", ""))

    ranked: list[tuple[tuple[int, int, int, str], dict[str, str]]] = []
    for item in candidates_by_key.values():
        score = _rank_airline_match(item, q_lower, local_codes=local_codes)
        if score is not None:
            ranked.append((score, item))

    ranked.sort(key=lambda pair: pair[0])
    return [pair[1] for pair in ranked[:limit]]
