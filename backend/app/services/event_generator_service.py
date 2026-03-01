from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Event, Person, Relationship
from app.models.enums import EventKind, EventType, Gender, RelationshipType
from app.repositories.event_repository import EventRepository


@dataclass
class GeneratedEvent:
    system_key: str
    tree_id: int
    person_id: int
    event_kind: EventKind
    event_date: date | None
    text: str
    is_deletable: bool = False


def _full_name(person: Person) -> str:
    parts = [person.last_name, person.first_name]
    if person.middle_name:
        parts.append(person.middle_name)
    return " ".join(part for part in parts if part)


def _ru_date(value: date | None) -> str:
    if value is None:
        return ""
    return value.strftime("%d.%m.%Y")


def _parse_date(value: object) -> date | None:
    if isinstance(value, date):
        return value
    if isinstance(value, int):
        return date(value, 1, 1) if 1900 <= value <= 2100 else None
    if isinstance(value, str):
        if value.isdigit() and len(value) == 4:
            year = int(value)
            if 1900 <= year <= 2100:
                return date(year, 1, 1)
        try:
            return date.fromisoformat(value)
        except ValueError:
            return None
    return None


def _age_at(birth_date: date | None, event_date: date | None) -> int | None:
    if birth_date is None or event_date is None or event_date < birth_date:
        return None
    years = event_date.year - birth_date.year
    if (event_date.month, event_date.day) < (birth_date.month, birth_date.day):
        years -= 1
    return years


def _age_suffix(birth_date: date | None, event_date: date | None) -> str:
    age = _age_at(birth_date, event_date)
    if age is None:
        return ""
    return f" В возрасте {age} лет."


