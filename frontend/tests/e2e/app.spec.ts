import { expect, test } from '@playwright/test';

interface Person {
  id: number;
  tree_id: number;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  gender: 'male' | 'female' | 'unknown';
  birth_date: string | null;
  death_date: string | null;
  place: string | null;
  notes: string | null;
  contacts: Record<string, string> | null;
  position_x: number;
  position_y: number;
  created_at: string;
  updated_at: string;
}

interface Relationship {
  id: number;
  tree_id: number;
  type: 'parent_child' | 'spouse';
  from_person_id: number;
  to_person_id: number;
  meta: Record<string, string> | null;
  created_at: string;
}

test.describe('Family tree board e2e', () => {
  test.beforeEach(async ({ page }) => {
    let treeCounter = 1;
    let personCounter = 100;
    let relationshipCounter = 200;

    const trees: Array<{ id: number; owner_id: number; title: string; created_at: string }> = [];
    const persons: Person[] = [];
    const relationships: Relationship[] = [];

    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const method = request.method();

      if (path.endsWith('/api/auth/login') && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            user: { id: 1, email: 'demo@example.com', role: 'user', created_at: '2026-01-01' },
            tokens: {
              access_token: 'access-token',
              refresh_token: 'refresh-token',
              token_type: 'bearer'
            }
          })
        });
        return;
      }

      if (path.endsWith('/api/auth/refresh') && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            access_token: 'access-token-next',
            refresh_token: 'refresh-token-next',
            token_type: 'bearer'
          })
        });
        return;
      }

      if (path.endsWith('/api/trees') && method === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(trees) });
        return;
      }

      if (path.endsWith('/api/trees') && method === 'POST') {
        const payload = request.postDataJSON() as { title: string };
        const tree = { id: treeCounter++, owner_id: 1, title: payload.title, created_at: new Date().toISOString() };
        trees.push(tree);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(tree) });
        return;
      }

      const personsMatch = path.match(/\/api\/trees\/(\d+)\/persons$/);
      if (personsMatch && method === 'GET') {
        const treeId = Number(personsMatch[1]);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(persons.filter((entry) => entry.tree_id === treeId))
        });
        return;
      }

      if (personsMatch && method === 'POST') {
        const treeId = Number(personsMatch[1]);
        const payload = request.postDataJSON() as Partial<Person>;
        const person: Person = {
          id: personCounter++,
          tree_id: treeId,
          first_name: payload.first_name ?? 'Новый',
          last_name: payload.last_name ?? 'Человек',
          middle_name: payload.middle_name ?? null,
          gender: payload.gender ?? 'unknown',
          birth_date: payload.birth_date ?? null,
          death_date: payload.death_date ?? null,
          place: payload.place ?? null,
          notes: payload.notes ?? null,
          contacts: payload.contacts ?? null,
          position_x: payload.position_x ?? 0,
          position_y: payload.position_y ?? 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        persons.push(person);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(person) });
        return;
      }

      const relListMatch = path.match(/\/api\/trees\/(\d+)\/relationships$/);
      if (relListMatch && method === 'GET') {
        const treeId = Number(relListMatch[1]);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(relationships.filter((entry) => entry.tree_id === treeId))
        });
        return;
      }

      if (relListMatch && method === 'POST') {
        const treeId = Number(relListMatch[1]);
        const payload = request.postDataJSON() as {
          type: 'parent_child' | 'spouse';
          from_person_id: number;
          to_person_id: number;
        };
        const relationship: Relationship = {
          id: relationshipCounter++,
          tree_id: treeId,
          type: payload.type,
          from_person_id: payload.from_person_id,
          to_person_id: payload.to_person_id,
          meta: null,
          created_at: new Date().toISOString()
        };
        relationships.push(relationship);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(relationship) });
        return;
      }

      const eventsMatch = path.match(/\/api\/persons\/(\d+)\/events$/);
      if (eventsMatch && method === 'GET') {
        const personId = Number(eventsMatch[1]);

        const items = relationships
          .filter((entry) => entry.type === 'parent_child' && entry.from_person_id === personId)
          .map((entry, index) => {
            const child = persons.find((person) => person.id === entry.to_person_id);
            const datePart = child?.birth_date ? ` (${new Date(child.birth_date).toLocaleDateString('ru-RU')})` : '';
            return {
              id: 5000 + index,
              tree_id: entry.tree_id,
              person_id: personId,
              type: 'system',
              event_kind: 'birth_of_child',
              event_date: child?.birth_date ?? null,
              text: `Родился сын: ${child?.last_name ?? ''} ${child?.first_name ?? ''}${datePart}`,
              override_text: null,
              display_text: `Родился сын: ${child?.last_name ?? ''} ${child?.first_name ?? ''}${datePart}`,
              system_key: `birth:${entry.id}`,
              is_deletable: false,
              created_at: new Date().toISOString()
            };
          });

        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(items) });
        return;
      }

      const patchPositionMatch = path.match(/\/api\/persons\/(\d+)\/position$/);
      if (patchPositionMatch && method === 'PATCH') {
        const personId = Number(patchPositionMatch[1]);
        const payload = request.postDataJSON() as { x: number; y: number };

        const person = persons.find((entry) => entry.id === personId);
        if (person) {
          person.position_x = payload.x;
          person.position_y = payload.y;
          person.updated_at = new Date().toISOString();
        }

        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(person) });
        return;
      }

      if (path.endsWith('/api/trees/1/layout/auto') && method === 'POST') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ updated_positions: [] }) });
        return;
      }

      if (path.includes('/api/persons/') && path.endsWith('/photos') && method === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
        return;
      }

      if (path.endsWith('/api/billing/subscription') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ plan: 'free', status: 'active', expires_at: null })
        });
        return;
      }

      if (path.endsWith('/api/auth/logout')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'ok' }) });
        return;
      }

      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not found' }) });
    });

    await page.goto('/login');

    await page.fill('input[type="email"]', 'demo@example.com');
    await page.fill('input[type="password"]', 'demo12345');
    await page.getByRole('button', { name: 'Войти' }).click();

    await page.waitForURL('**/');
  });

  test('login -> create tree -> create persons -> connect parent_child -> line and event visible', async ({
    page
  }) => {
    await page.getByRole('button', { name: 'Создать демо-дерево' }).click();

    await page.getByRole('button', { name: 'Создать родственника' }).click();
    await page.getByRole('button', { name: 'Создать родственника' }).click();

    await expect(page.getByTestId('person-card')).toHaveCount(2);

    await page.getByRole('button', { name: 'Линия: родитель → ребёнок' }).click();

    const cards = page.getByTestId('person-card');
    await cards.nth(0).click();
    await cards.nth(1).click();

    await expect(page.locator('svg path')).toHaveCount(1);

    await cards.nth(0).click();
    await page.getByRole('button', { name: 'История / События' }).click();
    await expect(page.getByText('Родился сын')).toBeVisible();
  });

  test('drag card -> position update API called', async ({ page }) => {
    await page.getByRole('button', { name: 'Создать демо-дерево' }).click();
    await page.getByRole('button', { name: 'Создать родственника' }).click();

    const card = page.getByTestId('person-card').first();
    const box = await card.boundingBox();
    if (!box) throw new Error('Card not found for drag');

    const patchRequestPromise = page.waitForRequest(
      (request) =>
        request.method() === 'PATCH' &&
        request.url().includes('/api/persons/') &&
        request.url().includes('/position')
    );

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 80, { steps: 8 });
    await page.mouse.up();

    const patchRequest = await patchRequestPromise;
    expect(patchRequest).toBeTruthy();
  });
});
