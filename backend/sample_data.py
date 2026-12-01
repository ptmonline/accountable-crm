"""The fixed sample data. Every date is an offset from today, so the charts, late deals and
follow-ups look right whenever it's loaded. Nothing here is random: it's the same on every run.

All the companies, people, websites, emails and phone numbers are made up.
"""

import calendar
from datetime import date, datetime, time, timedelta
from itertools import pairwise
from typing import Any

from backend.rules import STAGES, USUAL_PROBABILITY

# --- Organizations: key, name, industry, website, notes ---------------------------------------

ORGANIZATIONS = [
    (
        "northwind",
        "Northwind Traders",
        "Retail",
        "northwindtraders.example",
        "Regional chain of 40 stores. Buys in phases and likes a pilot first.",
    ),
    (
        "brightline",
        "Brightline Logistics",
        "Logistics",
        "brightline-logistics.example",
        "Third-party logistics across the Midwest. Fast decisions, tight budgets.",
    ),
    (
        "halcyon",
        "Halcyon Health",
        "Healthcare",
        "halcyonhealth.example",
        "Hospital group with six sites. Procurement goes through a committee.",
    ),
    (
        "ironbridge",
        "Ironbridge Manufacturing",
        "Manufacturing",
        "ironbridge-mfg.example",
        "Makes industrial pumps. Plant managers drive most purchases.",
    ),
    (
        "lumen",
        "Lumen Software",
        "Software",
        "lumensoftware.example",
        "SaaS company, 200 staff. Moves quickly once engineering signs off.",
    ),
    (
        "meridian",
        "Meridian Capital",
        "Finance",
        "meridiancapital.example",
        "Wealth management firm. Security review needed for every vendor.",
    ),
    (
        "copperfield",
        "Copperfield Foods",
        "Food and beverage",
        "copperfieldfoods.example",
        "Grocery wholesaler with its own store brand.",
    ),
    (
        "atlas",
        "Atlas Freight",
        "Logistics",
        "atlasfreight.example",
        "Long-haul trucking, 900 vehicles.",
    ),
    (
        "verdant",
        "Verdant Clinics",
        "Healthcare",
        "verdantclinics.example",
        "Network of 14 outpatient clinics.",
    ),
    (
        "quarry",
        "Quarry & Stone Builders",
        "Construction",
        "quarrystone.example",
        "Commercial builder. Seasonal budgets, busiest in spring.",
    ),
    (
        "pinecrest",
        "Pinecrest Analytics",
        "Software",
        "pinecrest-analytics.example",
        "Data consultancy. Resells tools to its own clients.",
    ),
    (
        "harbor",
        "Harbor Mutual",
        "Finance",
        "harbormutual.example",
        "Regional insurer. Long sales cycles, big contracts.",
    ),
]

# --- Contacts: key, name, job title, organization key, status ----------------------------------

