import Phaser from 'phaser';
import '@/styles/main.css';
import { createPhaserConfig } from '@/config/gameConfig';
import { BootScene } from '@/scenes/BootScene';
import { GameScene } from '@/scenes/GameScene';
import { MainMenuScene } from '@/scenes/MainMenuScene';

const gameConfig = createPhaserConfig([BootScene, MainMenuScene, GameScene]);

new Phaser.Game(gameConfig);
