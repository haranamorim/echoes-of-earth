import './style.css';
import { Game } from './game/Game';
import { UI } from './game/UI';

const ui = new UI();
const game = new Game(ui, ui.canvas);

window.addEventListener('keydown', (e) => {
  if (game.scene !== 'start_screen') return;
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    game.startGame();
  }
});

game.run();
