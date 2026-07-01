import './style.css';
import { Game } from './game/Game';
import { UI } from './game/UI';

const ui = new UI();
const game = new Game(ui, ui.canvas);

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyQ') {
    e.preventDefault();
    const quickNav = document.getElementById('quick-nav');
    quickNav?.classList.toggle('hidden');
  }
  if (game.scene === 'start_screen') {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      game.handleStartInput();
    }
  }
});

game.run();
