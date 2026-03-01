import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useState } from 'react';

import type { Person } from '../../entities/types';
import type { Relationship } from '../../entities/types';
import { api } from '../../shared/api/endpoints';
import { Button } from '../../shared/ui/Button';
import { Tabs } from '../../shared/ui/Tabs';
import { fullName } from '../../shared/utils/date';
import { EventsTab } from './components/EventsTab';
import { PhotosTab } from './components/PhotosTab';
import { ProfileTab } from './components/ProfileTab';

interface SidePanelProps {
  person: Person;
  persons: Person[];
  relationships: Relationship[];
  onCreateSuggestedFather: (personId: number) => Promise<void>;
  onClose: () => void;
  onPersonUpdated: (nextPerson: Person) => void;
  onPersonDeleted: (personId: number) => void;
}

const tabItems = [
  { value: 'profile', label: 'Профиль' },
  { value: 'events', label: 'История / События' },
  { value: 'photos', label: 'Фотографии' }
];

export const SidePanel = ({
  person,
  persons,
  relationships,
  onCreateSuggestedFather,
  onClose,
  onPersonUpdated,
  onPersonDeleted
}: SidePanelProps) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('profile');

  const eventsQuery = useQuery({
    queryKey: ['events', person.id],
    queryFn: () => api.listEvents(person.id)
  });

  const photosQuery = useQuery({
    queryKey: ['photos', person.id],
    queryFn: () => api.listPhotos(person.id)
  });

  const updatePersonMutation = useMutation({
    mutationFn: (payload: Partial<Person>) => api.updatePerson(person.id, payload),
    onSuccess: (updatedPerson) => {
      onPersonUpdated(updatedPerson);
      void queryClient.invalidateQueries({ queryKey: ['persons', person.tree_id] });
    }
  });

  const deletePersonMutation = useMutation({
    mutationFn: () => api.deletePerson(person.id),
    onSuccess: () => {
      onPersonDeleted(person.id);
      onClose();
    }
  });

  const createRelationshipMutation = useMutation({
    mutationFn: (payload: {
      type: 'parent_child' | 'spouse';
      from_person_id: number;
      to_person_id: number;
      meta?: Record<string, unknown> | null;
    }) => api.createRelationship(person.tree_id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['relationships', person.tree_id] });
      void queryClient.invalidateQueries({ queryKey: ['persons', person.tree_id] });
    }
  });

  const patchRelationshipMutation = useMutation({
    mutationFn: (args: { relationshipId: number; payload: { meta?: Record<string, unknown> | null } }) =>
      api.patchRelationship(args.relationshipId, args.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['relationships', person.tree_id] });
      void queryClient.invalidateQueries({ queryKey: ['persons', person.tree_id] });
    }
  });

  const deleteRelationshipMutation = useMutation({
    mutationFn: (relationshipId: number) => api.deleteRelationship(relationshipId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['relationships', person.tree_id] });
      void queryClient.invalidateQueries({ queryKey: ['persons', person.tree_id] });
    }
  });

  const createEventMutation = useMutation({
    mutationFn: (payload: { text: string; event_date?: string }) => api.createCustomEvent(person.id, payload),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['events', person.id] })
  });

  const patchEventMutation = useMutation({
    mutationFn: (args: { eventId: number; payload: { text?: string; event_date?: string; override_text?: string } }) =>
      api.patchEvent(args.eventId, args.payload),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['events', person.id] })
  });

  const deleteEventMutation = useMutation({
    mutationFn: (eventId: number) => api.deleteEvent(eventId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['events', person.id] })
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: (file: File) => api.uploadPhoto(person.id, file),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['photos', person.id] })
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId: number) => api.deletePhoto(photoId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['photos', person.id] })
  });

  return (
    <motion.aside
      initial={{ x: 380, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 380, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
      className="absolute right-0 top-0 z-30 h-full w-[380px] overflow-hidden border-l border-slate-200 bg-white/98 p-4 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/98"
      data-testid="side-panel"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Карточка персоны</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">{fullName(person)}</h2>
        </div>
        <Button variant="ghost" className="px-2" onClick={onClose}>
          <X size={18} />
        </Button>
      </div>

      <div className="mt-4">
        <Tabs value={activeTab} onChange={setActiveTab} items={tabItems} />
      </div>

      <div className="mt-4 h-[calc(100%-112px)] overflow-y-auto pb-24 pr-1">
        {activeTab === 'profile' ? (
            <ProfileTab
              person={person}
              persons={persons}
              relationships={relationships}
              onSave={async (payload) => {
                await updatePersonMutation.mutateAsync(payload);
              }}
              onDeletePerson={async () => {
                await deletePersonMutation.mutateAsync();
              }}
              onCreateRelationship={async (payload) => {
                await createRelationshipMutation.mutateAsync(payload);
              }}
              onPatchRelationship={async (relationshipId, payload) => {
                await patchRelationshipMutation.mutateAsync({ relationshipId, payload });
              }}
              onDeleteRelationship={async (relationshipId) => {
                await deleteRelationshipMutation.mutateAsync(relationshipId);
              }}
              onCreateSuggestedFather={async () => {
                await onCreateSuggestedFather(person.id);
              }}
            />
        ) : null}

        {activeTab === 'events' ? (
          <EventsTab
            events={eventsQuery.data ?? []}
            onCreateCustom={async (payload) => {
              await createEventMutation.mutateAsync(payload);
            }}
            onDeleteCustom={async (eventId) => {
              await deleteEventMutation.mutateAsync(eventId);
            }}
            onPatchEvent={async (eventId, payload) => {
              await patchEventMutation.mutateAsync({ eventId, payload });
            }}
          />
        ) : null}

        {activeTab === 'photos' ? (
          <PhotosTab
            photos={photosQuery.data ?? []}
            onUpload={async (file) => {
              await uploadPhotoMutation.mutateAsync(file);
            }}
            onDelete={async (photoId) => {
              await deletePhotoMutation.mutateAsync(photoId);
            }}
          />
        ) : null}
      </div>
    </motion.aside>
  );
};
