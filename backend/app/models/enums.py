from __future__ import annotations

from enum import StrEnum


class UserRole(StrEnum):
    USER = "user"
    ADMIN = "admin"


class SubscriptionStatus(StrEnum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    PAST_DUE = "past_due"
    CANCELED = "canceled"


class Gender(StrEnum):
    MALE = "male"
    FEMALE = "female"
    UNKNOWN = "unknown"


class RelationshipType(StrEnum):
    PARENT_CHILD = "parent_child"
    SPOUSE = "spouse"


class EventType(StrEnum):
    SYSTEM = "system"
    CUSTOM = "custom"


class EventKind(StrEnum):
    BIRTH_OF_CHILD = "birth_of_child"
    MARRIAGE = "marriage"
    DEATH = "death"
    CUSTOM = "custom"


class DeathDisposition(StrEnum):
    UNKNOWN = "unknown"
    BURIAL = "burial"
    CREMATION = "cremation"
