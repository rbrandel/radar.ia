/** Mesma configuração que a página usava no CDN, agora para gerar o styles.css fixo. */
module.exports = {
  content: {
    files: ['./index.html', './app.js', './materia.html', './materia.js', './materias.js', './novidades.js', './admin.html', './admin.js'],
    // A troca do catálogo embutido não deve exigir uma nova compilação.
    transform: {
      html: (html) => html.replace(/<script type="application\/json" id="radar-fallback">[\s\S]*?<\/script>/, '')
    }
  },
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        slate: { 850: '#131c2e', 900: '#0f172a', 950: '#020617' }
      }
    }
  },
  plugins: []
};
