import './style.css';
import { Game } from './game/Game';
import { UI } from './game/UI';

const ui = new UI();
const game = new Game(ui, ui.canvas);

let audioUnlocked = false;

// Unlock audio on first user interaction (click, tap, or keypress)
const unlockAudioOnce = (): void => {
  if (!audioUnlocked) {
    audioUnlocked = true;
    game.unlockAudio();
    // Remove listeners after first interaction
    document.removeEventListener('pointerdown', unlockAudioOnce);
    document.removeEventListener('keydown', handleKeydown);
  }
};

const handleKeydown = (e: KeyboardEvent): void => {
  unlockAudioOnce();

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
};

document.addEventListener('pointerdown', unlockAudioOnce);
window.addEventListener('keydown', handleKeydown);

game.run();
