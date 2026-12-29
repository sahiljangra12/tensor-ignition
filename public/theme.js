// Runs before the first paint so the chosen theme never flashes.
try { var t = localStorage.getItem('ti-theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* storage blocked: dark is the default */ }
document.documentElement.classList.add('js'); // set early so that phone layouts do not jump
