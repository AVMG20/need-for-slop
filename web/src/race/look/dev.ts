// Dev previews of the look: http://localhost:5173/look.html?view=world|studio
const app = document.getElementById('app')!
const q = new URLSearchParams(location.search)
if (q.get('view') === 'studio') void import('./devStudio').then(m => m.runStudio(app, q))
else void import('./devWorld').then(m => m.runWorld(app, q))
