import './style.css';
import Phaser from 'phaser';
import { createPhaserConfig } from './config';

window.addEventListener('DOMContentLoaded', () => {
  new Phaser.Game(createPhaserConfig());
});
