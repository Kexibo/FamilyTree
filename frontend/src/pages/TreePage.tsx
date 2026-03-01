import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Search, Sun, UserCircle2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { BoardCanvas } from '../features/board/BoardCanvas';
import { BoardToolbar } from '../features/board/BoardToolbar';
import type { RelativeAction } from '../features/person-card/PersonCard';
import { SidePanel } from '../features/side-panel/SidePanel';
import type { Person, Relationship } from '../entities/types';
import { api } from '../shared/api/endpoints';
import { useDebouncedPositionSync } from '../shared/hooks/useDebouncedPositionSync';
import { useTheme } from '../shared/hooks/useTheme';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';
import { Modal } from '../shared/ui/Modal';
import { authStorage } from '../shared/utils/authStorage';
import { fullName } from '../shared/utils/date';

const getRelativeConfig = (action: RelativeAction): {
  gender: Person['gender'];
  firstName: string;
  lastName: string;
  dx: number;
  dy: number;
} => {
  switch (action) {
    case 'add-father':
      return { gender: 'male', firstName: 'Новый', lastName: 'Отец', dx: -200, dy: -220 };
    case 'add-mother':
      return { gender: 'female', firstName: 'Новая', lastName: 'Мать', dx: 200, dy: -220 };
    case 'add-son':
      return { gender: 'male', firstName: 'Новый', lastName: 'Сын', dx: -130, dy: 230 };
    case 'add-daughter':
      return { gender: 'female', firstName: 'Новая', lastName: 'Дочь', dx: 130, dy: 230 };
    case 'add-partner':
      return { gender: 'unknown', firstName: 'Новый', lastName: 'Партнёр', dx: 280, dy: 0 };
    default:
      return { gender: 'unknown', firstName: 'Новый', lastName: 'Родственник', dx: 260, dy: 0 };
  }
};

interface Snapshot {
  personId: number;
  x: number;
  y: number;
}

const snapshotFromPersons = (persons: Person[]): Snapshot[] =>
  persons.map((person) => ({ personId: person.id, x: person.position_x, y: person.position_y }));

const applySnapshot = (persons: Person[], snapshot: Snapshot[]): Person[] => {
  const map = new Map(snapshot.map((entry) => [entry.personId, entry]));
  return persons.map((person) => {
    const entry = map.get(person.id);
    if (!entry) return person;
    return { ...person, position_x: entry.x, position_y: entry.y };
  });
};

const ensureNonOverlappingPosition = (
  persons: Person[],
  desiredX: number,
  desiredY: number,
  excludePersonId?: number
): { x: number; y: number } => {
  const minDistance = 180;
  const maxRadius = 1200;
  const isFree = (x: number, y: number) =>
    persons.every((person) => {
      if (excludePersonId && person.id === excludePersonId) return true;
      const dx = person.position_x - x;
      const dy = person.position_y - y;
      return Math.hypot(dx, dy) >= minDistance;
    });

  if (isFree(desiredX, desiredY)) {
    return { x: desiredX, y: desiredY };
  }

  for (let radius = 80; radius <= maxRadius; radius += 80) {
    for (let angle = 0; angle < 360; angle += 30) {
      const rad = (angle * Math.PI) / 180;
      const x = desiredX + Math.round(Math.cos(rad) * radius);
      const y = desiredY + Math.round(Math.sin(rad) * radius);
      if (isFree(x, y)) return { x, y };
    }
  }

  return { x: desiredX, y: desiredY };
};

const guessFatherNameFromMiddle = (middleName: string | null): string => {
  const source = (middleName ?? '').trim();
  if (!source) return 'Неизвестный';
  const lower = source.toLowerCase();
  if (lower.endsWith('ович') || lower.endsWith('евич')) return source.slice(0, -4) || 'Неизвестный';
  if (lower.endsWith('овна') || lower.endsWith('евна')) return source.slice(0, -4) || 'Неизвестный';
  if (lower.endsWith('ична')) return source.slice(0, -4) || 'Неизвестный';
  if (lower.endsWith('ич')) return source.slice(0, -2) || 'Неизвестный';
  if (lower.endsWith('на')) return source.slice(0, -2) || 'Неизвестный';
  return source;
};

const makePatronymic = (fatherName: string, childGender: Person['gender']): string => {
  const base = fatherName.trim();
  if (!base) return '';
  const lower = base.toLowerCase();
  if (lower.endsWith('й') || lower.endsWith('ь')) {
    const stem = base.slice(0, -1);
    return childGender === 'female' ? `${stem}евна` : `${stem}евич`;
  }
  if (lower.endsWith('а')) {
    const stem = base.slice(0, -1);
    return childGender === 'female' ? `${stem}ична` : `${stem}ич`;
  }
  const soft = ['г', 'к', 'х', 'ж', 'ч', 'ш', 'щ', 'ц'].some((suffix) => lower.endsWith(suffix));
  return childGender === 'female'
    ? `${base}${soft ? 'евна' : 'овна'}`
    : `${base}${soft ? 'евич' : 'ович'}`;
};

