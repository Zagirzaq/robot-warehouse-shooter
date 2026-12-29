import * as THREE from 'three';

export function createEnemies(scene, arena) {
    let enemies = [];
    let wave = 1;
    let score = 0;
    let maxEnemiesPerWave = 12;
    let enemiesInWave = 3;
    // Перерыв между волнами в секундах (требование задания — пять).
    const waveBreakTime = 5.0;
    let nextWaveTimer = waveBreakTime;
    // Таймеры отложенного появления роботов: нужны, чтобы уметь их отменять.
    let spawnTimers = [];

    // Стрельба робота: полсекунды целится (глаз светится — это предупреждение игроку),
    // потом выстрел и две секунды перезарядки. Урон за одно попадание задаёт игра — 10.
    const aimTime = 0.5;
    const shotCooldownTime = 2.0;
    const shootingRange = 25.0;

    // Чем ближе робот, тем выше шанс попасть. Урон всегда один и тот же — 10.
    const closeRange = 8.0;      // ближе 8 м — попадает всегда
    const midRange = 16.0;       // от 8 до 16 м — половина выстрелов
    const midHitChance = 0.5;
    const farHitChance = 0.25;   // дальше 16 м — четверть выстрелов

    // Материалы врага-робота
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xaa3333, roughness: 0.4, metalness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xcc6600, roughness: 0.3, metalness: 0.8 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.9 });
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5 });

    function spawnEnemy(x, z) {
        const enemyGroup = new THREE.Group();

        // Тело робота
        const bodyGeo = new THREE.BoxGeometry(0.8, 1.0, 0.5);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.8;
        body.castShadow = true;
        enemyGroup.add(body);

        // Голова робота
        const headGeo = new THREE.BoxGeometry(0.5, 0.4, 0.4);
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.5;
        head.castShadow = true;
        enemyGroup.add(head);

        // Красный сенсор-глаз
        const eyeGeo = new THREE.BoxGeometry(0.3, 0.1, 0.1);
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(0, 1.5, -0.21);
        enemyGroup.add(eye);

        // Ноги / гусеницы
        const limbGeo = new THREE.BoxGeometry(0.3, 0.6, 0.6);
        const leftLimb = new THREE.Mesh(limbGeo, limbMat);
        leftLimb.position.set(-0.3, 0.3, 0);
        leftLimb.castShadow = true;
        enemyGroup.add(leftLimb);

        const rightLimb = new THREE.Mesh(limbGeo, limbMat);
        rightLimb.position.set(0.3, 0.3, 0);
        rightLimb.castShadow = true;
        enemyGroup.add(rightLimb);

        enemyGroup.position.set(x, 0, z);
        scene.add(enemyGroup);

        enemies.push({
            mesh: enemyGroup,
            health: 3,
            speed: 2.5,
            shootCooldown: 0,
            shootPrepTime: 0,
            canSeePlayer: false,
            isDead: false
        });
    }

    function getSpawnPosition() {
        const spawnDistance = 18;
        const angle = Math.random() * Math.PI * 2;
        const distance = spawnDistance + Math.random() * 4;
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;

        // Проверяем, что позиция не внутри ящика
        const testPos = new THREE.Vector3(x, 0, z);
        if (arena.checkCollision(testPos, 0.8)) {
            // Если внутри ящика, пытаемся найти другую позицию
            return getSpawnPosition();
        }

        // Проверяем, что не слишком близко к игроку (игрок в позиции 0, 1.6, 15)
        const distToPlayer = Math.sqrt(x * x + (z - 15) * (z - 15));
        if (distToPlayer < 8) {
            return getSpawnPosition();
        }

        return { x, z };
    }

    function startWave() {
        // Сначала гасим невыполненные появления прошлой волны, иначе они «догонят»
        // игру после перезапуска и роботов станет больше, чем должно быть.
        spawnTimers.forEach(id => clearTimeout(id));
        spawnTimers = [];

        for (let i = 0; i < enemiesInWave; i++) {
            spawnTimers.push(setTimeout(() => {
                const pos = getSpawnPosition();
                spawnEnemy(pos.x, pos.z);
            }, i * 500));
        }
    }

    function update(delta, playerPos, playerCollider) {
        // Сколько попаданий по игроку случилось за этот кадр: игра отнимет по 10 за каждое
        let playerHits = 0;

        // Волны. Пока арена пуста — идёт перерыв перед следующей волной. Как только
        // роботы появились, отсчёт перерыва начинается заново: так он честно считается
        // от момента зачистки и не может «зависнуть» в минусе, как было раньше.
        if (enemies.length === 0) {
            nextWaveTimer -= delta;
            if (nextWaveTimer <= 0) {
                wave++;
                // Волна 1 — три робота, каждая следующая на два больше, но не больше 12
                enemiesInWave = Math.min(3 + (wave - 1) * 2, maxEnemiesPerWave);
                startWave();
                nextWaveTimer = waveBreakTime;
            }
        } else {
            nextWaveTimer = waveBreakTime;
        }

        // Обновление каждого врага
        enemies.forEach((enemy, index) => {
            if (enemy.isDead) return;

            const enemyPos = enemy.mesh.position;
            const dirToPlayer = new THREE.Vector3().subVectors(playerPos, enemyPos);
            dirToPlayer.y = 0;
            const distanceToPlayer = dirToPlayer.length();

            // Проверка видимости игрока через Raycaster
            const raycaster = new THREE.Raycaster();
            const rayDir = dirToPlayer.clone().normalize();
            raycaster.set(enemyPos, rayDir);

            // Получаем преграды от арены (ящики и стены)
            const arenaObstacles = arena.getColliders();
            let playerVisible = true;

            // Проверяем, пересекает ли луч до игрока какую-либо из коробок склада
            for (let i = 0; i < arenaObstacles.length; i++) {
                const box = arenaObstacles[i];
                const ray = raycaster.ray;
                // Простая проверка пересечения луча с AABB ящика
                const targetPoint = new THREE.Vector3();
                if (ray.intersectBox(box, targetPoint)) {
                    const distToBox = enemyPos.distanceTo(targetPoint);
                    if (distToBox < distanceToPlayer) {
                        playerVisible = false;
                        break;
                    }
                }
            }

            // Поворот к игроку
            enemy.mesh.lookAt(playerPos.x, enemyPos.y, playerPos.z);

            const seesPlayer = playerVisible && distanceToPlayer < shootingRange;
            enemy.canSeePlayer = seesPlayer;

            if (enemy.shootCooldown > 0) {
                enemy.shootCooldown -= delta;
            }

            // Целится только тот, кто видит игрока и уже перезарядился
            if (seesPlayer && enemy.shootCooldown <= 0) {
                enemy.shootPrepTime += delta;

                if (enemy.shootPrepTime >= aimTime) {
                    enemy.shootPrepTime = 0;
                    enemy.shootCooldown = shotCooldownTime;

                    // Чем дальше робот, тем хуже он попадает
                    let hitChance = 1.0;
                    if (distanceToPlayer > midRange) hitChance = farHitChance;
                    else if (distanceToPlayer > closeRange) hitChance = midHitChance;

                    if (Math.random() < hitChance) {
                        playerHits++;   // попадание: игра отнимет 10 здоровья
                    }
                }
            } else {
                enemy.shootPrepTime = 0;
            }

            // Глаз светится всё время, пока робот целится — предупреждение игроку
            const eye = enemy.mesh.children[2];
            eye.material = enemy.shootPrepTime > 0 ? eyeGlowMat : eyeMat;

            // Движение к игроку, если не видит или далеко
            if (!enemy.canSeePlayer || distanceToPlayer > 15) {
                dirToPlayer.normalize();
                enemyPos.addScaledVector(dirToPlayer, enemy.speed * delta);
            }
        });

        return playerHits;
    }

    function checkHit(hitMesh) {
        for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (!enemy.isDead) {
                let hit = false;
                enemy.mesh.traverse(child => {
                    if (child === hitMesh) hit = true;
                });
                if (hit) {
                    enemy.health--;
                    if (enemy.health <= 0) {
                        enemy.isDead = true;
                        scene.remove(enemy.mesh);
                        score += 100;
                        enemies.splice(i, 1);
                    }
                    return true;
                }
            }
        }
        return false;
    }

    function getWave() {
        return wave;
    }

    function getScore() {
        return score;
    }

    function getRemainingCount() {
        return enemies.length;
    }

    function reset() {
        enemies.forEach(e => scene.remove(e.mesh));
        enemies = [];
        wave = 1;
        score = 0;
        enemiesInWave = 3;
        nextWaveTimer = waveBreakTime;
        // Новая игра начинается сразу с первой волны — три робота, а не пустая арена
        startWave();
    }

    // Начинаем первую волну
    startWave();

    return {
        update,
        checkHit,
        getWave,
        getScore,
        getRemainingCount,
        reset
    };
}
