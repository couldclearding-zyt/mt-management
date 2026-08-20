/**
 * 登录页程序化海洋背景(真实感增强版)。
 * Procedural ocean backdrop for the login page — realism upgrade.
 *
 * 全部程序化生成,不依赖纹理、模型、HDRI 或任何外部素材:
 * - 10 组随机化 Gerstner 波(波长 5~40m、振幅 0.3~2.5、方向 360°、独立陡度/相位速度),
 *   波向随时间缓慢演变;高频毛细波叠加。
 * - 曲率驱动的瞬时碎波泡沫,随风拖尾、快速消散;水花粒子(Points,程序化圆点)。
 * - 虚拟海底地形(沙洲/海沟)多层水色渐变 + 次表面散射暖色透射。
 * - Schlick Fresnel + GGX 太阳闪光(高频闪烁) + 半球环境光 + 粗糙间接镜面。
 * - 解析天空:昼夜连续调色、太阳盘/光晕随高度变化、域翘曲 FBM 体积云(独立风场)、
 *   瑞利近似地平线雾霭、夜晚程序化星星与残余暮光。
 * - 相机蜿蜒漂移(正弦扰动 + 浮标摇摆),速度随海况;用户拖动旋转视角,静止后恢复。
 * - DPR 上限、低帧率自动降采样、标签页隐藏暂停、WebGL 能力检测与优雅回退。
 */
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';

