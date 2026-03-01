import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PersonCard } from '../PersonCard';
import type { Person } from '../../../entities/types';

const basePerson: Person = {
  id: 1,
  tree_id: 1,
  first_name: 'Иван',
  last_name: 'Петров',
  maiden_name: null,
  middle_name: null,
  gender: 'male',
  birth_date: '2000-02-14',
  death_date: null,
  death_disposition: 'unknown',
  burial_place: null,
  place: null,
  notes: null,
  contacts: null,
  position_x: 0,
  position_y: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z'
};

describe('PersonCard', () => {
  it('renders age for alive and deceased persons correctly', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-14T00:00:00Z'));

    const { rerender } = render(
      <PersonCard
        person={basePerson}
        isSelected={false}
        onSelect={() => undefined}
        onHover={() => undefined}
        onAddRelative={() => undefined}
      />
    );

    expect(screen.getByText(/Возраст: \(26\)/)).toBeInTheDocument();

    rerender(
      <PersonCard
        person={{ ...basePerson, death_date: '2020-02-14', birth_date: '1980-02-14' }}
        isSelected={false}
        onSelect={() => undefined}
        onHover={() => undefined}
        onAddRelative={() => undefined}
      />
    );

    expect(screen.getByText(/Возраст: \(40\)/)).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('applies dimmed style when deathDate is present', () => {
    render(
      <PersonCard
        person={{ ...basePerson, death_date: '2024-01-01' }}
        isSelected={false}
        onSelect={() => undefined}
        onHover={() => undefined}
        onAddRelative={() => undefined}
      />
    );

    const card = screen.getByTestId('person-card');
    expect(card).toHaveClass('grayscale');
  });
});
