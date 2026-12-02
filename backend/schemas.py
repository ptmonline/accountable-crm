"""Request and response models. Their validation gives the field-level 422 errors.

Each record has a Patch model, where every field is optional (PATCH takes only the fields
that change), and a Create model that makes the required fields required. Required fields
can't be cleared with null or a blank string. Both share a base holding the fields that are
optional either way and the validators; the fields whose type differs are declared on each
model, so the base's validators for them skip the check that the field exists.
"""

import re
from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# Messages for a field that's missing, or present but not valid.
MISSING_MESSAGES = {
    "name": "Enter a name",
    "organization_id": "Choose an organization",
    "stage": "Choose a stage",
    "value": "Enter a value",
    "type": "Choose a type",
    "description": "Enter a description",
    "occurred_at": "Enter when it happened",
    "status": "Choose a status",
}
INVALID_MESSAGES = {
    "value": "Enter a whole number of dollars, 0 or more",
    "probability": "Enter a probability from 0 to 100",
    "stage": "Choose a stage",
    "status": "Choose a status",
    "type": "Choose note, call or email",
    "email": "Enter a valid email address",
    "close_date": "Enter a valid date",
    "follow_up_date": "Enter a valid date",
    "occurred_at": "Enter a valid date and time",
    "organization_id": "Choose an organization",
    "main_contact_id": "Choose a contact",
    "contact_id": "Choose a contact",
    "deal_id": "Choose a deal",
    "done": "Choose yes or no",
    "before_id": "Choose a card",
    "after_id": "Choose a card",
}


def _clean(value: Any) -> Any:
    """Trims text and turns a blank string into None."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _require(value: Any, field: str) -> Any:
    if value is None:
        raise ValueError(MISSING_MESSAGES[field])
    return value


class _Model(BaseModel):
    model_config = ConfigDict(extra="ignore")

    def changes(self) -> dict[str, Any]:
        """Only the fields the request sent."""
        return self.model_dump(include=self.model_fields_set)


# --- Organizations ---------------------------------------------------------------------------


class _OrganizationFields(_Model):
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator(
        "name", "website", "industry", "notes", mode="before", check_fields=False
    )
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return _clean(value)

    @field_validator("name", check_fields=False)
    @classmethod
    def _name_required(cls, value: str | None) -> str:
        return _require(value, "name")


class OrganizationPatch(_OrganizationFields):
    name: str | None = None


class OrganizationCreate(_OrganizationFields):
    name: str


# --- Contacts --------------------------------------------------------------------------------


class _ContactFields(_Model):
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None

    @field_validator(
        "name",
        "email",
        "phone",
        "job_title",
        "status",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return _clean(value)

    @field_validator("name", check_fields=False)
    @classmethod
    def _name_required(cls, value: str | None) -> str:
        return _require(value, "name")

    @field_validator("status", check_fields=False)
    @classmethod
    def _status_required(cls, value: str | None) -> str:
        return _require(value, "status")

    @field_validator("email")
    @classmethod
    def _email_valid(cls, value: str | None) -> str | None:
        if value is not None and not EMAIL.match(value):
            raise ValueError(INVALID_MESSAGES["email"])
        return value


class ContactPatch(_ContactFields):
    name: str | None = None
    status: Status | None = None


class ContactCreate(_ContactFields):
    name: str
    status: Status = "lead"


# --- Deals -----------------------------------------------------------------------------------


class _DealFields(_Model):
    main_contact_id: int | None = None
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None

    @field_validator("name", "stage", mode="before", check_fields=False)
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return _clean(value)

    @field_validator("main_contact_id", "close_date", mode="before")
    @classmethod
    def _blank_is_none(cls, value: Any) -> Any:
        return _clean(value)

    @field_validator("name", "organization_id", "stage", "value", check_fields=False)
    @classmethod
    def _required(cls, value: Any, info) -> Any:
        return _require(value, info.field_name)

    @field_validator("probability")
    @classmethod
    def _probability_not_null(cls, value: int | None) -> int:
        if value is None:
            raise ValueError(INVALID_MESSAGES["probability"])
        return value


class DealPatch(_DealFields):
    name: str | None = None
    organization_id: int | None = None
    stage: Stage | None = None
    value: int | None = Field(default=None, ge=0)


class DealCreate(_DealFields):
    name: str
    organization_id: int
    stage: Stage
    value: int = Field(ge=0)


class DealMove(_Model):
    stage: Stage
    before_id: int | None = None
    after_id: int | None = None


# --- Activities ------------------------------------------------------------------------------


class _ActivityFields(_Model):
    contact_id: int | None = None
    deal_id: int | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator(
        "type",
        "description",
        "contact_id",
        "deal_id",
        "follow_up_date",
        "occurred_at",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return _clean(value)

    @field_validator("type", "description", "occurred_at", check_fields=False)
    @classmethod
    def _required(cls, value: Any, info) -> Any:
        return _require(value, info.field_name)

    @field_validator("occurred_at")
    @classmethod
    def _local_to_the_second(cls, value: datetime) -> datetime:
        if value.tzinfo is not None:
            value = value.astimezone().replace(tzinfo=None)
        return value.replace(microsecond=0)

    @field_validator("done")
    @classmethod
    def _done_not_null(cls, value: bool | None) -> bool:
        return bool(value)


class ActivityPatch(_ActivityFields):
    type: ActivityType | None = None
    description: str | None = None


class ActivityCreate(_ActivityFields):
    type: ActivityType
    description: str


# --- Responses -------------------------------------------------------------------------------


class UserRef(BaseModel):
    """Who added or last changed a record: the display name, or the email without one."""

    id: str
    name: str


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    created_by: UserRef | None
    updated_by: UserRef | None
    contact_count: int = 0
    open_deal_count: int = 0
    open_pipeline_value: int = 0


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: datetime
    updated_at: datetime
    created_by: UserRef | None
    updated_by: UserRef | None


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    main_contact_id: int | None
    main_contact_name: str | None
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date | None
    is_late: bool
    position: float
    created_at: datetime
    updated_at: datetime
    created_by: UserRef | None
    updated_by: UserRef | None


class OrganizationDetail(Organization):
    contacts: list[Contact]
    deals: list[Deal]


class ContactDetail(Contact):
    deals: list[Deal]


class Activity(BaseModel):
    kind: Literal["activity"] = "activity"
    at: datetime
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    follow_up_state: Literal["overdue", "coming_up", "later", "done"] | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    created_by: UserRef | None
    updated_by: UserRef | None


class StageChange(BaseModel):
    kind: Literal["stage_change"] = "stage_change"
    at: datetime
    id: int
    deal_id: int
    deal_name: str
    from_stage: Stage
    to_stage: Stage


TimelineItem = Activity | StageChange
