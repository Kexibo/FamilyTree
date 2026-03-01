from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Person, Relationship, Subscription, Tree, User
from app.models.enums import Gender, RelationshipType, SubscriptionStatus
from app.services.event_generator_service import EventGeneratorService


DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "demo12345"


def seed_demo_data() -> None:
    settings = get_settings()
    if not settings.seed_demo:
        return

    db = SessionLocal()
    try:
        existing_user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if existing_user is not None:
            return

        demo_user = User(email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD))
        db.add(demo_user)
        db.flush()

        db.add(
            Subscription(
                user_id=demo_user.id,
                plan="pro",
                status=SubscriptionStatus.ACTIVE,
                expires_at=datetime.now(timezone.utc) + timedelta(days=365),
            )
        )

        tree = Tree(owner_id=demo_user.id, title="Demo Family")
        db.add(tree)
        db.flush()

        father = Person(
            tree_id=tree.id,
            first_name="Иван",
            last_name="Петров",
            gender=Gender.MALE,
            birth_date=date(1978, 6, 12),
            position_x=-220,
            position_y=0,
        )
        mother = Person(
            tree_id=tree.id,
            first_name="Анна",
            last_name="Петрова",
            gender=Gender.FEMALE,
            birth_date=date(1980, 9, 3),
            position_x=220,
            position_y=0,
        )
        child = Person(
            tree_id=tree.id,
            first_name="Максим",
            last_name="Петров",
            gender=Gender.MALE,
            birth_date=date(2004, 6, 19),
            position_x=0,
            position_y=220,
        )

        db.add_all([father, mother, child])
        db.flush()

        db.add_all(
            [
                Relationship(
                    tree_id=tree.id,
                    type=RelationshipType.SPOUSE,
                    from_person_id=father.id,
                    to_person_id=mother.id,
                ),
                Relationship(
                    tree_id=tree.id,
                    type=RelationshipType.PARENT_CHILD,
                    from_person_id=father.id,
                    to_person_id=child.id,
                ),
                Relationship(
                    tree_id=tree.id,
                    type=RelationshipType.PARENT_CHILD,
                    from_person_id=mother.id,
                    to_person_id=child.id,
                ),
            ]
        )
        db.flush()

        EventGeneratorService.regenerate_tree_system_events(db, tree.id)
        db.commit()
    finally:
        db.close()
