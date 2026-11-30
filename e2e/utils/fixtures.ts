// Extiende el test de Playwright con una conexión a MongoDB por worker, necesaria para comprobar
// el estado real de la base de datos desde los tests (por ejemplo, el aforo tras inscripciones simultáneas).
import { test as base, expect } from '@playwright/test';
import { conectar, desconectar } from './bd';

export const test = base.extend<object, { conexionBd: void }>({
  conexionBd: [
    async ({}, use) => {
      await conectar();
      await use();
      await desconectar();
    },
    { scope: 'worker', auto: true },
  ],
});

export { expect };
