export type Gender = 'male' | 'female' | 'unknown';
export type DeathDisposition = 'unknown' | 'burial' | 'cremation';
export type RelationshipType = 'parent_child' | 'spouse';
export type EventType = 'system' | 'custom';
export type EventKind = 'birth_of_child' | 'marriage' | 'death' | 'custom';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface User {
  id: number;
  email: string;
  role: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface Tree {
  id: number;
  owner_id: number;
  title: string;
  created_at: string;
}

export interface TreeDetails extends Tree {
  persons_count: number;
  relationships_count: number;
}

export interface Person {
  id: number;
  tree_id: number;
  first_name: string;
  last_name: string;
  maiden_name: string | null;
  middle_name: string | null;
  gender: Gender;
  birth_date: string | null;
  death_date: string | null;
  death_disposition: DeathDisposition;
  burial_place: string | null;
  place: string | null;
  notes: string | null;
  contacts: Record<string, unknown> | null;
  position_x: number;
  position_y: number;
  created_at: string;
  updated_at: string;
}

export interface Relationship {
  id: number;
  tree_id: number;
  type: RelationshipType;
  from_person_id: number;
  to_person_id: number;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export interface Event {
  id: number;
  tree_id: number;
  person_id: number;
  type: EventType;
  event_kind: EventKind;
  event_date: string | null;
  text: string;
  override_text: string | null;
  display_text: string;
  system_key: string | null;
  is_deletable: boolean;
  created_at: string;
}

export interface Photo {
  id: number;
  tree_id: number;
  person_id: number;
  url: string;
  s3_key: string;
  created_at: string;
}

export interface Subscription {
  plan: string;
  status: 'active' | 'inactive' | 'past_due' | 'canceled';
  expires_at: string | null;
}

export interface LayoutNodePosition {
  person_id: number;
  x: number;
  y: number;
}

export interface AutoLayoutResponse {
  updated_positions: LayoutNodePosition[];
}
