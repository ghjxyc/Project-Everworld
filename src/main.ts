import './style.css';
import {
  detectRuntimeCapabilities,
  type RuntimeCapabilities,
} from './core/environment';

interface EverworldSmokeState {
  booted: true;
  phase: '01';
  capabilities: RuntimeCapabilities;
}

declare global {
  interface Window {
    __EVERWORLD_SMOKE__?: EverworldSmokeState;
  }
}

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing #app root element.');
}

const capabilities = detectRuntimeCapabilities();

function statusLabel(available: boolean, availableText: string, missingText: string): string {
  return available ? availableText : missingText;
}

function statusClass(available: boolean): string {
  return available ? 'state state--ok' : 'state state--warn';
}

app.innerHTML = `
  <main class="shell">
    <header class="hero">
      <div class="eyebrow">
        <span class="phase-tag">PHASE 01</span>
        <span>环境审计 · 工程初始化</span>
      </div>
      <p class="kicker">BROWSER-FIRST 3D OPEN WORLD</p>
      <h1>Project <span>Everworld</span></h1>
      <p class="lede">
        浏览器首发的基础设施基线已经建立。当前页面只用于验证构建、类型检查与真实浏览器加载，
        不是游戏场景，也不代表最终美术品质。
      </p>
      <div class="boot-line" id="boot-status" data-boot="ok">
        <span class="boot-dot" aria-hidden="true"></span>
        <span>BOOT OK</span>
        <span class="boot-sep" aria-hidden="true">/</span>
        <span>v0.1.0</span>
      </div>
    </header>

    <section class="capability-grid" aria-label="运行时能力检查">
      <article class="card">
        <p class="card-label">基础渲染</p>
        <h2>WebGL2</h2>
        <p class="${statusClass(capabilities.webgl2)}">
          ${statusLabel(capabilities.webgl2, '浏览器已启用', '当前环境未启用')}
        </p>
        <p class="card-note">首个可玩版本的基础图形路径。</p>
      </article>

      <article class="card">
        <p class="card-label">后续候选</p>
        <h2>WebGPU</h2>
        <p class="${statusClass(capabilities.webgpuApi)}">
          ${statusLabel(capabilities.webgpuApi, 'API 已暴露', 'API 未暴露')}
        </p>
        <p class="card-note">仅检测 API 暴露；适配器与实际渲染尚未验证。</p>
      </article>

      <article class="card">
        <p class="card-label">渲染依赖</p>
        <h2>Three.js</h2>
        <p class="state state--info">r${capabilities.threeRevision}</p>
        <p class="card-note">依赖已安装，构建链可解析并打包。</p>
      </article>

      <article class="card card--planned">
        <p class="card-label">下一阶段</p>
        <h2>Vertical Slice</h2>
        <p class="state state--planned">PLANNED</p>
        <p class="card-note">3D 场景、角色控制、碰撞、交互与存档闭环。</p>
      </article>
    </section>

    <footer class="footer">
      <p>当前页面为占位启动基线，不含游戏玩法、角色或世界内容。</p>
      <p class="footer-meta">Everworld baseline · Phase 01 · 2026-12-29</p>
    </footer>
  </main>
`;

document.documentElement.dataset.boot = 'ok';

window.__EVERWORLD_SMOKE__ = {
  booted: true,
  phase: '01',
  capabilities,
};