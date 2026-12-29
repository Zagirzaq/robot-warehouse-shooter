import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { createArena } from './arena.js';
import { createPlayer } from './player.js';
import { createWeapon } from './weapon.js';
import { createEnemies } from './enemies.js';

// Состояние игры
let scene, camera, renderer, controls;
let player, arena, weapon, enemyManager;
let clock = new THREE.Clock();
let isGameStarted = false;
let isGameOver = false;

// DOM элементы
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const hud = document.getElementById('hud');
const damageFlash = document.getElementById('damage-flash');
const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverStats = document.getElementById('gameover-stats');
const hpVal = document.getElementById('hp-val');
const ammoVal = document.getElementById('ammo-val');
const reloadMsg = document.getElementById('reload-msg');
const waveVal = document.getElementById('wave-val');
const scoreVal = document.getElementById('score-val');
const bossBar = document.getElementById('boss-bar');
const bossFill = document.getElementById('boss-fill');

// Рекорды
let highScore = localStorage.getItem('robotShooterHighScore') || 0;

// Захват мыши с повтором. Chrome отказывает, если игрок только что вышел из режима по Esc:
// запрет держится около секунды. Ждём его и пробуем снова, иначе кнопка «Продолжить» и
// «Ещё раз» выглядят мёртвыми, а каждая неудачная попытка пишет ошибку в консоль.
// Функция на уровне модуля: её вызывает и restartGame(), который объявлен вне init().
function requestMouseLock(attempt = 0) {
    const result = renderer.domElement.requestPointerLock();
    if (result && typeof result.catch === 'function') {
        result.catch(() => {
            if (attempt >= 8) return;
            const delay = attempt === 0 ? 1200 : 250;
            setTimeout(() => requestMouseLock(attempt + 1), delay);
        });
    }
}

function init() {
    // 1. Сцена и камера
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a12);
    scene.fog = new THREE.FogExp2(0x0a0a12, 0.035);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

    // 2. Рендерер
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    // 3. Управление (PointerLockControls)
    controls = new PointerLockControls(camera, renderer.domElement);

    // 4. Инициализация игровых модулей
    arena = createArena(scene);
    player = createPlayer(camera, controls, arena);
    enemyManager = createEnemies(scene, arena);
    weapon = createWeapon(camera, scene, arena, enemyManager);

    // 5. Обработчики событий UI
    startBtn.addEventListener('click', () => {
        requestMouseLock();
    });

    resumeBtn.addEventListener('click', () => {
        requestMouseLock();
    });

    restartBtn.addEventListener('click', () => {
        restartGame();
    });

    controls.addEventListener('lock', () => {
        startScreen.classList.add('hidden');
        pauseScreen.classList.add('hidden');
        gameoverScreen.classList.add('hidden');
        hud.classList.remove('hidden');
        isGameStarted = true;
    });

    controls.addEventListener('unlock', () => {
        if (!isGameOver && isGameStarted) {
            pauseScreen.classList.remove('hidden');
            hud.classList.add('hidden');
            player.stopMovement();
        }
    });

    // Потеря фокуса окна: сброс движения и пауза
    window.addEventListener('blur', () => {
        if (isGameStarted && !isGameOver) {
            player.stopMovement();
            if (controls.isLocked) {
                controls.unlock();
            }
        }
    });

    window.addEventListener('focus', () => {
        if (isGameStarted && !isGameOver && controls.isLocked) {
            // Сбрасываем флаги, чтобы не залипало движение
            player.resetMovementKeys();
        }
    });

    window.addEventListener('resize', onWindowResize);

    // Клик мышкой для стрельбы
    window.addEventListener('mousedown', (e) => {
        if (isGameStarted && !isGameOver && e.button === 0 && controls.isLocked) {
            weapon.shoot(controls);
        }
    });

    // Первый рендер
    renderer.render(scene, camera);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function restartGame() {
    isGameOver = false;
    player.reset();
    enemyManager.reset();
    weapon.reset();
    requestMouseLock();
}

function gameOver() {
    isGameOver = true;
    isGameStarted = false;
    controls.unlock();
    hud.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');

    // Обновляем рекорд
    const currentScore = enemyManager.getScore();
    if (currentScore > highScore) {
        highScore = currentScore;
        localStorage.setItem('robotShooterHighScore', highScore);
        gameoverTitle.textContent = "НОВЫЙ РЕКОРД!";
        gameoverTitle.style.color = "#00ffcc";
    } else {
        gameoverTitle.textContent = "ИГРА ОКОНЧЕНА";
        gameoverTitle.style.color = "#ff3333";
    }

    gameoverStats.innerHTML = `Счет: ${currentScore}<br>Рекорд: ${highScore}`;
}

// Главный игровой цикл
function animate() {
    requestAnimationFrame(animate);

    // Расчет дельта-времени с ограничением до 0.1 с
    let delta = clock.getDelta();
    if (delta > 0.1) {
        delta = 0.1;
    }

    if (isGameStarted && !isGameOver && controls.isLocked) {
        // Обновление игрока
        player.update(delta);
        
        // Обновление оружия
        weapon.update(delta);

        // Обновление врагов и проверка попаданий по игроку
        const playerDamage = enemyManager.update(delta, player.getPosition(), player.getCollider());
        if (playerDamage > 0) {
            player.damage(playerDamage);
            
            // Красная вспышка экрана при уроне
            damageFlash.classList.add('active');
            setTimeout(() => damageFlash.classList.remove('active'), 150);
        }

        // Обновление HUD
        hpVal.textContent = Math.max(0, player.getHealth());
        ammoVal.textContent = weapon.getAmmo();
        reloadMsg.textContent = weapon.isReloading() ? ' (перезарядка...)' : '';
        waveVal.textContent = enemyManager.getWave();
        scoreVal.textContent = enemyManager.getScore();

        // Полоска здоровья босса
        const bossInfo = enemyManager.getBoss();
        if (bossInfo) {
            bossBar.classList.remove('hidden');
            bossFill.style.width = (bossInfo.health / bossInfo.maxHealth * 100) + '%';
        } else {
            bossBar.classList.add('hidden');
        }

        // Проверка условия поражения (здоровье кончилось)
        if (player.getHealth() <= 0) {
            gameOver();
        }
    }

    renderer.render(scene, camera);
}

// Запуск
init();
animate();