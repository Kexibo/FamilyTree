from __future__ import annotations

from collections import defaultdict, deque

from sqlalchemy.orm import Session

from app.models import Person, Relationship
from app.models.enums import RelationshipType


class LayoutService:
    X_GAP = 320.0
    Y_GAP = 220.0

    @staticmethod
    def auto_layout(db: Session, tree_id: int) -> list[tuple[int, float, float]]:
        persons = list(db.query(Person).filter(Person.tree_id == tree_id).all())
        if not persons:
            return []

        person_ids = {person.id for person in persons}
        parent_child_relationships = list(
            db.query(Relationship)
            .filter(Relationship.tree_id == tree_id, Relationship.type == RelationshipType.PARENT_CHILD)
            .all()
        )

        children: dict[int, list[int]] = defaultdict(list)
        indegree: dict[int, int] = {pid: 0 for pid in person_ids}
        for rel in parent_child_relationships:
            if rel.from_person_id not in person_ids or rel.to_person_id not in person_ids:
                continue
            children[rel.from_person_id].append(rel.to_person_id)
            indegree[rel.to_person_id] += 1

        roots = [pid for pid, degree in indegree.items() if degree == 0]
        if not roots:
            roots = list(person_ids)

        level_of: dict[int, int] = {}
        queue: deque[tuple[int, int]] = deque((root, 0) for root in roots)

        while queue:
            node, level = queue.popleft()
            prev = level_of.get(node)
            if prev is not None and prev <= level:
                continue
            level_of[node] = level
            for child_id in children.get(node, []):
                queue.append((child_id, level + 1))

        for person_id in person_ids:
            level_of.setdefault(person_id, 0)

        levels: dict[int, list[int]] = defaultdict(list)
        for person_id, level in level_of.items():
            levels[level].append(person_id)

        updated: list[tuple[int, float, float]] = []
        person_map = {person.id: person for person in persons}

        for level in sorted(levels.keys()):
            nodes = sorted(levels[level])
            offset = ((len(nodes) - 1) * LayoutService.X_GAP) / 2
            for index, person_id in enumerate(nodes):
                x = index * LayoutService.X_GAP - offset
                y = level * LayoutService.Y_GAP
                person = person_map[person_id]
                person.position_x = x
                person.position_y = y
                updated.append((person_id, x, y))

        return updated
