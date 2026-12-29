import * as THREE from 'three';

export function createTargets(scene) {
    const targets = [];
    const targetGeo = new THREE.BoxGeometry(1.2, 1.6, 0.2);
    const targetMat = new THREE.MeshStandardMaterial({ color: 0xff3333, roughness: 0.5 });
    const hitMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });

    const positions = [
        { x: -10, z: -18 },
        { x: 0, z: -18 },
        { x: 10, z: -18 }
    ];

    positions.forEach(pos => {
        const group = new THREE.Group();
        
        // Ножка мишени
        const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.2);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(0, 0.6, 0);
        pole.castShadow = true;
        group.add(pole);

        // Сама мишень (щит)
        const mesh = new THREE.Mesh(targetGeo, targetMat);
        mesh.position.set(0, 1.8, 0);
        mesh.castShadow = true;
        group.add(mesh);

        group.position.set(pos.x, 0, pos.z);
        scene.add(group);

        targets.push({
            group: group,
            mesh: mesh,
            isDown: false,
            downTimer: 0,
            originalY: 1.8
        });
    });

    return {
        checkHit(hitObject) {
            for (let i = 0; i < targets.length; i++) {
                const t = targets[i];
                if (!t.isDown && t.mesh === hitObject) {
                    t.isDown = true;
                    t.downTimer = 3.0; // 3 секунды до подъема
                    
                    // Анимация падения (поворот щита вниз)
                    t.mesh.rotation.x = Math.PI / 2;
                    t.mesh.position.y = 0.9;
                    t.mesh.material = hitMat;

                    // Возвращаем исходный материал через 0.2с (мигание)
                    setTimeout(() => {
                        if (t.mesh) t.mesh.material = targetMat;
                    }, 200);

                    return true;
                }
            }
            return false;
        },

        update(delta) {
            targets.forEach(t => {
                if (t.isDown) {
                    t.downTimer -= delta;
                    if (t.downTimer <= 0) {
                        t.isDown = false;
                        t.mesh.rotation.x = 0;
                        t.mesh.position.y = t.originalY;
                    }
                }
            });
        }
    };
}
