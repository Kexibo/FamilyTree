import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TreePage } from '../TreePage';
import { api } from '../../shared/api/endpoints';

vi.mock('../../shared/api/endpoints', () => ({
  api: {
    listTrees: vi.fn(),
    createTree: vi.fn(),
    getTree: vi.fn(),
    deleteTree: vi.fn(),
    listPersons: vi.fn(),
    createPerson: vi.fn(),
    updatePerson: vi.fn(),
    deletePerson: vi.fn(),
    updatePersonPosition: vi.fn(),
    listRelationships: vi.fn(),
    createRelationship: vi.fn(),
    patchRelationship: vi.fn(),
    deleteRelationship: vi.fn(),
    listEvents: vi.fn(),
    createCustomEvent: vi.fn(),
    patchEvent: vi.fn(),
    deleteEvent: vi.fn(),
    listPhotos: vi.fn(),
    uploadPhoto: vi.fn(),
    deletePhoto: vi.fn(),
    autoLayout: vi.fn(),
    getSubscription: vi.fn(),
    subscribePlaceholder: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    me: vi.fn(),
    logout: vi.fn()
  }
}));

const apiMock = api as unknown as {
  listTrees: ReturnType<typeof vi.fn>;
  listPersons: ReturnType<typeof vi.fn>;
  listRelationships: ReturnType<typeof vi.fn>;
  listEvents: ReturnType<typeof vi.fn>;
  listPhotos: ReturnType<typeof vi.fn>;
};

describe('TreePage integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    apiMock.listTrees.mockResolvedValue([{ id: 1, owner_id: 1, title: 'Tree', created_at: '2026-01-01' }]);
    apiMock.listPersons.mockResolvedValue([
      {
        id: 100,
        tree_id: 1,
        first_name: 'Иван',
        last_name: 'Петров',
        maiden_name: null,
        middle_name: null,
        gender: 'male',
        birth_date: '1980-01-01',
        death_date: null,
        death_disposition: 'unknown',
        burial_place: null,
        place: null,
        notes: null,
        contacts: null,
        position_x: 0,
        position_y: 0,
        created_at: '2026-01-01',
        updated_at: '2026-01-01'
      }
    ]);
    apiMock.listRelationships.mockResolvedValue([]);
    apiMock.listEvents.mockResolvedValue([]);
    apiMock.listPhotos.mockResolvedValue([]);
  });

  it('opens side panel when person card is clicked', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <TreePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => expect(screen.getByTestId('person-card')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('person-card'));

    expect(await screen.findByTestId('side-panel')).toBeInTheDocument();
  });
});
