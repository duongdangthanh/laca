/** Design tokens lấy từ design/Laca Team App.dc.html */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pink: { DEFAULT: '#F1105B', hover: '#D30C4E', shadow: '#B00944', text: '#C40D4B', soft: '#FDE7EE', softer: '#FFF5F8', border: '#F9BFD3', light: '#FF6EA0', pale: '#FF9BBD', deep: '#B00B45' },
        ink: { DEFAULT: '#14161B', 2: '#22252C', 3: '#2A2D34' },
        paper: { DEFAULT: '#FAF8F8', 2: '#F7F5F5', 3: '#F2F0F0', 4: '#EFEAEC', footer: '#F5F2F2' },
        line: { DEFAULT: '#E7E3E3', soft: '#EDEAEA', faint: '#F1EFEF', strong: '#DCD8D8' },
        muted: { DEFAULT: '#6E7076', 2: '#4B4D53', 3: '#585A60', 4: '#93949A', 5: '#A5A6AC', 6: '#3F4146' },
        win: { DEFAULT: '#15803D', bg: '#E7F6EC', border: '#A9DCBB' },
        danger: { DEFAULT: '#B42318', bg: '#FDEBEA', border: '#E7C9C6' },
        warn: { DEFAULT: '#A9520A', bg: '#FFF3E6', border: '#F3D8B4', text: '#7A4A08' },
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        btn: '0 2px 0 #B00944',
        'btn-lg': '0 3px 0 #B00944',
        card: '0 10px 26px rgba(20,22,27,0.08)',
      },
    },
  },
  plugins: [],
};