class EventGeneratorService:
    @staticmethod
    def regenerate_tree_system_events(db: Session, tree_id: int) -> None:
        persons = list(db.scalars(select(Person).where(Person.tree_id == tree_id)).all())
        relationships = list(db.scalars(select(Relationship).where(Relationship.tree_id == tree_id)).all())
        person_map = {person.id: person for person in persons}

        generated: list[GeneratedEvent] = []

        for person in persons:
            if person.birth_date is None:
                continue
            born_text = "Родился" if person.gender == Gender.MALE else "Родилась" if person.gender == Gender.FEMALE else "Родился(лась)"
            generated.append(
                GeneratedEvent(
                    system_key=f"birth:{person.id}",
                    tree_id=tree_id,
                    person_id=person.id,
                    event_kind=EventKind.CUSTOM,
                    event_date=person.birth_date,
                    text=f"{born_text} {_full_name(person)} ({_ru_date(person.birth_date)}).",
                    is_deletable=False,
                )
            )

        for rel in relationships:
            if rel.type == RelationshipType.PARENT_CHILD:
                parent = person_map.get(rel.from_person_id)
                child = person_map.get(rel.to_person_id)
                if not parent or not child:
                    continue

                if child.gender == Gender.MALE:
                    base = "Родился сын"
                elif child.gender == Gender.FEMALE:
                    base = "Родилась дочь"
                else:
                    base = "Родился ребёнок"

                child_date = _ru_date(child.birth_date)
                suffix = f" ({child_date})" if child_date else ""
                parent_role = "стал(а) родителем"
                if parent.gender == Gender.MALE:
                    parent_role = "стал отцом"
                elif parent.gender == Gender.FEMALE:
                    parent_role = "стала матерью"
                text = (
                    f"{base}: {_full_name(child)}{suffix}. "
                    f"{_full_name(parent)} {parent_role}.{_age_suffix(parent.birth_date, child.birth_date)}"
                )

                generated.append(
                    GeneratedEvent(
                        system_key=f"birth_of_child:{rel.id}:{parent.id}",
                        tree_id=tree_id,
                        person_id=parent.id,
                        event_kind=EventKind.BIRTH_OF_CHILD,
                        event_date=child.birth_date,
                        text=text,
                        is_deletable=False,
                    )
                )

            if rel.type == RelationshipType.SPOUSE:
                person_a = person_map.get(rel.from_person_id)
                person_b = person_map.get(rel.to_person_id)
                if not person_a or not person_b:
                    continue

                marriage_date = (
                    _parse_date((rel.meta or {}).get("marriage_date"))
                    or _parse_date((rel.meta or {}).get("married_at"))
                    or _parse_date((rel.meta or {}).get("event_date"))
                    or _parse_date((rel.meta or {}).get("marriage_year"))
                )
                divorce_date = (
                    _parse_date((rel.meta or {}).get("divorce_date"))
                    or _parse_date((rel.meta or {}).get("divorced_at"))
                    or _parse_date((rel.meta or {}).get("ended_at"))
                    or _parse_date((rel.meta or {}).get("divorce_year"))
                )
                status = str((rel.meta or {}).get("status", "")).lower()
                union_type = str((rel.meta or {}).get("union_type", "marriage")).lower()
                union_label = "гражданский союз" if union_type == "civil" else "брак"

                if status == "divorced" or divorce_date is not None:
                    marriage_base = f"{union_label.capitalize()} с {_full_name(person_b)} завершён"
                    if divorce_date:
                        marriage_base += f" ({_ru_date(divorce_date)})"
                else:
                    if union_type == "civil":
                        marriage_base = f"Начат гражданский союз с {_full_name(person_b)}"
                    else:
                        marriage_base = f"Заключён брак с {_full_name(person_b)}"
                    if marriage_date:
                        marriage_base += f" ({_ru_date(marriage_date)})"

                generated.append(
                    GeneratedEvent(
                        system_key=f"marriage:{rel.id}:{person_a.id}",
                        tree_id=tree_id,
                        person_id=person_a.id,
                        event_kind=EventKind.MARRIAGE,
                        event_date=marriage_date or divorce_date,
                        text=f"{marriage_base}.{_age_suffix(person_a.birth_date, marriage_date or divorce_date)}",
                        is_deletable=False,
                    )
                )

                if status == "divorced" or divorce_date is not None:
                    marriage_base_other = f"{union_label.capitalize()} с {_full_name(person_a)} завершён"
                    if divorce_date:
                        marriage_base_other += f" ({_ru_date(divorce_date)})"
                else:
                    if union_type == "civil":
                        marriage_base_other = f"Начат гражданский союз с {_full_name(person_a)}"
                    else:
                        marriage_base_other = f"Заключён брак с {_full_name(person_a)}"
                    if marriage_date:
                        marriage_base_other += f" ({_ru_date(marriage_date)})"

                generated.append(
                    GeneratedEvent(
                        system_key=f"marriage:{rel.id}:{person_b.id}",
                        tree_id=tree_id,
                        person_id=person_b.id,
                        event_kind=EventKind.MARRIAGE,
                        event_date=marriage_date or divorce_date,
                        text=f"{marriage_base_other}.{_age_suffix(person_b.birth_date, marriage_date or divorce_date)}",
                        is_deletable=False,
                    )
                )

        for person in persons:
            if person.death_date is None:
                continue

            if person.gender == Gender.FEMALE:
                death_text = "Умерла"
            elif person.gender == Gender.MALE:
                death_text = "Умер"
            else:
                death_text = "Умер(ла)"

            generated.append(
                GeneratedEvent(
                    system_key=f"death:{person.id}",
                    tree_id=tree_id,
                    person_id=person.id,
                    event_kind=EventKind.DEATH,
                    event_date=person.death_date,
                    text=f"{death_text} {_full_name(person)} ({_ru_date(person.death_date)}).{_age_suffix(person.birth_date, person.death_date)}",
                    is_deletable=False,
                )
            )

        spouse_by_person: dict[int, list[tuple[Relationship, Person]]] = {}
        for rel in relationships:
            if rel.type != RelationshipType.SPOUSE:
                continue
            a = person_map.get(rel.from_person_id)
            b = person_map.get(rel.to_person_id)
            if not a or not b:
                continue
            spouse_by_person.setdefault(a.id, []).append((rel, b))
            spouse_by_person.setdefault(b.id, []).append((rel, a))

        for person_id, rel_list in spouse_by_person.items():
            if len(rel_list) < 2:
                continue
            dated = []
            for rel, partner in rel_list:
                dt = (
                    _parse_date((rel.meta or {}).get("marriage_date"))
                    or _parse_date((rel.meta or {}).get("marriage_year"))
                    or date(1900, 1, 1)
                )
                dated.append((dt, rel, partner))
            dated.sort(key=lambda item: item[0])
            for _, rel, partner in dated[:-1]:
                divorce_dt = (
                    _parse_date((rel.meta or {}).get("divorce_date"))
                    or _parse_date((rel.meta or {}).get("divorce_year"))
                    or None
                )
                person = person_map.get(person_id)
                if not person:
                    continue
                generated.append(
                    GeneratedEvent(
                        system_key=f"divorce:auto:{rel.id}:{person_id}",
                        tree_id=tree_id,
                        person_id=person_id,
                        event_kind=EventKind.MARRIAGE,
                        event_date=divorce_dt,
                        text=f"Развод с {_full_name(partner)}" + (f" ({_ru_date(divorce_dt)})" if divorce_dt else ""),
                        is_deletable=True,
                    )
                )

        existing = {event.system_key: event for event in EventRepository.list_system_by_tree(db, tree_id) if event.system_key}
        generated_keys = {item.system_key for item in generated}

        for key, event in existing.items():
            if key not in generated_keys:
                db.delete(event)

        for item in generated:
            existing_event = existing.get(item.system_key)
            if existing_event:
                existing_event.person_id = item.person_id
                existing_event.event_kind = item.event_kind
                existing_event.event_date = item.event_date
                existing_event.text = item.text
                existing_event.is_deletable = item.is_deletable
                continue

            db.add(
                Event(
                    tree_id=item.tree_id,
                    person_id=item.person_id,
                    type=EventType.SYSTEM,
                    event_kind=item.event_kind,
                    event_date=item.event_date,
                    text=item.text,
                    system_key=item.system_key,
                    is_deletable=item.is_deletable,
                )
            )
