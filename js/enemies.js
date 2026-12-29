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
    // Первая волна выпускается не при загрузке страницы, а когда игрок начал игру
    let firstWaveStarted = false;

    // Константы босса
    const BOSS_WAVE = 5;
    const BOSS_HEALTH = 20;
    const BOSS_SPEED = 1.5;
    const BOSS_SCORE = 500;
    const BOSS_SCALE = 2.2;
    const BOSS_RADIUS = 1.2;

    // Стрельба обычного робота
    const aimTime = 0.5;
    const shotCooldownTime = 2.0;
    const shootingRange = 25.0;

    // Стрельба босса: очередь из 3 выстрелов
    const bossAimTime = 0.8;
    const bossBurstShots = 3;
    const bossBurstInterval = 0.15;
    const bossBurstCooldown = 3.0;
    const bossShotDamage = 8;

    // Ударная волна босса
    const bossWaveRange = 5.0;
    const bossWaveCooldownTime = 4.0;
    const bossWaveChargeTime = 0.7;
    const bossWaveDamage = 18;
    const bossWaveExpandTime = 0.4;
    const bossWaveMaxRadius = 5.0;

    // Чем ближе робот, тем выше шанс попасть.
    const closeRange = 8.0;      // ближе 8 м — попадает всегда
    const midRange = 16.0;       // от 8 до 16 м — половина выстрелов
    const midHitChance = 0.5;
    const farHitChance = 0.25;   // дальше 16 м — четверть выстрелов

    // Материалы врага-робота
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xaa3333, roughness: 0.4, metalness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xcc6600, roughness: 0.3, metalness: 0.8 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.9 });
    // Светящийся глаз: emissive есть только у MeshStandardMaterial
    const eyeGlowMat = new THREE.MeshStandardMaterial({
        color: 0xff2200, emissive: 0xff2200, emissiveIntensity: 1.5, roughness: 0.4
    });

    // Материалы босса
    const bossBodyMat = new THREE.MeshStandardMaterial({ color: 0x445566, roughness: 0.3, metalness: 0.8 });
    const bossHeadMat = new THREE.MeshStandardMaterial({ color: 0x556677, roughness: 0.3, metalness: 0.8 });
    const bossEyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const bossEyeGlowMat = new THREE.MeshStandardMaterial({
        color: 0xff4400, emissive: 0xff4400, emissiveIntensity: 2.0, roughness: 0.3
    });
    const bossShoulderMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.4, metalness: 0.9 });

    // Материал для кольца ударной волны
    const waveRingMat = new THREE.MeshBasicMaterial({
        color: 0xff6600, side: THREE.DoubleSide, transparent: true, opacity: 0.6
    });

    function spawnEnemy(x, z, isBoss = false) {
        const enemyGroup = new THREE.Group();

        if (isBoss) {
            // Модель босса: увеличенный робот с плечами и большим глазом
            enemyGroup.scale.setScalar(BOSS_SCALE);

            // Тело босса
            const bodyGeo = new THREE.BoxGeometry(0.8, 1.0, 0.5);
            const body = new THREE.Mesh(bodyGeo, bossBodyMat);
            body.position.y = 0.8;
            body.castShadow = true;
            enemyGroup.add(body);

            // Голова босса
            const headGeo = new THREE.BoxGeometry(0.5, 0.4, 0.4);
            const head = new THREE.Mesh(headGeo, bossHeadMat);
            head.position.y = 1.5;
            head.castShadow = true;
            enemyGroup.add(head);

            // Глаз босса — крупнее и ярче
            const eyeGeo = new THREE.BoxGeometry(0.5, 0.2, 0.15);
            const eye = new THREE.Mesh(eyeGeo, bossEyeMat);
            eye.position.set(0, 1.5, -0.21);
            enemyGroup.add(eye);

            // Плечи босса — кубики по бокам на высоте ~1.6
            const shoulderGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
            const leftShoulder = new THREE.Mesh(shoulderGeo, bossShoulderMat);
            leftShoulder.position.set(-0.65, 1.6, 0);
            leftShoulder.castShadow = true;
            enemyGroup.add(leftShoulder);

            const rightShoulder = new THREE.Mesh(shoulderGeo, bossShoulderMat);
            rightShoulder.position.set(0.65, 1.6, 0);
            rightShoulder.castShadow = true;
            enemyGroup.add(rightShoulder);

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
                health: BOSS_HEALTH,
                maxHealth: BOSS_HEALTH,
                speed: BOSS_SPEED,
                shootCooldown: 0,
                shootPrepTime: 0,
                canSeePlayer: false,
                avoidSide: 0,
                stuckTime: 0,
                isDead: false,
                isBoss: true,
                score: BOSS_SCORE,
                radius: BOSS_RADIUS,
                // Параметры стрельбы босса
                bossBurstShotsLeft: 0,
                bossBurstTimer: 0,
                bossWaveCooldown: 0,
                bossWaveChargeTime: 0,
                bossWaveCharging: false,
                bossWaveRing: null
            });
        } else {
            // Обычный робот
            const bodyGeo = new THREE.BoxGeometry(0.8, 1.0, 0.5);
            const body = new THREE.Mesh(bodyGeo, bodyMat);
            body.position.y = 0.8;
            body.castShadow = true;
            enemyGroup.add(body);

            const headGeo = new THREE.BoxGeometry(0.5, 0.4, 0.4);
            const head = new THREE.Mesh(headGeo, headMat);
            head.position.y = 1.5;
            head.castShadow = true;
            enemyGroup.add(head);

            const eyeGeo = new THREE.BoxGeometry(0.3, 0.1, 0.1);
            const eye = new THREE.Mesh(eyeGeo, eyeMat);
            eye.position.set(0, 1.5, -0.21);
            enemyGroup.add(eye);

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
                maxHealth: 3,
                speed: 2.5,
                shootCooldown: 0,
                shootPrepTime: 0,
                canSeePlayer: false,
                avoidSide: 0,
                stuckTime: 0,
                isDead: false,
                isBoss: false,
                score: 100,
                radius: 0.5
            });
        }
    }

    function getSpawnPosition(isBoss = false) {
        const spawnDistance = isBoss ? 20 : 18;
        const minDistToPlayer = isBoss ? 14 : 8;
        const angle = Math.random() * Math.PI * 2;
        const distance = spawnDistance + Math.random() * 4;
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;

        // Проверяем, что позиция не внутри ящика
        const testRadius = isBoss ? 1.5 : 0.8;
        const testPos = new THREE.Vector3(x, 0, z);
        if (arena.checkCollision(testPos, testRadius)) {
            // Если внутри ящика, пытаемся найти другую позицию
            return getSpawnPosition(isBoss);
        }

        // Проверяем, что не слишком близко к игроку
        const distToPlayer = Math.sqrt(x * x + (z - 15) * (z - 15));
        if (distToPlayer < minDistToPlayer) {
            return getSpawnPosition(isBoss);
        }

        return { x, z };
    }

    function startWave() {
        // Сначала гасим невыполненные появления прошлой волны, иначе они «догонят»
        // игру после перезапуска и роботов станет больше, чем должно быть.
        spawnTimers.forEach(id => clearTimeout(id));
        spawnTimers = [];

        if (wave === BOSS_WAVE) {
            // Спавн босса
            const bossPos = getSpawnPosition(true);
            spawnTimers.push(setTimeout(() => {
                spawnEnemy(bossPos.x, bossPos.z, true);
            }, 500));

            // Обычные роботы: босс + (maxEnemiesPerWave - 1) максимум
            const regularCount = Math.min(enemiesInWave - 1, maxEnemiesPerWave - 1);
            for (let i = 0; i < regularCount; i++) {
                spawnTimers.push(setTimeout(() => {
                    const pos = getSpawnPosition(false);
                    spawnEnemy(pos.x, pos.z, false);
                }, 1000 + i * 500));
            }
        } else {
            for (let i = 0; i < enemiesInWave; i++) {
                spawnTimers.push(setTimeout(() => {
                    const pos = getSpawnPosition(false);
                    spawnEnemy(pos.x, pos.z, false);
                }, i * 500));
            }
        }
    }

    function update(delta, playerPos, playerCollider) {
        // Суммарный урон игроку за кадр
        let playerDamage = 0;

        // Первую волну выпускаем при первом же обновлении, то есть когда игрок начал игру.
        // Раньше роботы стояли на арене ещё на стартовом экране.
        if (!firstWaveStarted) {
            firstWaveStarted = true;
            startWave();
        }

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

            // Глаз босса (индекс 2 у босса — глаз, как и у обычного робота)
            const eye = enemy.mesh.children[2];

            if (enemy.isBoss) {
                // === ЛОГИКА БОССА ===
                
                // Обновление таймеров босса
                if (enemy.bossBurstTimer > 0) enemy.bossBurstTimer -= delta;
                if (enemy.bossWaveCooldown > 0) enemy.bossWaveCooldown -= delta;

                // Ударная волна: заряжается 0.7 с и срабатывает в тот кадр, когда зарядка
                // перешла через ноль. Раньше выстрел ждал условие «остаток <= длины кадра»:
                // при разном времени кадра зарядка проскакивала ноль и волна не срабатывала.
                if (enemy.bossWaveCharging) {
                    enemy.bossWaveChargeTime -= delta;
                } else if (distanceToPlayer < bossWaveRange && enemy.bossWaveCooldown <= 0) {
                    enemy.bossWaveCharging = true;
                    enemy.bossWaveChargeTime = bossWaveChargeTime;
                }

                if (enemy.bossWaveCharging && enemy.bossWaveChargeTime <= 0) {
                    // Зарядка только что закончилась — выпускаем ударную волну
                    enemy.bossWaveCharging = false;
                    enemy.bossWaveChargeTime = 0;
                    playerDamage += bossWaveDamage;

                    // Создаём кольцо ударной волны
                    const ringGeo = new THREE.RingGeometry(1, 1.1, 32);
                    const ring = new THREE.Mesh(ringGeo, waveRingMat.clone());
                    ring.rotation.x = -Math.PI / 2;
                    ring.position.set(enemyPos.x, 0.1, enemyPos.z);
                    scene.add(ring);

                    enemy.bossWaveRing = {
                        mesh: ring,
                        geometry: ringGeo,
                        material: ring.material,
                        expandTime: 0,
                        maxTime: bossWaveExpandTime,
                        startRadius: 1,
                        endRadius: bossWaveMaxRadius
                    };

                    enemy.bossWaveCooldown = bossWaveCooldownTime;
                }

                // Анимация расширения кольца
                if (enemy.bossWaveRing) {
                    const ringData = enemy.bossWaveRing;
                    ringData.expandTime += delta;
                    const progress = Math.min(ringData.expandTime / ringData.maxTime, 1);
                    const currentRadius = ringData.startRadius + (ringData.endRadius - ringData.startRadius) * progress;
                    ringData.mesh.scale.setScalar(currentRadius / ringData.startRadius);
                    ringData.material.opacity = 0.6 * (1 - progress);

                    if (progress >= 1) {
                        scene.remove(ringData.mesh);
                        ringData.geometry.dispose();
                        ringData.material.dispose();
                        enemy.bossWaveRing = null;
                    }
                }

                // Глаз светится во время зарядки ударной волны или прицеливания
                const isCharging = enemy.bossWaveCharging;
                const isAiming = enemy.shootPrepTime > 0;
                eye.material = (isCharging || isAiming) ? bossEyeGlowMat : bossEyeMat;

                // Очередь выстрелов босса
                if (enemy.bossBurstShotsLeft > 0) {
                    if (enemy.bossBurstTimer <= 0) {
                        // Выстрел
                        let hitChance = 1.0;
                        if (distanceToPlayer > midRange) hitChance = farHitChance;
                        else if (distanceToPlayer > closeRange) hitChance = midHitChance;

                        if (Math.random() < hitChance) {
                            playerDamage += bossShotDamage;
                        }

                        enemy.bossBurstShotsLeft--;
                        if (enemy.bossBurstShotsLeft > 0) {
                            enemy.bossBurstTimer = bossBurstInterval;
                        } else {
                            // Очередь закончилась — перезарядка
                            enemy.shootCooldown = bossBurstCooldown;
                        }
                    }
                } else if (enemy.shootCooldown > 0) {
                    enemy.shootCooldown -= delta;
                } else if (seesPlayer && !enemy.bossWaveCharging) {
                    // Начинаем новую очередь
                    enemy.shootPrepTime += delta;

                    if (enemy.shootPrepTime >= bossAimTime) {
                        enemy.shootPrepTime = 0;
                        enemy.bossBurstShotsLeft = bossBurstShots;
                        enemy.bossBurstTimer = 0; // Первый выстрел сразу
                    }
                } else {
                    enemy.shootPrepTime = 0;
                }

                // Движение босса: идёт к игроку только если не видит ИЛИ расстояние > 20
                if (!enemy.canSeePlayer || distanceToPlayer > 20) {
                    dirToPlayer.normalize();
                    const step = enemy.speed * delta;
                    const dirX = dirToPlayer.x;
                    const dirZ = dirToPlayer.z;
                    const robotRadius = enemy.radius;
                    const stepX = dirX * step;
                    const stepZ = dirZ * step;
                    const freeAt = (x, z) => !arena.checkCollision(new THREE.Vector3(x, 0, z), robotRadius);

                    if (freeAt(enemyPos.x + stepX, enemyPos.z + stepZ)) {
                        enemyPos.x += stepX;
                        enemyPos.z += stepZ;
                        enemy.stuckTime = 0;
                    } else {
                        if (!enemy.avoidSide) enemy.avoidSide = Math.random() < 0.5 ? -1 : 1;
                        const side = enemy.avoidSide;
                        const moved = (dx, dz) => {
                            enemyPos.x += dx;
                            enemyPos.z += dz;
                            enemy.stuckTime = 0;
                        };

                        if (freeAt(enemyPos.x + side * step, enemyPos.z)) {
                            moved(side * step, 0);
                        } else if (freeAt(enemyPos.x, enemyPos.z - side * step)) {
                            moved(0, -side * step);
                        } else if (freeAt(enemyPos.x + stepX, enemyPos.z)) {
                            moved(stepX, 0);
                        } else if (freeAt(enemyPos.x, enemyPos.z + stepZ)) {
                            moved(0, stepZ);
                        } else {
                            enemy.stuckTime += delta;
                            if (enemy.stuckTime > 1.0) {
                                enemy.avoidSide = -enemy.avoidSide;
                                enemy.stuckTime = 0;
                            }
                        }
                    }
                }
            } else {
                // === ЛОГИКА ОБЫЧНОГО РОБОТА ===
                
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
                            playerDamage += 10;   // попадание обычного робота: 10 урона
                        }
                    }
                } else {
                    enemy.shootPrepTime = 0;
                }

                // Глаз светится всё время, пока робот целится — предупреждение игроку
                eye.material = enemy.shootPrepTime > 0 ? eyeGlowMat : eyeMat;

                // Движение к игроку, если не видит или далеко (> 15м для обычных)
                if (!enemy.canSeePlayer || distanceToPlayer > 15) {
                    dirToPlayer.normalize();
                    const step = enemy.speed * delta;
                    const dirX = dirToPlayer.x;
                    const dirZ = dirToPlayer.z;
                    const robotRadius = enemy.radius;
                    const stepX = dirX * step;
                    const stepZ = dirZ * step;
                    const freeAt = (x, z) => !arena.checkCollision(new THREE.Vector3(x, 0, z), robotRadius);

                    if (freeAt(enemyPos.x + stepX, enemyPos.z + stepZ)) {
                        enemyPos.x += stepX;
                        enemyPos.z += stepZ;
                        enemy.stuckTime = 0;
                    } else {
                        if (!enemy.avoidSide) enemy.avoidSide = Math.random() < 0.5 ? -1 : 1;
                        const side = enemy.avoidSide;
                        const moved = (dx, dz) => {
                            enemyPos.x += dx;
                            enemyPos.z += dz;
                            enemy.stuckTime = 0;
                        };

                        if (freeAt(enemyPos.x + side * step, enemyPos.z)) {
                            moved(side * step, 0);
                        } else if (freeAt(enemyPos.x, enemyPos.z - side * step)) {
                            moved(0, -side * step);
                        } else if (freeAt(enemyPos.x + stepX, enemyPos.z)) {
                            moved(stepX, 0);
                        } else if (freeAt(enemyPos.x, enemyPos.z + stepZ)) {
                            moved(0, stepZ);
                        } else {
                            enemy.stuckTime += delta;
                            if (enemy.stuckTime > 1.0) {
                                enemy.avoidSide = -enemy.avoidSide;
                                enemy.stuckTime = 0;
                            }
                        }
                    }
                }
            }
        });

        return playerDamage;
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
                        // Удаляем кольцо ударной волны, если босс мёртв
                        if (enemy.isBoss && enemy.bossWaveRing) {
                            scene.remove(enemy.bossWaveRing.mesh);
                            enemy.bossWaveRing.geometry.dispose();
                            enemy.bossWaveRing.material.dispose();
                            enemy.bossWaveRing = null;
                        }
                        scene.remove(enemy.mesh);
                        score += enemy.score;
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

    function getBoss() {
        for (const enemy of enemies) {
            if (enemy.isBoss && !enemy.isDead) {
                return { health: enemy.health, maxHealth: enemy.maxHealth };
            }
        }
        return null;
    }

    function reset() {
        enemies.forEach(e => {
            scene.remove(e.mesh);
            // Удаляем кольца ударных волн боссов
            if (e.isBoss && e.bossWaveRing) {
                scene.remove(e.bossWaveRing.mesh);
                e.bossWaveRing.geometry.dispose();
                e.bossWaveRing.material.dispose();
            }
        });
        enemies = [];
        wave = 1;
        score = 0;
        enemiesInWave = 3;
        nextWaveTimer = waveBreakTime;
        // Новая игра начинается сразу с первой волны — три робота, а не пустая арена
        firstWaveStarted = true;
        startWave();
    }

    return {
        update,
        checkHit,
        getWave,
        getScore,
        getRemainingCount,
        getBoss,
        reset
    };
}
