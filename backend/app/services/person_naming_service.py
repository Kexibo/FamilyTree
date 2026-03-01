from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Person, Relationship
from app.models.enums import Gender, RelationshipType


class PersonNamingService:
    @staticmethod
    def _make_patronymic(father_name: str, child_gender: Gender) -> str:
        base = (father_name or "").strip()
        if not base:
            return ""
        lower = base.lower()

        if lower.endswith("й"):
            stem = base[:-1]
            return f"{stem}евич" if child_gender == Gender.MALE else f"{stem}евна"

        if lower.endswith("ь"):
            stem = base[:-1]
            return f"{stem}евич" if child_gender == Gender.MALE else f"{stem}евна"

        if lower.endswith("а"):
            stem = base[:-1]
            return f"{stem}ич" if child_gender == Gender.MALE else f"{stem}ична"

        suffix_male = "ович"
        suffix_female = "овна"
        if lower.endswith(("г", "к", "х", "ж", "ч", "ш", "щ", "ц")):
            suffix_male = "евич"
            suffix_female = "евна"

        return f"{base}{suffix_male}" if child_gender == Gender.MALE else f"{base}{suffix_female}"

    @staticmethod
    def _should_replace_last_name(value: str | None) -> bool:
        if value is None:
            return True
        normalized = value.strip().lower()
        if not normalized:
            return True
        return normalized in {"сын", "дочь", "ребёнок", "ребенок", "человек", "новый", "новая"}

    @staticmethod
    def autofill_middle_name_from_father(db: Session, person: Person) -> None:
        father_stmt = (
            select(Person)
            .join(Relationship, Relationship.from_person_id == Person.id)
            .where(
                Relationship.type == RelationshipType.PARENT_CHILD,
                Relationship.to_person_id == person.id,
                Person.gender == Gender.MALE,
            )
            .order_by(Relationship.created_at.asc())
            .limit(1)
        )
        father = db.scalar(father_stmt)
        if not father or not father.first_name:
            return

        if not person.middle_name:
            person.middle_name = PersonNamingService._make_patronymic(father.first_name, person.gender)

        if PersonNamingService._should_replace_last_name(person.last_name):
            person.last_name = father.last_name
