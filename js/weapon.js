import * as THREE from 'three';

export function createWeapon(camera, scene, arena, enemyManager) {
    const weaponGroup = new THREE.Group();

    // Материалы оружия
    const gunBodyMat = new THREE.MeshStandardMaterial({ color: 0x222228, roughness: 0.3, metalness: 0.8 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00ffcc, roughness: 0.2, metalness: 0.5 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.2, metalness: 0.9 });

    // Корпус бластера
    const bodyGeo = new THREE.BoxGeometry(0.15, 0.18, 0.7);
    const body = new THREE.Mesh(bodyGeo, gunBodyMat);
    body.position.set(0, -0.15, -0.4);
    weaponGroup.add(body);

    // Ствол
    const barrelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 12);
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.1, -0.75);
    weaponGroup.add(barrel);

    // Энергетический прицел
    const accentGeo = new THREE.BoxGeometry(0.08, 0.06, 0.3);
    const accent = new THREE.Mesh(accentGeo, accentMat);
    accent.position.set(0, -0.05, -0.4);
    weaponGroup.add(accent);

    camera.add(weaponGroup);

    // Параметры оружия
    const maxAmmo = 30;
    let currentAmmo = 30;
    let isReloading = false;
    let reloadTimer = 0;
    let shootCooldownTimer = 0;
    const minTimeBetweenShots = 1 / 8; // Не чаще 8 раз в секунду

    // Отдача
    let recoilTime = 0;
    const recoilDuration = 0.1;

    // Следы от пуль
    const bulletMarks = [];
    const maxBulletMarks = 50;
    const markGeo = new THREE.PlaneGeometry(0.08, 0.08);
    const markMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, side: THREE.DoubleSide });

    const raycaster = new THREE.Raycaster();

    // Обработчик клавиши перезарядки (R)
    const onKeyDown = (event) => {
        if (event.code === 'KeyR' && !isReloading && currentAmmo < maxAmmo) {
            startReload();
        }
    };
    window.addEventListener('keydown', onKeyDown);

    function startReload() {
        isReloading = true;
        reloadTimer = 1.5;
    }

    return {
        shoot(controls) {
            if (!controls.isLocked || isReloading) return false;

            if (shootCooldownTimer > 0) return false;

            if (currentAmmo <= 0) {
                startReload();
                return false;
            }

            // Выстрел
            currentAmmo--;
            shootCooldownTimer = minTimeBetweenShots;
            recoilTime = recoilDuration;

            // Вспышка выстрела
            const flash = new THREE.PointLight(0x00ffcc, 5, 4);
            flash.position.set(0.2, -0.1, -0.9);
            camera.add(flash);
            setTimeout(() => camera.remove(flash), 50);

            // Луч из центра экрана
            raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

            // Собираем все объекты для проверки попаданий
            const objectsToCheck = [];
            scene.traverse(child => {
                if (child.isMesh && child !== body && child !== barrel && child !== accent) {
                    objectsToCheck.push(child);
                }
            });

            const intersects = raycaster.intersectObjects(objectsToCheck, true);

            if (intersects.length > 0) {
                const hit = intersects[0];
                const hitPoint = hit.point;
                const hitNormal = hit.face ? hit.face.normal : new THREE.Vector3(0, 0, 1);

                // Проверка: попали ли по врагу
                const hitEnemy = enemyManager.checkHit(hit.object);

                // Если попали не по врагу — оставляем след на стене/ящике
                if (!hitEnemy) {
                    const mark = new THREE.Mesh(markGeo, markMat);
                    mark.position.copy(hitPoint);
                    mark.position.addScaledVector(hitNormal, 0.01);
                    mark.lookAt(hitPoint.clone().add(hitNormal));
                    scene.add(mark);

                    bulletMarks.push(mark);
                    if (bulletMarks.length > maxBulletMarks) {
                        const oldMark = bulletMarks.shift();
                        scene.remove(oldMark);
                        oldMark.geometry.dispose();
                    }
                }
            }

            return true;
        },

        update(delta) {
            if (shootCooldownTimer > 0) {
                shootCooldownTimer -= delta;
            }

            if (isReloading) {
                reloadTimer -= delta;
                if (reloadTimer <= 0) {
                    isReloading = false;
                    currentAmmo = maxAmmo;
                }
            }

            if (recoilTime > 0) {
                recoilTime -= delta;
                const progress = recoilTime / recoilDuration;
                weaponGroup.position.z = -0.4 + (progress * 0.12);
                weaponGroup.rotation.x = progress * 0.15;
            } else {
                weaponGroup.position.z = -0.4;
                weaponGroup.rotation.x = 0;
            }
        },

        reset() {
            currentAmmo = maxAmmo;
            isReloading = false;
            reloadTimer = 0;
            shootCooldownTimer = 0;
            bulletMarks.forEach(m => {
                scene.remove(m);
                m.geometry.dispose();
            });
            bulletMarks.length = 0;
        },

        getAmmo() {
            return currentAmmo;
        },

        getMaxAmmo() {
            return maxAmmo;
        },

        isReloading() {
            return isReloading;
        }
    };
}
