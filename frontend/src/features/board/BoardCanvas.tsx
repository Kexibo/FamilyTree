import { motion } from 'framer-motion';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';

import type { Person, Relationship } from '../../entities/types';
import { PersonCard, type RelativeAction } from '../person-card/PersonCard';

interface BoardCanvasProps {
  persons: Person[];
  relationships: Relationship[];
  selectedPersonId: number | null;
  selectedForDeleteIds: Set<number>;
  hoveredPersonId: number | null;
  relationBadges: Map<number, { label: string; tone: 'blue' | 'pink' | 'violet' | 'amber' }>;
  animateCards: boolean;
  focusTrigger: number;
  linkDraft: { fromId: number; mode: 'spouse' | 'parent-of-me' | 'child-of-me' } | null;
  viewMode: 'tree' | 'timeline';
  onSelectPerson: (personId: number) => void;
  onHoverPerson: (personId: number | null) => void;
  onAddRelative: (personId: number, action: RelativeAction) => void;
  onLinkStart: (personId: number, mode: 'spouse' | 'parent-of-me' | 'child-of-me') => void;
  onLinkEnd: () => void;
  onQuickLink: (fromPersonId: number, toPersonId: number, mode: 'spouse' | 'parent-of-me' | 'child-of-me') => void;
  onPositionChange: (personId: number, x: number, y: number, commit: boolean) => void;
  onViewportChange?: (viewport: { left: number; top: number; right: number; bottom: number; scale: number }) => void;
  onControlsReady?: (controls: {
    zoomIn: () => void;
    zoomOut: () => void;
    setScale: (nextScale: number) => void;
    centerOnWorld: (x: number, y: number) => void;
  }) => void;
}

const BOARD_SIZE = 40000;
const ORIGIN = BOARD_SIZE / 2;
const CARD_WIDTH = 224;
const CARD_HEIGHT = 144;

interface DragState {
  personId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

export const BoardCanvas = ({
  persons,
  relationships,
  selectedPersonId,
  selectedForDeleteIds,
  hoveredPersonId,
  relationBadges,
  animateCards,
  focusTrigger,
  linkDraft,
  viewMode,
  onSelectPerson,
  onHoverPerson,
  onAddRelative,
  onLinkStart,
  onLinkEnd,
  onQuickLink,
  onPositionChange,
  onViewportChange,
  onControlsReady
}: BoardCanvasProps) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const transformRef = useRef<any>(null);
  const disableDragInTest = import.meta.env.MODE === 'test';
  const [scale, setScale] = useState(1);
  const [hoveredLineId, setHoveredLineId] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [panReleaseLock, setPanReleaseLock] = useState(false);
  const [cursorPoint, setCursorPoint] = useState<{ x: number; y: number } | null>(null);
  const transformStateRef = useRef({ positionX: 0, positionY: 0, scale: 1 });
  const dragRef = useRef<DragState | null>(null);
  const suppressSelectRef = useRef(false);