CONTACTS = [
    ("grace", "Grace Holloway", "Head of Operations", "northwind", "customer"),
    ("marcus", "Marcus Chen", "IT Director", "northwind", "customer"),
    ("priya", "Priya Raman", "Store Systems Lead", "northwind", "qualified"),
    ("dan", "Daniel Okafor", "VP Operations", "brightline", "customer"),
    ("sofia", "Sofia Marquez", "Fleet Manager", "brightline", "qualified"),
    ("tom", "Tom Becker", "Finance Director", "brightline", "lead"),
    (
        "helen",
        "Dr Helen Park",
        "Chief Medical Information Officer",
        "halcyon",
        "customer",
    ),
    ("raj", "Raj Patel", "Procurement Manager", "halcyon", "qualified"),
    ("anna", "Anna Kowalski", "IT Project Manager", "halcyon", "lead"),
    ("frank", "Frank Doyle", "Plant Manager", "ironbridge", "customer"),
    ("lisa", "Lisa Nguyen", "Maintenance Lead", "ironbridge", "qualified"),
    ("owen", "Owen Price", "Operations Analyst", "ironbridge", "lead"),
    ("maya", "Maya Goldberg", "VP Engineering", "lumen", "customer"),
    ("chris", "Chris Adeyemi", "Head of Support", "lumen", "qualified"),
    ("julia", "Julia Rossi", "Security Engineer", "lumen", "lead"),
    ("victor", "Victor Hale", "Chief Operating Officer", "meridian", "customer"),
    ("nina", "Nina Petrova", "Compliance Officer", "meridian", "qualified"),
    ("sam", "Sam Whitaker", "Client Services Director", "meridian", "lead"),
    ("ellen", "Ellen Brooks", "Supply Chain Director", "copperfield", "customer"),
    ("jorge", "Jorge Santos", "Store Operations Manager", "copperfield", "qualified"),
    ("kate", "Kate Morrison", "Category Buyer", "copperfield", "lead"),
    ("ben", "Ben Carter", "Fleet Director", "atlas", "customer"),
    ("amira", "Amira Haddad", "Driver Experience Lead", "atlas", "qualified"),
    ("leo", "Leo Fischer", "IT Manager", "atlas", "lead"),
    ("rachel", "Rachel Kim", "Practice Manager", "verdant", "customer"),
    ("omar", "Omar Siddiqui", "Head of Patient Services", "verdant", "lead"),
    ("paula", "Paula Ferreira", "Finance Manager", "verdant", "lead"),
    ("gary", "Gary Walsh", "Project Director", "quarry", "lead"),
    ("ines", "Ines Duarte", "Estimating Manager", "quarry", "lead"),
    ("will", "Will Thompson", "Site Operations Manager", "quarry", "qualified"),
    ("hannah", "Hannah Lee", "Managing Partner", "pinecrest", "customer"),
    ("kofi", "Kofi Mensah", "Lead Data Engineer", "pinecrest", "qualified"),
    ("zoe", "Zoe Turner", "Account Director", "pinecrest", "lead"),
    ("arthur", "Arthur Bell", "Head of Claims", "harbor", "customer"),
    ("diana", "Diana Novak", "Broker Relations Manager", "harbor", "qualified"),
    ("ravi", "Ravi Shah", "Enterprise Architect", "harbor", "lead"),
    ("ella", "Ella Johansson", "Independent consultant", None, "lead"),
    ("mike", "Mike Brennan", "Retail advisor", None, "qualified"),
    ("lucy", "Lucy Wright", "Operations consultant", None, "lead"),
    ("noah", "Noah Bauer", "Freelance IT buyer", None, "lead"),
]

# --- Deals ---------------------------------------------------------------------------------------
# key, name, organization key, main contact key, stage, value, when, last stage before closing
# `when` is ("month", months ago, day of month) for Won and Lost, or ("days", offset from today)
# for open deals, where a negative offset makes the deal late.

