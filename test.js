import * as THREE from 'three';

// Минимальный тест симуляции игры
try {
    const scene = new THREE.Scene();
    console.log("Three.js loaded successfully");
} catch (e) {
    console.error("Three.js error:", e);
}
