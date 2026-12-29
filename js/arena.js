import * as THREE from 'three';

export function createArena(scene) {
    const colliders = [];

    // --- ОСВЕЩЕНИЕ СКЛАДА (Светлое, индустриальное) ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    // Главные прожекторы на потолке склада
    const light1 = new THREE.PointLight(0xffffff, 2.0, 50);
    light1.position.set(0, 7, 0);
    light1.castShadow = true;
    light1.shadow.bias = -0.001;
    scene.add(light1);

    const light2 = new THREE.PointLight(0xffeedd, 1.8, 50);
    light2.position.set(0, 7, -15);
    light2.castShadow = true;
    scene.add(light2);

    const light3 = new THREE.PointLight(0xddeeff, 1.8, 50);
    light3.position.set(0, 7, 15);
    light3.castShadow = true;
    scene.add(light3);

    // --- МАТЕРИАЛЫ ---
    const floorMat = new THREE.MeshStandardMaterial({
        color: 0x3a3a48,
        roughness: 0.7,
        metalness: 0.2
    });

    const wallMat = new THREE.MeshStandardMaterial({
        color: 0x444c5c,
        roughness: 0.8,
        metalness: 0.2
    });

    const ceilingMat = new THREE.MeshStandardMaterial({
        color: 0x111318,
        roughness: 0.9
    });

    const boxMat = new THREE.MeshStandardMaterial({
        color: 0x4a4033,
        roughness: 0.7,
        metalness: 0.1
    });

    const metalBoxMat = new THREE.MeshStandardMaterial({
        color: 0x334455,
        roughness: 0.4,
        metalness: 0.8
    });

    const arenaSize = 40;
    const wallHeight = 8;

    // --- ПОЛ ---
    const floorGeo = new THREE.PlaneGeometry(arenaSize, arenaSize);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // --- ПОТОЛОК ---
    const ceilingGeo = new THREE.PlaneGeometry(arenaSize, arenaSize);
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.y = wallHeight;
    ceiling.rotation.x = Math.PI / 2;
    scene.add(ceiling);

    // --- СТЕНЫ ---
    const halfSize = arenaSize / 2;

    // Северная стена
    createWall(0, wallHeight / 2, -halfSize, arenaSize + 2, wallHeight, 1, 0);
    // Южная стена
    createWall(0, wallHeight / 2, halfSize, arenaSize + 2, wallHeight, 1, 0);
    // Западная стена
    createWall(-halfSize, wallHeight / 2, 0, 1, wallHeight, arenaSize + 2, 0);
    // Восточная стена
    createWall(halfSize, wallHeight / 2, 0, 1, wallHeight, arenaSize + 2, 0);

    function createWall(x, y, z, width, height, depth, rotY) {
        const wallGeo = new THREE.BoxGeometry(width, height, depth);
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(x, y, z);
        wall.receiveShadow = true;
        wall.castShadow = true;
        scene.add(wall);

        // Добавляем в коллизии. Стена не «запрыгиваемая»: на неё нельзя залезть,
        // поэтому она не участвует в расчёте высоты пола под ногами.
        colliders.push({
            min: new THREE.Vector3(x - width/2, 0, z - depth/2),
            max: new THREE.Vector3(x + width/2, height, z + depth/2),
            climbable: false
        });
    }

    // --- ЯЩИКИ И ПРЕПЯТСТВИЯ (Складские контейнеры) ---
    const boxesData = [
        // Центральные укрытия
        { x: -6, z: -6, w: 3, h: 3, d: 3, type: 'metal' },
        { x: 6, z: -6, w: 3, h: 3, d: 3, type: 'wood' },
        { x: -6, z: 6, w: 3, h: 3, d: 3, type: 'wood' },
        { x: 6, z: 6, w: 3, h: 3, d: 3, type: 'metal' },
        
        // Стопки ящиков по бокам
        { x: -14, z: -10, w: 4, h: 4, d: 4, type: 'wood' },
        { x: -14, z: -5, w: 3, h: 2, d: 3, type: 'metal' },
        { x: 14, z: 10, w: 4, h: 4, d: 4, type: 'wood' },
        { x: 12, z: 5, w: 3, h: 2, d: 3, type: 'metal' },

        { x: 0, z: -14, w: 5, h: 3, d: 2, type: 'metal' },
        { x: 0, z: 14, w: 5, h: 3, d: 2, type: 'wood' }
    ];

    boxesData.forEach(b => {
        const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
        const mat = b.type === 'metal' ? metalBoxMat : boxMat;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(b.x, b.h / 2, b.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);

        colliders.push({
            min: new THREE.Vector3(b.x - b.w/2, 0, b.z - b.d/2),
            max: new THREE.Vector3(b.x + b.w/2, b.h, b.z + b.d/2),
            climbable: true
        });
    });

    return {
        getColliders() {
            return colliders.map(c => new THREE.Box3(c.min.clone(), c.max.clone()));
        },

        getGroundHeight(x, z, playerHeight) {
            let groundY = playerHeight; // Базовая высота пола (1.6)
            for (let i = 0; i < colliders.length; i++) {
                const c = colliders[i];
                // На стену залезть нельзя — она не считается полом
                if (c.climbable === false) continue;
                // Проверяем, находится ли игрок над ящиком по горизонтали
                if (x >= c.min.x - 0.3 && x <= c.max.x + 0.3 && z >= c.min.z - 0.3 && z <= c.max.z + 0.3) {
                    // Если высота ящика выше текущего пола и игрок находится над ним
                    const topY = c.max.y + playerHeight;
                    if (topY > groundY) {
                        groundY = topY;
                    }
                }
            }
            return groundY;
        },

        // feetY — высота ног игрока. Ящик, который ниже ног, движению не мешает:
        // именно поэтому на ящик можно запрыгнуть и ходить по нему сверху.
        checkCollision(pos, radius, feetY = 0) {
            // Проверка стен (арена 40x40, стены на +/-20)
            const limit = 19.0;
            if (Math.abs(pos.x) > limit || Math.abs(pos.z) > limit) {
                return true;
            }

            // Проверка пересечения со стенами и ящиками
            for (let i = 0; i < colliders.length; i++) {
                const c = colliders[i];
                // Ящик ниже ног — по нему идём, а не упираемся в него
                if (c.max.y <= feetY + 0.1) continue;

                // Проверяем пересечение сферы игрока с AABB коробкой объекта
                const closestX = Math.max(c.min.x, Math.min(pos.x, c.max.x));
                const closestZ = Math.max(c.min.z, Math.min(pos.z, c.max.z));

                const distX = pos.x - closestX;
                const distZ = pos.z - closestZ;

                const distanceSq = (distX * distX) + (distZ * distZ);

                if (distanceSq < (radius * radius)) {
                    return true; // Есть столкновение
                }
            }
            return false;
        }
    };
}