DEALS = [
    (
        "pos2",
        "POS refresh, phase 2",
        "northwind",
        "grace",
        "Won",
        120_000,
        ("month", 0, 6),
        "Negotiation",
    ),
    (
        "claims",
        "Claims workflow",
        "harbor",
        "arthur",
        "Won",
        95_000,
        ("month", 1, 18),
        "Negotiation",
    ),
    (
        "warehouse",
        "Data warehouse set-up",
        "pinecrest",
        "hannah",
        "Won",
        64_500,
        ("month", 2, 9),
        "Negotiation",
    ),
    (
        "fleet",
        "Fleet tracking",
        "atlas",
        "ben",
        "Won",
        72_000,
        ("month", 3, 22),
        "Negotiation",
    ),
    (
        "scheduling",
        "Clinic scheduling",
        "verdant",
        "rachel",
        "Won",
        38_000,
        ("month", 4, 14),
        "Proposal",
    ),
    (
        "inventory",
        "Store inventory rollout",
        "copperfield",
        "ellen",
        "Won",
        56_000,
        ("month", 5, 3),
        "Negotiation",
    ),
    (
        "compliance",
        "Compliance reporting",
        "meridian",
        "victor",
        "Won",
        27_500,
        ("month", 6, 25),
        "Proposal",
    ),
    (
        "analytics",
        "Analytics add-on",
        "lumen",
        "maya",
        "Won",
        41_000,
        ("month", 7, 11),
        "Negotiation",
    ),
    (
        "routes",
        "Route planning licences",
        "brightline",
        "dan",
        "Won",
        32_000,
        ("month", 8, 19),
        "Proposal",
    ),
    (
        "portal",
        "Patient portal audit",
        "halcyon",
        "helen",
        "Won",
        15_000,
        ("month", 9, 7),
        "Qualified",
    ),
    (
        "pos1",
        "POS refresh, phase 1",
        "northwind",
        "marcus",
        "Won",
        24_500,
        ("month", 10, 28),
        "Negotiation",
    ),
    (
        "sensors",
        "Line sensors pilot",
        "ironbridge",
        "frank",
        "Won",
        18_000,
        ("month", 11, 15),
        "Proposal",
    ),
    (
        "support",
        "Support desk migration",
        "lumen",
        "chris",
        "Lost",
        9_000,
        ("month", 0, 12),
        "Qualified",
    ),
    (
        "risk",
        "Risk dashboard",
        "meridian",
        "nina",
        "Lost",
        88_000,
        ("month", 2, 24),
        "Proposal",
    ),
    (
        "scanners",
        "Warehouse scanners",
        "brightline",
        "tom",
        "Won",
        12_500,
        ("month", 1, 4),
        "Proposal",
    ),
    (
        "telehealth",
        "Telehealth pilot",
        "halcyon",
        "raj",
        "Lost",
        45_000,
        ("month", 7, 2),
        "Negotiation",
    ),
    (
        "tablets",
        "Site safety tablets",
        "quarry",
        "will",
        "Won",
        22_000,
        ("month", 3, 8),
        "Negotiation",
    ),
    (
        "costing",
        "Project costing tool",
        "quarry",
        "gary",
        "New",
        14_000,
        ("days", 62),
        None,
    ),
    (
        "reminders",
        "Patient reminders",
        "verdant",
        "omar",
        "New",
        7_500,
        ("days", -21),
        None,
    ),
    ("broker", "Broker portal", "harbor", "diana", "New", 150_000, ("days", 88), None),
    (
        "edi",
        "Supplier EDI link",
        "copperfield",
        "kate",
        "Qualified",
        26_000,
        ("days", 45),
        None,
    ),
    (
        "predictive",
        "Predictive maintenance",
        "ironbridge",
        "lisa",
        "Qualified",
        85_000,
        ("days", 70),
        None,
    ),
    (
        "licences",
        "Dashboard licences",
        "pinecrest",
        "kofi",
        "Qualified",
        5_000,
        ("days", -9),
        None,
    ),
    (
        "driverapp",
        "Driver app",
        "atlas",
        "amira",
        "Proposal",
        48_500,
        ("days", 21),
        None,
    ),
    (
        "onboarding",
        "Client onboarding",
        "meridian",
        "sam",
        "Proposal",
        62_000,
        ("days", 35),
        None,
    ),
    (
        "sso",
        "Single sign-on rollout",
        "lumen",
        "julia",
        "Proposal",
        18_000,
        ("days", -3),
        None,
    ),
    (
        "loyalty",
        "Loyalty programme",
        "northwind",
        "priya",
        "Proposal",
        110_000,
        ("days", 55),
        None,
    ),
    (
        "records",
        "Records migration",
        "halcyon",
        "anna",
        "Negotiation",
        250_000,
        ("days", 14),
        None,
    ),
    (
        "crossdock",
        "Cross-dock expansion",
        "brightline",
        "sofia",
        "Negotiation",
        135_000,
        ("days", -15),
        None,
    ),
    (
        "checkout",
        "Self-checkout trial",
        "copperfield",
        "jorge",
        "Negotiation",
        39_000,
        ("days", 7),
        None,
    ),
]

# Days between stage moves, newest first: the last move, then the ones before it.
MOVE_GAPS = [0, 9, 21, 34, 48]

# --- Activities ----------------------------------------------------------------------------------

DEAL_ACTIVITY_TEXT = {
    "call": [
        "Call with {first} about {deal}. Walked through pricing and the rollout plan.",
        "Quick call with {first} to check where {deal} stands with their finance team.",
        "{first} called with questions about support hours for {deal}.",
        "Call with {first}: they want references from a similar customer before {deal} moves on.",
    ],
    "email": [
        "Sent {first} the proposal for {deal}.",
        "Emailed {first} the updated quote for {deal}, with the volume discount.",
        "{first} emailed asking for the security questionnaire for {deal}.",
        "Sent {first} a summary of next steps for {deal}.",
    ],
    "note": [
        "{deal}: budget confirmed for next quarter.",
        "{deal}: decision now sits with the steering group. {first} is our champion.",
        "{deal}: competitor is cheaper but can't match the integration.",
        "{deal}: legal review started on their side.",
    ],
}

