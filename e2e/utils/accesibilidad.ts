// Comprobación de accesibilidad con axe-core (WCAG 2.1 A y AA) desde los tests E2E.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

// Analiza la página (o solo el selector indicado) y falla con un resumen legible si hay problemas.
export async function comprobarAccesibilidad(page: Page, incluir?: string): Promise<void> {
  let analisis = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (incluir) analisis = analisis.include(incluir);
  const { violations } = await analisis.analyze();
  const resumen = violations.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(resumen, 'axe-core no debe encontrar problemas de accesibilidad').toEqual([]);
}