(function boot()
{
    const container = document.getElementById('ocean-bg');
    if(!container) return;

    /* 弹窗/iframe 中的登录页不渲染海洋,避免遮挡主界面。 */
    if(window.self !== window.top) { container.remove(); return; }
    if(/[?&]onlybody=yes/.test(location.search)) { container.remove(); return; }

    const fail = (msg) =>
    {
        container.classList.add('ocean-failed');
        container.innerHTML = '<div class="ocean-error">' + msg + '</div>';
    };

    let gl = null;
    try { gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); } catch(e) {}
    if(!gl) { fail('当前浏览器不支持 WebGL,无法渲染海洋背景'); return; }

    container.innerHTML = '<div class="ocean-loading">正在加载海洋…</div>';

    /* 延迟到页面空闲再初始化,避免与登录提交争抢主线程。 */
    const idle = (cb) => (window.requestIdleCallback ? requestIdleCallback(cb, { timeout: 600 }) : setTimeout(cb, 120));
    const start = () =>
    {
        try { init(container); }
        catch(err)
        {
            console.error('[ocean]', err);
            fail('海洋背景初始化失败');
        }
    };
    if(document.readyState === 'complete') idle(start);
    else window.addEventListener('load', () => idle(start));

    function init(container)
    {
        /* ================= 基础参数 ================= */
        const SEA_STATE = 0.38;            /* 0~1 海况:平静海面,细碎涟漪为主 */
        const DAY_LENGTH = 720;            /* 一昼夜对应的现实秒数(缓慢展示晨昏变化)。 */
        const qs = new URLSearchParams(location.search);
        const START_HOUR = parseFloat(qs.get('oceanhour') ?? '13.6'); /* 初始时刻,可用 ?oceanhour= 预览 */

        /* 确定性随机:每次部署效果一致,但波谱足够随机。 */
        const mulberry32 = (seed) => () =>
        {
            seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const rand = mulberry32(20260820);

        /* 10 组 Gerstner 波:波长 5~40m,振幅随波长正相关(0.3~2.5),
           方向 360° 均匀,独立陡度(大波更尖锐)与相位速度。 */
        const WAVE_COUNT = 10;
        const waves = [];
        for(let i = 0; i < WAVE_COUNT; i++)
        {
            const band = i / (WAVE_COUNT - 1);                       /* 0=大波, 1=小波 */
            const L    = 40 - band * 35 + (rand() - 0.5) * 6;        /* 40 → 5 */
            const A    = THREE.MathUtils.clamp((L / 20) * (0.75 + rand() * 0.6), 0.05, 2.5);
            const dir  = rand() * Math.PI * 2;
            waves.push({
                dirX: Math.cos(dir), dirY: Math.sin(dir),
                length: L, amp: A * SEA_STATE,
                steep:  (0.55 + rand() * 0.4) * (0.6 + SEA_STATE * 0.55),
                speed:  0.85 + rand() * 0.35,
                drift:  (rand() - 0.5) * 0.014                       /* 波向缓慢演变(rad/s) */
            });
        }
        /* 主风向:泡沫拖尾与云移动参考(大波方向的能量加权平均)。 */
        const wind = new THREE.Vector2(0, 0);
        waves.forEach(w => { wind.x += w.dirX * w.amp; wind.y += w.dirY * w.amp; });
        wind.normalize();

        /* JS 侧 Gerstner 高度副本,用于水花粒子的浪面采样。 */
        const gerstnerY = (x, z, t) =>
        {
            let y = 0;
            for(const w of waves)
            {
                const ca = Math.cos(w.drift * t), sa = Math.sin(w.drift * t);
                const dx = w.dirX * ca - w.dirY * sa;
                const dy = w.dirX * sa + w.dirY * ca;
                const k = Math.PI * 2 / w.length;
                const c = Math.sqrt(9.8 / k) * w.speed;
                y += w.amp * Math.sin(k * (dx * x + dy * z - c * t));
            }
            return y;
        };

        /* ================= 渲染器/场景 ================= */
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.95;
        container.appendChild(renderer.domElement);

        const scene  = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 1, 14000);
        camera.position.set(40, 46, 230);

        /* ================= 共享 GLSL ================= */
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
            return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
                       mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float fbm(vec2 p)
        {
            float v = 0.0, a = 0.5;
            for(int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(19.7, 7.3); a *= 0.5; }
            return v;
        }
        float fbm6(vec2 p)
        {
            float v = 0.0, a = 0.5;
            for(int i = 0; i < 6; i++) { v += a * vnoise(p); p = p * 2.02 + vec2(11.3, 5.7); a *= 0.52; }
            return v;
        }
        `;

        /* 天空:昼夜连续调色 + 太阳盘/光晕随高度变化 + 域翘曲体积云 + 瑞利雾霭 + 星星。 */
        const SKY_GLSL = `
        uniform vec3  sunDir;
        uniform float skyTime;
        uniform vec2  cloudWind;

        /* 云层密度:域翘曲 FBM,独立风场驱动 */
        float cloudDensity(vec2 uv)
        {
            vec2 q = vec2(fbm(uv * 1.4), fbm(uv * 1.4 + vec2(5.2, 1.3)));
            vec2 w = uv + q * 0.9 + cloudWind * skyTime * 0.010;
            return fbm6(w * 1.7 + q * 1.3);
        }

        vec3 skyColor(vec3 dir, float withCloud)
        {
            float sunY  = sunDir.y;
            float dayF  = smoothstep(-0.06, 0.28, sunY);              /* 白昼系数 */
            float duskF = 1.0 - smoothstep(0.0, 0.30, abs(sunY));     /* 晨昏系数 */
            float h     = clamp(dir.y, -0.02, 1.0);

            /* 三层渐变:昼/夜连续调色(参考真实海面:高雾白亮) */
            vec3 zenith  = mix(vec3(0.008, 0.016, 0.045), vec3(0.30, 0.50, 0.75), dayF);
            vec3 mid     = mix(vec3(0.020, 0.040, 0.090), vec3(0.62, 0.76, 0.90), dayF);
            vec3 horizon = mix(vec3(0.035, 0.055, 0.110), vec3(0.93, 0.95, 0.98), dayF);
            vec3 col = mix(horizon, mid, smoothstep(0.0, 0.30, h));
            col = mix(col, zenith, smoothstep(0.28, 0.85, h));

            /* 晨昏暖色带(朝太阳方向更强) */
            float sd = max(dot(dir, sunDir), 0.0);
            vec3 duskCol = vec3(1.0, 0.42, 0.16);
            col += duskCol * duskF * pow(sd, 3.0) * (1.0 - smoothstep(0.0, 0.45, h)) * 0.85;
            col += duskCol * duskF * 0.10;

            /* 太阳盘与光晕:低角度更大更红,高角度小而白 */
            float sunWhiten = clamp(sunY * 3.0, 0.0, 1.0);
            vec3 sunCol = mix(vec3(1.0, 0.32, 0.08), vec3(1.0, 0.95, 0.85), sunWhiten);
            float diskEdge = mix(0.99900, 0.99975, sunWhiten);        /* 低角度盘更大 */
            col += sunCol * smoothstep(diskEdge, diskEdge + 0.00035, sd) * mix(10.0, 14.0, sunWhiten) * smoothstep(-0.09, -0.01, sunY);
            col += sunCol * pow(sd, mix(9.0, 260.0, sunWhiten)) * mix(0.55, 1.5, sunWhiten) * smoothstep(-0.12, 0.0, sunY);
            col += vec3(1.0, 0.72, 0.42) * pow(sd, 20.0) * 0.14 * dayF;

            /* 瑞利近似:地平线蓝紫雾霭,随高度指数衰减 */
            float rayleigh = exp(-max(dir.y, 0.0) * 5.5);
            vec3 hazeCol = mix(vec3(0.42, 0.46, 0.72), vec3(0.86, 0.90, 0.96), dayF);
            hazeCol = mix(hazeCol, duskCol, duskF * pow(sd, 2.0) * 0.7);
            col = mix(col, hazeCol, rayleigh * mix(0.35, 0.88, dayF));

            /* 体积云:厚度、半透明边缘、向阳银边、晨昏染色 */
            if(withCloud > 0.5 && dir.y > 0.008 && dir.y < 0.55)
            {
                vec2 cuv = dir.xz / (dir.y + 0.16);
                float den = cloudDensity(cuv);
                float cover = smoothstep(0.58, 0.86, den);
                float band  = smoothstep(0.008, 0.06, dir.y) * (1.0 - smoothstep(0.30, 0.52, dir.y));
                float cmask = cover * band;
                if(cmask > 0.003)
                {
                    /* 向太阳方向再采样,近似透光/银边 */
                    vec2 sunUV = cuv + normalize(sunDir.xz + vec2(1e-4)) * 0.35;
                    float denSun = cloudDensity(sunUV);
                    float litEdge = clamp((den - denSun) * 3.0, 0.0, 1.0);
                    float thick = smoothstep(0.52, 0.98, den);
                    vec3 cloudDark = mix(vec3(0.10, 0.12, 0.20), vec3(0.52, 0.56, 0.66), dayF);
                    vec3 cloudLit  = mix(vec3(0.25, 0.27, 0.38), vec3(1.02, 1.00, 0.97), dayF);
                    cloudLit = mix(cloudLit, vec3(1.05, 0.55, 0.30), duskF * pow(sd, 2.0));
                    vec3 cloudCol = mix(cloudLit, cloudDark, thick * 0.85);
                    cloudCol += cloudLit * litEdge * 0.55;
                    col = mix(col, cloudCol, cmask * 0.55);
                }
            }

            /* 夜晚星星:网格哈希光点 + 闪烁,云后遮挡 */
            float nightF = 1.0 - smoothstep(-0.02, 0.10, sunY);
            if(nightF > 0.01 && dir.y > 0.02)
            {
                vec3 sp = dir * 260.0;
                vec2 cell = floor(sp.xz / (0.35 + sp.y * 0.002));
                float sh = hash21(cell);
                if(sh > 0.980)
                {
                    vec2 cpos = fract(sp.xz / (0.35 + sp.y * 0.002)) - 0.5;
                    float star = 1.0 - smoothstep(0.0, 0.32, length(cpos));
                    float tw = 0.55 + 0.45 * sin(skyTime * (1.5 + sh * 4.0) + sh * 80.0);
                    col += vec3(0.9, 0.93, 1.0) * star * tw * nightF * smoothstep(0.02, 0.15, dir.y) * 1.2;
                }
                /* 残余暮光 */
                col += duskCol * pow(sd, 6.0) * duskF * nightF * 0.35;
            }
            return col;
        }
        `;

        /* ================= 天空网格 ================= */
        const skyUniforms = {
            sunDir:    { value: new THREE.Vector3(0, 1, 0) },
            skyTime:   { value: 0 },
            cloudWind: { value: new THREE.Vector2(0.7, 0.3) }        /* 云独立风场,与海面漂移解耦 */
        };
        const skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: skyUniforms,
            vertexShader: `
                varying vec3 vDir;
                void main()
                {
                    vDir = position;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                    gl_Position.z = gl_Position.w;
                }
            `,
            fragmentShader: NOISE_GLSL + SKY_GLSL + `
                varying vec3 vDir;
                void main()
                {
                    gl_FragColor = vec4(skyColor(normalize(vDir), 1.0), 1.0);
                }
            `
        });
        const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 48, 24), skyMat);
        sky.frustumCulled = false;
        sky.renderOrder = -1;
        scene.add(sky);

        /* ================= 海面 ================= */
        const waveA = waves.map(w => new THREE.Vector4(w.dirX, w.dirY, w.length, w.amp));
        const waveB = waves.map(w => new THREE.Vector4(w.steep, w.speed, w.drift, 0));

        const oceanUniforms = {
            time:      { value: 0 },
            sunDir:    skyUniforms.sunDir,
            skyTime:   skyUniforms.skyTime,
            cloudWind: skyUniforms.cloudWind,
            windDir:   { value: wind },
            uWaveA:    { value: waveA },
            uWaveB:    { value: waveB }
        };

        const oceanMat = new THREE.ShaderMaterial({
            uniforms: oceanUniforms,
            vertexShader: `
                uniform float time;
                uniform vec4 uWaveA[${WAVE_COUNT}];
                uniform vec4 uWaveB[${WAVE_COUNT}];
                varying vec3  vWorldPos;
                varying vec3  vNormal;
                varying float vFold;

                void main()
                {
                    vec3 pos = position;
                    vec2 xz = pos.xz;
                    float nx = 0.0, ny = 0.0, nz = 0.0;
                    float fold = 0.0;

                    /* 10 组 Gerstner 波,方向随时间缓慢演变 */
                    for(int i = 0; i < ${WAVE_COUNT}; i++)
                    {
                        float ang = uWaveB[i].z * time;
                        float ca = cos(ang), sa = sin(ang);
                        vec2 D0 = uWaveA[i].xy;
                        vec2 D  = normalize(vec2(D0.x * ca - D0.y * sa, D0.x * sa + D0.y * ca));
                        float A = uWaveA[i].w;
                        float k = 6.28318530718 / uWaveA[i].z;
                        float c = sqrt(9.8 / k) * uWaveB[i].y;
                        float Q = uWaveB[i].x / (k * A * float(${WAVE_COUNT}));
                        float f = k * (dot(D, xz) - c * time);
                        float S = sin(f), C = cos(f);
                        pos.x += Q * A * D.x * C;
                        pos.z += Q * A * D.y * C;
                        pos.y += A * S;
                        nx += D.x * k * A * C;
                        nz += D.y * k * A * C;
                        ny += Q * k * A * S;
                        fold += Q * k * A * max(S, 0.0);           /* 曲率:碎波信号 */
                    }

                    /* 高频毛细波(小振幅短波长正弦),叠加风生粗糙感 */
                    float cap =
                        0.045 * sin(dot(xz, vec2( 0.94, 0.34)) * 2.4 + time * 3.1) +
                        0.035 * sin(dot(xz, vec2(-0.52, 0.86)) * 3.7 + time * 4.3) +
                        0.025 * sin(dot(xz, vec2( 0.21,-0.98)) * 5.3 + time * 5.6);
                    pos.y += cap;
                    nx += 0.045 * 2.4 * 0.94 * cos(dot(xz, vec2( 0.94, 0.34)) * 2.4 + time * 3.1)
                        + 0.035 * 3.7 * -0.52 * cos(dot(xz, vec2(-0.52, 0.86)) * 3.7 + time * 4.3)
                        + 0.025 * 5.3 * 0.21 * cos(dot(xz, vec2( 0.21,-0.98)) * 5.3 + time * 5.6);
                    nz += 0.045 * 2.4 * 0.34 * cos(dot(xz, vec2( 0.94, 0.34)) * 2.4 + time * 3.1)
                        + 0.035 * 3.7 * 0.86 * cos(dot(xz, vec2(-0.52, 0.86)) * 3.7 + time * 4.3)
                        + 0.025 * 5.3 * -0.98 * cos(dot(xz, vec2( 0.21,-0.98)) * 5.3 + time * 5.6);

                    vNormal   = normalize(vec3(-nx, 1.0 - ny, -nz));
                    vFold     = fold;
                    vWorldPos = pos;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
                }
            `,
            fragmentShader: NOISE_GLSL + SKY_GLSL + `
                uniform float time;
                uniform vec2  windDir;
                varying vec3  vWorldPos;
                varying vec3  vNormal;
                varying float vFold;

                /* GGX/Trowbridge-Reitz 法线分布高光 */
                float ggx(vec3 N, vec3 V, vec3 L, float rough)
                {
                    vec3  H = normalize(V + L);
                    float a = rough * rough;
                    float a2 = a * a;
                    float NdH = max(dot(N, H), 0.0);
                    float denom = NdH * NdH * (a2 - 1.0) + 1.0;
                    float D = a2 / (3.14159 * denom * denom);
                    float NdV = max(dot(N, V), 1e-4);
                    float NdL = max(dot(N, L), 1e-4);
                    float k = a * 0.5;
                    float G = (NdV / (NdV * (1.0 - k) + k)) * (NdL / (NdL * (1.0 - k) + k));
                    return D * G / max(4.0 * NdV * NdL, 1e-4);
                }

                void main()
                {
                    float sunY   = sunDir.y;
                    float dayF   = smoothstep(-0.06, 0.28, sunY);
                    float sunVis = smoothstep(-0.10, 0.02, sunY);

                    /* ---- 微表面法线:两层 FBM + 高频闪烁层 ---- */
                    vec2 p1 = vWorldPos.xz * 0.30 + vec2(time * 0.055, time * 0.040);
                    vec2 p2 = vWorldPos.xz * 1.15 + vec2(-time * 0.110, time * 0.085);
                    float e = 0.30;
                    float n0 = fbm(p1);
                    vec2 g1 = vec2(fbm(p1 + vec2(e, 0.0)) - n0, fbm(p1 + vec2(0.0, e)) - n0);
                    float m0 = fbm(p2);
                    vec2 g2 = vec2(fbm(p2 + vec2(e, 0.0)) - m0, fbm(p2 + vec2(0.0, e)) - m0);
                    /* 高频 sparkle 层:快速变化,让太阳闪光密集闪烁 */
                    vec2 p3 = vWorldPos.xz * 4.0 + vec2(time * 0.55, -time * 0.42);
                    float s0 = vnoise(p3);
                    vec2 g3 = vec2(vnoise(p3 + vec2(0.6, 0.0)) - s0, vnoise(p3 + vec2(0.0, 0.6)) - s0);

                    vec3 N = normalize(vNormal + vec3(-(g1.x * 1.6 + g2.x * 0.7 + g3.x * 0.20), 0.0,
                                                      -(g1.y * 1.6 + g2.y * 0.7 + g3.y * 0.20)));

                    vec3 V = normalize(cameraPosition - vWorldPos);
                    vec3 R = reflect(-V, N);
                    R.y = abs(R.y);
                    vec3 skyRef = skyColor(normalize(R), 1.0);         /* 反射实时匹配天空(含云) */

                    /* ---- 虚拟海底地形:浅对比,保持水面颜色均匀自然 ---- */
                    float seabed   = fbm(vWorldPos.xz * 0.004) * 7.0;
                    float depth    = 16.0 - seabed - vWorldPos.y * 0.5;
                    float shallowM = 1.0 - smoothstep(1.0, 9.0, depth);
                    float midM     = smoothstep(2.0, 8.0, depth) * (1.0 - smoothstep(8.0, 15.0, depth));
                    float deepM    = smoothstep(8.0, 16.0, depth);
                    vec3 cShallow = vec3(0.33, 0.70, 0.66);             /* 亮绿松石 */
                    vec3 cMid     = vec3(0.14, 0.54, 0.60);             /* 青绿 */
                    vec3 cDeep    = vec3(0.07, 0.38, 0.50);             /* 深青 */
                    vec3 cAbyss   = vec3(0.04, 0.28, 0.40);             /* 墨青 */
                    vec3 waterCol = cShallow * shallowM + cMid * midM + mix(cDeep, cAbyss, smoothstep(12.0, 17.0, depth)) * deepM;
                    waterCol *= mix(0.25, 1.0, dayF);                   /* 夜晚水体变暗 */

                    /* ---- 光照:太阳漫射 + 半球环境光(晨昏增强) ---- */
                    vec3 sunCol = mix(vec3(1.0, 0.38, 0.12), vec3(1.0, 0.93, 0.80), clamp(sunY * 3.0, 0.0, 1.0));
                    float diff = max(dot(N, sunDir), 0.0) * sunVis;
                    float duskF = 1.0 - smoothstep(0.0, 0.30, abs(sunY));
                    vec3 hemiAmb = mix(vec3(0.016, 0.026, 0.052), vec3(0.36, 0.45, 0.52), dayF) * (N.y * 0.5 + 0.5);
                    hemiAmb += vec3(0.42, 0.20, 0.09) * duskF * 0.40;
                    vec3 moonDir = -sunDir;
                    float moonAmb = (1.0 - dayF) * max(dot(N, moonDir), 0.0) * 0.05;
                    waterCol *= (diff * sunCol * 0.9 + hemiAmb + moonAmb + 0.22);

                    /* ---- 次表面散射:浪峰迎光暖色透射 ---- */
                    float sss = pow(max(dot(V, -sunDir), 0.0), 2.5) * clamp(vWorldPos.y * 0.35 + 0.2, 0.0, 1.0) * sunVis;
                    waterCol += vec3(0.55, 0.28, 0.10) * sss * 0.30;
                    waterCol += vec3(0.02, 0.20, 0.16) * sss * 0.55;

                    /* ---- Fresnel(Schlick, F0=0.02):掠射角几乎全反射 ---- */
                    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
                    vec3 col = mix(waterCol, skyRef, clamp(fres, 0.0, 1.0));

                    /* ---- 粗糙间接镜面(来自云层/天空的柔反射) ---- */
                    vec3 RR = normalize(mix(R, vec3(0.0, 1.0, 0.0), 0.45));
                    col += skyColor(RR, 1.0) * fres * 0.22 * mix(0.25, 1.0, dayF);

                    /* ---- 太阳闪光:GGX 集中光路 + sparkle 闪烁 ---- */
                    float glint = ggx(N, V, sunDir, 0.038);
                    float sparkle = 0.5 + 1.3 * vnoise(vWorldPos.xz * 6.0 + vec2(time * 1.3, -time * 0.9));
                    col += sunCol * glint * sparkle * 2.6 * sunVis;
                    col += sunCol * pow(max(dot(R, sunDir), 0.0), 90.0) * 0.10 * sunVis;
                    /* 月光微光 */
                    col += vec3(0.55, 0.65, 0.85) * ggx(N, V, moonDir, 0.06) * 0.35 * (1.0 - dayF);

                    /* ---- 碎波泡沫:曲率驱动、风拖尾、快速消散 ---- */
                    vec2 wind = normalize(windDir);
                    vec2 foamUV = vWorldPos.xz - wind * time * 2.2;    /* 顺风拖尾 */
                    float foamN = fbm(foamUV * vec2(0.55, 1.35));       /* 沿风向拉伸 */
                    float breakup = fbm(vWorldPos.xz * 1.9 + vec2(time * 0.7, time * 0.4));
                    float crestSignal = vFold * 1.3 + (foamN - 0.5) * 0.45 + (breakup - 0.5) * 0.35;
                    float foam = smoothstep(0.88, 1.12, crestSignal);
                    foam *= 0.55 + 0.45 * sin(time * 6.0 + breakup * 25.0);  /* 快速闪动消散 */
                    foam = clamp(foam, 0.0, 1.0);
                    vec3 foamCol = vec3(0.93, 0.96, 0.98) * (diff * sunCol + hemiAmb + moonAmb + 0.22);
                    col = mix(col, foamCol, foam * 0.65);

                    /* ---- 地平线雾化:瑞利近似,随高度/视角变化 ---- */
                    float dist = length(cameraPosition - vWorldPos);
                    float viewFlat = 1.0 - clamp(V.y, 0.0, 1.0);        /* 视线越平雾越重 */
                    vec3 haze = skyColor(normalize(vec3(V.x, 0.015, V.z)), 1.0);
                    float fogF = smoothstep(800.0, 2600.0, dist) * (0.55 + 0.45 * viewFlat);
                    col = mix(col, haze, fogF);

                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });

        const oceanGeo = new THREE.PlaneGeometry(5200, 5200, 288, 288);
        oceanGeo.rotateX(-Math.PI / 2);
        const ocean = new THREE.Mesh(oceanGeo, oceanMat);
        ocean.frustumCulled = false;
        scene.add(ocean);

        /* ================= 水花粒子(程序化圆点,无纹理) ================= */
        const SPLASH_COUNT = 160;
        const splashGeo = new THREE.BufferGeometry();
        const sPos  = new Float32Array(SPLASH_COUNT * 3);
        const sData = new Float32Array(SPLASH_COUNT * 2); /* size, alpha */
        splashGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
        splashGeo.setAttribute('aData', new THREE.BufferAttribute(sData, 2));
        const splashMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { sunDir: skyUniforms.sunDir },
            vertexShader: `
                attribute vec2 aData;
                varying float vAlpha;
                void main()
                {
                    vAlpha = aData.y;
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = aData.x * (240.0 / max(-mv.z, 1.0));
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: `
                uniform vec3 sunDir;
                varying float vAlpha;
                void main()
                {
                    float d = length(gl_PointCoord - 0.5);
                    float a = (1.0 - smoothstep(0.12, 0.5, d)) * vAlpha;
                    if(a < 0.01) discard;
                    float dayF = smoothstep(-0.06, 0.28, sunDir.y);
                    vec3 c = mix(vec3(0.35, 0.42, 0.55), vec3(0.97, 0.99, 1.0), dayF);
                    gl_FragColor = vec4(c, a);
                }
            `
        });
        const splash = new THREE.Points(splashGeo, splashMat);
        splash.frustumCulled = false;
        scene.add(splash);

        /* 粒子生命周期:在浪峰(局部高度+随机)处生成,上抛后快速消散。 */
        const parts = [];
        const respawn = (p, t) =>
        {
            p.x = (rand() - 0.5) * 700;
            p.z = (rand() - 0.5) * 700;
            p.life = 0;
            p.maxLife = 0.7 + rand() * 0.9;
            p.vy = 1.6 + rand() * 2.6;
            p.size = 2.2 + rand() * 3.2;
            p.seed = rand();
            p.y0 = gerstnerY(p.x, p.z, t);
        };
        for(let i = 0; i < SPLASH_COUNT; i++) { const p = {}; respawn(p, 0); p.life = rand() * p.maxLife; parts.push(p); }

        const updateSplash = (t, dt) =>
        {
            for(let i = 0; i < SPLASH_COUNT; i++)
            {
                const p = parts[i];
                p.life += dt;
                if(p.life >= p.maxLife) respawn(p, t);
                const k = p.life / p.maxLife;
                /* 只在浪面较高处可见,制造"碎浪点随机出现"的效果 */
                const waveY = gerstnerY(p.x, p.z, t);
                const burst = THREE.MathUtils.clamp((waveY - 0.55) * 1.6, 0, 1);
                const rise = p.vy * p.life - 2.6 * p.life * p.life;
                sPos[i * 3]     = p.x + wind.x * p.life * 2.0;
                sPos[i * 3 + 1] = waveY + Math.max(rise, 0) + 0.4;
                sPos[i * 3 + 2] = p.z + wind.y * p.life * 2.0;
                sData[i * 2]     = p.size;
                sData[i * 2 + 1] = burst * (1.0 - k) * (k < 0.12 ? k / 0.12 : 1.0) * 0.9;
            }
            splashGeo.attributes.position.needsUpdate = true;
            splashGeo.attributes.aData.needsUpdate = true;
        };

        /* ================= 相机:蜿蜒漂移 + 浮标摇摆 ================= */
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 12, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.minDistance = 60;
        controls.maxDistance = 700;
        controls.minPolarAngle = 0.15;
        controls.maxPolarAngle = 1.52;

        let userHold = false;
        let idleTimer = null;
        controls.addEventListener('start', () =>
        {
            userHold = true;
            if(idleTimer) clearTimeout(idleTimer);
            hideHint();
        });
        controls.addEventListener('end', () =>
        {
            if(idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => { userHold = false; }, 6000);
        });

        const driftSpeed = 0.55 + SEA_STATE * 0.6;
        const sph = new THREE.Spherical();
        const off = new THREE.Vector3();
        const driftCamera = (t, dt) =>
        {
            if(userHold) return;
            /* 正弦扰动的蜿蜒路径,漂移速度随海况变化 */
            off.copy(camera.position).sub(controls.target);
            sph.setFromVector3(off);
            sph.theta += (0.020 + Math.sin(t * 0.11) * 0.012 + Math.sin(t * 0.043 + 1.7) * 0.009) * dt * driftSpeed;
            sph.phi = THREE.MathUtils.clamp(sph.phi + Math.sin(t * 0.21 + 0.8) * 0.006 * dt, 0.9, 1.45);
            camera.position.copy(controls.target).add(off.setFromSpherical(sph));
            /* 浮标式摇摆:高度浮沉 + 轻微侧倾 */
            camera.position.y += Math.sin(t * 0.45) * 0.028 * driftSpeed + Math.sin(t * 1.05 + 2.1) * 0.010;
        };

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

        /* 昼夜时刻状态:自动缓慢流逝,也可用滑块手动调节。 */
        let tod = START_HOUR;

        /* 左下角:静止/恢复画面切换按钮。 */
        let paused = false;
        const pauseBtn = document.createElement('button');
        pauseBtn.type = 'button';
        pauseBtn.className = 'ocean-pause';
        pauseBtn.textContent = '静止画面';
        pauseBtn.addEventListener('click', () =>
        {
            paused = !paused;
            pauseBtn.textContent = paused ? '恢复动态' : '静止画面';
            pauseBtn.classList.toggle('paused', paused);
        });
        container.appendChild(pauseBtn);

        /* 时间调节横条:拖动切换时刻,海面与天空颜色随之变化。 */
        const fmtTod = (h) =>
        {
            const hh = Math.floor(h % 24);
            const mm = Math.floor((h % 1) * 60);
            return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
        };
        const todWrap = document.createElement('div');
        todWrap.className = 'ocean-tod';
        const todSlider = document.createElement('input');
        todSlider.type = 'range';
        todSlider.min = '0';
        todSlider.max = '24';
        todSlider.step = '0.05';
        todSlider.value = String(START_HOUR);
        todSlider.title = '拖动调节时间';
        const todLabel = document.createElement('span');
        todLabel.className = 'ocean-tod-label';
        todLabel.textContent = fmtTod(START_HOUR);
        let todDragging = false;
        todSlider.addEventListener('input', () =>
        {
            tod = parseFloat(todSlider.value);
            todLabel.textContent = fmtTod(tod);
        });
        todSlider.addEventListener('pointerdown', () => { todDragging = true; });
        window.addEventListener('pointerup', () => { todDragging = false; });
        todWrap.appendChild(todSlider);
        todWrap.appendChild(todLabel);
        container.appendChild(todWrap);

        window.addEventListener('resize', () =>
        {
            const w = container.clientWidth, h = container.clientHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            if(paused) renderer.render(scene, camera); /* 静止时窗口变化后补一帧 */
        });

        /* ================= 主循环 ================= */
        const clock = new THREE.Clock();
        let elapsed = 0;
        let frames = 0;
        let dtSum = 0;
        let firstFrame = true;
        let stopped = false;
        const stopLoop = () =>
        {
            if(stopped) return;
            stopped = true;
            renderer.setAnimationLoop(null);
        };

        const startLoop = () => renderer.setAnimationLoop(() =>
        {
            const dt = Math.min(clock.getDelta(), 0.1);
            if(document.hidden || paused) return;
            elapsed += dt;

            /* 昼夜循环:时刻缓慢流逝,滑块可手动拨动 */
            tod = (tod + dt * 24 / DAY_LENGTH) % 24;
            if(!todDragging)
            {
                todSlider.value = String(tod);
                todLabel.textContent = fmtTod(tod);
            }
            const sa = Math.PI * (tod - 6) / 12;
            skyUniforms.sunDir.value.set(Math.cos(sa) * -0.82, Math.sin(sa), Math.cos(sa) * 0.57).normalize();

            oceanUniforms.time.value = elapsed;
            skyUniforms.skyTime.value = elapsed;

            driftCamera(elapsed, dt);
            controls.update();
            camera.rotateZ(Math.sin(elapsed * 0.55) * 0.006 * driftSpeed); /* 轻微横摇 */
            sky.position.copy(camera.position);

            updateSplash(elapsed, dt);
            renderer.render(scene, camera);

            if(firstFrame)
            {
                firstFrame = false;
                const loading = container.querySelector('.ocean-loading');
                if(loading) loading.remove();
                container.classList.add('ocean-ready');
            }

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
                else if(fps < 12 && dpr <= 1.0)
                {
                    /* 显卡太弱:停止动画,保留最后一帧作静态背景,不再阻塞页面。 */
                    stopLoop();
                    container.classList.add('ocean-static');
                }
            }
        });

        /* 点击登录按钮时立刻停止渲染,把主线程和显卡全部让给登录请求,
           避免前端 4 秒看门狗误报"系统登录失败";
           若登录失败未跳转,8 秒后自动恢复动画。 */
        let resumeTimer = null;
        const submitBtn = document.getElementById('submit');
        if(submitBtn) submitBtn.addEventListener('click', () =>
        {
            stopLoop();
            if(resumeTimer) clearTimeout(resumeTimer);
            resumeTimer = setTimeout(() =>
            {
                if(stopped && !document.hidden)
                {
                    stopped = false;
                    clock.getDelta();
                    startLoop();
                }
            }, 8000);
        }, true);

        /* 异步编译着色器(KHR_parallel_shader_compile),编译期间不阻塞登录交互。
           部分驱动可能永不回执编译状态,3 秒兜底强制启动。 */
        let begun = false;
        const begin = () =>
        {
            if(begun) return;
            begun = true;
            startLoop();
        };
        if(typeof renderer.compileAsync === 'function')
        {
            renderer.compileAsync(scene, camera).then(begin).catch(begin);
            setTimeout(begin, 3000);
        }
        else
        {
            renderer.compile(scene, camera);
            begin();
        }
    }
})();
