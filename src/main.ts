import './style.css';
import { Game } from './game/Game';
import { UI } from './game/UI';

const ui = new UI();
const game = new Game(ui, ui.canvas);

window.addEventListener('keydown', (e) => {
  if (game.scene === 'start_screen' && !game.introShowing) {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      game.startGame();
    } else if (e.code === 'KeyQ') {
      e.preventDefault();
      const quickNav = document.getElementById('quick-nav');
      quickNav?.classList.toggle('hidden');
    }
  }
});

game.run();
