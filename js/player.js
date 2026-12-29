import * as THREE from 'three';

export function createPlayer(camera, controls, arena) {
    // Точка старта: свободное место у южной стены, 1.5 м от ящика в (0, 14).
    // Раньше здесь было (0, 1.6, 15) — ровно на краю этого ящика: проверка столкновений
    // не учитывает высоту, поэтому игрок не мог сдвинуться ни на шаг.
    const spawnPoint = new THREE.Vector3(0, 1.6, 16.5);
    camera.position.copy(spawnPoint);

    let health = 100;
    const playerRadius = 0.5;
    const playerHeight = 1.6;

    // Физика движения
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();

    let moveForward = false;
    let moveBackward = false;
    let moveLeft = false;
    let moveRight = false;
    let isRunning = false;
    let canJump = false;

    const gravity = 30.0;
    // Прыжка хватает, чтобы заскочить на ящик высотой 3 метра: камера поднимается
    // с 1.6 до ~5.1, а для ящика в 3 м нужно 4.6
    const jumpSpeed = 15.0;
    let verticalVelocity = 0;
    let currentHeight = playerHeight;

    const onKeyDown = (event) => {
        switch (event.code) {
            case 'KeyW': moveForward = true; break;
            case 'KeyS': moveBackward = true; break;
            case 'KeyA': moveLeft = true; break;
            case 'KeyD': moveRight = true; break;
            case 'ShiftLeft':
            case 'ShiftRight': isRunning = true; break;
            case 'Space':
                if (canJump && controls.isLocked) {
                    verticalVelocity = jumpSpeed;
                    canJump = false;
                }
                break;
        }
    };

    const onKeyUp = (event) => {
        switch (event.code) {
            case 'KeyW': moveForward = false; break;
            case 'KeyS': moveBackward = false; break;
            case 'KeyA': moveLeft = false; break;
            case 'KeyD': moveRight = false; break;
            case 'ShiftLeft':
            case 'ShiftRight': isRunning = false; break;
        }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return {
        stopMovement() {
            moveForward = false;
            moveBackward = false;
            moveLeft = false;
            moveRight = false;
            isRunning = false;
            velocity.set(0, 0, 0);
            verticalVelocity = 0;
        },

        resetMovementKeys() {
            moveForward = false;
            moveBackward = false;
            moveLeft = false;
            moveRight = false;
            isRunning = false;
        },

        update(delta) {
            if (!controls.isLocked) return;

            // Затухание горизонтальной скорости
            velocity.x -= velocity.x * 10.0 * delta;
            velocity.z -= velocity.z * 10.0 * delta;

            direction.z = Number(moveForward) - Number(moveBackward);
            direction.x = Number(moveRight) - Number(moveLeft);
            direction.normalize();

            const baseSpeed = isRunning ? 16.0 : 8.0;
            if (moveForward || moveBackward) velocity.z -= direction.z * baseSpeed * delta * 10;
            if (moveLeft || moveRight) velocity.x -= direction.x * baseSpeed * delta * 10;

            // Гравитация и прыжок
            verticalVelocity -= gravity * delta;
            currentHeight += verticalVelocity * delta;

            // Проверка приземления на пол или ящики
            const groundY = arena.getGroundHeight(camera.position.x, camera.position.z, playerHeight);
            
            if (currentHeight <= groundY) {
                currentHeight = groundY;
                verticalVelocity = 0;
                canJump = true;
            }

            camera.position.y = currentHeight;

            // Перемещение с проверкой коллизий.
            // Если пройти целиком нельзя, пробуем оси по отдельности: тогда игрок
            // скользит вдоль стены или ящика, а не застревает в них.
            // feetY — где ноги: ящик ниже ног движению не мешает (по нему идём сверху).
            const feetY = currentHeight - playerHeight;
            const startX = camera.position.x;
            const startZ = camera.position.z;

            controls.moveRight(-velocity.x * delta);
            controls.moveForward(-velocity.z * delta);

            if (arena.checkCollision(camera.position, playerRadius, feetY)) {
                const deltaX = camera.position.x - startX;
                const deltaZ = camera.position.z - startZ;

                // только по X
                camera.position.x = startX + deltaX;
                camera.position.z = startZ;
                if (arena.checkCollision(camera.position, playerRadius, feetY)) {
                    // только по Z
                    camera.position.x = startX;
                    camera.position.z = startZ + deltaZ;
                    if (arena.checkCollision(camera.position, playerRadius, feetY)) {
                        // обе оси перекрыты — стоим на месте
                        camera.position.x = startX;
                        camera.position.z = startZ;
                    }
                }
            }
        },

        getPosition() {
            return camera.position;
        },

        getCollider() {
            return {
                center: camera.position,
                radius: playerRadius
            };
        },

        damage(amount) {
            health -= amount;
            if (health < 0) health = 0;
        },

        getHealth() {
            return health;
        },

        reset() {
            health = 100;
            camera.position.copy(spawnPoint);
            velocity.set(0, 0, 0);
            verticalVelocity = 0;
            currentHeight = playerHeight;
            this.stopMovement();
        }
    };
}
