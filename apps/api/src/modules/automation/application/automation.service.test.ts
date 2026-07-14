import { describe, expect, it } from 'vitest';
import { renderTemplate } from '../../notifications/application/notifications.service';
import { BUILT_IN_RECIPES } from './recipes';

describe('automation recipes', () => {
  it('ships at least a dozen built-in recipes', () => {
    expect(BUILT_IN_RECIPES.length).toBeGreaterThanOrEqual(12);
  });

  it('renders template vars', () => {
    expect(renderTemplate('Hi {{customerName}}', { customerName: 'Ananya' })).toBe(
      'Hi Ananya',
    );
  });
});