CONTACT_ACTIVITY_TEXT = [
    (
        "call",
        "Intro call with {first}. Interested in how other {industry} teams use us.",
    ),
    ("email", "Emailed {first} two case studies."),
    ("note", "Met {first} at the regional trade fair."),
    ("call", "Check-in call with {first}. Happy so far, may expand next year."),
    ("email", "{first} asked for a demo for their wider team."),
    (
        "note",
        "{first} is moving to a new role in the spring. Ask for an introduction to their successor.",
    ),
    ("call", "Call with {first} about renewal timing."),
    ("email", "Sent {first} the invitation to the customer webinar."),
    ("note", "{first} prefers email to calls. Best reached in the mornings."),
    ("call", "Short call with {first} to book a site visit."),
]

TYPES = ["call", "email", "note"]

# Follow-ups on open deals' latest activity, as days from today (negative is overdue).
OPEN_DEAL_FOLLOW_UPS = [-2, -6, -1, -11, 0, 3, 1, 5, 8, 12, 20, 2, 30]
# Follow-ups on contact-only activities: (days from today, done)
CONTACT_FOLLOW_UPS = {
    0: (-4, False),
    3: (9, False),
    4: (-8, True),
    6: (25, False),
    9: (-15, True),
    13: (4, False),
    16: (-3, True),
}


def _month_date(today: date, months_ago: int, day: int) -> date:
    year, month = today.year, today.month - months_ago
    while month < 1:
        year, month = year - 1, month + 12
    day = min(day, calendar.monthrange(year, month)[1])
    if months_ago == 0:
        day = min(day, today.day)
    return date(year, month, day)


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _first(name: str) -> str:
    parts = name.split()
    return parts[1] if parts[0] in ("Dr",) else parts[0]


def _path(final_stage: str, before_close: str | None) -> list[str]:
    """The stages a deal passed through, from New to where it is now.

    Only closed deals have a last stage before closing; open deals pass `None`.
    """
    if before_close is not None:
        return STAGES[: STAGES.index(before_close) + 1] + [final_stage]
    return STAGES[: STAGES.index(final_stage) + 1]


def _close_date_and_last_move(
    today: date, when: tuple[str, int] | tuple[str, int, int], deal_index: int
) -> tuple[date, date]:
    """A closed deal last moved on its close date; an open one moved a few days ago."""
    match when:
        case ("month", months_ago, day_of_month):
            close_date = _month_date(today, months_ago, day_of_month)
            return close_date, close_date
        case (_, offset):
            last_move = today - timedelta(days=2 + (deal_index * 5) % 17)
            return today + timedelta(days=offset), last_move
    raise ValueError(f"Unknown deal timing: {when}")


def _move_days(last_move: date, path: list[str]) -> list[date]:
    """The day of each stage change along the path, oldest first."""
    gaps = MOVE_GAPS[: len(path) - 1]
    return [last_move - timedelta(days=gap) for gap in reversed(gaps)]


