/**
 * 登录页程序化海洋背景。
 * Procedural ocean backdrop for the login page.
 *
 * - 5 组 Gerstner 波驱动海面，顶点阶段解析法线
 * - FBM 细节法线、深浅水色、Fresnel 天空反射、太阳闪光、浪尖泡沫、地平线雾
 * - 解析天空(渐变 + 太阳盘/光晕 + 低空云带)，下午调色
 * - OrbitControls 拖动/触摸旋转视角，慢速自动漂移
 * - DPR 上限、低帧率自动降采样、标签页隐藏暂停、WebGL 能力检测
 */
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';

(function boot()
{
    const container = document.getElementById('ocean-bg');
    if(!container) return;

    /* 弹窗/iframe 中的登录页不渲染海洋，避免遮挡主界面。 */
    if(window.self !== window.top) { container.remove(); return; }
    if(/[?&]onlybody=yes/.test(location.search)) { container.remove(); return; }

    const fail = (msg) =>
    {
        container.classList.add('ocean-failed');
        container.innerHTML = '<div class="ocean-error">' + msg + '</div>';
    };

    /* WebGL 能力检测。 */
    let gl = null;
    try { gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); } catch(e) {}
    if(!gl) { fail('当前浏览器不支持 WebGL，无法渲染海洋背景'); return; }

    container.innerHTML = '<div class="ocean-loading">正在加载海洋…</div>';

    try { init(container); }
    catch(err)
    {
        console.error('[ocean]', err);
        fail('海洋背景初始化失败');
    }

    function init(container)
    {
        /* ---------- 基础参数 ---------- */
        const SUN = (() =>
        {
            /* 下午：太阳偏西，仰角约 35°。 */
            const el = THREE.MathUtils.degToRad(35);
            const az = THREE.MathUtils.degToRad(242);
            return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
        })();

        const SEA_STATE = 0.8; /* 0~1，浪高/陡度整体强度。 */

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.95;
        container.appendChild(renderer.domElement);

        const scene  = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 1, 12000);
        camera.position.set(40, 46, 230);

        /* ---------- 共享 GLSL ---------- */
        const NOISE_GLSL = `
        float hash21(vec2 p)
        {
            p = fract(p * vec2(234.34, 435.345));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }
        float vnoise(vec2 p)
        {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }
        float fbm(vec2 p)
        {
            float v = 0.0;
            float a = 0.5;
            for(int i = 0; i < 4; i++)
            {
                v += a * vnoise(p);
                p = p * 2.03 + vec2(19.7, 7.3);
                a *= 0.5;
            }
            return v;
        }
        `;

        const SKY_GLSL = `
        uniform vec3 sunDir;
        vec3 skyColor(vec3 dir)
        {
            float h = clamp(dir.y, -0.02, 1.0);
            vec3 zenith  = vec3(0.10, 0.30, 0.60);
            vec3 mid     = vec3(0.42, 0.64, 0.87);
            vec3 horizon = vec3(0.85, 0.90, 0.96);
            vec3 col = mix(horizon, mid, smoothstep(0.0, 0.30, h));
            col = mix(col, zenith, smoothstep(0.28, 0.85, h));
            float sd = max(dot(dir, sunDir), 0.0);
            col += vec3(1.00, 0.72, 0.42) * pow(sd, 20.0) * 0.16;   /* 大范围暮光 */
            col += vec3(1.00, 0.82, 0.55) * pow(sd, 260.0) * 1.6;   /* 光晕 */
            col += vec3(1.00, 0.95, 0.85) * smoothstep(0.99935, 0.99965, sd) * 12.0; /* 太阳盘 */
            return col;
        }
        `;

        /* ---------- 天空 ---------- */
        const skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms:
            {
                sunDir: { value: SUN },
                time:   { value: 0 }
            },
            vertexShader: `
                varying vec3 vDir;
                void main()
                {
                    vDir = position;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                    gl_Position.z = gl_Position.w; /* 推到远平面 */
                }
            `,
            fragmentShader: NOISE_GLSL + SKY_GLSL + `
                uniform float time;
                varying vec3 vDir;
                void main()
                {
                    vec3 dir = normalize(vDir);
                    vec3 col = skyColor(dir);

                    /* 低空程序化云带 */
                    if(dir.y > 0.012 && dir.y < 0.38)
                    {
                        vec2 cuv = dir.xz / (dir.y + 0.14);
                        float cl = fbm(cuv * 1.7 + vec2(time * 0.006, time * 0.002));
                        float band = smoothstep(0.015, 0.07, dir.y) * (1.0 - smoothstep(0.20, 0.36, dir.y));
                        float cmask = smoothstep(0.50, 0.74, cl) * band;
                        vec3 cloudCol = mix(vec3(1.0, 0.99, 0.96), vec3(1.0, 0.87, 0.72), 0.45);
                        col = mix(col, cloudCol, cmask * 0.55);
                    }

                    /* 地平线薄雾 */
                    col = mix(col, vec3(0.86, 0.90, 0.95), (1.0 - smoothstep(0.0, 0.09, abs(dir.y))) * 0.5);

                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });
        const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 40, 20), skyMat);
        sky.frustumCulled = false;
        sky.renderOrder = -1;
        scene.add(sky);

        /* ---------- 海面 ---------- */
        /* 5 组 Gerstner 波:xy=方向, z=波长, w=振幅; B: x=陡度(0~1), y=速度系数 */
        const waveA = [
            new THREE.Vector4( 1.00,  0.20, 62.0, 1.55),
            new THREE.Vector4( 0.80, -0.55, 31.0, 0.85),
            new THREE.Vector4(-0.35,  1.00, 18.0, 0.46),
            new THREE.Vector4( 0.45,  0.88,  9.5, 0.24),
            new THREE.Vector4(-0.90, -0.25,  5.2, 0.13)
        ];
        const waveB = waveA.map((w, i) => new THREE.Vector4(SEA_STATE * (1.0 - i * 0.08), 1.0 + i * 0.06, 0, 0));

        const oceanMat = new THREE.ShaderMaterial({
            uniforms:
            {
                time:   { value: 0 },
                sunDir: { value: SUN },
                uWaveA: { value: waveA },
                uWaveB: { value: waveB }
            },
            vertexShader: `
                uniform float time;
                uniform vec4 uWaveA[5];
                uniform vec4 uWaveB[5];
                varying vec3 vWorldPos;
                varying vec3 vNormal;
                varying float vCrest;
                void main()
                {
                    vec3 pos = position;
                    vec2 xz = pos.xz;
                    float nx = 0.0;
                    float ny = 0.0;
                    float nz = 0.0;
                    float crest = 0.0;
                    float ampSum = 0.0;
                    for(int i = 0; i < 5; i++)
                    {
                        vec2  D = normalize(uWaveA[i].xy);
                        float A = uWaveA[i].w;
                        float k = 6.28318530718 / uWaveA[i].z;
                        float c = sqrt(9.8 / k) * uWaveB[i].y;
                        float Q = uWaveB[i].x / (k * A * 5.0);
                        float f = k * (dot(D, xz) - c * time);
                        float S = sin(f);
                        float C = cos(f);
                        pos.x += Q * A * D.x * C;
                        pos.z += Q * A * D.y * C;
                        pos.y += A * S;
                        nx += D.x * k * A * C;
                        nz += D.y * k * A * C;
                        ny += Q * k * A * S;
                        crest += (S * 0.5 + 0.5) * A;
                        ampSum += A;
                    }
                    vNormal   = normalize(vec3(-nx, 1.0 - ny, -nz));
                    vCrest    = crest / ampSum;
                    vWorldPos = pos;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
                }
            `,
            fragmentShader: NOISE_GLSL + SKY_GLSL + `
                uniform float time;
                varying vec3 vWorldPos;
                varying vec3 vNormal;
                varying float vCrest;
                void main()
                {
                    /* FBM 微表面法线扰动 */
                    vec2 p = vWorldPos.xz * 0.30;
                    vec2 flow = vec2(time * 0.055, time * 0.04);
                    float e = 0.35;
                    float n0 = fbm(p + flow);
                    float nx = fbm(p + vec2(e, 0.0) + flow) - n0;
                    float nz = fbm(p + vec2(0.0, e) + flow) - n0;
                    vec3 N = normalize(vNormal + vec3(-nx * 2.2, 0.0, -nz * 2.2));

                    vec3 V = normalize(cameraPosition - vWorldPos);
                    vec3 R = reflect(-V, N);
                    R.y = abs(R.y);
                    vec3 skyRef = skyColor(normalize(R));

                    /* 水体颜色:浪峰变浅，迎光透光 */
                    vec3 deep    = vec3(0.012, 0.125, 0.230);
                    vec3 shallow = vec3(0.045, 0.350, 0.430);
                    float hMix = clamp(vWorldPos.y * 0.20 + 0.45, 0.0, 1.0);
                    vec3 waterCol = mix(deep, shallow, hMix);
                    float sss = max(dot(V, -sunDir), 0.0) * clamp(vWorldPos.y * 0.30, 0.0, 1.0);
                    waterCol += vec3(0.020, 0.130, 0.110) * sss * 0.7;

                    /* Fresnel 反射 */
                    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
                    vec3 col = mix(waterCol, skyRef, clamp(fres, 0.0, 1.0));

                    /* 太阳闪光 + 宽光泽 */
                    float sr = max(dot(R, sunDir), 0.0);
                    col += vec3(1.0, 0.88, 0.65) * pow(sr, 720.0) * 6.0;
                    col += vec3(1.0, 0.80, 0.50) * pow(sr, 90.0) * 0.22;

                    /* 浪尖泡沫 */
                    float foamN = fbm(vWorldPos.xz * 0.75 + vec2(time * 0.14, -time * 0.10));
                    float foam = smoothstep(0.74, 0.96, vCrest + (foamN - 0.5) * 0.35);
                    col = mix(col, vec3(0.93, 0.96, 0.98), foam * 0.7);

                    /* 地平线雾化，与天空衔接 */
                    float dist = length(cameraPosition - vWorldPos);
                    vec3 haze = skyColor(normalize(vec3(V.x, 0.02, V.z)));
                    col = mix(col, haze, smoothstep(900.0, 2700.0, dist));

                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });

        const oceanGeo = new THREE.PlaneGeometry(5200, 5200, 200, 200);
        oceanGeo.rotateX(-Math.PI / 2);
        const ocean = new THREE.Mesh(oceanGeo, oceanMat);
        ocean.frustumCulled = false;
        scene.add(ocean);

        /* ---------- 交互 ---------- */
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 12, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.minDistance = 60;
        controls.maxDistance = 700;
        controls.minPolarAngle = 0.15;
        controls.maxPolarAngle = 1.52;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.45;

        /* 用户操作时暂停自动漂移，静止 6 秒后恢复。 */
        let idleTimer = null;
        controls.addEventListener('start', () =>
        {
            controls.autoRotate = false;
            if(idleTimer) clearTimeout(idleTimer);
            hideHint();
        });
        controls.addEventListener('end', () =>
        {
            if(idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => { controls.autoRotate = true; }, 6000);
        });

        /* 操作提示，几秒后淡出。 */
        const hint = document.createElement('div');
        hint.className = 'ocean-hint';
        hint.textContent = '拖动海面可旋转视角';
        container.appendChild(hint);
        const hintTimer = setTimeout(hideHint, 7000);
        function hideHint()
        {
            clearTimeout(hintTimer);
            hint.classList.add('fade');
        }

        /* ---------- 响应式 ---------- */
        window.addEventListener('resize', () =>
        {
            const w = container.clientWidth, h = container.clientHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        });

        /* ---------- 渲染循环:标签页隐藏暂停，低帧率自动降采样 ---------- */
        const clock = new THREE.Clock();
        let elapsed = 0;
        let frames = 0;
        let dtSum = 0;
        let firstFrame = true;

        renderer.setAnimationLoop(() =>
        {
            const dt = Math.min(clock.getDelta(), 0.1);
            if(document.hidden) return;

            elapsed += dt;
            oceanMat.uniforms.time.value = elapsed;
            skyMat.uniforms.time.value = elapsed;

            controls.update();
            sky.position.copy(camera.position);
            renderer.render(scene, camera);

            if(firstFrame)
            {
                firstFrame = false;
                const loading = container.querySelector('.ocean-loading');
                if(loading) loading.remove();
                container.classList.add('ocean-ready');
            }

            /* 每 2 秒评估一次帧率，过低则降低渲染分辨率。 */
            frames++;
            dtSum += dt;
            if(dtSum >= 2)
            {
                const fps = frames / dtSum;
                frames = 0;
                dtSum = 0;
                if(fps < 26 && dpr > 1.0)
                {
                    dpr = Math.max(1.0, dpr - 0.25);
                    renderer.setPixelRatio(dpr);
                }
            }
        });
    }
})();
