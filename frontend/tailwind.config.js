/** @type {import('tailwindcss').Config} */
// Los colores de Tailwind apuntan a los tokens de src/styles/tokens.css para que las
// utilidades (bg-marca, text-texto-secundario...) y los componentes usen la misma paleta.
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        marca: {
          DEFAULT: 'var(--color-marca)',
          hover: 'var(--color-marca-hover)',
          suave: 'var(--color-marca-suave-1)',
        },
        fondo: 'var(--color-fondo-pagina)',
        superficie: 'var(--color-superficie)',
        borde: {
          DEFAULT: 'var(--color-borde-tarjeta)',
          control: 'var(--color-borde-control)',
        },
        texto: {
          DEFAULT: 'var(--color-texto)',
          secundario: 'var(--color-texto-secundario)',
          atenuado: 'var(--color-texto-atenuado)',
        },
      },
      borderRadius: {
        control: 'var(--radio-control)',
        tarjeta: 'var(--radio-tarjeta)',
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