def build(today: date) -> dict[str, list[dict[str, Any]]]:
    """Every row of the sample data, with ids, ready to insert."""
    org_ids = {key: i for i, (key, *_rest) in enumerate(ORGANIZATIONS, start=1)}
    contact_ids = {key: i for i, (key, *_rest) in enumerate(CONTACTS, start=1)}
    deal_ids = {row[0]: i for i, row in enumerate(DEALS, start=1)}

    organizations = []
    for i, (key, name, industry, website, notes) in enumerate(ORGANIZATIONS):
        stamp = _at(today - timedelta(days=400 - i * 7), 10)
        organizations.append(
            {
                "id": org_ids[key],
                "name": name,
                "industry": industry,
                "website": f"https://www.{website}",
                "notes": notes,
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
    org_by_key = {
        key: (name, industry, website)
        for key, name, industry, website, _ in ORGANIZATIONS
    }

    contacts = []
    for i, (key, name, job_title, org_key, status) in enumerate(CONTACTS):
        local = name.lower().replace("dr ", "").replace(" ", ".")
        domain = org_by_key[org_key][2] if org_key else "mail.example"
        stamp = _at(today - timedelta(days=390 - i * 8), 11)
        contacts.append(
            {
                "id": contact_ids[key],
                "name": name,
                "job_title": job_title,
                "status": status,
                "organization_id": org_ids[org_key] if org_key else None,
                "email": f"{local}@{domain}",
                "phone": f"+1 555 01{i:02d}",
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
    contact_name = {key: name for key, name, *_ in CONTACTS}

    deals, stage_changes = [], []
    next_position = {stage: 1024.0 for stage in STAGES}
    last_moves = {}
    for i, (
        key,
        name,
        org_key,
        contact_key,
        stage,
        value,
        when,
        before_close,
    ) in enumerate(DEALS):
        close_date, last_move = _close_date_and_last_move(today, when, i)
        path = _path(stage, before_close)
        move_days = _move_days(last_move, path)
        for (from_stage, to_stage), day in zip(pairwise(path), move_days, strict=True):
            stage_changes.append(
                {
                    "deal_id": deal_ids[key],
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": _at(
                        day, 9 + (i + len(stage_changes)) % 8, (i * 7) % 60
                    ),
                }
            )
        created = (move_days[0] if move_days else last_move) - timedelta(days=6)
        last_moves[key] = last_move
        deals.append(
            {
                "id": deal_ids[key],
                "name": name,
                "organization_id": org_ids[org_key],
                "main_contact_id": contact_ids[contact_key],
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "position": next_position[stage],
                "created_at": _at(created, 9),
                "updated_at": _at(last_move, 17),
            }
        )
        next_position[stage] += 1024.0

    activities = []

    def add(
        kind: str,
        description: str,
        occurred: datetime,
        contact_key: str | None,
        deal_key: str | None,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        activities.append(
            {
                "type": kind,
                "description": description,
                "occurred_at": occurred,
                "contact_id": contact_ids[contact_key] if contact_key else None,
                "deal_id": deal_ids[deal_key] if deal_key else None,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": occurred,
                "updated_at": occurred,
            }
        )

    # Two activities on every deal (60). Every other one is also linked to the main contact.
    open_index = 0
    for i, (key, name, org_key, contact_key, stage, *_rest) in enumerate(DEALS):
        first = _first(contact_name[contact_key])
        anchor = last_moves[key]
        is_open = stage not in ("Won", "Lost")
        for j, days_before in enumerate([16 + i % 5, 2 + i % 3]):
            kind = TYPES[(i + j) % 3]
            text = DEAL_ACTIVITY_TEXT[kind][(i + j * 2) % 4].format(
                first=first, deal=name
            )
            day = (today if is_open else anchor) - timedelta(days=days_before)
            follow_up, done = None, False
            if j == 1 and is_open:
                follow_up = today + timedelta(days=OPEN_DEAL_FOLLOW_UPS[open_index])
                open_index += 1
                day = min(day, follow_up - timedelta(days=3))
            elif j == 0 and not is_open and i % 3 == 0:
                follow_up, done = day + timedelta(days=5), True
            occurred = _at(day, 9 + (i * 3 + j * 5) % 8, (i * 11 + j * 17) % 60)
            linked_contact = contact_key if (i + j) % 2 == 0 else None
            add(kind, text, occurred, linked_contact, key, follow_up, done)

    # Twenty activities on contacts alone.
    for n in range(20):
        key, name, _job, org_key, _status = CONTACTS[(n * 7) % len(CONTACTS)]
        kind, template = CONTACT_ACTIVITY_TEXT[n % len(CONTACT_ACTIVITY_TEXT)]
        industry = org_by_key[org_key][1].lower() if org_key else "small business"
        day = today - timedelta(days=1 + n * 9 % 120)
        follow_up, done = None, False
        if n in CONTACT_FOLLOW_UPS:
            offset, done = CONTACT_FOLLOW_UPS[n]
            follow_up = today + timedelta(days=offset)
            if follow_up < day:
                day = follow_up - timedelta(days=3)
        add(
            kind,
            template.format(first=_first(name), industry=industry),
            _at(day, 8 + n % 9, (n * 13) % 60),
            key,
            None,
            follow_up,
            done,
        )

    activities.sort(key=lambda a: (a["occurred_at"], a["description"]))
    for i, activity in enumerate(activities, start=1):
        activity["id"] = i
    stage_changes.sort(key=lambda s: (s["changed_at"], s["deal_id"]))
    for i, change in enumerate(stage_changes, start=1):
        change["id"] = i

    return {
        "organizations": organizations,
        "contacts": contacts,
        "deals": deals,
        "activities": activities,
        "stage_changes": stage_changes,
    }
