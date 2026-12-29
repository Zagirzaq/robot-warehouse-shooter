import * as THREE from 'three';

export function createRobotManager(scene, arena) {
    let robots = [];
    const maxRobots = 8;

    // Материалы робота
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xaa3333, roughness: 0.4, metalness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xcc6600, roughness: 0.3, metalness: 0.8 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.9 });

    function spawnRobot(x, z) {
        const robotGroup = new THREE.Group();

        // Тело робота
        const bodyGeo = new THREE.BoxGeometry(0.8, 1.0, 0.5);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.8;
        body.castShadow = true;
        robotGroup.add(body);

        // Голова робота
        const headGeo = new THREE.BoxGeometry(0.5, 0.4, 0.4);
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.5;
        head.castShadow = true;
        robotGroup.add(head);

        // Красный сенсор-глаз
        const eyeGeo = new THREE.BoxGeometry(0.3, 0.1, 0.1);
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(0, 1.5, -0.21);
        robotGroup.add(eye);

        // Ноги / гусеницы
        const limbGeo = new THREE.BoxGeometry(0.3, 0.6, 0.6);
        const leftLimb = new THREE.Mesh(limbGeo, limbMat);
        leftLimb.position.set(-0.3, 0.3, 0);
        leftLimb.castShadow = true;
        robotGroup.add(leftLimb);

        const rightLimb = new THREE.Mesh(limbGeo, limbMat);
        rightLimb.position.set(0.3, 0.3, 0);
        rightLimb.castShadow = true;
        robotGroup.add(rightLimb);

        robotGroup.position.set(x, 0, z);
        scene.add(robotGroup);

        robots.push({
            mesh: robotGroup,
            health: 3,
            speed: 3.5,
            attackRange: 1.5,
            attackCooldown: 0
        });
    }

    // Спавн роботов в безопасных точках внутри склада
    function initRobots() {
        const spawnPositions = [
            { x: -10, z: -10 },
            { x: 10, z: -10 },
            { x: -10, z: 10 },
            { x: 10, z: 10 },
            { x: 0, z: -12 },
            { x: 0, z: 12 },
            { x: -12, z: 0 },
            { x: 12, z: 0 }
        ];

        spawnPositions.forEach(pos => {
            spawnRobot(pos.x, pos.z);
        });
    }

    initRobots();

    return {
        update(delta, playerPos, playerCollider) {
            let playerDamaged = false;

            robots.forEach(robot => {
                const robotPos = robot.mesh.position;
                
                // Направление к игроку
                const dir = new THREE.Vector3().subVectors(playerPos, robotPos);
                dir.y = 0; // Движение по плоскости
                const distance = dir.length();

                // Поворот робота лицом к игроку
                robot.mesh.lookAt(playerPos.x, robotPos.y, playerPos.z);

                // Движение к игроку, если не слишком близко
                if (distance > robot.attackRange) {
                    dir.normalize();
                    robotPos.addScaledVector(dir, robot.speed * delta);
                } else {
                    // Атака игрока при сближении
                    robot.attackCooldown -= delta;
                    if (robot.attackCooldown <= 0) {
                        robot.attackCooldown = 1.5; // Атака раз в 1.5 секунды
                        playerDamaged = true;
                    }
                }
            });

            return playerDamaged;
        },

        checkHitObject(hitMesh) {
            // Находим какого робота подбили по конкретному мешу
            const robotObj = robots.find(r => {
                let found = false;
                r.mesh.traverse(child => {
                    if (child === hitMesh) found = true;
                });
                return found;
            });

            if (robotObj) {
                robotObj.health -= 1;
                
                // Эффект вспышки при попадании (кратковременная подсветка)
                hitMesh.material.emissive = new THREE.Color(0xffffff);
                setTimeout(() => {
                    if (hitMesh.material) hitMesh.material.emissive = new THREE.Color(0x000000);
                }, 100);

                // Если здоровье робота кончилось — удаляем
                if (robotObj.health <= 0) {
                    scene.remove(robotObj.mesh);
                    robots = robots.filter(r => r !== robotObj);
                }
                return true;
            }
            return false;
        },

        getRemainingCount() {
            return robots.length;
        },

        isVictory() {
            return robots.length === 0;
        },

        reset() {
            // Удаляем старых роботов со сцены
            robots.forEach(r => scene.remove(r.mesh));
            robots = [];
            initRobots();
        }
    };
}