  const personMap = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);

  const selectedParentIds = useMemo(() => {
    if (!selectedPersonId) return new Set<number>();
    return new Set(
      relationships
        .filter((rel) => rel.type === 'parent_child' && rel.to_person_id === selectedPersonId)
        .map((rel) => rel.from_person_id)
    );
  }, [relationships, selectedPersonId]);

  const getAnchor = (person: Person) => {
    const anchors = (person.contacts as { line_anchors?: Record<string, unknown> } | null)?.line_anchors;
    const num = (key: string) => {
      const value = anchors?.[key];
      return typeof value === 'number' ? value : 0;
    };
    return {
      topX: num('topX'),
      bottomX: num('bottomX'),
      leftY: num('leftY'),
      rightY: num('rightY')
    };
  };

  const lineData = useMemo(() => {
    return relationships
      .map((relationship) => {
        const from = personMap.get(relationship.from_person_id);
        const to = personMap.get(relationship.to_person_id);
        if (!from || !to) return null;

        const fromX = ORIGIN + from.position_x;
        const fromY = ORIGIN + from.position_y;
        const toX = ORIGIN + to.position_x;
        const toY = ORIGIN + to.position_y;

        if (relationship.type === 'spouse') {
          const left = fromX < toX ? from : to;
          const right = fromX < toX ? to : from;
          const leftAnchor = getAnchor(left);
          const rightAnchor = getAnchor(right);
          const leftX = ORIGIN + left.position_x + CARD_WIDTH;
          const rightX = ORIGIN + right.position_x;
          const y = ORIGIN + left.position_y + CARD_HEIGHT / 2 + leftAnchor.rightY;
          const yRight = ORIGIN + right.position_y + CARD_HEIGHT / 2 + rightAnchor.leftY;
          const yMid = (y + yRight) / 2;
          const controlX = (leftX + rightX) / 2;
          const status = String(relationship.meta?.status ?? '').toLowerCase();
          const divorced = status === 'divorced' || Boolean(relationship.meta?.divorce_date);

          return {
            id: relationship.id,
            fromId: relationship.from_person_id,
            toId: relationship.to_person_id,
            type: relationship.type,
            path: `M ${leftX} ${y} C ${controlX} ${yMid - 24}, ${controlX} ${yMid + 24}, ${rightX} ${yRight}`,
            isDivorced: divorced,
            labelX: controlX,
            labelY: yMid - 12
          };
        }

        const fromAnchor = getAnchor(from);
        const toAnchor = getAnchor(to);
        const startX = fromX + CARD_WIDTH / 2 + fromAnchor.bottomX;
        const startY = fromY + CARD_HEIGHT;
        const endX = toX + CARD_WIDTH / 2 + toAnchor.topX;
        const endY = toY;
        const curveY = (startY + endY) / 2;

        return {
          id: relationship.id,
            fromId: relationship.from_person_id,
            toId: relationship.to_person_id,
            type: relationship.type,
            path: `M ${startX} ${startY} C ${startX} ${curveY}, ${endX} ${curveY}, ${endX} ${endY}`,
            isDivorced: false,
            labelX: 0,
            labelY: 0
          };
        })
      .filter(Boolean) as Array<{
      id: number;
      fromId: number;
      toId: number;
      type: Relationship['type'];
      path: string;
      isDivorced: boolean;
      labelX: number;
      labelY: number;
    }>;
  }, [personMap, relationships]);

  useEffect(() => {
    if (!focusTrigger || !persons.length) return;
    const viewport = viewportRef.current;
    if (!viewport || !transformRef.current?.setTransform) return;

    const minX = Math.min(...persons.map((person) => ORIGIN + person.position_x));
    const maxX = Math.max(...persons.map((person) => ORIGIN + person.position_x + CARD_WIDTH));
    const minY = Math.min(...persons.map((person) => ORIGIN + person.position_y));
    const maxY = Math.max(...persons.map((person) => ORIGIN + person.position_y + CARD_HEIGHT));

    const treeCenterX = (minX + maxX) / 2;
    const treeCenterY = (minY + maxY) / 2;
    const treeWidth = Math.max(300, maxX - minX);
    const treeHeight = Math.max(220, maxY - minY);
    const nextScale = Math.max(
      0.45,
      Math.min(1.05, Math.min((viewport.clientWidth * 0.85) / treeWidth, (viewport.clientHeight * 0.8) / treeHeight))
    );

    const nextPosX = viewport.clientWidth / 2 - treeCenterX * nextScale;
    const nextPosY = viewport.clientHeight / 2 - treeCenterY * nextScale;
    transformRef.current.setTransform(nextPosX, nextPosY, nextScale, 300, 'easeOut');
  }, [focusTrigger, persons]);

  useEffect(() => {
    if (!onControlsReady) return;
    const setScaleSafe = (nextScale: number) => {
      const viewport = viewportRef.current;
      const transform = transformRef.current;
      if (!viewport || !transform?.setTransform) return;
      const clamped = Math.max(0.35, Math.min(2.2, nextScale));
      const centerWorldX = (viewport.clientWidth / 2 - transformStateRef.current.positionX) / transformStateRef.current.scale;
      const centerWorldY = (viewport.clientHeight / 2 - transformStateRef.current.positionY) / transformStateRef.current.scale;
      const nextPosX = viewport.clientWidth / 2 - centerWorldX * clamped;
      const nextPosY = viewport.clientHeight / 2 - centerWorldY * clamped;
      transform.setTransform(nextPosX, nextPosY, clamped, 180, 'easeOut');
    };
    onControlsReady({
      zoomIn: () => setScaleSafe(transformStateRef.current.scale + 0.12),
      zoomOut: () => setScaleSafe(transformStateRef.current.scale - 0.12),
      setScale: (nextScale: number) => setScaleSafe(nextScale),
      centerOnWorld: (x: number, y: number) => {
        const viewport = viewportRef.current;
        const transform = transformRef.current;
        if (!viewport || !transform?.setTransform) return;
        const nextPosX = viewport.clientWidth / 2 - (ORIGIN + x) * transformStateRef.current.scale;
        const nextPosY = viewport.clientHeight / 2 - (ORIGIN + y) * transformStateRef.current.scale;
        transform.setTransform(nextPosX, nextPosY, transformStateRef.current.scale, 220, 'easeOut');
      }
    });
  }, [onControlsReady]);

  useEffect(() => {
    if (!linkDraft) {
      setCursorPoint(null);
    }
  }, [linkDraft]);

  useEffect(() => {
    const clearDrag = (event: PointerEvent) => {
      if (linkDraft) {
        const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
        const targetCard = target?.closest('[data-person-id]') as HTMLElement | null;
        const targetId = targetCard ? Number(targetCard.dataset.personId) : NaN;
        if (Number.isFinite(targetId) && targetId > 0 && targetId !== linkDraft.fromId) {
          onQuickLink(linkDraft.fromId, targetId, linkDraft.mode);
        }
      }
      dragRef.current = null;
      setDraggingId(null);
      onLinkEnd();
      setPanReleaseLock(true);
      window.setTimeout(() => setPanReleaseLock(false), 150);
    };
    const clearOnCancel = () => {
      dragRef.current = null;
      setDraggingId(null);
      onLinkEnd();
      setPanReleaseLock(true);
      window.setTimeout(() => setPanReleaseLock(false), 150);
    };
    window.addEventListener('pointerup', clearDrag);
    window.addEventListener('pointercancel', clearOnCancel);
    return () => {
      window.removeEventListener('pointerup', clearDrag);
      window.removeEventListener('pointercancel', clearOnCancel);
    };
  }, [linkDraft, onLinkEnd, onQuickLink]);

  const startDrag = (person: Person, event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.buttons !== 1) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-interactive="true"]')) return;

    dragRef.current = {
      personId: person.id,
      startX: event.clientX,
      startY: event.clientY,
      originX: person.position_x,
      originY: person.position_y
    };
    setDraggingId(person.id);
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    if ((event.buttons & 1) !== 1) {
      dragRef.current = null;
      setDraggingId(null);
      return;
    }

    const dx = (event.clientX - dragRef.current.startX) / scale;
    const dy = (event.clientY - dragRef.current.startY) / scale;
    const nextX = dragRef.current.originX + dx;
    const nextY = dragRef.current.originY + dy;

    onPositionChange(dragRef.current.personId, nextX, nextY, false);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;

    const dx = (event.clientX - dragRef.current.startX) / scale;
    const dy = (event.clientY - dragRef.current.startY) / scale;
    const moved = Math.hypot(dx, dy);

    const nextX = dragRef.current.originX + dx;
    const nextY = dragRef.current.originY + dy;

    onPositionChange(dragRef.current.personId, nextX, nextY, true);
    if (moved > 2) {
      suppressSelectRef.current = true;
      window.setTimeout(() => {
        suppressSelectRef.current = false;
      }, 180);
    }
    dragRef.current = null;
    setDraggingId(null);
  };

  const cancelDrag = () => {
    dragRef.current = null;
    setDraggingId(null);
  };

  return (
    <div ref={viewportRef} className="h-full w-full">
      <TransformWrapper
        ref={transformRef}
        minScale={0.35}
        maxScale={2.2}
        initialScale={0.75}
        centerOnInit
        centerZoomedOut={false}
        panning={{ disabled: draggingId !== null || linkDraft !== null || panReleaseLock }}
        limitToBounds={false}
        wheel={{ step: 0.12 }}
        onTransformed={(_, state) => {
          setScale(state.scale);
          transformStateRef.current = {
            positionX: state.positionX,
            positionY: state.positionY,
            scale: state.scale
          };
          const viewport = viewportRef.current;
          if (viewport && onViewportChange) {
            onViewportChange({
              left: (0 - state.positionX) / state.scale - ORIGIN,
              top: (0 - state.positionY) / state.scale - ORIGIN,
              right: (viewport.clientWidth - state.positionX) / state.scale - ORIGIN,
              bottom: (viewport.clientHeight - state.positionY) / state.scale - ORIGIN,
              scale: state.scale
            });
          }
        }}
      >
        <TransformComponent wrapperClass="!h-full !w-full">
        <div
          className="relative"
          onMouseMove={(event) => {
            if (!linkDraft) return;
            const rect = viewportRef.current?.getBoundingClientRect();
            if (!rect) return;
            const { positionX, positionY, scale: currentScale } = transformStateRef.current;
            const x = (event.clientX - rect.left - positionX) / currentScale;
            const y = (event.clientY - rect.top - positionY) / currentScale;
            setCursorPoint({ x, y });
          }}
          onMouseLeave={() => {
            if (linkDraft) setCursorPoint(null);
          }}
          style={{
            width: BOARD_SIZE,
            height: BOARD_SIZE,
            backgroundColor: 'var(--board-bg)',
            backgroundImage:
              'radial-gradient(circle at center, var(--board-dot) 1px, transparent 1px), linear-gradient(to right, var(--board-line) 1px, transparent 1px), linear-gradient(to bottom, var(--board-line) 1px, transparent 1px)',
            backgroundSize: '28px 28px, 56px 56px, 56px 56px'
          }}
        >
          {viewMode === 'timeline' ? (
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              <line
                x1={ORIGIN - 5000}
                y1={ORIGIN + 60}
                x2={ORIGIN + 5000}
                y2={ORIGIN + 60}
                stroke="#64748b"
                strokeWidth={2}
                strokeOpacity={0.45}
              />
              {persons.map((person) => {
                if (!person.birth_date) return null;
                const birthYear = Number(person.birth_date.slice(0, 4));
                const deathYear = person.death_date ? Number(person.death_date.slice(0, 4)) : new Date().getFullYear();
                const x1 = ORIGIN + person.position_x;
                const x2 = x1 + Math.max(24, (deathYear - birthYear) * 6);
                const y = ORIGIN + person.position_y + CARD_HEIGHT / 2;
                const stroke = person.gender === 'male' ? '#0ea5e9' : person.gender === 'female' ? '#f43f5e' : '#64748b';
                return <line key={`life-${person.id}`} x1={x1} y1={y} x2={x2} y2={y} stroke={stroke} strokeWidth={3} strokeOpacity={0.55} />;
              })}
            </svg>
          ) : null}
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            {lineData.map((line) => {
              const connectedToHover =
                hoveredPersonId !== null && (line.fromId === hoveredPersonId || line.toId === hoveredPersonId);

              const isHighlighted = hoveredLineId === line.id || connectedToHover;
              const targetGender = personMap.get(line.toId)?.gender ?? 'unknown';
              const genderStroke =
                targetGender === 'male' ? '#0ea5e9' : targetGender === 'female' ? '#f43f5e' : '#64748b';
              const parentBranchColor = selectedParentIds.has(line.fromId)
                ? personMap.get(line.fromId)?.gender === 'female'
                  ? '#ec4899'
                  : '#38bdf8'
                : null;

              const stroke =
                line.type === 'spouse'
                  ? line.isDivorced
                    ? '#94a3b8'
                    : '#f59e0b'
                  : parentBranchColor ?? genderStroke;
              const strokeDasharray = line.type === 'spouse' && line.isDivorced ? '8 6' : undefined;

              return (
                <g key={line.id}>
                  <motion.path
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.35 }}
                    d={line.path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 4 : 2.2}
                    strokeOpacity={isHighlighted ? 0.9 : 0.55}
                    strokeDasharray={strokeDasharray}
                    className="pointer-events-auto"
                    onMouseEnter={() => setHoveredLineId(line.id)}
                    onMouseLeave={() => setHoveredLineId(null)}
                  />

                  {line.type === 'spouse' ? (
                    <text
                      x={line.labelX}
                      y={line.labelY}
                      textAnchor="middle"
                      className="fill-amber-700 text-[10px] font-semibold"
                    >
                      {line.isDivorced ? 'Развод' : 'Брак'}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>

          {persons.map((person) => (
            <motion.div
              key={person.id}
              className="absolute"
              animate={{ x: ORIGIN + person.position_x, y: ORIGIN + person.position_y }}
              transition={
                animateCards
                  ? { type: 'spring', stiffness: 220, damping: 30 }
                  : { duration: 0.001, ease: 'linear' }
              }
            >
              <PersonCard
                person={person}
                isSelected={selectedPersonId === person.id || selectedForDeleteIds.has(person.id)}
                relationBadge={relationBadges.get(person.id)}
                onSelect={(personId) => {
                  if (suppressSelectRef.current) return;
                  if (linkDraft && linkDraft.fromId !== personId) {
                    onQuickLink(linkDraft.fromId, personId, linkDraft.mode);
                    onLinkEnd();
                    return;
                  }
                  onSelectPerson(personId);
                }}
                onHover={onHoverPerson}
                onAddRelative={onAddRelative}
                onRelationshipLinkStart={(personId, mode, event) => {
                  if (event.button !== 0) return;
                  onLinkStart(personId, mode);
                }}
                onRelationshipLinkEnd={() => onLinkEnd()}
                onPointerDown={disableDragInTest ? undefined : (event) => startDrag(person, event)}
                onPointerMove={disableDragInTest ? undefined : drag}
                onPointerUp={disableDragInTest ? undefined : finishDrag}
                onPointerCancel={disableDragInTest ? undefined : cancelDrag}
              />
            </motion.div>
          ))}

          {linkDraft && cursorPoint ? (() => {
            const from = personMap.get(linkDraft.fromId);
            if (!from) return null;
            const startX =
              linkDraft.mode === 'parent-of-me'
                ? ORIGIN + from.position_x + CARD_WIDTH / 2
                : linkDraft.mode === 'child-of-me'
                  ? ORIGIN + from.position_x + CARD_WIDTH / 2
                  : ORIGIN + from.position_x + CARD_WIDTH;
            const startY =
              linkDraft.mode === 'parent-of-me'
                ? ORIGIN + from.position_y
                : linkDraft.mode === 'child-of-me'
                  ? ORIGIN + from.position_y + CARD_HEIGHT
                  : ORIGIN + from.position_y + CARD_HEIGHT / 2;
            const endX = cursorPoint.x;
            const endY = cursorPoint.y;
            const cx = (startX + endX) / 2;
            const stroke = linkDraft.mode === 'spouse' ? '#f59e0b' : '#38bdf8';
            return (
              <svg className="pointer-events-none absolute inset-0 h-full w-full">
                <path
                  d={`M ${startX} ${startY} C ${cx} ${startY - 28}, ${cx} ${endY + 28}, ${endX} ${endY}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={3}
                  strokeDasharray="8 6"
                  strokeOpacity={0.95}
                />
              </svg>
            );
          })() : null}
        </div>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
};