export const TreePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, toggleTheme } = useTheme();

  const [search, setSearch] = useState('');
  const [activeTreeId, setActiveTreeId] = useState<number | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [hoveredPersonId, setHoveredPersonId] = useState<number | null>(null);
  const [showBirthdays, setShowBirthdays] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'alive' | 'deceased'>('all');
  const [viewMode, setViewMode] = useState<'tree' | 'timeline'>('tree');
  const [cleanMode, setCleanMode] = useState(false);
  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState<Set<number>>(new Set());
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [animateBoardCards, setAnimateBoardCards] = useState(false);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [partnerSourceId, setPartnerSourceId] = useState<number | null>(null);
  const [linkDraft, setLinkDraft] = useState<{ fromId: number; mode: 'spouse' | 'parent-of-me' | 'child-of-me' } | null>(null);
  const [boardViewport, setBoardViewport] = useState<{ left: number; top: number; right: number; bottom: number; scale: number }>({
    left: -640,
    top: -360,
    right: 640,
    bottom: 360,
    scale: 0.75
  });

  const [undoStack, setUndoStack] = useState<Snapshot[][]>([]);
  const [redoStack, setRedoStack] = useState<Snapshot[][]>([]);
  const boardControlsRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    setScale: (nextScale: number) => void;
    centerOnWorld: (x: number, y: number) => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const treesQuery = useQuery({ queryKey: ['trees'], queryFn: api.listTrees });

  useEffect(() => {
    if (!activeTreeId && treesQuery.data?.[0]) {
      setActiveTreeId(treesQuery.data[0].id);
    }
  }, [activeTreeId, treesQuery.data]);

  const personsQuery = useQuery({
    queryKey: ['persons', activeTreeId],
    queryFn: () => api.listPersons(activeTreeId as number),
    enabled: activeTreeId !== null
  });

  const relationshipsQuery = useQuery({
    queryKey: ['relationships', activeTreeId],
    queryFn: () => api.listRelationships(activeTreeId as number),
    enabled: activeTreeId !== null
  });

  const createTreeMutation = useMutation({
    mutationFn: (title: string) => api.createTree(title),
    onSuccess: (tree) => {
      void queryClient.invalidateQueries({ queryKey: ['trees'] });
      setActiveTreeId(tree.id);
    }
  });

  const createPersonMutation = useMutation({
    mutationFn: (payload: Partial<Person>) => api.createPerson(activeTreeId as number, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['persons', activeTreeId] });
      setSaveState('saved');
    }
  });

  const updatePersonMutation = useMutation({
    mutationFn: ({ personId, x, y }: { personId: number; x: number; y: number }) =>
      api.updatePersonPosition(personId, x, y)
  });

  const deletePersonMutation = useMutation({
    mutationFn: (personId: number) => api.deletePerson(personId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['persons', activeTreeId] });
      void queryClient.invalidateQueries({ queryKey: ['relationships', activeTreeId] });
    }
  });

  const createRelationshipMutation = useMutation({
    mutationFn: (payload: {
      type: 'parent_child' | 'spouse';
      from_person_id: number;
      to_person_id: number;
      meta?: Record<string, unknown> | null;
    }) =>
      api.createRelationship(activeTreeId as number, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['relationships', activeTreeId] });
      void queryClient.invalidateQueries({ queryKey: ['persons', activeTreeId] });
    }
  });

  const autoLayoutMutation = useMutation({
    mutationFn: () => api.autoLayout(activeTreeId as number),
    onMutate: () => setSaveState('saving'),
    onSuccess: (response) => {
      setAnimateBoardCards(true);
      queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
        previous.map((person) => {
          const updated = response.updated_positions.find((position) => position.person_id === person.id);
          if (!updated) return person;
          return { ...person, position_x: updated.x, position_y: updated.y };
        })
      );
      setSaveState('saved');
      window.setTimeout(() => setAnimateBoardCards(false), 650);
    }
  });

  const persons: Person[] = personsQuery.data ?? [];
  const relationships: Relationship[] = relationshipsQuery.data ?? [];
  const selectedPerson = persons.find((person) => person.id === selectedPersonId) ?? null;

  const relationBadges = useMemo(() => {
    const badges = new Map<number, { label: string; tone: 'blue' | 'pink' | 'violet' | 'amber' }>();
    if (!selectedPersonId) return badges;

    const parentMap = new Map<number, Set<number>>();
    const spouseMap = new Map<number, Array<{ id: number; divorced: boolean }>>();
    relationships.forEach((relationship) => {
      if (relationship.type === 'parent_child') {
        if (!parentMap.has(relationship.to_person_id)) parentMap.set(relationship.to_person_id, new Set());
        parentMap.get(relationship.to_person_id)?.add(relationship.from_person_id);
        return;
      }

      const divorced =
        String(relationship.meta?.status ?? '').toLowerCase() === 'divorced' || Boolean(relationship.meta?.divorce_date);
      if (!spouseMap.has(relationship.from_person_id)) spouseMap.set(relationship.from_person_id, []);
      if (!spouseMap.has(relationship.to_person_id)) spouseMap.set(relationship.to_person_id, []);
      spouseMap.get(relationship.from_person_id)?.push({ id: relationship.to_person_id, divorced });
      spouseMap.get(relationship.to_person_id)?.push({ id: relationship.from_person_id, divorced });
    });

    const selected = persons.find((person) => person.id === selectedPersonId);
    const selectedParents = parentMap.get(selectedPersonId) ?? new Set<number>();

    const ancestorCache = new Map<number, Map<number, number>>();
    const ancestorsOf = (personId: number): Map<number, number> => {
      const cached = ancestorCache.get(personId);
      if (cached) return cached;
      const queue: Array<{ id: number; depth: number }> = [{ id: personId, depth: 0 }];
      const result = new Map<number, number>();
      while (queue.length) {
        const current = queue.shift();
        if (!current || current.depth > 6 || result.has(current.id)) continue;
        result.set(current.id, current.depth);
        const parents = parentMap.get(current.id) ?? new Set<number>();
        for (const parentId of parents) queue.push({ id: parentId, depth: current.depth + 1 });
      }
      ancestorCache.set(personId, result);
      return result;
    };

    const cousinWord = (degree: number): string => {
      if (degree <= 1) return 'Двоюродн.';
      if (degree === 2) return 'Троюродн.';
      if (degree === 3) return 'Четвероюродн.';
      return `${degree + 1}-юродн.`;
    };

    const kinByGender = (person: Person, male: string, female: string, unknown: string): string =>
      person.gender === 'male' ? male : person.gender === 'female' ? female : unknown;

    const cousinDegreeBetween = (leftId: number, rightId: number): number | null => {
      if (leftId === rightId) return null;
      const leftAncestors = ancestorsOf(leftId);
      const rightAncestors = ancestorsOf(rightId);
      const common = [...leftAncestors.keys()].filter((ancestorId) => rightAncestors.has(ancestorId));
      const cousin = common
        .map((ancestorId) => ({
          leftDepth: leftAncestors.get(ancestorId) ?? 0,
          rightDepth: rightAncestors.get(ancestorId) ?? 0
        }))
        .filter((item) => item.leftDepth >= 2 && item.rightDepth >= 2)
        .sort((a, b) => a.leftDepth + a.rightDepth - (b.leftDepth + b.rightDepth))[0];
      if (!cousin) return null;
      return Math.min(cousin.leftDepth, cousin.rightDepth) - 1;
    };

    const selectedAncestors = ancestorsOf(selectedPersonId);
    const selectedSpouses = spouseMap.get(selectedPersonId) ?? [];
    const selectedCousinDegreeById = new Map<number, number>();
    for (const person of persons) {
      if (person.id === selectedPersonId) continue;
      const degree = cousinDegreeBetween(selectedPersonId, person.id);
      if (degree !== null) selectedCousinDegreeById.set(person.id, degree);
    }

    for (const candidate of persons as Person[]) {
      if (candidate.id === selectedPersonId) continue;
      const maybeParents = parentMap.get(candidate.id);
      const candidateParentIds: Set<number> = maybeParents ? maybeParents : new Set<number>();

      if (selectedParents.has(candidate.id)) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Отец', 'Мать', 'Родитель'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      if (candidateParentIds.has(selectedPersonId)) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Сын', 'Дочь', 'Ребёнок'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      const spouseRecord = selectedSpouses.find((item) => item.id === candidate.id);
      if (spouseRecord) {
        badges.set(candidate.id, { label: spouseRecord.divorced ? 'Бывш. супруг(а)' : 'Супруг(а)', tone: 'amber' });
        continue;
      }

      const sharedParents = [...selectedParents].filter((parentId) => candidateParentIds.has(parentId));
      if (sharedParents.length >= 2) {
        badges.set(candidate.id, { label: kinByGender(candidate, 'Брат', 'Сестра', 'Брат/сестра'), tone: 'violet' });
        continue;
      }
      if (sharedParents.length === 1) {
        badges.set(candidate.id, { label: kinByGender(candidate, 'Сводный брат', 'Сводная сестра', 'Сводный брат/сестра'), tone: 'violet' });
        continue;
      }

      const selectedGrand = new Set<number>();
      for (const parentId of selectedParents) {
        for (const grandId of parentMap.get(parentId) ?? new Set<number>()) selectedGrand.add(grandId);
      }
      if (selectedGrand.has(candidate.id)) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Дедушка', 'Бабушка', 'Прародитель'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      const candidateGrand = new Set<number>();
      for (const parentId of candidateParentIds) {
        for (const grandId of parentMap.get(parentId) ?? new Set<number>()) candidateGrand.add(grandId);
      }
      if (candidateGrand.has(selectedPersonId)) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Внук', 'Внучка', 'Внук/внучка'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      const isUncle = [...selectedParents].some((parentId) => {
        const parentParents = parentMap.get(parentId) ?? new Set<number>();
        return [...parentParents].some((x) => (parentMap.get(candidate.id) ?? new Set<number>()).has(x));
      });
      if (isUncle) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Дядя', 'Тётя', 'Дядя/тётя'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      const selectedSiblings = persons.filter((maybeSibling) => {
        if (maybeSibling.id === selectedPersonId) return false;
        const siblingParents = parentMap.get(maybeSibling.id) ?? new Set<number>();
        const shared = [...selectedParents].filter((parentId) => siblingParents.has(parentId));
        return shared.length >= 1;
      });
      const isNephewOrNiece = selectedSiblings.some((sibling) =>
        (parentMap.get(candidate.id) ?? new Set<number>()).has(sibling.id)
      );
      if (isNephewOrNiece) {
        badges.set(candidate.id, {
          label: kinByGender(candidate, 'Племянник', 'Племянница', 'Племянник/племянница'),
          tone: candidate.gender === 'female' ? 'pink' : 'blue'
        });
        continue;
      }

      const cousinParentDegree = [...candidateParentIds]
        .map((parentId) => selectedCousinDegreeById.get(parentId))
        .find((entry): entry is number => entry !== undefined);
      if (cousinParentDegree !== undefined) {
        badges.set(candidate.id, {
          label: `${cousinWord(cousinParentDegree)} ${kinByGender(candidate, 'племянник', 'племянница', 'племянник/племянница')}`,
          tone: 'violet'
        });
        continue;
      }

      const cousinAuntDegree = [...selectedParents]
        .map((parentId) => cousinDegreeBetween(candidate.id, parentId))
        .find((entry): entry is number => entry !== null);
      if (cousinAuntDegree !== undefined) {
        badges.set(candidate.id, {
          label: `${cousinWord(cousinAuntDegree)} ${kinByGender(candidate, 'дядя', 'тётя', 'дядя/тётя')}`,
          tone: 'violet'
        });
        continue;
      }

      const spouseParent = selectedSpouses.some((spouse) => (parentMap.get(spouse.id) ?? new Set<number>()).has(candidate.id));
      if (spouseParent) {
        const spouse = persons.find((p) => p.id === selectedSpouses[0]?.id);
        if (candidate.gender === 'male' && selected?.gender === 'female' && spouse?.gender === 'male') {
          badges.set(candidate.id, { label: 'Свёкр', tone: 'blue' });
        } else if (candidate.gender === 'female' && selected?.gender === 'female' && spouse?.gender === 'male') {
          badges.set(candidate.id, { label: 'Свекровь', tone: 'pink' });
        } else if (candidate.gender === 'male' && selected?.gender === 'male' && spouse?.gender === 'female') {
          badges.set(candidate.id, { label: 'Тесть', tone: 'blue' });
        } else if (candidate.gender === 'female' && selected?.gender === 'male' && spouse?.gender === 'female') {
          badges.set(candidate.id, { label: 'Тёща', tone: 'pink' });
        } else {
          badges.set(candidate.id, { label: 'Родитель супруга', tone: 'amber' });
        }
        continue;
      }

      const candidateAncestors = ancestorsOf(candidate.id);
      const common = [...selectedAncestors.keys()].filter((ancestorId) => candidateAncestors.has(ancestorId));
      const cousin = common
        .map((ancestorId) => ({
          selectedDepth: selectedAncestors.get(ancestorId) ?? 0,
          candidateDepth: candidateAncestors.get(ancestorId) ?? 0
        }))
        .filter((item) => item.selectedDepth >= 2 && item.candidateDepth >= 2)
        .sort((a, b) => a.selectedDepth + a.candidateDepth - (b.selectedDepth + b.candidateDepth))[0];

      if (cousin) {
        const degree = Math.min(cousin.selectedDepth, cousin.candidateDepth) - 1;
        badges.set(candidate.id, {
          label: `${cousinWord(degree)} ${kinByGender(candidate, 'брат', 'сестра', 'родственник')}`,
          tone: 'violet'
        });
      }
    }

    return badges;
  }, [persons, relationships, selectedPersonId]);

  const upcomingBirthdays = useMemo(() => {
    const now = new Date();
    const limit = new Date(now);
    limit.setDate(limit.getDate() + 30);
    return persons
      .filter((person) => Boolean(person.birth_date))
      .map((person) => {
        const month = Number(person.birth_date?.slice(5, 7));
        const day = Number(person.birth_date?.slice(8, 10));
        let nextDate = new Date(now.getFullYear(), month - 1, day);
        if (nextDate < now) nextDate = new Date(now.getFullYear() + 1, month - 1, day);
        const days = Math.ceil((nextDate.getTime() - now.getTime()) / 86400000);
        return { person, nextDate, days };
      })
      .filter((entry) => entry.nextDate <= limit)
      .sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime());
  }, [persons]);

  const partnerCandidates = useMemo(() => {
    if (!partnerSourceId) return [];
    const source = persons.find((person) => person.id === partnerSourceId);
    if (!source) return [];

    const parentChild = relationships.filter((relationship) => relationship.type === 'parent_child');
    const ancestors = new Set<number>();
    const descendants = new Set<number>();
    const queueAnc = [partnerSourceId];
    const queueDesc = [partnerSourceId];
    while (queueAnc.length) {
      const current = queueAnc.shift() as number;
      parentChild
        .filter((rel) => rel.to_person_id === current)
        .forEach((rel) => {
          if (!ancestors.has(rel.from_person_id)) {
            ancestors.add(rel.from_person_id);
            queueAnc.push(rel.from_person_id);
          }
        });
    }
    while (queueDesc.length) {
      const current = queueDesc.shift() as number;
      parentChild
        .filter((rel) => rel.from_person_id === current)
        .forEach((rel) => {
          if (!descendants.has(rel.to_person_id)) {
            descendants.add(rel.to_person_id);
            queueDesc.push(rel.to_person_id);
          }
        });
    }

    return persons
      .filter((candidate) => candidate.id !== source.id)
      .filter((candidate) => !ancestors.has(candidate.id) && !descendants.has(candidate.id))
      .filter((candidate) => {
        if (!source.birth_date || !candidate.birth_date) return true;
        const sourceYear = Number(source.birth_date.slice(0, 4));
        const candidateYear = Number(candidate.birth_date.slice(0, 4));
        return Math.abs(sourceYear - candidateYear) <= 60;
      })
      .sort((a, b) => {
        const targetGender = source.gender === 'male' ? 'female' : source.gender === 'female' ? 'male' : 'unknown';
        const aBoost = a.gender === targetGender ? -1 : 0;
        const bBoost = b.gender === targetGender ? -1 : 0;
        if (aBoost !== bBoost) return aBoost - bBoost;
        return fullName(a).localeCompare(fullName(b), 'ru');
      });
  }, [partnerSourceId, persons, relationships]);

  const partnerModalTitle = useMemo(() => {
    if (!partnerSourceId) return 'Добавить партнёра';
    const source = persons.find((person) => person.id === partnerSourceId);
    if (!source) return 'Добавить партнёра';
    if (source.gender === 'male') return 'Добавить супругу';
    if (source.gender === 'female') return 'Добавить супруга';
    return 'Добавить партнёра';
  }, [partnerSourceId, persons]);

  const visiblePersons = useMemo(() => {
    const query = search.trim().toLowerCase();
    return persons.filter((person) => {
      if (filterMode === 'alive' && person.death_date) return false;
      if (filterMode === 'deceased' && !person.death_date) return false;
      if (!query) return true;
      return fullName(person).toLowerCase().includes(query);
    });
  }, [persons, search, filterMode]);

  const minimapModel = useMemo(() => {
    const xs = persons.map((person) => person.position_x);
    const ys = persons.map((person) => person.position_y);
    xs.push(boardViewport.left, boardViewport.right);
    ys.push(boardViewport.top, boardViewport.bottom);

    const minX = Math.min(...xs, -600) - 220;
    const maxX = Math.max(...xs, 600) + 220;
    const minY = Math.min(...ys, -400) - 180;
    const maxY = Math.max(...ys, 400) + 180;
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);

    return { minX, maxX, minY, maxY, width, height };
  }, [persons, boardViewport]);

  const debouncedPositionSync = useDebouncedPositionSync(async ({ personId, x, y }) => {
    await updatePersonMutation.mutateAsync({ personId, x, y });
    setSaveState('saved');
  });

  const applyLocalPosition = (personId: number, x: number, y: number): void => {
    queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
      previous.map((person) => (person.id === personId ? { ...person, position_x: x, position_y: y } : person))
    );
  };

  const spreadPersonsAway = (centerX: number, centerY: number, excludeIds: number[] = []) => {
    const affected = persons.filter((person) => !excludeIds.includes(person.id));
    const updates: Array<{ personId: number; x: number; y: number }> = [];

    for (const person of affected) {
      const dx = person.position_x - centerX;
      const dy = person.position_y - centerY;
      const distance = Math.hypot(dx, dy);
      const minDistance = 170;
      if (distance >= minDistance) continue;

      const safeDistance = distance < 1 ? 1 : distance;
      const shift = minDistance - safeDistance + 26;
      const ux = dx / safeDistance;
      const uy = dy / safeDistance;
      updates.push({
        personId: person.id,
        x: person.position_x + ux * shift,
        y: person.position_y + uy * shift
      });
    }

    if (!updates.length) return;
    queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
      previous.map((person) => {
        const updated = updates.find((item) => item.personId === person.id);
        if (!updated) return person;
        return { ...person, position_x: updated.x, position_y: updated.y };
      })
    );
    updates.forEach((item) => {
      void debouncedPositionSync({ personId: item.personId, x: item.x, y: item.y });
    });
  };

  const handlePositionChange = (personId: number, x: number, y: number, commit: boolean): void => {
    if (commit && persons.length) {
      setUndoStack((prev) => [...prev, snapshotFromPersons(persons)]);
      setRedoStack([]);
    }
    applyLocalPosition(personId, x, y);
    if (commit) {
      setSaveState('saving');
      debouncedPositionSync({ personId, x, y });
    }
  };

  const applyTimelineLayout = async (): Promise<void> => {
    const sorted = [...persons].sort((a, b) => {
      const aYear = a.birth_date ? Number(a.birth_date.slice(0, 4)) : 9999;
      const bYear = b.birth_date ? Number(b.birth_date.slice(0, 4)) : 9999;
      if (aYear !== bYear) return aYear - bYear;
      return a.id - b.id;
    });

    const firstYear = sorted.find((item) => item.birth_date)?.birth_date
      ? Number(sorted.find((item) => item.birth_date)?.birth_date?.slice(0, 4))
      : 1900;

    queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
      previous.map((person) => {
        const index = sorted.findIndex((item) => item.id === person.id);
        if (index === -1) return person;
        const year = person.birth_date ? Number(person.birth_date.slice(0, 4)) : firstYear + 120;
        const x = (year - firstYear) * 90;
        const y = (index % 6) * 170;
        return { ...person, position_x: x, position_y: y };
      })
    );

    for (const person of sorted) {
      const year = person.birth_date ? Number(person.birth_date.slice(0, 4)) : firstYear + 120;
      const index = sorted.findIndex((item) => item.id === person.id);
      const x = (year - firstYear) * 90;
      const y = (index % 6) * 170;
      await debouncedPositionSync({ personId: person.id, x, y });
    }
  };

  const createSpouseLink = async (fromPersonId: number, toPersonId: number): Promise<void> => {
    if (fromPersonId === toPersonId) return;
    const now = new Date();
    const currentYear = now.getFullYear();
    const already = relationships.some(
      (relationship) =>
        relationship.type === 'spouse' &&
        ((relationship.from_person_id === fromPersonId && relationship.to_person_id === toPersonId) ||
          (relationship.from_person_id === toPersonId && relationship.to_person_id === fromPersonId))
    );
    if (already) return;

    const activeRels = relationships.filter((relationship) => {
      if (relationship.type !== 'spouse') return false;
      if (relationship.from_person_id !== fromPersonId && relationship.to_person_id !== fromPersonId) return false;
      const status = String(relationship.meta?.status ?? '').toLowerCase();
      return status !== 'divorced' && !relationship.meta?.divorce_date;
    });

    for (const relationship of activeRels) {
      await api.patchRelationship(relationship.id, {
        meta: {
          ...(relationship.meta ?? {}),
          status: 'divorced',
          divorce_year: currentYear,
          divorce_date: null
        }
      });
    }

    await createRelationshipMutation.mutateAsync({
      type: 'spouse',
      from_person_id: fromPersonId,
      to_person_id: toPersonId,
      meta: {
        union_type: 'marriage',
        status: 'active',
        marriage_year: currentYear,
        marriage_date: null
      }
    });
  };

  const createQuickLink = async (
    fromPersonId: number,
    toPersonId: number,
    mode: 'spouse' | 'parent-of-me' | 'child-of-me'
  ): Promise<void> => {
    if (fromPersonId === toPersonId) return;
    if (mode === 'spouse') {
      await createSpouseLink(fromPersonId, toPersonId);
      return;
    }
    if (mode === 'parent-of-me') {
      const exists = relationships.some(
        (relationship) =>
          relationship.type === 'parent_child' &&
          relationship.from_person_id === toPersonId &&
          relationship.to_person_id === fromPersonId
      );
      if (exists) return;
      await createRelationshipMutation.mutateAsync({
        type: 'parent_child',
        from_person_id: toPersonId,
        to_person_id: fromPersonId
      });
      return;
    }
    const exists = relationships.some(
      (relationship) =>
        relationship.type === 'parent_child' &&
        relationship.from_person_id === fromPersonId &&
        relationship.to_person_id === toPersonId
    );
    if (exists) return;
    await createRelationshipMutation.mutateAsync({
      type: 'parent_child',
      from_person_id: fromPersonId,
      to_person_id: toPersonId
    });
  };

  const createDefaultPerson = async () => {
    if (!activeTreeId) return;
    const free = ensureNonOverlappingPosition(persons, 0, 0);
    const created = await createPersonMutation.mutateAsync({
      first_name: 'Новый',
      last_name: 'Человек',
      gender: 'unknown',
      position_x: free.x,
      position_y: free.y
    });
    spreadPersonsAway(free.x, free.y, [created.id]);
    setSelectedPersonId(created.id);
    setFocusTrigger((prev) => prev + 1);
  };

  const handleAddRelative = async (personId: number, action: RelativeAction) => {
    if (!activeTreeId) return;

    const base = persons.find((person) => person.id === personId);
    if (!base) return;

    if (action === 'add-partner') {
      setPartnerSourceId(personId);
      return;
    }

    const config = getRelativeConfig(action);
    const free = ensureNonOverlappingPosition(persons, base.position_x + config.dx, base.position_y + config.dy);
    const createAs = config;
    let relativeFirstName = createAs.firstName;
    let relativeLastName = createAs.lastName;

    if (action === 'add-father') {
      const inferredName = guessFatherNameFromMiddle(base.middle_name);
      const inferredLastName = (base.last_name || base.maiden_name || '').trim();
      relativeFirstName = inferredName || 'Иван';
      relativeLastName = inferredLastName || 'Неизвестный';
    }

    let childLastName = createAs.lastName;
    let childMiddleName: string | null = null;
    if (action === 'add-son' || action === 'add-daughter') {
      const childGender: Person['gender'] = action === 'add-son' ? 'male' : 'female';
      const fatherFromBase = base.gender === 'male' ? base : null;
      if (base.gender === 'male' && base.last_name) {
        childLastName = base.last_name;
      } else {
        const spouse = relationships.find(
          (relationship) =>
            relationship.type === 'spouse' &&
            (relationship.from_person_id === base.id || relationship.to_person_id === base.id)
        );
        const spouseId =
          spouse?.from_person_id === base.id ? spouse?.to_person_id : spouse?.from_person_id;
        const spousePerson = persons.find((person) => person.id === spouseId);
        childLastName = spousePerson?.gender === 'male' && spousePerson.last_name ? spousePerson.last_name : base.last_name || createAs.lastName;
        if (spousePerson?.gender === 'male') {
          childMiddleName = makePatronymic(spousePerson.first_name, childGender);
        }
      }
      if (fatherFromBase) {
        childMiddleName = makePatronymic(fatherFromBase.first_name, childGender);
      }
    }

    const created = await createPersonMutation.mutateAsync({
      first_name: relativeFirstName,
      last_name: action === 'add-son' || action === 'add-daughter' ? childLastName : relativeLastName,
      middle_name: childMiddleName,
      gender: createAs.gender,
      position_x: free.x,
      position_y: free.y
    });

    if (action === 'add-father' || action === 'add-mother') {
      await createRelationshipMutation.mutateAsync({
        type: 'parent_child',
        from_person_id: created.id,
        to_person_id: base.id
      });
      spreadPersonsAway(free.x, free.y, [created.id]);
      setSelectedPersonId(created.id);
      setFocusTrigger((prev) => prev + 1);
      return;
    }

    if (action === 'add-son' || action === 'add-daughter') {
      await createRelationshipMutation.mutateAsync({
        type: 'parent_child',
        from_person_id: base.id,
        to_person_id: created.id
      });
      spreadPersonsAway(free.x, free.y, [created.id]);
      setSelectedPersonId(created.id);
      setFocusTrigger((prev) => prev + 1);
      return;
    }

    const parentLinks = relationships.filter(
      (relationship) => relationship.type === 'parent_child' && relationship.to_person_id === base.id
    );

    if (parentLinks.length > 0) {
      await Promise.all(
        parentLinks.map((relationship) =>
          createRelationshipMutation.mutateAsync({
            type: 'parent_child',
            from_person_id: relationship.from_person_id,
            to_person_id: created.id
          })
        )
      );
      spreadPersonsAway(free.x, free.y, [created.id]);
      setSelectedPersonId(created.id);
      setFocusTrigger((prev) => prev + 1);
      return;
    }

    spreadPersonsAway(free.x, free.y, [created.id]);
    setSelectedPersonId(created.id);
    setFocusTrigger((prev) => prev + 1);
  };

  const handleSelectPerson = async (personId: number) => {
    if (bulkDeleteMode) {
      setSelectedForDelete((prev) => {
        const next = new Set(prev);
        if (next.has(personId)) next.delete(personId);
        else next.add(personId);
        return next;
      });
      return;
    }
    setSelectedPersonId(personId);
  };

  const runBulkDelete = async () => {
    const ids = [...selectedForDelete];
    for (const id of ids) {
      await deletePersonMutation.mutateAsync(id);
    }
    setSelectedForDelete(new Set());
    setBulkDeleteMode(false);
    setShowBulkDeleteConfirm(false);
  };

  const createNewPartnerFor = async (personId: number) => {
    const source = persons.find((person) => person.id === personId);
    if (!source) return;
    const gender: Person['gender'] =
      source.gender === 'male' ? 'female' : source.gender === 'female' ? 'male' : 'unknown';
    const free = ensureNonOverlappingPosition(persons, source.position_x + 280, source.position_y);
    const partner = await createPersonMutation.mutateAsync({
      first_name: 'Новый',
      last_name: gender === 'female' ? 'Супруга' : gender === 'male' ? 'Супруг' : 'Партнёр',
      gender,
      position_x: free.x,
      position_y: free.y
    });
    await createSpouseLink(source.id, partner.id);
    spreadPersonsAway(free.x, free.y, [partner.id]);
    setSelectedPersonId(partner.id);
    setFocusTrigger((prev) => prev + 1);
    setPartnerSourceId(null);
  };

  const createSuggestedFatherFor = async (personId: number) => {
    const child = persons.find((person) => person.id === personId);
    if (!child) return;
    const hasFather = relationships.some((relationship) => {
      if (relationship.type !== 'parent_child' || relationship.to_person_id !== child.id) return false;
      const parent = persons.find((item) => item.id === relationship.from_person_id);
      return parent?.gender === 'male';
    });
    if (hasFather) return;

    const fatherName = guessFatherNameFromMiddle(child.middle_name);
    const fatherLastName = (child.last_name || child.maiden_name || '').trim() || 'Неизвестный';
    const free = ensureNonOverlappingPosition(persons, child.position_x - 220, child.position_y - 220);
    const father = await createPersonMutation.mutateAsync({
      first_name: fatherName,
      // Mirror child-from-father naming in reverse direction:
      // inferred father gets the child's family name.
      last_name: fatherLastName,
      gender: 'male',
      position_x: free.x,
      position_y: free.y
    });
    await createRelationshipMutation.mutateAsync({
      type: 'parent_child',
      from_person_id: father.id,
      to_person_id: child.id
    });
    spreadPersonsAway(free.x, free.y, [father.id]);
    setSelectedPersonId(father.id);
    setFocusTrigger((prev) => prev + 1);
  };

  const createInitialTreeIfEmpty = async () => {
    if ((treesQuery.data?.length ?? 0) > 0) return;
    await createTreeMutation.mutateAsync('Моё семейное дерево');
  };

  const exportTree = () => {
    if (!activeTreeId) return;
    const payload = {
      treeId: activeTreeId,
      exportedAt: new Date().toISOString(),
      persons,
      relationships
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tree-${activeTreeId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importTree = () => {
    fileInputRef.current?.click();
  };

  const runImport = async (file: File) => {
    if (!activeTreeId) return;
    const raw = await file.text();
    const parsed = JSON.parse(raw) as { persons?: Person[]; relationships?: Array<{ from_person_id: number; to_person_id: number; type: 'parent_child' | 'spouse' }> };

    const idMap = new Map<number, number>();

    for (const person of parsed.persons ?? []) {
      const created = await createPersonMutation.mutateAsync({
        first_name: person.first_name,
        last_name: person.last_name,
        maiden_name: person.maiden_name,
        middle_name: person.middle_name,
        gender: person.gender,
        birth_date: person.birth_date,
        death_date: person.death_date,
        place: person.place,
        notes: person.notes,
        contacts: person.contacts,
        position_x: person.position_x,
        position_y: person.position_y
      });
      idMap.set(person.id, created.id);
    }

    for (const relationship of parsed.relationships ?? []) {
      const fromId = idMap.get(relationship.from_person_id);
      const toId = idMap.get(relationship.to_person_id);
      if (!fromId || !toId) continue;

      await createRelationshipMutation.mutateAsync({
        type: relationship.type,
        from_person_id: fromId,
        to_person_id: toId
      });
    }
  };

  const saveSnapshot = (): void => {
    if (!persons.length) return;
    setUndoStack((prev) => [...prev, snapshotFromPersons(persons)]);
    setRedoStack([]);
  };

  const undo = (): void => {
    if (!undoStack.length || !activeTreeId) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setRedoStack((stack) => [...stack, snapshotFromPersons(persons)]);

    queryClient.setQueryData<Person[]>(['persons', activeTreeId], (current = []) => applySnapshot(current, prev));
    prev.forEach((entry) => debouncedPositionSync({ personId: entry.personId, x: entry.x, y: entry.y }));
  };

  const redo = (): void => {
    if (!redoStack.length || !activeTreeId) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((stack) => stack.slice(0, -1));
    setUndoStack((stack) => [...stack, snapshotFromPersons(persons)]);

    queryClient.setQueryData<Person[]>(['persons', activeTreeId], (current = []) => applySnapshot(current, next));
    next.forEach((entry) => debouncedPositionSync({ personId: entry.personId, x: entry.x, y: entry.y }));
  };

  return (
    <main className="relative h-screen overflow-hidden bg-gradient-to-b from-board-50 to-board-100 font-body text-slate-800 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
      <header className={`relative z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 ${cleanMode ? 'hidden' : ''}`}>
        <div className="flex items-center gap-4">
          <button className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">FamilyTree</button>

          <div className="relative hidden w-72 items-center md:flex">
            <Search className="pointer-events-none absolute left-3 top-2.5 text-slate-400" size={16} />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по ФИО"
              className="pl-9"
            />
          </div>

          <div className="hidden md:block">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                saveState === 'saving'
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
              }`}
            >
              {saveState === 'saving' ? 'Сохраняется...' : 'Сохранено'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" className="gap-2" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {theme === 'dark' ? 'Светлая' : 'Тёмная'}
          </Button>

          <Link to="/billing" className="text-sm font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">
            Billing
          </Link>
          <Link to="/research" className="text-sm font-semibold text-amber-700 hover:text-amber-600 dark:text-amber-300 dark:hover:text-amber-200">
            Research
          </Link>

          <Button
            variant="ghost"
            className="gap-2"
            onClick={() => {
              authStorage.clearAll();
              navigate('/login');
            }}
          >
            <UserCircle2 size={18} />
            Выйти
          </Button>
        </div>
      </header>

      <section className={`relative ${cleanMode ? 'h-screen' : 'h-[calc(100vh-64px)]'}`}>
        {!cleanMode ? (
          <BoardToolbar
            filterMode={filterMode}
            viewMode={viewMode}
            cleanMode={cleanMode}
            bulkDeleteMode={bulkDeleteMode}
            selectedForDeleteCount={selectedForDelete.size}
            onCycleFilter={() => {
              setFilterMode((previous) => {
                if (previous === 'all') return 'alive';
                if (previous === 'alive') return 'deceased';
                return 'all';
              });
            }}
            onToggleViewMode={async () => {
              const next = viewMode === 'tree' ? 'timeline' : 'tree';
              setViewMode(next);
              if (next === 'timeline') {
                saveSnapshot();
                await applyTimelineLayout();
              } else if (activeTreeId) {
                saveSnapshot();
                await autoLayoutMutation.mutateAsync();
              }
              setFocusTrigger((prev) => prev + 1);
            }}
            onToggleCleanMode={() => setCleanMode((prev) => !prev)}
            onToggleBulkDeleteMode={() => {
              setBulkDeleteMode((prev) => {
                if (prev) setSelectedForDelete(new Set());
                return !prev;
              });
            }}
            onConfirmBulkDelete={() => setShowBulkDeleteConfirm(true)}
            onCreatePerson={async () => {
              saveSnapshot();
              await createDefaultPerson();
            }}
            onAutoLayout={async () => {
              if (!activeTreeId) return;
              saveSnapshot();
              await autoLayoutMutation.mutateAsync();
              setFocusTrigger((prev) => prev + 1);
            }}
            onUndo={undo}
            onRedo={redo}
            onExport={exportTree}
            onImport={importTree}
          />
        ) : (
          <button
            className="absolute right-4 top-4 z-20 rounded-xl border border-slate-300 bg-white/90 px-3 py-1 text-xs font-semibold shadow dark:border-slate-700 dark:bg-slate-900/90"
            onClick={() => setCleanMode(false)}
          >
            Выйти из чистого вида
          </button>
        )}

        {!cleanMode ? (
          <>
            <div className="absolute left-4 top-24 z-20 rounded-xl border border-slate-200 bg-white/90 p-2 text-xs shadow dark:border-slate-700 dark:bg-slate-900/90">
              <p className="font-semibold">Legend</p>
              <p className="text-sky-500">Отец / мужская ветка</p>
              <p className="text-pink-500">Мать / женская ветка</p>
              <p className="text-amber-500">Супруг(а)</p>
            </div>

            <div className="absolute left-4 top-[15.5rem] z-20 flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 p-2 shadow dark:border-slate-700 dark:bg-slate-900/90">
              <button
                className="h-8 w-8 rounded-lg border border-slate-300 text-lg font-semibold leading-none dark:border-slate-600"
                onClick={() => boardControlsRef.current?.zoomIn()}
                title="Приблизить"
              >
                +
              </button>
              <input
                type="range"
                min={35}
                max={220}
                value={Math.round(boardViewport.scale * 100)}
                onChange={(event) => boardControlsRef.current?.setScale(Number(event.target.value) / 100)}
                className="[writing-mode:vertical-lr] h-28 w-8 rotate-180 accent-sky-500"
              />
              <button
                className="h-8 w-8 rounded-lg border border-slate-300 text-lg font-semibold leading-none dark:border-slate-600"
                onClick={() => boardControlsRef.current?.zoomOut()}
                title="Отдалить"
              >
                -
              </button>
            </div>

            <div className="absolute left-4 bottom-4 z-20 h-32 w-44 rounded-xl border border-slate-200 bg-white/90 p-2 shadow dark:border-slate-700 dark:bg-slate-900/90">
              <p className="text-xs font-semibold">Миникарта</p>
              <div
                className="relative mt-1 h-24 w-full rounded-md bg-slate-100 dark:bg-slate-800"
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const px = (event.clientX - rect.left) / rect.width;
                  const py = (event.clientY - rect.top) / rect.height;
                  const worldX = minimapModel.minX + minimapModel.width * px;
                  const worldY = minimapModel.minY + minimapModel.height * py;
                  boardControlsRef.current?.centerOnWorld(worldX, worldY);
                }}
              >
                {persons.map((person) => (
                  <button
                    key={person.id}
                    className="absolute h-2 w-2 rounded-full hover:scale-125"
                    style={{
                      left: `${Math.max(0, Math.min(96, ((person.position_x - minimapModel.minX) / minimapModel.width) * 100))}%`,
                      top: `${Math.max(0, Math.min(96, ((person.position_y - minimapModel.minY) / minimapModel.height) * 100))}%`,
                      background:
                        person.gender === 'male' ? '#0ea5e9' : person.gender === 'female' ? '#f43f5e' : '#64748b'
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedPersonId(person.id);
                      boardControlsRef.current?.centerOnWorld(person.position_x, person.position_y);
                    }}
                    title={fullName(person)}
                  />
                ))}
                <div
                  className="pointer-events-none absolute rounded border-2 border-emerald-500/90 bg-emerald-400/10"
                  style={{
                    left: `${((boardViewport.left - minimapModel.minX) / minimapModel.width) * 100}%`,
                    top: `${((boardViewport.top - minimapModel.minY) / minimapModel.height) * 100}%`,
                    width: `${((boardViewport.right - boardViewport.left) / minimapModel.width) * 100}%`,
                    height: `${((boardViewport.bottom - boardViewport.top) / minimapModel.height) * 100}%`
                  }}
                />
              </div>
            </div>
          </>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            await runImport(file);
            event.target.value = '';
          }}
        />

        <div className="absolute right-3 top-36 z-20 flex w-72 flex-col items-end">
          <button
            className="inline-flex h-14 w-14 items-center justify-center gap-1 rounded-full border border-slate-200 bg-white text-xs font-bold leading-none text-slate-700 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            onClick={() => setShowBirthdays((prev) => !prev)}
            title="Ближайшие дни рождения"
          >
            <span className="text-[12px] leading-none">🎂</span>
            <span className="text-[11px] leading-none">{upcomingBirthdays.length}</span>
          </button>
          {showBirthdays ? (
            <div className="absolute right-0 top-16 w-72 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Ближайшие дни рождения</p>
              <div className="mt-2 space-y-2">
                {upcomingBirthdays.slice(0, 8).map((item) => (
                  <div key={item.person.id} className="rounded-lg bg-slate-50 px-2 py-1 text-xs dark:bg-slate-800">
                    <p className="font-semibold">{fullName(item.person)}</p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Через {item.days} дн. · {item.nextDate.toLocaleDateString('ru-RU')}
                    </p>
                  </div>
                ))}
                {!upcomingBirthdays.length ? <p className="text-xs text-slate-500 dark:text-slate-300">Нет ближайших дат</p> : null}
              </div>
            </div>
          ) : null}
        </div>

        {activeTreeId ? (
          <BoardCanvas
            persons={visiblePersons}
            relationships={relationships}
            selectedPersonId={selectedPersonId}
            selectedForDeleteIds={selectedForDelete}
            hoveredPersonId={hoveredPersonId}
            relationBadges={relationBadges}
            animateCards={animateBoardCards}
            focusTrigger={focusTrigger}
            linkDraft={linkDraft}
            viewMode={viewMode}
            onSelectPerson={(personId) => {
              void handleSelectPerson(personId);
            }}
            onHoverPerson={setHoveredPersonId}
            onAddRelative={(personId, action) => {
              saveSnapshot();
              void handleAddRelative(personId, action);
            }}
            onLinkStart={(personId, mode) => {
              setLinkDraft({ fromId: personId, mode });
            }}
            onLinkEnd={() => {
              setLinkDraft(null);
            }}
            onQuickLink={(fromPersonId, toPersonId, mode) => {
              void createQuickLink(fromPersonId, toPersonId, mode);
            }}
            onPositionChange={handlePositionChange}
            onViewportChange={setBoardViewport}
            onControlsReady={(controls) => {
              boardControlsRef.current = controls;
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl"
            >
              <h2 className="font-display text-2xl font-semibold text-slate-900">Создайте первое дерево</h2>
              <p className="mt-2 text-sm text-slate-500">
                После создания вы сможете добавлять родственников и настраивать связи на бесконечной доске.
              </p>
              <Button className="mt-5" onClick={() => void createInitialTreeIfEmpty()}>
                Создать демо-дерево
              </Button>
            </motion.div>
          </div>
        )}

        <AnimatePresence>
          {selectedPerson && !cleanMode ? (
            <SidePanel
              key={selectedPerson.id}
              person={selectedPerson}
              persons={persons}
              relationships={relationships}
              onCreateSuggestedFather={createSuggestedFatherFor}
              onClose={() => setSelectedPersonId(null)}
              onPersonUpdated={(nextPerson) => {
                queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
                  previous.map((person) => (person.id === nextPerson.id ? nextPerson : person))
                );
              }}
              onPersonDeleted={(personId) => {
                setSelectedPersonId(null);
                queryClient.setQueryData<Person[]>(['persons', activeTreeId], (previous = []) =>
                  previous.filter((person) => person.id !== personId)
                );
                void queryClient.invalidateQueries({ queryKey: ['persons', activeTreeId] });
                void queryClient.invalidateQueries({ queryKey: ['relationships', activeTreeId] });
              }}
            />
          ) : null}
        </AnimatePresence>

        <Modal
          isOpen={showBulkDeleteConfirm}
          onClose={() => setShowBulkDeleteConfirm(false)}
          title="Подтвердите массовое удаление"
        >
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Будут удалены карточки: {selectedForDelete.size}. Действие необратимо.
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="danger" className="flex-1" onClick={() => void runBulkDelete()}>
              Удалить
            </Button>
            <Button variant="ghost" className="flex-1" onClick={() => setShowBulkDeleteConfirm(false)}>
              Отмена
            </Button>
          </div>
        </Modal>

        <Modal
          isOpen={partnerSourceId !== null}
          onClose={() => setPartnerSourceId(null)}
          title={partnerModalTitle}
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">
            Рекомендованные кандидаты. Родители/дети исключены, прошлые союзы автоматически помечаются как "бывшие".
          </p>
          <div className="mt-2 max-h-56 space-y-2 overflow-auto">
            {partnerCandidates.slice(0, 12).map((candidate) => (
              <button
                key={candidate.id}
                className="w-full rounded-lg border border-slate-200 px-2 py-2 text-left text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                onClick={async () => {
                  if (!partnerSourceId) return;
                  await createSpouseLink(partnerSourceId, candidate.id);
                  setPartnerSourceId(null);
                }}
              >
                {fullName(candidate)}
              </button>
            ))}
            {!partnerCandidates.length ? (
              <p className="text-sm text-slate-500 dark:text-slate-300">Подходящих кандидатов не найдено</p>
            ) : null}
          </div>
          <Button
            className="mt-3 w-full"
            onClick={() => {
              if (partnerSourceId) void createNewPartnerFor(partnerSourceId);
            }}
          >
            Создать нового партнёра
          </Button>
        </Modal>
      </section>
    </main>
  );
};
