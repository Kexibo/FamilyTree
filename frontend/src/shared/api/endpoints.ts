import { authClient } from './client';
import type {
  AuthResponse,
  AuthTokens,
  AutoLayoutResponse,
  Event,
  Person,
  Photo,
  Relationship,
  Subscription,
  Tree,
  TreeDetails,
  User
} from '../../entities/types';

export const api = {
  register: (payload: { email: string; password: string }) =>
    authClient.post<AuthResponse>('/auth/register', payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) =>
    authClient.post<AuthResponse>('/auth/login', payload).then((r) => r.data),
  refresh: (refreshToken: string) =>
    authClient.post<AuthTokens>('/auth/refresh', { refresh_token: refreshToken }).then((r) => r.data),
  me: () => authClient.get<User>('/auth/me').then((r) => r.data),
  logout: (refreshToken?: string) =>
    authClient.post<{ message: string }>('/auth/logout', { refresh_token: refreshToken }).then((r) => r.data),

  listTrees: () => authClient.get<Tree[]>('/trees').then((r) => r.data),
  createTree: (title: string) => authClient.post<Tree>('/trees', { title }).then((r) => r.data),
  getTree: (treeId: number) => authClient.get<TreeDetails>(`/trees/${treeId}`).then((r) => r.data),
  deleteTree: (treeId: number) => authClient.delete(`/trees/${treeId}`).then((r) => r.data),

  listPersons: (treeId: number) => authClient.get<Person[]>(`/trees/${treeId}/persons`).then((r) => r.data),
  createPerson: (treeId: number, payload: Partial<Person>) =>
    authClient.post<Person>(`/trees/${treeId}/persons`, payload).then((r) => r.data),
  updatePerson: (personId: number, payload: Partial<Person>) =>
    authClient.patch<Person>(`/persons/${personId}`, payload).then((r) => r.data),
  deletePerson: (personId: number) => authClient.delete(`/persons/${personId}`).then((r) => r.data),
  updatePersonPosition: (personId: number, x: number, y: number) =>
    authClient.patch<Person>(`/persons/${personId}/position`, { x, y }).then((r) => r.data),

  listRelationships: (treeId: number) =>
    authClient.get<Relationship[]>(`/trees/${treeId}/relationships`).then((r) => r.data),
  createRelationship: (
    treeId: number,
    payload: {
      type: 'parent_child' | 'spouse';
      from_person_id: number;
      to_person_id: number;
      meta?: Record<string, unknown> | null;
    }
  ) => authClient.post<Relationship>(`/trees/${treeId}/relationships`, payload).then((r) => r.data),
  patchRelationship: (relationshipId: number, payload: { meta?: Record<string, unknown> | null }) =>
    authClient.patch<Relationship>(`/relationships/${relationshipId}`, payload).then((r) => r.data),
  deleteRelationship: (relationshipId: number) =>
    authClient.delete(`/relationships/${relationshipId}`).then((r) => r.data),

  listEvents: (personId: number) => authClient.get<Event[]>(`/persons/${personId}/events`).then((r) => r.data),
  createCustomEvent: (personId: number, payload: { event_date?: string; text: string }) =>
    authClient.post<Event>(`/persons/${personId}/events`, payload).then((r) => r.data),
  patchEvent: (eventId: number, payload: { text?: string; event_date?: string; override_text?: string }) =>
    authClient.patch<Event>(`/events/${eventId}`, payload).then((r) => r.data),
  deleteEvent: (eventId: number) => authClient.delete(`/events/${eventId}`).then((r) => r.data),

  listPhotos: (personId: number) => authClient.get<Photo[]>(`/persons/${personId}/photos`).then((r) => r.data),
  uploadPhoto: (personId: number, file: File) => {
    const data = new FormData();
    data.append('file', file);
    return authClient.post<Photo>(`/persons/${personId}/photos`, data).then((r) => r.data);
  },
  deletePhoto: (photoId: number) => authClient.delete(`/photos/${photoId}`).then((r) => r.data),

  autoLayout: (treeId: number) =>
    authClient.post<AutoLayoutResponse>(`/trees/${treeId}/layout/auto`).then((r) => r.data),

  getSubscription: () => authClient.get<Subscription>('/billing/subscription').then((r) => r.data),
  subscribePlaceholder: () =>
    authClient.post<Subscription>('/billing/subscribe-placeholder').then((r) => r.data),

  importArchive: (treeId: number, file: File) => {
    const data = new FormData();
    data.append('file', file);
    return authClient.post('/research/import', data, { params: { tree_id: treeId } }).then((r) => r.data);
  },
  getExternalCandidates: (personId: number) =>
    authClient.get(`/research/candidates/${personId}`).then((r) => r.data),
  getDuplicates: (treeId: number) => authClient.get(`/research/duplicates/${treeId}`).then((r) => r.data),
  getHypotheses: (treeId: number) => authClient.get(`/research/hypotheses/${treeId}`).then((r) => r.data),
  getTimeline: (treeId: number) => authClient.get(`/research/timeline/${treeId}`).then((r) => r.data),
  getSources: (personId: number) => authClient.get(`/research/sources/${personId}`).then((r) => r.data),
  addSource: (personId: number, payload: Record<string, unknown>) =>
    authClient.post(`/research/sources/${personId}`, payload).then((r) => r.data)
};
