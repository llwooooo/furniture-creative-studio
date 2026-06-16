import { Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, OrbitControls, useGLTF } from '@react-three/drei';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Bookmark,
  Box,
  Camera,
  Check,
  ChevronDown,
  Download,
  FileText,
  Grid3X3,
  Heart,
  Layers3,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Palette,
  RefreshCw,
  Repeat2,
  Ruler,
  Save,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  SquareStack,
  Wand2,
} from 'lucide-react';
import * as THREE from 'three';
import type { ChairReferencePack } from './AppState';

type PageId = 'creative' | 'image' | 'marketing' | 'brochure';

type SelectionState = {
  furniture: string;
  style: string;
  structure: string;
  material: string;
  scenario: string;
};

type RenderMode = 'Single Object Asset' | 'Commercial Scene Render' | 'Concept Image';
type ConsistencyMode = 'Strict' | 'Balanced' | 'Loose';

type RenderCard = {
  id: string;
  title: string;
  type: RenderMode;
  seed: number;
  styleScore: number;
  materialAccuracy: number;
  sceneQuality: number;
  selected: boolean;
  prompt: string;
  imageUrl?: string;
  error?: string;
};

type ChatMessage = {
  role: 'user' | 'ai';
  text: string;
};

type ConceptDirection = {
  id: string;
  title: string;
  prompt: string;
};

type MarketingAsset = {
  id: string;
  title: string;
  type: RenderMode;
  imageUrl: string;
  prompt: string;
  seed: number;
};

const pages: Array<{ id: PageId; label: string; kicker: string; icon: typeof Sparkles }> = [
  { id: 'creative', label: '创意生成', kicker: 'Creative Hub', icon: Sparkles },
  { id: 'image', label: '图像生成', kicker: 'Image Generation', icon: Camera },
  { id: 'marketing', label: '营销生成', kicker: 'Marketing Studio', icon: Wand2 },
  { id: 'brochure', label: '报价 / 产品册', kicker: 'Quote & Brochure', icon: FileText },
];

const modules = [
  {
    title: 'Furniture Type',
    subtitle: '家具类型',
    key: 'furniture' as const,
    options: ['Chair', 'Table', 'Stool', 'Bench', 'Modular Seat'],
  },
  {
    title: 'Chair Style',
    subtitle: '椅子风格',
    key: 'style' as const,
    options: ['Bauhaus 包豪斯', 'Parametric 参数化', 'Minimal 极简', 'Organic 有机', 'Brutalist 粗野主义'],
  },
  {
    title: 'Core Structure',
    subtitle: '核心结构',
    key: 'structure' as const,
    options: ['M-shape Folding M形折叠', 'Cantilever 悬臂', 'Modular 模块化', 'Stackable 可堆叠', 'Monocoque 一体壳体'],
  },
  {
    title: 'Material',
    subtitle: '材质',
    key: 'material' as const,
    options: ['Aluminum Alloy 铝合金', 'Recycled Plastic 再生塑料', 'Solid Wood 实木', 'Carbon Fiber 碳纤维', 'Fabric Upholstery 织物软包'],
  },
  {
    title: 'Usage Scenario',
    subtitle: '适用场景',
    key: 'scenario' as const,
    options: ['Minimal Gallery 极简画廊', 'Luxury Retail Store 奢侈品线下店', 'Modern Apartment 现代公寓', 'Academic Studio 学术设计工作室', 'Concept Exhibition 概念展览空间'],
  },
];

const materialPresets: Record<string, THREE.MeshStandardMaterialParameters> = {
  'Aluminum Alloy 铝合金': { color: '#c9d1d9', metalness: 0.72, roughness: 0.28 },
  'Recycled Plastic 再生塑料': { color: '#8fb8b2', metalness: 0.05, roughness: 0.62 },
  'Solid Wood 实木': { color: '#9a714f', metalness: 0.05, roughness: 0.45 },
  'Carbon Fiber 碳纤维': { color: '#1f2937', metalness: 0.48, roughness: 0.34 },
  'Fabric Upholstery 织物软包': { color: '#b9b1a5', metalness: 0.02, roughness: 0.85 },
};

const initialSelection: SelectionState = {
  furniture: 'Chair',
  style: 'Bauhaus 包豪斯',
  structure: 'M-shape Folding M形折叠',
  material: 'Aluminum Alloy 铝合金',
  scenario: 'Luxury Retail Store 奢侈品线下店',
};

function cleanLabel(value: string) {
  return value.split(' ')[0] === 'M-shape' ? 'M-shape Folding' : value.split(/ [\u4e00-\u9fff]/)[0];
}

function displayRenderMode(mode: RenderMode) {
  if (mode === 'Single Object Asset') return '单体家具资产';
  if (mode === 'Commercial Scene Render') return '商业空间场景';
  return '概念氛围图';
}

function App() {
  const [activePage, setActivePage] = useState<PageId>('creative');
  const [selection, setSelection] = useState<SelectionState>(initialSelection);
  const [chairReferencePack, setChairReferencePack] = useState<ChairReferencePack | null>(null);
  const [marketingAssets, setMarketingAssets] = useState<MarketingAsset[]>([]);
  const [catalogAssets, setCatalogAssets] = useState<MarketingAsset[]>([]);

  return (
    <main className="h-screen min-w-[1280px] overflow-auto bg-graphite text-slate-50">
      <div className="blueprint-bg fixed inset-0" />
      <div className="relative z-10 flex h-screen min-w-[1280px] flex-col p-5">
        <TopNavigation activePage={activePage} onPageChange={setActivePage} />
        {activePage === 'creative' && (
          <CreativeHub selection={selection} onSelectionChange={setSelection} chairReferencePack={chairReferencePack} onReferencePackCapture={setChairReferencePack} />
        )}
        {activePage === 'image' && (
          <ImageGeneration
            selection={selection}
            chairReferencePack={chairReferencePack}
            onPageChange={setActivePage}
            onMarketingAssetsChange={setMarketingAssets}
            onCatalogAssetsChange={setCatalogAssets}
          />
        )}
        {activePage === 'marketing' && <MarketingStudio selection={selection} assets={marketingAssets} onPageChange={setActivePage} />}
        {activePage === 'brochure' && <QuoteBrochure selection={selection} assets={catalogAssets} chairReferencePack={chairReferencePack} onPageChange={setActivePage} />}
        {activePage !== 'creative' && activePage !== 'image' && activePage !== 'marketing' && activePage !== 'brochure' && (
          <PlaceholderPage page={pages.find((item) => item.id === activePage)!} />
        )}
      </div>
    </main>
  );
}

function TopNavigation({ activePage, onPageChange }: { activePage: PageId; onPageChange: (page: PageId) => void }) {
  return (
    <header className="brand-topbar mb-4 flex shrink-0 items-center justify-between gap-5 px-4 py-3">
      <div>
        <div className="text-xs uppercase tracking-[0.32em] text-cyan">家具创意工作室</div>
        <h1 className="mt-1 text-xl font-semibold text-slate-50">高端家具 AI 产品设计工作台</h1>
      </div>
      <nav className="flex shrink-0 gap-2">
        {pages.map((page) => {
          const Icon = page.icon;
          const isActive = activePage === page.id;
          return (
            <button
              key={page.id}
              onClick={() => onPageChange(page.id)}
              className={`nav-button ${isActive ? 'nav-button-active' : ''}`}
            >
              <Icon className="h-4 w-4" />
              <span>
                <span className="block text-left text-sm">{page.label}</span>
                <span className="block text-left text-[10px] text-slate-400">{page.kicker}</span>
              </span>
            </button>
          );
        })}
      </nav>
      <div className="topbar-actions flex shrink-0 items-center gap-2">
        <button className="command-button command-button-dark">
          导出设计
        </button>
        <Bell className="h-4 w-4 text-slate-500" />
        <Settings className="h-4 w-4 text-slate-500" />
        <div className="user-orb" />
      </div>
    </header>
  );
}

function CreativeHub({
  selection,
  onSelectionChange,
  chairReferencePack,
  onReferencePackCapture,
}: {
  selection: SelectionState;
  onSelectionChange: (selection: SelectionState) => void;
  chairReferencePack: ChairReferencePack | null;
  onReferencePackCapture: (pack: ChairReferencePack) => void;
}) {
  const [wireframe, setWireframe] = useState(false);
  const [shadow, setShadow] = useState(true);
  const [dimensions, setDimensions] = useState(false);
  const [structureMode, setStructureMode] = useState<'solid' | 'analysis'>('solid');
  const emotionKeywords = ['沉浸', '共鸣', '秩序', '张力', '轻盈'];
  const languageTags = ['Structural Rhythm', 'Spatial Order', 'Lightweight Tension', 'Material Contrast', 'Ergonomic Calmness'];

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(540px,1fr)_330px] gap-4 overflow-hidden">
        <ParameterPanel selection={selection} onSelectionChange={onSelectionChange} />
        <PreviewPanel
          selection={selection}
          wireframe={wireframe}
          shadow={shadow}
          dimensions={dimensions}
          structureMode={structureMode}
          onWireframeChange={setWireframe}
          onShadowChange={setShadow}
          onDimensionsChange={setDimensions}
          onStructureModeChange={setStructureMode}
          chairReferencePack={chairReferencePack}
          onReferencePackCapture={onReferencePackCapture}
        />
        <StoryPanel emotionKeywords={emotionKeywords} languageTags={languageTags} selection={selection} />
      </div>

    </section>
  );
}

function ParameterPanel({
  selection,
  onSelectionChange,
}: {
  selection: SelectionState;
  onSelectionChange: (selection: SelectionState) => void;
}) {
  const [openModules, setOpenModules] = useState(() => new Set(modules.map((module) => module.key)));

  return (
    <aside className="glass-panel parameters-panel flex min-h-0 flex-col overflow-hidden p-4">
      <PanelTitle icon={SlidersHorizontal} title="参数面板" subtitle="设计变量" />
      <div className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {modules.map((module) => {
          const isOpen = openModules.has(module.key);
          return (
            <div className="module-shell" key={module.key}>
              <button
                className="flex w-full items-center justify-between gap-3 px-3 py-3"
                onClick={() => {
                  const next = new Set(openModules);
                  if (isOpen) next.delete(module.key);
                  else next.add(module.key);
                  setOpenModules(next);
                }}
              >
                <span>
                  <span className="block text-left text-sm font-medium">{module.title}</span>
                  <span className="block text-left text-xs text-slate-500">{module.subtitle}</span>
                </span>
                <ChevronDown className={`h-4 w-4 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="space-y-2 border-t border-white/10 p-2">
                  {module.options.map((option) => {
                    const active = selection[module.key] === option;
                    return (
                      <button
                        key={option}
                        onClick={() => onSelectionChange({ ...selection, [module.key]: option })}
                        className={`option-button ${active ? 'option-button-active' : ''}`}
                      >
                        <span>{option}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function PreviewPanel({
  selection,
  wireframe,
  shadow,
  dimensions,
  structureMode,
  onWireframeChange,
  onShadowChange,
  onDimensionsChange,
  onStructureModeChange,
  chairReferencePack,
  onReferencePackCapture,
}: {
  selection: SelectionState;
  wireframe: boolean;
  shadow: boolean;
  dimensions: boolean;
  structureMode: 'solid' | 'analysis';
  onWireframeChange: (value: boolean) => void;
  onShadowChange: (value: boolean) => void;
  onDimensionsChange: (value: boolean) => void;
  onStructureModeChange: (value: 'solid' | 'analysis') => void;
  chairReferencePack: ChairReferencePack | null;
  onReferencePackCapture: (pack: ChairReferencePack) => void;
}) {
  const [captureRequest, setCaptureRequest] = useState(0);
  const [capturing, setCapturing] = useState(false);

  function handleReferenceViewsCaptured(views: Omit<ChairReferencePack, 'id' | 'generatedAt' | 'sourceModelPath'>) {
    onReferencePackCapture({
      id: `chair-ref-${Date.now()}`,
      ...views,
      generatedAt: new Date().toISOString(),
      sourceModelPath: '/models/chair.glb',
    });
    setCapturing(false);
  }

  return (
    <section className="glass-panel preview-showcase-panel relative flex min-h-0 flex-col overflow-hidden p-4 shadow-glow">
      <div className="absolute right-4 top-4 z-20 rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-xs text-cyan">
        Structure Preview · Real-time Three.js Render
      </div>
      <PanelTitle icon={Box} title="家具 3D 预览" subtitle="旋转 · 缩放 · 材质切换" />

      <div className="mt-4 grid grid-cols-5 gap-2">
        <ToggleChip icon={Palette} active={structureMode === 'analysis'} onClick={() => onStructureModeChange(structureMode === 'solid' ? 'analysis' : 'solid')}>
          结构模式
        </ToggleChip>
        <ToggleChip icon={Grid3X3} active={wireframe} onClick={() => onWireframeChange(!wireframe)}>
          线框
        </ToggleChip>
        <ToggleChip icon={Layers3} active={shadow} onClick={() => onShadowChange(!shadow)}>
          阴影
        </ToggleChip>
        <ToggleChip icon={Ruler} active={dimensions} onClick={() => onDimensionsChange(!dimensions)}>
          尺寸辅助
        </ToggleChip>
        <button
          className="command-button command-button-accent justify-center"
          onClick={() => {
            setCapturing(true);
            setCaptureRequest((value) => value + 1);
          }}
        >
          {capturing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          捕获参考视图
        </button>
      </div>

      <div className="studio-canvas relative mt-4 min-h-[330px] flex-1 overflow-hidden rounded-[22px] border border-white/10">
        <div className="product-name-overlay">
          <span>BAUHAUS</span>
          <span>M-FOLD</span>
          <span>CHAIR</span>
        </div>
        <div className="product-brief-overlay">
          <div className="product-brief-kicker">DESIGN BRIEF</div>
          <div className="product-brief-line">
            <span>Type</span>
            <strong>{cleanLabel(selection.furniture)}</strong>
          </div>
          <div className="product-brief-line">
            <span>Style</span>
            <strong>{cleanLabel(selection.style)}</strong>
          </div>
          <div className="product-brief-line">
            <span>Structure</span>
            <strong>{cleanLabel(selection.structure)}</strong>
          </div>
          <div className="product-brief-line">
            <span>Material</span>
            <strong>{cleanLabel(selection.material)}</strong>
          </div>
          <div className="product-brief-line">
            <span>Scenario</span>
            <strong>{cleanLabel(selection.scenario)}</strong>
          </div>
        </div>
        <Canvas camera={{ position: [3.25, 1.45, 3.85], fov: 36, near: 0.01, far: 100 }} shadows dpr={[1, 2]}>
          <color attach="background" args={['#030403']} />
          <fog attach="fog" args={['#030403', 5.8, 10]} />
          <ambientLight intensity={0.08} />
          <spotLight position={[0, 4.35, 2.35]} angle={0.48} penumbra={0.82} intensity={8.2} castShadow shadow-mapSize={[2048, 2048]} />
          <spotLight position={[-2.6, 2.4, -1.4]} angle={0.55} penumbra={0.9} intensity={1.2} color="#dfe7d8" />
          <directionalLight position={[3, 3, 2]} intensity={0.65} />
          <Suspense fallback={<Html center className="text-sm text-slate-200">Loading chair model...</Html>}>
            <ChairModel materialName={selection.material} wireframe={wireframe} analysis={structureMode === 'analysis'} />
            <SpotlightStage />
            <Environment preset="night" />
            {shadow && <ContactShadows position={[0, -1.04, 0]} opacity={0.82} scale={4.4} blur={2.8} far={2.4} color="#050604" />}
            {dimensions && <DimensionGuide />}
          </Suspense>
          <OrbitControls makeDefault enablePan={false} minDistance={2.4} maxDistance={7} autoRotate autoRotateSpeed={0.45} />
        </Canvas>
      </div>

      <ReferenceCaptureCanvas selection={selection} requestId={captureRequest} onCaptured={handleReferenceViewsCaptured} />

      <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">当前模型</span>
          <p className="text-sm font-medium text-slate-100">
            {cleanLabel(selection.style)} / {cleanLabel(selection.structure)} / {cleanLabel(selection.material)}
          </p>
        </div>
        <div className="text-xs text-slate-500">真实模型来源：/models/chair.glb</div>
      </div>

      {chairReferencePack && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          <ReferenceThumb label="Front 3/4 View" src={chairReferencePack.frontView} />
          <ReferenceThumb label="Side View" src={chairReferencePack.sideView} />
          <ReferenceThumb label="Perspective" src={chairReferencePack.perspectiveView} />
          <ReferenceThumb label="Detail" src={chairReferencePack.detailView} />
        </div>
      )}
    </section>
  );
}

function ChairModel({ materialName, wireframe, analysis }: { materialName: string; wireframe: boolean; analysis: boolean }) {
  const gltf = useGLTF('/models/chair.glb');
  const model = useMemo(() => {
    const clonedScene = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    clonedScene.position.copy(center).multiplyScalar(-1);
    const maxDimension = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.35 / maxDimension;
    const floorY = -1.05;
    const y = floorY + (size.y * scale) / 2;

    return { scene: clonedScene, scale, position: new THREE.Vector3(0, y, 0) };
  }, [gltf.scene]);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        ...(materialPresets[materialName] ?? materialPresets['Aluminum Alloy 铝合金']),
        side: THREE.DoubleSide,
        wireframe,
        emissive: analysis ? new THREE.Color('#0f4ea8') : new THREE.Color('#000000'),
        emissiveIntensity: analysis ? 0.12 : 0,
      }),
    [analysis, materialName, wireframe],
  );

  model.scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.material = material;
    }
  });

  return (
    <group position={model.position} scale={model.scale} rotation={[0, -0.28, 0]}>
      <primitive object={model.scene} />
    </group>
  );
}

useGLTF.preload('/models/chair.glb');

function ReferenceCaptureCanvas({
  selection,
  requestId,
  onCaptured,
}: {
  selection: SelectionState;
  requestId: number;
  onCaptured: (views: Omit<ChairReferencePack, 'id' | 'generatedAt' | 'sourceModelPath'>) => void;
}) {
  return (
    <div className="reference-capture-canvas">
      <Canvas
        camera={{ position: [3.4, 2.25, 4.2], fov: 34, near: 0.01, far: 100 }}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        shadows
        dpr={[2, 3]}
      >
        <color attach="background" args={['#171b24']} />
        <hemisphereLight intensity={0.9} groundColor="#0b0f16" color="#f8fafc" />
        <directionalLight position={[4, 6, 3]} intensity={2.2} />
        <Suspense fallback={null}>
          <ChairModel materialName={selection.material} wireframe={false} analysis={false} />
          <Environment preset="studio" />
          <ReferenceCaptureRig requestId={requestId} onCaptured={onCaptured} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function ReferenceCaptureRig({
  requestId,
  onCaptured,
}: {
  requestId: number;
  onCaptured: (views: Omit<ChairReferencePack, 'id' | 'generatedAt' | 'sourceModelPath'>) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    if (!requestId) return;

    let cancelled = false;
    const perspectiveCamera = camera as THREE.PerspectiveCamera;
    const previousSize = new THREE.Vector2();
    gl.getSize(previousSize);
    const previousPixelRatio = gl.getPixelRatio();
    gl.setPixelRatio(2);
    gl.setSize(1024, 1024, false);
    const captures = [
      { key: 'frontView' as const, position: new THREE.Vector3(2.25, 1.08, 3.15), target: new THREE.Vector3(0, -0.08, 0) },
      { key: 'sideView' as const, position: new THREE.Vector3(-3.2, 1.05, 1.65), target: new THREE.Vector3(0, -0.04, 0) },
      { key: 'perspectiveView' as const, position: new THREE.Vector3(2.9, 1.25, -2.8), target: new THREE.Vector3(0, -0.05, 0) },
      { key: 'detailView' as const, position: new THREE.Vector3(1.35, 1.12, 1.15), target: new THREE.Vector3(0, 0.24, 0) },
    ];

    async function capture() {
      const views: Omit<ChairReferencePack, 'id' | 'generatedAt' | 'sourceModelPath'> = {};
      for (const item of captures) {
        perspectiveCamera.fov = item.key === 'detailView' ? 24 : 38;
        perspectiveCamera.position.copy(item.position);
        perspectiveCamera.lookAt(item.target);
        perspectiveCamera.updateProjectionMatrix();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        gl.render(scene, perspectiveCamera);
        views[item.key] = gl.domElement.toDataURL('image/png');
      }

      if (!cancelled) onCaptured(views);
    }

    void capture();
    return () => {
      cancelled = true;
      gl.setPixelRatio(previousPixelRatio);
      gl.setSize(previousSize.x, previousSize.y, false);
    };
  }, [camera, gl, requestId, scene]);

  return null;
}

function ReferenceThumb({ label, src }: { label: string; src?: string }) {
  return (
    <div className="reference-thumb">
      {src ? <img src={src} alt={label} /> : <div className="reference-thumb-empty" />}
      <span>{label}</span>
    </div>
  );
}

function SpotlightStage() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.085, 0]} receiveShadow>
        <circleGeometry args={[2.35, 96]} />
        <meshStandardMaterial color="#d9ddd1" roughness={0.46} metalness={0.04} transparent opacity={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.095, 0]}>
        <circleGeometry args={[3.35, 128]} />
        <meshBasicMaterial color="#f5f4e9" transparent opacity={0.1} />
      </mesh>
    </group>
  );
}

function DimensionGuide() {
  return (
    <group position={[0, -0.98, 0]}>
      <gridHelper args={[4, 12, '#3B82F6', '#2b3342']} position={[0, 0, 0]} />
      <lineSegments position={[0, 0.02, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={8}
            array={new Float32Array([-1.25, 0, -1.25, 1.25, 0, -1.25, 1.25, 0, -1.25, 1.25, 0, 1.25, 1.25, 0, 1.25, -1.25, 0, 1.25, -1.25, 0, 1.25, -1.25, 0, -1.25])}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#22D3EE" transparent opacity={0.75} />
      </lineSegments>
    </group>
  );
}

function StoryPanel({ emotionKeywords, languageTags, selection }: { emotionKeywords: string[]; languageTags: string[]; selection: SelectionState }) {
  return (
    <aside className="glass-panel story-dark-panel flex min-h-0 flex-col overflow-hidden p-4">
      <PanelTitle icon={Sparkles} title="故事生成器" subtitle="设计叙事智能" />
      <div className="mt-4 shrink-0">
        <div className="section-label">Emotion Keywords</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {emotionKeywords.map((keyword) => (
            <span className="keyword-chip" key={keyword}>
              {keyword}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-5 min-h-0 overflow-y-auto rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
        <div className="section-label">生成的设计故事</div>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          这把椅子以 {cleanLabel(selection.structure)} 结构为核心，将秩序感转化为可见的结构节奏。
          {cleanLabel(selection.material)} 材质的冷峻反光与悬浮式坐面形成对比，使家具在空间中呈现出轻盈而稳定的姿态。
          它并非只是一个坐具，而是一次关于身体、结构与空间关系的实验。
        </p>
      </div>
      <div className="mt-5 shrink-0">
        <div className="section-label">AI Matched Design Language</div>
        <div className="mt-3 space-y-2">
          {languageTags.map((tag) => (
            <div className="language-row" key={tag}>
              <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_14px_rgba(34,211,238,0.7)]" />
              {tag}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

function DesignBrief({ selection, emotionKeywords }: { selection: SelectionState; emotionKeywords: string[] }) {
  const rows = [
    ['Furniture Type', selection.furniture],
    ['Style', cleanLabel(selection.style)],
    ['Structure', cleanLabel(selection.structure)],
    ['Material', cleanLabel(selection.material)],
    ['Scenario', cleanLabel(selection.scenario)],
    ['Emotion', emotionKeywords.map((item) => ({ 沉浸: 'Immersion', 共鸣: 'Resonance', 秩序: 'Order', 张力: 'Tension', 轻盈: 'Lightness' })[item]).join(' / ')],
  ];

  return (
    <footer className="glass-panel shrink-0 px-4 py-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="section-label">设计摘要</div>
          <div className="mt-3 grid grid-cols-6 gap-2">
            {rows.map(([label, value]) => (
              <div className="summary-cell" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <CommandButton icon={Download}>保存摘要</CommandButton>
          <CommandButton icon={ArrowRight} accent>
            发送到图像提示词
          </CommandButton>
        </div>
      </div>
    </footer>
  );
}

function ImageGeneration({
  selection,
  chairReferencePack,
  onPageChange,
  onMarketingAssetsChange,
  onCatalogAssetsChange,
}: {
  selection: SelectionState;
  chairReferencePack: ChairReferencePack | null;
  onPageChange: (page: PageId) => void;
  onMarketingAssetsChange: (assets: MarketingAsset[]) => void;
  onCatalogAssetsChange: (assets: MarketingAsset[]) => void;
}) {
  const [mode, setMode] = useState<RenderMode>('Commercial Scene Render');
  const consistencyMode: ConsistencyMode = 'Strict';
  const [retailPreset, setRetailPreset] = useState('Louis Vuitton Boutique');
  const [storeZone, setStoreZone] = useState('Lounge / VIP Area');
  const [brandSignage, setBrandSignage] = useState<'Off' | 'Minimal' | 'Visible'>('Off');
  const [sceneDistance, setSceneDistance] = useState(50);
  const [chatInput, setChatInput] = useState('我希望画面像高端精品店的休息区，椅子真的可以被顾客坐下使用，环境有暖色皮革、木质墙面和柔和灯带。');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: 'ai',
      text: '已准备根据品牌门店、空间分区和距离控制生成商业场景 prompt。',
    },
  ]);
  const [conceptDirections, setConceptDirections] = useState<ConceptDirection[]>([]);
  const [conceptPrompt, setConceptPrompt] = useState('');
  const [intent, setIntent] = useState(
    '我希望画面更有高级感，椅子放在一个奢侈品线下店里，灯光有柔和反射，突出 M 形结构和当前选择的真实材质。',
  );
  const [optimizedPrompt, setOptimizedPrompt] = useState(() => createDefaultCommercialPrompt(initialSelection.material));
  const [negativePrompt, setNegativePrompt] = useState(() => createMaterialAwareNegativePrompt(initialSelection.material));
  const [renderSets, setRenderSets] = useState<Record<RenderMode, RenderCard[]>>(() => readPersistedRenderSets(optimizedPrompt));
  const [activeRenderId, setActiveRenderId] = useState('render-01');
  const [previewRender, setPreviewRender] = useState<RenderCard | null>(null);
  const [assetStoreReady, setAssetStoreReady] = useState(false);
  const [loading, setLoading] = useState<'optimize' | 'generate' | null>(null);
  const [apiStatus, setApiStatus] = useState('OpenAI 图像接口已就绪');

  const designBrief = [
    `Furniture Type: ${selection.furniture}`,
    `Style: ${cleanLabel(selection.style)}`,
    `Structure: ${cleanLabel(selection.structure)}`,
    `Material: ${cleanLabel(selection.material)}`,
    `Scenario: ${cleanLabel(selection.scenario)}`,
  ].join('\n');
  const materialRule = getMaterialQualityRule(selection.material);
  const designStory = `This chair uses an M-shaped folding structure to translate spatial order into visible structural rhythm. ${cleanLabel(selection.material)} gives the object a distinct material identity, while the silhouette stays light, stable, and experimental.`;
  const designTags = ['Structural Rhythm', 'Cold Precision', 'Lightweight Tension', 'Spatial Order', 'Aluminum Reflection', 'Experimental Calmness'];
  const materialQualityRule = materialRule.prompt;
  const sceneDistancePrompt =
    sceneDistance < 34
      ? 'close interior detail photograph, chair occupies about 55% of the frame, partial surrounding furniture and floor contact remain visible, focus on material texture while preserving real spatial context'
      : sceneDistance > 66
        ? 'wide interior usage photograph, chair occupies about 22% of the frame, emphasize architecture, circulation space, retail fixtures, and how the chair belongs in the environment'
        : 'mid-distance interior photograph, chair occupies about 35% of the frame, balanced furniture, floor contact, surrounding retail context, and natural human-scale composition';

  const renders = renderSets[mode];
  const selectedRenders = Object.values(renderSets).flat().filter((render) => render.selected);
  const activeRender = renders.find((render) => render.id === activeRenderId) ?? renders[0];

  useEffect(() => {
    let ignore = false;
    readRenderSetsFromIndexedDb()
      .then((savedSets) => {
        if (!ignore && savedSets) setRenderSets(savedSets);
      })
      .finally(() => {
        if (!ignore) setAssetStoreReady(true);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (assetStoreReady) persistRenderSets(renderSets);
  }, [assetStoreReady, renderSets]);

  useEffect(() => {
    setOptimizedPrompt(createDefaultCommercialPrompt(selection.material));
    setNegativePrompt(createMaterialAwareNegativePrompt(selection.material));
  }, [selection.material]);

  useEffect(() => {
    const selectedAssets = Object.values(renderSets)
      .flat()
      .filter((render) => render.selected && render.imageUrl)
      .map((render) => ({
        id: `${render.type}:${render.id}`,
        title: render.title,
        type: render.type,
        imageUrl: render.imageUrl!,
        prompt: render.prompt,
        seed: render.seed,
      }));

    onMarketingAssetsChange(selectedAssets.filter((asset) => asset.type === 'Commercial Scene Render'));
    onCatalogAssetsChange(selectedAssets);
  }, [onCatalogAssetsChange, onMarketingAssetsChange, renderSets]);

  if (!chairReferencePack) {
    return (
      <section className="glass-panel flex flex-1 items-center justify-center p-8">
        <div className="max-w-xl text-center">
          <Camera className="mx-auto h-10 w-10 text-cyan" />
          <h2 className="mt-4 text-3xl font-semibold">还没有捕获参考视图</h2>
          <p className="mt-3 text-slate-400">请先返回创意生成页，从椅子模型中捕获参考视图。</p>
          <button className="command-button command-button-accent mx-auto mt-6" onClick={() => onPageChange('creative')}>
            <ArrowRight className="h-4 w-4" />
            返回创意生成页
          </button>
        </div>
      </section>
    );
  }

  const activeReferencePack = chairReferencePack;
  const referenceImages = [activeReferencePack.frontView, activeReferencePack.sideView, activeReferencePack.perspectiveView, activeReferencePack.detailView].filter(
    (image): image is string => Boolean(image),
  );

  async function callOpenAI(systemPrompt: string, userText: string) {
    const response = await fetch('/api/openai/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: `${systemPrompt}\n\n${userText}`,
              },
            ],
          },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || data?.error || 'OpenAI API request failed.');
    }
    return extractOpenAIText(data);
  }

  async function generateImage(prompt: string, images: string[]) {
    const imageSize = mode === 'Commercial Scene Render' ? '1536x1024' : '1024x1024';
    const response = await fetch('/api/openai/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        images,
        consistency_mode: consistencyMode,
        size: imageSize,
        quality: 'high',
        background: mode === 'Single Object Asset' ? 'transparent' : undefined,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || data?.error || 'OpenAI image generation failed.');
    }
    const imageUrl = extractImageUrl(data);
    if (!imageUrl) {
      throw new Error('OpenAI image response did not include image data.');
    }
    return imageUrl;
  }

  async function optimizePrompt() {
    setLoading('optimize');
    setApiStatus('Optimizing prompt with OpenAI...');
    try {
      const text = await callOpenAI(
        'You are a senior prompt engineer for luxury furniture product rendering. Return JSON only with keys optimizedPrompt and negativePrompt.',
        `Imported design brief:\n${designBrief}\n\nUser image intent:\n${intent}`,
      );
      const parsed = parseJsonFromText(text);
      const nextPrompt = parsed.optimizedPrompt || text || optimizedPrompt;
      const nextNegative = parsed.negativePrompt || negativePrompt;
      setOptimizedPrompt(nextPrompt);
      setNegativePrompt(nextNegative);
      setApiStatus('Prompt optimized by OpenAI');
    } catch (error) {
      setApiStatus(error instanceof Error ? error.message : 'Prompt optimization failed.');
    } finally {
      setLoading(null);
    }
  }

  async function refineScenePrompt() {
    const userText = chatInput.trim();
    if (!userText) return;
    setLoading('optimize');
    setChatMessages((messages) => [...messages, { role: 'user', text: userText }]);
    setApiStatus('Refining commercial scene prompt with OpenAI...');
    try {
      const text = await callOpenAI(
        'You are a luxury interior photography prompt editor for furniture-in-use scenes. Return JSON only with keys optimizedPrompt and reply. The prompt must avoid trademark infringement if signage is Off. It must make the chair feel physically integrated into the scene, with correct floor contact, perspective, shadows, reflections, scale, and real usage context. It must preserve the selected chair material from the imported design brief with realistic surface detail and lighting response. Avoid pedestal display, isolated product render, floating object, showroom cutout, museum exhibit language, wrong material, generic gray clay render, and dull painted surfaces.',
        `Brand Retail Scene Preset: ${retailPreset}
Store Zone / Scene Type: ${storeZone}
Brand Signage: ${brandSignage}
Scene Distance: ${sceneDistancePrompt}
Design brief:
${designBrief}
Current prompt:
${optimizedPrompt}
User refinement:
${userText}`,
      );
      const parsed = parseJsonFromText(text);
      const nextPrompt = parsed.optimizedPrompt || text || optimizedPrompt;
      setOptimizedPrompt(nextPrompt);
      setChatMessages((messages) => [
        ...messages,
        {
          role: 'ai',
          text:
            parsed.reply ||
            `已更新当前场景提示词：${nextPrompt}`,
        },
      ]);
      setChatInput('');
      setApiStatus('Commercial scene prompt refined.');
    } catch (error) {
      setApiStatus(error instanceof Error ? error.message : 'Scene prompt refinement failed.');
    } finally {
      setLoading(null);
    }
  }

  async function generateConceptDirections() {
    setLoading('optimize');
    setApiStatus('正在使用 OpenAI 生成概念方向...');
    try {
      const text = await callOpenAI(
        'You are a conceptual art director for collectible furniture. Return JSON only with key directions, an array of 3-5 items with title and prompt.',
        `Design story:
${designStory}

Design tags:
${designTags.join(', ')}`,
      );
      const parsed = parseJsonFromText(text);
      const directions = Array.isArray(parsed.directions)
        ? parsed.directions.slice(0, 5).map((item: Partial<ConceptDirection>, index: number) => ({
            id: `concept-${index + 1}`,
            title: item.title || `Concept Direction ${index + 1}`,
            prompt: item.prompt || '',
          }))
        : [
            {
              id: 'concept-1',
              title: 'Glacier Silence',
              prompt:
                'A single aluminum M-fold chair standing on a pale glacier surface, cold blue atmosphere, reflective ice, quiet spatial order, minimalist surreal product concept.',
            },
            {
              id: 'concept-2',
              title: 'Lunar Gallery',
              prompt:
                'The chair appears in a moon-like white terrain, surrounded by soft shadows and metallic dust, expressing isolation and structural precision.',
            },
            {
              id: 'concept-3',
              title: 'Data Cathedral',
              prompt:
                'The chair is placed in a vast computational architecture made of light grids and translucent panels, expressing order and parametric rhythm.',
            },
          ];
      setConceptDirections(directions);
      setConceptPrompt(directions[0]?.prompt ?? '');
      setApiStatus('Concept directions generated.');
    } catch (error) {
      setApiStatus(error instanceof Error ? error.message : 'Concept direction generation failed.');
    } finally {
      setLoading(null);
    }
  }

  async function generateSet() {
    setLoading('generate');
    setApiStatus('正在根据参考视图生成图像...');
    try {
      const referenceRule =
        mode === 'Single Object Asset'
          ? `Create a premium catalog-grade single furniture asset from the captured reference views. Preserve the exact chair design, silhouette, structure, proportions, M-shaped folding geometry, seat-back relationship, leg geometry, joint relationship, and material logic. Do not redesign or invent a new chair. ${materialQualityRule} Render one complete chair only, fully visible, centered, with clean product-photography lighting, crisp edges, realistic thickness, high material fidelity, and no cropping. Use a transparent background if available; otherwise use a pure solid white background for background-removal preprocessing. No floor line, no wall line, no environment, no props, no background objects, no cast shadow.`
          : mode === 'Commercial Scene Render'
            ? `Create a high-end commercial interior photograph using the captured chair reference views as the design anchor. This is not a product cutout and not an exhibition pedestal. Preserve the core silhouette, M-shaped folding geometry, proportions, leg relationship, seat-back relationship, and ${cleanLabel(selection.material)} material identity. ${materialQualityRule} Integrate the chair naturally into a real furniture application scene: the chair must sit on the same floor plane as the room, with physically believable contact shadows, shared color temperature, matching perspective, ambient reflections, correct scale, and surrounding furniture or retail fixtures that prove it belongs there. Use real interior photography language: 35mm or 50mm lens, natural camera height, balanced exposure, depth, spatial layering, coherent shadows, and subtle imperfections.`
            : `Create a high-quality conceptual editorial image from the captured chair reference views. Preserve the recognizable M-fold silhouette, proportions, and selected material identity. ${materialQualityRule} The image may be poetic and atmospheric, but the chair must remain physically believable, sharply resolved, and materially convincing. Use art-direction language, controlled composition, strong lighting concept, and clear visual metaphor rather than generic abstract background.`;

      let nextCards: RenderCard[];
      if (mode === 'Single Object Asset') {
        nextCards = createProductAssetCards(referenceRule, selection.material);
      } else if (mode === 'Concept Image') {
        const conceptBasePrompt =
          conceptPrompt ||
          'A conceptual image expressing structural rhythm, cold precision, aluminum reflection, and experimental calm around a single M-fold chair.';
        nextCards = createConceptCards(referenceRule, conceptBasePrompt);
      } else {
        const text = await callOpenAI(
          'You are a senior art director for luxury furniture photography. Return JSON only. Create an array named renders with 4 items. Each item must include title, prompt, seed, styleScore, materialAccuracy, sceneQuality. Scores are 0-100. Each prompt must be a production-ready image prompt: specify camera angle, lens feeling, composition, lighting, material behavior, floor contact, scale cues, surrounding objects, and a real usage scenario. Avoid generic luxury background, pedestal display, cutout look, floating object, and showroom poster composition.',
          `Render mode: ${mode}
Consistency mode: ${consistencyMode}
Reference source: Creative Hub chairReferencePack ${activeReferencePack.id}
Brand Retail Scene Preset: ${retailPreset}
Store Zone / Scene Type: ${storeZone}
Brand Signage: ${brandSignage}
Scene Distance: ${sceneDistancePrompt}
Design brief:
${designBrief}
Current Scene Prompt:
${optimizedPrompt}
Reference rule:
${referenceRule}
Material quality rule:
${materialQualityRule}
Negative prompt:
${negativePrompt}`,
        );
        const parsed = parseJsonFromText(text);
        nextCards = Array.isArray(parsed.renders)
          ? parsed.renders.slice(0, 4).map((item: Partial<RenderCard>, index: number) => ({
              id: `render-${String(index + 1).padStart(2, '0')}`,
              title: item.title || `Scene Render ${String(index + 1).padStart(2, '0')}`,
              type: mode,
              seed: Number(item.seed) || Math.floor(240000 + Math.random() * 690000),
              styleScore: clampScore(item.styleScore, 88 - index),
              materialAccuracy: clampScore(item.materialAccuracy, 90 - index),
              sceneQuality: clampScore(item.sceneQuality, 86 + index),
              selected: index === 0,
              prompt: `${referenceRule}\n\n${item.prompt || optimizedPrompt}`,
            }))
          : createRenderCards(mode, optimizedPrompt, selection.material);
      }
      setRenderSets((sets) => ({ ...sets, [mode]: nextCards.map((card) => ({ ...card, imageUrl: undefined, error: undefined })) }));
      setActiveRenderId(nextCards[0]?.id ?? 'render-01');
      setApiStatus('正在使用 OpenAI GPT Image 生成高质量图像...');

      const imageCards: RenderCard[] = [];
      for (let index = 0; index < nextCards.length; index += 1) {
        const card = nextCards[index];
        setApiStatus(`正在生成第 ${index + 1} / ${nextCards.length} 张图像...`);
        const generatedCard = await generateCardWithRetry(card, async () => {
          const productNegative = mode === 'Single Object Asset' ? ', white rectangle, white card, background panel, room, wall, floor texture, showroom, interior, props, table, plant, people, marble, tiles, horizon line, visible corner, environmental background, shadow cast on floor' : '';
          const imagePrompt =
            mode === 'Single Object Asset'
              ? `${card.prompt}\n\nNegative prompt: ${productNegative}`
              : `${card.prompt}\n\nNegative prompt: ${negativePrompt}`;
          const generatedImage = await generateImage(imagePrompt, referenceImages);
          if (mode !== 'Single Object Asset') return { ...card, imageUrl: generatedImage };

          try {
            const transparentPng = await removeWhiteBackground(generatedImage);
            return { ...card, imageUrl: transparentPng };
          } catch {
            return { ...card, imageUrl: generatedImage, error: 'Background removal failed; using white background fallback.' };
          }
        });
        imageCards.push(generatedCard);
        setRenderSets((sets) => ({ ...sets, [mode]: [...imageCards, ...nextCards.slice(index + 1)] }));
        if (index < nextCards.length - 1) await wait(900);
      }

      setRenderSets((sets) => ({ ...sets, [mode]: imageCards }));
      const failedCount = imageCards.filter((card) => card.error).length;
      setApiStatus(failedCount ? `OpenAI returned ${imageCards.length - failedCount} images, ${failedCount} failed.` : 'Real image set generated by OpenAI GPT Image');
    } catch (error) {
      setApiStatus(error instanceof Error ? error.message : 'Image set generation failed.');
    } finally {
      setLoading(null);
    }
  }

  function switchMode(nextMode: RenderMode) {
    setMode(nextMode);
    setActiveRenderId(renderSets[nextMode][0]?.id ?? 'render-01');
  }

  function toggleSelected(id: string) {
    setRenderSets((sets) => ({
      ...sets,
      [mode]: sets[mode].map((item) => (item.id === id ? { ...item, selected: !item.selected } : item)),
    }));
    setActiveRenderId(id);
  }

  function clearCurrentMode() {
    const cleared = createRenderCards(mode, optimizedPrompt, selection.material);
    setRenderSets((sets) => ({ ...sets, [mode]: cleared }));
    setActiveRenderId(cleared[0]?.id ?? 'render-01');
    setApiStatus(`${mode} assets cleared.`);
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="glass-panel flex shrink-0 items-center justify-between gap-3 px-4 py-3">
        <div>
          <div className="text-xs uppercase tracking-[0.28em] text-slate-500">图像生成</div>
          <h2 className="text-lg font-semibold">提示词到效果图生成工作台</h2>
        </div>
        <div className="flex gap-2">
          <button className={`mode-button ${mode === 'Single Object Asset' ? 'mode-button-active' : ''}`} onClick={() => switchMode('Single Object Asset')}>
            单体家具资产
          </button>
          <button className={`mode-button ${mode === 'Commercial Scene Render' ? 'mode-button-active' : ''}`} onClick={() => switchMode('Commercial Scene Render')}>
            商业空间场景
          </button>
          <button className={`mode-button ${mode === 'Concept Image' ? 'mode-button-active' : ''}`} onClick={() => switchMode('Concept Image')}>
            概念氛围图
          </button>
          <CommandButton icon={Sparkles} accent onClick={generateSet} disabled={loading !== null}>
            生成图像
          </CommandButton>
          <CommandButton icon={RefreshCw} onClick={clearCurrentMode} disabled={loading !== null}>
            清空当前
          </CommandButton>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(580px,1fr)_330px] gap-4 overflow-hidden">
        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
            <PanelTitle icon={Wand2} title="AI 提示词工作室" subtitle={mode === 'Single Object Asset' ? '自动单体资产规则' : mode === 'Concept Image' ? '基于故事的概念提示词' : '商业场景微调'} />
          <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <PromptBlock title="导入的设计摘要">
              <pre className="whitespace-pre-wrap text-xs leading-6 text-slate-300">{designBrief}</pre>
            </PromptBlock>
            <PromptBlock title="参考视图">
              <div className="grid grid-cols-3 gap-2">
                <ReferenceThumb label="正面" src={activeReferencePack.frontView} />
                <ReferenceThumb label="侧面" src={activeReferencePack.sideView} />
                <ReferenceThumb label="透视" src={activeReferencePack.perspectiveView} />
              </div>
            </PromptBlock>
            {mode === 'Single Object Asset' ? (
              <PromptBlock title="单体资产自动规则">
                <div className="space-y-3 text-sm leading-6 text-slate-300">
                  <p>输入来源：已捕获的椅子参考视图。</p>
                  <p>材质来源：{cleanLabel(selection.material)}。</p>
                  <p>步骤 1：生成纯净单体椅子图。步骤 2：移除背景并保存为透明 PNG。</p>
                  <p className="text-slate-500">单体家具资产模式不会使用左侧场景提示词。</p>
                </div>
              </PromptBlock>
            ) : mode === 'Commercial Scene Render' ? (
              <>
                <PromptBlock title="品牌空间模板">
                  <div className="flex flex-wrap gap-2">
                    {['Louis Vuitton Boutique', 'Prada Store', 'Apple Store'].map((item) => (
                      <button key={item} className={`mode-button ${retailPreset === item ? 'mode-button-active' : ''}`} onClick={() => setRetailPreset(item)}>
                        {item}
                      </button>
                    ))}
                  </div>
                </PromptBlock>
                <PromptBlock title="空间区域 / 场景类型">
                  <div className="flex flex-wrap gap-2">
                    {['Lounge / VIP Area', 'Window Display Seating', 'Service Consultation Area'].map((item) => (
                      <button key={item} className={`mode-button ${storeZone === item ? 'mode-button-active' : ''}`} onClick={() => setStoreZone(item)}>
                        {item}
                      </button>
                    ))}
                  </div>
                </PromptBlock>
                <PromptBlock title="品牌标识">
                  <div className="grid grid-cols-3 gap-2">
                    {(['Off', 'Minimal', 'Visible'] as const).map((item) => (
                      <button key={item} className={`mode-button justify-center ${brandSignage === item ? 'mode-button-active' : ''}`} onClick={() => setBrandSignage(item)}>
                        {item}
                      </button>
                    ))}
                  </div>
                </PromptBlock>
                <PromptBlock title="AI 提示词微调对话">
                  <div className="chat-window">
                    {chatMessages.map((message, index) => (
                      <div key={`${message.role}-${index}`} className={`chat-message chat-message-${message.role}`}>
                        {message.text}
                      </div>
                    ))}
                  </div>
                  <textarea className="prompt-textarea mt-3 h-24" value={chatInput} onChange={(event) => setChatInput(event.target.value)} />
                </PromptBlock>
                <button className="command-button command-button-accent w-full justify-center" onClick={refineScenePrompt} disabled={loading !== null}>
                  {loading === 'optimize' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  优化场景提示词
                </button>
                <PromptBlock title="场景距离">
                  <input className="scene-slider" type="range" min={0} max={100} value={sceneDistance} onChange={(event) => setSceneDistance(Number(event.target.value))} />
                  <div className="mt-2 text-xs text-slate-500">{sceneDistancePrompt}</div>
                </PromptBlock>
                <PromptBlock title="当前场景提示词">
                  <textarea className="prompt-textarea h-44" value={optimizedPrompt} onChange={(event) => setOptimizedPrompt(event.target.value)} />
                </PromptBlock>
                <PromptBlock title="负面提示词">
                  <textarea className="prompt-textarea h-28" value={negativePrompt} onChange={(event) => setNegativePrompt(event.target.value)} />
                </PromptBlock>
              </>
            ) : (
              <>
                <PromptBlock title="故事来源">
                  <p className="text-sm leading-6 text-slate-300">{designStory}</p>
                </PromptBlock>
                <PromptBlock title="设计标签">
                  <div className="flex flex-wrap gap-2">
                    {designTags.map((tag) => (
                      <span className="selected-pill" key={tag}>{tag}</span>
                    ))}
                  </div>
                </PromptBlock>
                <button className="command-button command-button-accent w-full justify-center" onClick={generateConceptDirections} disabled={loading !== null}>
                  {loading === 'optimize' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  生成概念方向
                </button>
                <PromptBlock title="AI 概念提示词建议">
                  <div className="space-y-2">
                    {conceptDirections.map((direction, index) => (
                      <button key={direction.id} className={`concept-direction ${conceptPrompt === direction.prompt ? 'concept-direction-active' : ''}`} onClick={() => setConceptPrompt(direction.prompt)}>
                        <strong>{String(index + 1).padStart(2, '0')} {direction.title}</strong>
                        <span>{direction.prompt}</span>
                      </button>
                    ))}
                  </div>
                </PromptBlock>
                <PromptBlock title="概念提示词">
                  <textarea className="prompt-textarea h-36" value={conceptPrompt} onChange={(event) => setConceptPrompt(event.target.value)} />
                </PromptBlock>
              </>
            )}
          </div>
        </aside>

        <section className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <div className="flex shrink-0 items-center justify-between">
            <PanelTitle icon={Camera} title="图像生成画布" subtitle={mode === 'Single Object Asset' ? '透明单体家具资产 · 2 张' : mode === 'Commercial Scene Render' ? '商业场景图组 · 2 x 2' : '概念图方向'} />
            <button className="command-button command-button-accent" onClick={generateSet} disabled={loading !== null}>
              {loading === 'generate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              生成图像
            </button>
          </div>
          <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.035] p-3 text-xs text-slate-400">{apiStatus}</div>
          <div className={`mt-4 grid min-h-0 flex-1 grid-cols-2 gap-4 overflow-y-auto pr-1 ${mode === 'Single Object Asset' ? 'product-render-grid' : ''}`}>
            {renders.map((render, index) => (
              <button
                key={render.id}
                className={`render-card ${activeRenderId === render.id ? 'render-card-active' : ''}`}
                onClick={() => setActiveRenderId(render.id)}
              >
                <div
                  className={`render-preview render-preview-${index + 1}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveRenderId(render.id);
                    if (render.imageUrl) setPreviewRender(render);
                  }}
                >
                  {render.imageUrl ? (
                    <img src={render.imageUrl} alt={render.title} className={`h-full w-full ${mode === 'Single Object Asset' ? 'object-contain' : 'object-cover'}`} />
                  ) : (
                    <div className="render-chair-shape" />
                  )}
                  {loading === 'generate' && !render.imageUrl && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-cyan">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                  {render.error && <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-100">{render.error}</div>}
                  <span>{render.title}</span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{displayRenderMode(render.type)}</p>
                    <p className="text-xs text-slate-500">{render.title}</p>
                  </div>
                  <label className="select-check" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" checked={render.selected} onChange={() => toggleSelected(render.id)} />
                    选择
                  </label>
                </div>
              </button>
            ))}
          </div>
        </section>

        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <PanelTitle icon={Check} title="资产控制面板" subtitle="选中资产 · 操作" />
          <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
            <div className="section-label">选中资产</div>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <MetaRow label="资产类型" value={displayRenderMode(activeRender.type)} />
              <MetaRow label="场景方向" value={mode === 'Commercial Scene Render' ? `${retailPreset} / ${storeZone}` : mode === 'Concept Image' ? (conceptDirections.find((item) => item.prompt === conceptPrompt)?.title || '概念方向') : '透明单体资产'} />
              <MetaRow label="距离" value={mode === 'Commercial Scene Render' ? (sceneDistance < 34 ? '近景' : sceneDistance > 66 ? '远景' : '中景') : '-'} />
              <MetaRow label="参考一致性" value={consistencyMode} />
              <MetaRow label="提示词版本" value="V03" />
              <MetaRow label="种子" value={String(activeRender.seed)} />
              <MetaRow label="质量评分" value={`${Math.round((activeRender.styleScore + activeRender.materialAccuracy + activeRender.sceneQuality) / 3)} / 100`} />
            </div>
          </div>
          <div className="mt-4 min-h-0 overflow-y-auto rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
            <div className="section-label">AI 视觉评估</div>
            <ul className="mt-3 space-y-3 text-sm leading-6 text-slate-300">
              <li>M 形结构轮廓清晰可见。</li>
              <li>材质表现与当前设计摘要一致。</li>
              <li>场景光线增强了高端空间氛围。</li>
              <li>椅子比例稳定，空间关系自然。</li>
            </ul>
          </div>
          <div className="mt-4 grid gap-2">
            <button className="command-button justify-center">用于营销</button>
            <button className="command-button justify-center">用于产品册</button>
            <button className="command-button justify-center">保存</button>
            <button className="command-button command-button-accent justify-center" onClick={() => toggleSelected(activeRender.id)}>
              加入已选图组
            </button>
          </div>
        </aside>
      </div>

      <footer className="glass-panel shrink-0 px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="section-label">已选图组</div>
            <div className="mt-3 flex gap-2">
              {selectedRenders.length ? (
                selectedRenders.map((render) => (
                  <span className="selected-pill" key={render.id}>
                    {render.title}
                  </span>
                ))
              ) : (
                <span className="text-sm text-slate-500">还没有选择图像</span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <CommandButton icon={Send} onClick={() => onPageChange('marketing')}>
              发送到营销生成
            </CommandButton>
            <CommandButton icon={FileText} accent>
              发送到报价 / 产品册
            </CommandButton>
          </div>
        </div>
      </footer>
      {previewRender?.imageUrl && (
        <div className="image-lightbox" role="dialog" aria-modal="true" onClick={() => setPreviewRender(null)}>
          <div className="image-lightbox-panel" onClick={(event) => event.stopPropagation()}>
            <div className="image-lightbox-header">
              <div>
                <div className="section-label">完整图像预览</div>
                <h3>{previewRender.title}</h3>
              </div>
              <button className="command-button" onClick={() => setPreviewRender(null)}>
                关闭
              </button>
            </div>
            <div className="image-lightbox-stage">
              <img src={previewRender.imageUrl} alt={previewRender.title} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function MarketingStudio({ selection, assets, onPageChange }: { selection: SelectionState; assets: MarketingAsset[]; onPageChange: (page: PageId) => void }) {
  const [activeAssetId, setActiveAssetId] = useState(assets[0]?.id ?? '');
  const [caption, setCaption] = useState(
    'A chair shaped by structure, light, and restraint. The M-fold silhouette turns industrial logic into a quiet spatial gesture, reflecting aluminum precision with gallery-level calm.',
  );
  const [hashtags, setHashtags] = useState(['#BauhausChair', '#FurnitureDesign', '#ProductDesign', '#LuxuryRetail', '#AluminumFurniture', '#DesignStudio']);
  const [tone, setTone] = useState('Editorial Luxury');
  const [previewDevice, setPreviewDevice] = useState<'web' | 'mobile'>('web');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('Ready to generate Instagram caption and hashtags.');

  const activeAsset = assets.find((asset) => asset.id === activeAssetId) ?? assets[0];
  const designStory = `This chair uses an M-shaped folding structure to translate spatial order into visible structural rhythm. The aluminum material creates a cool reflective surface, while the chair remains light, stable, and experimental.`;

  useEffect(() => {
    if (assets.length && !assets.some((asset) => asset.id === activeAssetId)) {
      setActiveAssetId(assets[0].id);
    }
  }, [activeAssetId, assets]);

  async function generateMarketingCopy() {
    setLoading(true);
    setStatus('正在使用 OpenAI 生成营销文案...');
    try {
      const response = await fetch('/api/openai/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: [
            {
              role: 'user',
              content: [
                {
                  type: 'input_text',
                  text: `You are a premium furniture brand social media strategist. Return JSON only with keys caption and hashtags. Hashtags must be an array of 8-12 strings.

Platform: Instagram
Tone: ${tone}
Design story: ${designStory}
Furniture: ${selection.furniture}
Style: ${cleanLabel(selection.style)}
Structure: ${cleanLabel(selection.structure)}
Material: ${cleanLabel(selection.material)}
Scenario: ${cleanLabel(selection.scenario)}
Selected image prompt: ${activeAsset?.prompt ?? '尚未选择图像'}`,
                },
              ],
            },
          ],
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || data?.error || 'Marketing copy generation failed.');
      const parsed = parseJsonFromText(extractOpenAIText(data));
      setCaption(parsed.caption || caption);
      if (Array.isArray(parsed.hashtags)) setHashtags(parsed.hashtags.slice(0, 12));
      setStatus('文案与标签已生成。');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Marketing copy generation failed.');
    } finally {
      setLoading(false);
    }
  }

  if (!assets.length) {
    return (
      <section className="glass-panel flex flex-1 items-center justify-center p-8">
        <div className="max-w-xl text-center">
          <Send className="mx-auto h-10 w-10 text-cyan" />
          <h2 className="mt-4 text-3xl font-semibold">还没有选择场景资产</h2>
          <p className="mt-3 text-slate-400">请先在图像生成页选择一张或多张商业场景图，再发送到营销生成页。</p>
          <button className="command-button command-button-accent mx-auto mt-6" onClick={() => onPageChange('image')}>
            <ArrowRight className="h-4 w-4" />
            返回图像生成
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="glass-panel flex shrink-0 items-center justify-between gap-3 px-4 py-3">
        <div>
          <div className="text-xs uppercase tracking-[0.28em] text-slate-500">营销生成</div>
          <h2 className="text-lg font-semibold">Instagram 智能发布工作台</h2>
        </div>
          <div className="flex gap-2">
            <button className="mode-button mode-button-active">Instagram 图文</button>
          <button className={`mode-button ${previewDevice === 'web' ? 'mode-button-active' : ''}`} onClick={() => setPreviewDevice('web')}>
            网页版预览
          </button>
          <button className={`mode-button ${previewDevice === 'mobile' ? 'mode-button-active' : ''}`} onClick={() => setPreviewDevice('mobile')}>
            手机版预览
          </button>
          <CommandButton icon={Sparkles} accent onClick={generateMarketingCopy} disabled={loading}>
            {loading ? '生成中...' : '生成文案'}
          </CommandButton>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(560px,1fr)_330px] gap-4 overflow-hidden">
        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <PanelTitle icon={Wand2} title="Instagram 文案" subtitle="正文 · 标签 · 语气" />
          <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <PromptBlock title="设计故事来源">
              <p className="text-sm leading-6 text-slate-300">{designStory}</p>
            </PromptBlock>
            <PromptBlock title="语气">
              <select className="prompt-textarea h-12" value={tone} onChange={(event) => setTone(event.target.value)}>
                <option>Editorial Luxury</option>
                <option>Academic Design Lab</option>
                <option>Minimal Gallery</option>
                <option>Retail Campaign</option>
              </select>
            </PromptBlock>
            <button className="command-button command-button-accent w-full justify-center" onClick={generateMarketingCopy} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              生成文案与标签
            </button>
            <PromptBlock title="正文文案">
              <textarea className="prompt-textarea h-44" value={caption} onChange={(event) => setCaption(event.target.value)} />
            </PromptBlock>
            <PromptBlock title="标签建议">
              <div className="flex flex-wrap gap-2">
                {hashtags.map((tag) => (
                  <span className="selected-pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </PromptBlock>
          </div>
        </aside>

        <section className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <div className="flex shrink-0 items-center justify-between">
            <PanelTitle icon={Camera} title="Instagram 排版预览" subtitle={`${previewDevice === 'web' ? '网页版样机' : '手机样机'} · 已选图像 + 文案 + 标签`} />
            <div className="rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-xs text-cyan">{status}</div>
          </div>
          <div className="mt-4 flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[22px] border border-white/10 bg-white/[0.035] p-5">
            {previewDevice === 'web' ? (
              <DesktopInstagramMockup key={`web-${activeAsset?.id}`} activeAsset={activeAsset} caption={caption} hashtags={hashtags} />
            ) : (
              <MobileInstagramMockup key={`mobile-${activeAsset?.id}`} activeAsset={activeAsset} caption={caption} hashtags={hashtags} />
            )}
          </div>
        </section>

        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <PanelTitle icon={Check} title="发布检查器" subtitle="资产 · 元数据 · 准备状态" />
          <div className="mt-4 space-y-3">
            {assets.map((asset) => (
              <button
                key={asset.id}
                type="button"
                className={`asset-row ${activeAsset?.id === asset.id ? 'asset-row-active' : ''}`}
                onClick={() => {
                  setActiveAssetId(asset.id);
                  setStatus(`Previewing ${asset.title}.`);
                }}
              >
                <img src={asset.imageUrl} alt={asset.title} />
                <span>
                  <strong>{asset.title}</strong>
                  <small>{displayRenderMode(asset.type)} · 种子 {asset.seed}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
            <div className="section-label">发布元数据</div>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <MetaRow label="格式" value="Instagram 信息流" />
              <MetaRow label="资产数量" value={String(assets.length)} />
              <MetaRow label="文案长度" value={`${caption.length} 字符`} />
              <MetaRow label="标签数量" value={String(hashtags.length)} />
              <MetaRow label="状态" value="草稿就绪" />
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function DesktopInstagramMockup({ activeAsset, caption, hashtags }: { activeAsset?: MarketingAsset; caption: string; hashtags: string[] }) {
  return (
    <div className="desktop-device">
      <div className="desktop-chrome">
        <span />
        <span />
        <span />
        <strong>instagram.com/furniture.studio</strong>
      </div>
      <div className="instagram-post">
        <div className="instagram-media">{activeAsset && <img key={activeAsset.id} src={activeAsset.imageUrl} alt={activeAsset.title} />}</div>
        <InstagramSidePanel caption={caption} hashtags={hashtags} />
      </div>
    </div>
  );
}

function MobileInstagramMockup({ activeAsset, caption, hashtags }: { activeAsset?: MarketingAsset; caption: string; hashtags: string[] }) {
  return (
    <div className="phone-device">
      <div className="phone-speaker" />
      <div className="mobile-instagram">
        <div className="mobile-topbar">
          <strong>Instagram</strong>
          <MoreHorizontal className="h-5 w-5" />
        </div>
        <div className="mobile-profile">
          <div className="instagram-avatar">FS</div>
          <div>
            <div className="flex items-center gap-1 font-semibold">
              furniture.studio <BadgeCheck className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-xs text-slate-500">Sponsored</div>
          </div>
        </div>
        <div className="mobile-media">{activeAsset && <img key={activeAsset.id} src={activeAsset.imageUrl} alt={activeAsset.title} />}</div>
        <div className="mobile-actions">
          <div className="flex gap-4">
            <Heart />
            <MessageCircle />
            <Send />
          </div>
          <Bookmark />
        </div>
        <div className="mobile-caption">
          <div className="font-semibold">729 likes</div>
          <p>
            <strong>furniture.studio</strong> {caption}
          </p>
          <div className="text-blue-500">{hashtags.join(' ')}</div>
        </div>
      </div>
    </div>
  );
}

function InstagramSidePanel({ caption, hashtags }: { caption: string; hashtags: string[] }) {
  return (
    <div className="instagram-side">
      <div className="instagram-header">
        <div className="instagram-avatar">FS</div>
        <div>
          <div className="flex items-center gap-1 font-semibold">
            furniture.studio <BadgeCheck className="h-4 w-4 text-blue-500" />
          </div>
          <div className="text-sm text-slate-500">Furniture Creative Studio</div>
        </div>
        <MoreHorizontal className="ml-auto h-5 w-5" />
      </div>
      <div className="instagram-caption">
        <strong>furniture.studio</strong> {caption}
        <div className="mt-4 text-blue-500">{hashtags.join(' ')}</div>
      </div>
      <div className="instagram-actions">
        <div className="flex gap-5">
          <Heart />
          <MessageCircle />
          <Repeat2 />
          <Send />
        </div>
        <Bookmark />
      </div>
      <div className="px-5 pb-4 text-sm font-semibold">729 likes</div>
      <div className="instagram-comment">
        <span>🙂</span>
        <span>Add a comment...</span>
        <button>Post</button>
      </div>
    </div>
  );
}

function QuoteBrochure({
  selection,
  assets,
  chairReferencePack,
  onPageChange,
}: {
  selection: SelectionState;
  assets: MarketingAsset[];
  chairReferencePack: ChairReferencePack | null;
  onPageChange: (page: PageId) => void;
}) {
  const productAsset = assets.find((asset) => asset.type === 'Single Object Asset');
  const sceneAsset = assets.find((asset) => asset.type === 'Commercial Scene Render');
  const heroImage = productAsset?.imageUrl || chairReferencePack?.perspectiveView || chairReferencePack?.frontView;
  const secondaryImage = sceneAsset?.imageUrl || assets.find((asset) => asset.id !== productAsset?.id)?.imageUrl || chairReferencePack?.sideView || heroImage;
  const detailImage = chairReferencePack?.detailView || assets[2]?.imageUrl || heroImage;
  const [documentMode, setDocumentMode] = useState<'quote' | 'brochure'>('quote');
  const [clientName, setClientName] = useState('MANN & BUTLER Collection Office');
  const [unitPrice, setUnitPrice] = useState(1280);
  const [quantity, setQuantity] = useState(12);
  const [leadTime, setLeadTime] = useState('28 business days');
  const story =
    'This chair uses an M-shaped folding structure to translate spatial order into visible structural rhythm. Aluminum material gives the object a cool reflective identity, while the silhouette stays light, stable, and experimental.';
  const subtotal = unitPrice * quantity;
  const tax = Math.round(subtotal * 0.08);
  const total = subtotal + tax;
  const productName = `${cleanLabel(selection.style)} M-Fold Chair`;

  function exportPdf() {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(createDocumentHtml({ productName, selection, heroImage, secondaryImage, detailImage, story, clientName, unitPrice, quantity, leadTime, subtotal, tax, total }));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="glass-panel flex shrink-0 items-center justify-between gap-3 px-4 py-3">
        <div>
          <div className="text-xs uppercase tracking-[0.28em] text-slate-500">报价 / 产品册</div>
          <h2 className="text-lg font-semibold">自动化文档排版工作台</h2>
        </div>
        <div className="flex gap-2">
          <button className={`mode-button ${documentMode === 'quote' ? 'mode-button-active' : ''}`} onClick={() => setDocumentMode('quote')}>
            报价单
          </button>
          <button className={`mode-button ${documentMode === 'brochure' ? 'mode-button-active' : ''}`} onClick={() => setDocumentMode('brochure')}>
            产品册
          </button>
          <CommandButton icon={Download} accent onClick={exportPdf}>
            导出 PDF
          </CommandButton>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(620px,1fr)_320px] gap-4 overflow-hidden">
        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <PanelTitle icon={FileText} title="数据到文档引擎" subtitle="图像 · 材质 · 规格" />
          <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <PromptBlock title="导入资产">
              <div className="grid grid-cols-3 gap-2">
                <ReferenceThumb label="单体" src={heroImage} />
                <ReferenceThumb label="场景" src={secondaryImage} />
                <ReferenceThumb label="细节" src={detailImage} />
              </div>
            </PromptBlock>
            <PromptBlock title="产品信息">
              <div className="space-y-2 text-sm text-slate-300">
                <MetaRow label="产品" value={productName} />
                <MetaRow label="结构" value={cleanLabel(selection.structure)} />
                <MetaRow label="材质" value={cleanLabel(selection.material)} />
                <MetaRow label="场景" value={cleanLabel(selection.scenario)} />
                <MetaRow label="尺寸" value="520 W × 560 D × 820 H mm" />
              </div>
            </PromptBlock>
            <PromptBlock title="报价数据">
              <label className="doc-field">
                客户
                <input value={clientName} onChange={(event) => setClientName(event.target.value)} />
              </label>
              <label className="doc-field">
                单价
                <input type="number" value={unitPrice} onChange={(event) => setUnitPrice(Number(event.target.value))} />
              </label>
              <label className="doc-field">
                数量
                <input type="number" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
              </label>
              <label className="doc-field">
                交付周期
                <input value={leadTime} onChange={(event) => setLeadTime(event.target.value)} />
              </label>
            </PromptBlock>
          </div>
        </aside>

        <section className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <div className="flex shrink-0 items-center justify-between">
            <PanelTitle icon={FileText} title="文档预览" subtitle={documentMode === 'quote' ? '商业报价单模板' : '高端家具产品册模板'} />
            <div className="rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-xs text-cyan">PDF 就绪排版</div>
          </div>
          <div className="document-preview-scroll mt-4">
            {documentMode === 'quote' ? (
              <QuoteSheetPreview
                productName={productName}
                selection={selection}
                heroImage={heroImage}
                clientName={clientName}
                unitPrice={unitPrice}
                quantity={quantity}
                leadTime={leadTime}
                subtotal={subtotal}
                tax={tax}
                total={total}
              />
            ) : (
              <BrochurePreview productName={productName} selection={selection} heroImage={heroImage} secondaryImage={secondaryImage} detailImage={detailImage} story={story} />
            )}
          </div>
        </section>

        <aside className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
          <PanelTitle icon={Check} title="导出检查器" subtitle="PDF 准备状态" />
          <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
            <div className="section-label">模板包</div>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <MetaRow label="报价单" value="就绪" />
              <MetaRow label="产品册" value="就绪" />
              <MetaRow label="图像资产" value={heroImage ? '已链接' : '缺失'} />
              <MetaRow label="输出" value="PDF 打印" />
            </div>
          </div>
          <div className="mt-4 grid gap-2">
            <button className="command-button justify-center" onClick={() => onPageChange('image')}>更新图像</button>
            <button className="command-button justify-center" onClick={() => setDocumentMode('quote')}>预览报价单</button>
            <button className="command-button justify-center" onClick={() => setDocumentMode('brochure')}>预览产品册</button>
            <button className="command-button command-button-accent justify-center" onClick={exportPdf}>下载 PDF</button>
          </div>
        </aside>
      </div>
    </section>
  );
}

function QuoteSheetPreview({
  productName,
  selection,
  heroImage,
  clientName,
  unitPrice,
  quantity,
  leadTime,
  subtotal,
  tax,
  total,
}: {
  productName: string;
  selection: SelectionState;
  heroImage?: string;
  clientName: string;
  unitPrice: number;
  quantity: number;
  leadTime: string;
  subtotal: number;
  tax: number;
  total: number;
}) {
  return (
    <article className="quote-sheet">
      <div className="doc-brand">Furniture Creative Studio</div>
      <div className="quote-head">
        <div>
          <span>Quotation</span>
          <h1>{productName}</h1>
          <p>Prepared for {clientName}</p>
        </div>
        <div className="quote-id">Q-2026-0610</div>
      </div>
      <div className="quote-body">
        <div className="quote-image">{heroImage && <img src={heroImage} alt={productName} />}</div>
        <div className="quote-specs">
          <MetaRow label="Style" value={cleanLabel(selection.style)} />
          <MetaRow label="Structure" value={cleanLabel(selection.structure)} />
          <MetaRow label="Material" value={cleanLabel(selection.material)} />
          <MetaRow label="Dimensions" value="520 W × 560 D × 820 H mm" />
          <MetaRow label="Lead Time" value={leadTime} />
        </div>
      </div>
      <table className="quote-table">
        <thead>
          <tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr>
        </thead>
        <tbody>
          <tr><td>{productName}</td><td>{quantity}</td><td>${unitPrice.toLocaleString()}</td><td>${subtotal.toLocaleString()}</td></tr>
          <tr><td>Tax / Handling</td><td>-</td><td>-</td><td>${tax.toLocaleString()}</td></tr>
          <tr className="quote-total"><td colSpan={3}>Grand Total</td><td>${total.toLocaleString()}</td></tr>
        </tbody>
      </table>
    </article>
  );
}

function BrochurePreview({
  productName,
  selection,
  heroImage,
  secondaryImage,
  detailImage,
  story,
}: {
  productName: string;
  selection: SelectionState;
  heroImage?: string;
  secondaryImage?: string;
  detailImage?: string;
  story: string;
}) {
  return (
    <article className="catalog-spread">
      <section className="catalog-page catalog-left">
        <div className="catalog-page-number">04</div>
        <div>
          <div className="doc-brand">Collection 01</div>
          <h1>{productName}</h1>
          <div className="catalog-mini-spec">
            <strong>{cleanLabel(selection.structure)}</strong>
            <span>Dimensions: 520 × 560 × 820 mm</span>
            <span>Material: {cleanLabel(selection.material)}</span>
          </div>
        </div>
        <div className="catalog-product-cutout">{heroImage && <img src={heroImage} alt={productName} />}</div>
        <div className="catalog-story">
          <h2>Design Story</h2>
          <p>{story}</p>
        </div>
      </section>
      <section className="catalog-page catalog-right">
        <div className="catalog-page-number">05</div>
        <div className="catalog-accent" />
        <div className="catalog-scene">{secondaryImage && <img src={secondaryImage} alt="Scene render" />}</div>
        <div className="catalog-info-grid">
          <div>
            <h2>Product Details</h2>
            <p>Furniture Type<br /><strong>{selection.furniture}</strong></p>
            <p>Style<br /><strong>{cleanLabel(selection.style)}</strong></p>
          </div>
          <div>
            <h2>Material</h2>
            <p>{cleanLabel(selection.material)}</p>
            <p>Surface: brushed, cool reflective finish</p>
          </div>
          <div>
            <h2>Dimensions</h2>
            <p>520 W × 560 D × 820 H mm</p>
            <p>Seat height: 450 mm</p>
          </div>
          <div>
            <h2>Structure</h2>
            <p>{cleanLabel(selection.structure)}</p>
            <p>Seat-back relation and leg geometry preserved from reference model.</p>
          </div>
        </div>
        <div className="catalog-detail-strip">{detailImage && <img src={detailImage} alt="Detail render" />}</div>
      </section>
    </article>
  );
}

function createDocumentHtml(data: {
  productName: string;
  selection: SelectionState;
  heroImage?: string;
  secondaryImage?: string;
  detailImage?: string;
  story: string;
  clientName: string;
  unitPrice: number;
  quantity: number;
  leadTime: string;
  subtotal: number;
  tax: number;
  total: number;
}) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${data.productName} PDF</title><style>
    body{margin:0;background:#f3f4f6;color:#111827;font-family:Inter,Arial,sans-serif}
    .page{width:1120px;min-height:780px;margin:24px auto;background:#f4f1eb;padding:52px;box-sizing:border-box;page-break-after:always}
    .brand{letter-spacing:.22em;text-transform:uppercase;color:#3245a8;font-size:12px}
    h1{font-size:68px;line-height:.92;margin:22px 0;color:#111827;font-family:Inter,Arial,sans-serif;font-weight:950;letter-spacing:-.055em}
    h2{font-size:18px;text-transform:uppercase;letter-spacing:.12em;color:#6b7280}
    p{line-height:1.7;color:#4b5563}
    img{max-width:100%;object-fit:cover}
    .quote-head,.hero{display:grid;grid-template-columns:1fr 420px;gap:32px;align-items:center}
    .quote-img,.panel{background:rgba(255,255,255,.52);border:1px solid #d1d5db;padding:18px}.quote-img img{width:100%;height:360px;object-fit:contain}
    table{width:100%;border-collapse:collapse;margin-top:32px}th,td{border-bottom:1px solid #e5e7eb;padding:14px;text-align:left}th{color:#6b7280}.total td{font-weight:700;color:#111827}
    .spread{display:grid;grid-template-columns:1fr 1fr;padding:0}.spreadPage{position:relative;min-height:780px;padding:48px;background:#f4f1eb;box-sizing:border-box}.spreadPage:first-child{border-right:1px solid #d1d5db}.spread h1{font-size:82px;color:#111827;line-height:.86}.productCut{position:absolute;right:-4px;top:130px;width:470px;height:520px}.productCut img{width:100%;height:100%;object-fit:contain}.story{position:absolute;left:48px;right:48px;bottom:48px;display:grid;grid-template-columns:120px 1fr;gap:24px;border-top:1px solid #111827;padding-top:16px}.scene{height:310px;overflow:hidden;background:#e5e7eb}.scene img{width:100%;height:100%;object-fit:cover}.info{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:32px}.info div{border-top:1px solid #111827;padding-top:12px}.detail{position:absolute;left:48px;right:48px;bottom:48px;height:120px;overflow:hidden}.detail img{width:100%;height:100%;object-fit:cover}
    @media print{body{background:white}.page{margin:0;width:auto;min-height:100vh;box-shadow:none}}
  </style></head><body>
    <section class="page"><div class="brand">Furniture Creative Studio</div><div class="quote-head"><div><h1>Quotation</h1><p>Prepared for ${data.clientName}</p><h2>${data.productName}</h2></div><div class="quote-img">${data.heroImage ? `<img src="${data.heroImage}">` : ''}</div></div>
    <table><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr><tr><td>${data.productName}</td><td>${data.quantity}</td><td>$${data.unitPrice.toLocaleString()}</td><td>$${data.subtotal.toLocaleString()}</td></tr><tr><td>Tax / Handling</td><td>-</td><td>-</td><td>$${data.tax.toLocaleString()}</td></tr><tr class="total"><td colspan="3">Grand Total</td><td>$${data.total.toLocaleString()}</td></tr></table></section>
    <section class="page spread"><div class="spreadPage"><div class="brand">Collection 01</div><h1>${data.productName}</h1><div class="productCut">${data.heroImage ? `<img src="${data.heroImage}">` : ''}</div><div class="story"><h2>Design Story</h2><p>${data.story}</p></div></div><div class="spreadPage"><div class="scene">${data.secondaryImage ? `<img src="${data.secondaryImage}">` : ''}</div><div class="info"><div><h2>Style</h2><p>${cleanLabel(data.selection.style)}</p></div><div><h2>Material</h2><p>${cleanLabel(data.selection.material)}</p></div><div><h2>Dimensions</h2><p>520 W × 560 D × 820 H mm</p></div><div><h2>Structure</h2><p>${cleanLabel(data.selection.structure)}</p></div></div><div class="detail">${data.detailImage ? `<img src="${data.detailImage}">` : ''}</div></div></section>
  </body></html>`;
}

function PlaceholderPage({ page }: { page: (typeof pages)[number] }) {
  const Icon = page.icon;
  return (
    <section className="glass-panel flex flex-1 items-center justify-center p-8">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl text-center">
        <Icon className="mx-auto h-10 w-10 text-cyan" />
        <div className="mt-5 text-xs uppercase tracking-[0.35em] text-slate-500">{page.kicker}</div>
        <h2 className="mt-3 text-4xl font-semibold">{page.label}</h2>
        <p className="mt-4 text-slate-400">
          This workspace is reserved for the next stage of the furniture AI pipeline, with the same premium design system ready to extend.
        </p>
      </motion.div>
    </section>
  );
}

function PanelTitle({ icon: Icon, title, subtitle }: { icon: typeof Sparkles; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-cyan">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function PromptBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="prompt-block">
      <div className="section-label">{title}</div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric-cell">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2 last:border-b-0">
      <span className="text-slate-500">{label}</span>
      <strong className="text-right font-medium text-slate-100">{value}</strong>
    </div>
  );
}

function createRenderCards(type: RenderMode, prompt: string, material = 'Aluminum Alloy 铝合金'): RenderCard[] {
  const count = type === 'Single Object Asset' ? 2 : 4;
  const materialName = cleanLabel(material);
  const materialPrompt = getMaterialQualityRule(material).prompt;
  const commercialScenes = [
    {
      title: 'Boutique Seating Moment',
      prompt:
        `A mid-distance luxury boutique interior photograph where the M-fold ${materialName} chair is used as real customer seating beside a low display table and warm leather wall panels. ${materialPrompt} The chair is placed naturally on the floor with believable contact shadows, matching perspective, ambient reflections, and scale cues from nearby retail fixtures.`,
    },
    {
      title: 'Window Lounge Application',
      prompt:
        `A wide commercial retail window lounge scene with the ${materialName} chair integrated into a quiet seating area near glass, shelving, and architectural lighting. ${materialPrompt} It is not on a pedestal; it is usable furniture within the space, sharing the same floor plane, shadows, reflections, and camera perspective as the environment.`,
    },
    {
      title: 'VIP Fitting Area Chair',
      prompt:
        `A realistic VIP retail fitting area photograph with the M-fold ${materialName} chair positioned beside a rug, side table, and soft indirect lighting. ${materialPrompt} The chair belongs to the interior composition with natural floor contact, correct scale, subtle reflections, and a comfortable application context.`,
    },
    {
      title: 'Service Counter Seating',
      prompt:
        `A commercial service counter area in a premium boutique, showing the ${materialName} chair as functional seating near a counter, material samples, and architectural wall panels. ${materialPrompt} Natural camera angle, real shadows, matching lighting, integrated perspective, no exhibition pedestal, no isolated product render.`,
    },
  ];

  return Array.from({ length: count }, (_, index) => ({
    id: `render-${String(index + 1).padStart(2, '0')}`,
    title:
      type === 'Single Object Asset'
        ? `Transparent PNG Asset ${String(index + 1).padStart(2, '0')}`
        : type === 'Concept Image'
          ? `Concept Image ${String(index + 1).padStart(2, '0')}`
          : commercialScenes[index]?.title || `Commercial Scene ${String(index + 1).padStart(2, '0')}`,
    type,
    seed: [348291, 513884, 729106, 184520][index],
    styleScore: [92, 89, 94, 87][index],
    materialAccuracy: [91, 88, 90, 86][index],
    sceneQuality: type === 'Commercial Scene Render' ? [94, 91, 89, 93][index] : [88, 86, 90, 85][index],
    selected: index === 0,
    prompt: type === 'Commercial Scene Render' ? `${prompt}\n\n${commercialScenes[index]?.prompt || ''}` : prompt,
  }));
}

function createProductAssetCards(referenceRule: string, material: string): RenderCard[] {
  const views = ['front three-quarter catalog asset, camera slightly above seat height', 'rear side three-quarter catalog asset, showing back-rest opening and leg geometry'];
  return views.map((view, index) => ({
    id: `render-${String(index + 1).padStart(2, '0')}`,
    title: `Transparent PNG Asset ${String(index + 1).padStart(2, '0')}`,
    type: 'Single Object Asset' as const,
    seed: Math.floor(240000 + Math.random() * 690000),
    styleScore: 94 + index,
    materialAccuracy: 97,
    sceneQuality: 90,
    selected: index === 0,
    prompt: `${referenceRule}

Reference-driven generation only. Use the captured chair reference views as the source of truth.
Material: ${cleanLabel(material)}. ${getMaterialQualityRule(material).prompt}
Lighting: premium catalog studio lighting, large softbox reflections, gentle top-left key light, subtle rim light, controlled highlights, clean edge separation, realistic occlusion inside joints.
Camera: ${view}, centered composition, full chair visible, no cropping, high resolution product asset, transparent background or pure solid white preprocessing background.`,
  }));
}

function createConceptCards(referenceRule: string, prompt: string): RenderCard[] {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `render-${String(index + 1).padStart(2, '0')}`,
    title: `Concept Image ${String(index + 1).padStart(2, '0')}`,
    type: 'Concept Image' as const,
    seed: Math.floor(240000 + Math.random() * 690000),
    styleScore: 92 - index,
    materialAccuracy: 84 + index,
    sceneQuality: 95 - index,
    selected: index === 0,
    prompt: `${referenceRule}

Concept direction:
${prompt}

High-end conceptual furniture image, premium editorial composition, cinematic art direction, clear chair silhouette, high material fidelity, physically believable lighting, no low-resolution abstract filler.`,
  }));
}

function getMaterialQualityRule(material: string) {
  if (material.includes('Recycled Plastic')) {
    return {
      prompt:
        'Material fidelity requirement: the chair must look like premium recycled plastic, not metal or wood. Show a refined molded polymer surface, subtle satin sheen, slight translucent depth at thin edges, fine recycled speckling, soft rounded highlights, and realistic plastic thickness.',
    };
  }
  if (material.includes('Solid Wood')) {
    return {
      prompt:
        'Material fidelity requirement: the chair must look like real solid wood, not plastic or metal. Show natural wood grain direction, warm tonal variation, subtle varnish sheen, visible end-grain on edges, fine pores, and believable carved or bent wood thickness.',
    };
  }
  if (material.includes('Carbon Fiber')) {
    return {
      prompt:
        'Material fidelity requirement: the chair must look like premium carbon fiber, not plastic or painted metal. Show woven carbon fiber pattern, glossy clear-coat reflections, dark graphite tone, crisp specular highlights, layered composite edges, and lightweight high-performance surface finish.',
    };
  }
  if (material.includes('Fabric Upholstery')) {
    return {
      prompt:
        'Material fidelity requirement: the chair must look like fabric upholstery, not metal or plastic. Show woven textile texture, soft padded volume, seam details, subtle fabric fuzz, gentle diffuse lighting, realistic cushion thickness, and tactile upholstered edges.',
    };
  }
  return {
    prompt:
      'Material fidelity requirement: the chair must look like premium brushed aluminum alloy, not plastic. Show visible directional metal grain, anisotropic brushed texture, cool silver tone, crisp faceted reflections, bright edge highlights, subtle micro-scratches, folded sheet-metal thickness, and environment reflections on the chair surface.',
  };
}

function createDefaultCommercialPrompt(material: string) {
  return `A realistic commercial usage scene for a Bauhaus-inspired M-fold chair inside a luxury retail environment. The chair is integrated into the space as usable seating, positioned naturally on the floor with correct contact shadows, matching perspective, ambient reflections, and shared lighting. The chair material must match the imported design brief: ${cleanLabel(material)}. ${getMaterialQualityRule(material).prompt} The scene feels like a real interior photograph, not a product exhibition pedestal: customers could sit on the chair, nearby furniture and retail fixtures establish scale, and the chair belongs to the architectural composition.`;
}

function createMaterialAwareNegativePrompt(material: string) {
  const wrongMaterials =
    material.includes('Recycled Plastic')
      ? 'metal surface, wood grain, fabric upholstery, carbon fiber weave'
      : material.includes('Solid Wood')
        ? 'plastic texture, metal surface, carbon fiber weave, fabric upholstery'
        : material.includes('Carbon Fiber')
          ? 'wood grain, plastic texture, fabric upholstery, plain painted metal'
          : material.includes('Fabric Upholstery')
            ? 'metal surface, plastic shell, wood grain, carbon fiber weave'
            : 'plastic texture, matte gray plastic, clay render, flat painted surface, rubber material, dull concrete texture, soft fabric texture';

  return `deformed legs, unstable structure, unrealistic joints, broken geometry, messy background, extra chair legs, low resolution, overexposed lighting, wrong material, generic gray surface, ${wrongMaterials}, distorted perspective`;
}

function readPersistedRenderSets(prompt: string): Record<RenderMode, RenderCard[]> {
  const fallback = {
    'Single Object Asset': createRenderCards('Single Object Asset', prompt),
    'Commercial Scene Render': createRenderCards('Commercial Scene Render', prompt),
    'Concept Image': createRenderCards('Concept Image', prompt),
  };

  try {
    const saved = localStorage.getItem('furniture-studio-render-assets');
    if (!saved) return fallback;
    const raw = JSON.parse(saved) as Record<string, RenderCard[] | undefined>;
    const parsed: Partial<Record<RenderMode, RenderCard[]>> = {
      'Single Object Asset': raw['Single Object Asset'] || raw['Product Render'],
      'Commercial Scene Render': raw['Commercial Scene Render'] || raw['Atmospheric Shot'],
      'Concept Image': raw['Concept Image'],
    };
    return {
      'Single Object Asset': Array.isArray(parsed['Single Object Asset'])
        ? parsed['Single Object Asset'].map((item) => ({ ...item, type: 'Single Object Asset' as const }))
        : fallback['Single Object Asset'],
      'Commercial Scene Render': Array.isArray(parsed['Commercial Scene Render'])
        ? parsed['Commercial Scene Render'].map((item) => ({ ...item, type: 'Commercial Scene Render' as const }))
        : fallback['Commercial Scene Render'],
      'Concept Image': Array.isArray(parsed['Concept Image']) ? parsed['Concept Image'].map((item) => ({ ...item, type: 'Concept Image' as const })) : fallback['Concept Image'],
    };
  } catch {
    return fallback;
  }
}

function persistRenderSets(renderSets: Record<RenderMode, RenderCard[]>) {
  writeRenderSetsToIndexedDb(renderSets);
  try {
    localStorage.setItem('furniture-studio-render-assets', JSON.stringify(stripLargeInlineImages(renderSets)));
  } catch {
    localStorage.removeItem('furniture-studio-render-assets');
  }
}

async function generateCardWithRetry(card: RenderCard, generator: () => Promise<RenderCard>) {
  try {
    return await generator();
  } catch (firstError) {
    await wait(1400);
    try {
      return await generator();
    } catch (secondError) {
      const message =
        secondError instanceof Error
          ? secondError.message
          : firstError instanceof Error
            ? firstError.message
            : 'Image generation failed.';
      return { ...card, error: message };
    }
  }
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function stripLargeInlineImages(renderSets: Record<RenderMode, RenderCard[]>) {
  return Object.fromEntries(
    Object.entries(renderSets).map(([mode, cards]) => [
      mode,
      cards.map((card) => ({
        ...card,
        imageUrl: card.imageUrl?.startsWith('data:image/') ? undefined : card.imageUrl,
        error: card.error || (card.imageUrl?.startsWith('data:image/') ? 'Large generated image is stored in browser asset storage.' : undefined),
      })),
    ]),
  ) as Record<RenderMode, RenderCard[]>;
}

function openRenderAssetDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('furniture-studio-assets', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('renderSets');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open browser asset storage.'));
  });
}

async function readRenderSetsFromIndexedDb() {
  if (!('indexedDB' in window)) return null;
  try {
    const db = await openRenderAssetDb();
    return await new Promise<Record<RenderMode, RenderCard[]> | null>((resolve, reject) => {
      const transaction = db.transaction('renderSets', 'readonly');
      const store = transaction.objectStore('renderSets');
      const request = store.get('current');
      request.onsuccess = () => resolve((request.result as Record<RenderMode, RenderCard[]> | undefined) ?? null);
      request.onerror = () => reject(request.error || new Error('Failed to read browser asset storage.'));
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
    });
  } catch {
    return null;
  }
}

async function writeRenderSetsToIndexedDb(renderSets: Record<RenderMode, RenderCard[]>) {
  if (!('indexedDB' in window)) return;
  try {
    const db = await openRenderAssetDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('renderSets', 'readwrite');
      const store = transaction.objectStore('renderSets');
      const request = store.put(renderSets, 'current');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error('Failed to write browser asset storage.'));
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
    });
  } catch {
    try {
      localStorage.setItem('furniture-studio-render-assets', JSON.stringify(stripLargeInlineImages(renderSets)));
    } catch {
      localStorage.removeItem('furniture-studio-render-assets');
    }
  }
}

function clampScore(value: unknown, fallback: number) {
  const score = Number(value);
  if (!Number.isFinite(score)) return fallback;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function parseJsonFromText(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return {};
    try {
      return JSON.parse(match[0]);
    } catch {
      return {};
    }
  }
}

function extractOpenAIText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';

  const record = value as Record<string, unknown>;
  if (typeof record.output_text === 'string') return record.output_text;
  if (typeof record.text === 'string') return record.text;

  for (const key of ['output', 'content', 'message']) {
    const next = record[key];
    if (Array.isArray(next)) {
      const text = next.map(extractOpenAIText).filter(Boolean).join('\n');
      if (text) return text;
    } else if (next && typeof next === 'object') {
      const text = extractOpenAIText(next);
      if (text) return text;
    }
  }

  return '';
}

function extractImageUrl(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  const data = record.data;

  if (Array.isArray(data)) {
    for (const item of data) {
      if (item && typeof item === 'object') {
        const image = item as Record<string, unknown>;
        if (typeof image.url === 'string') return image.url;
        if (typeof image.b64_json === 'string') return `data:image/png;base64,${image.b64_json}`;
      }
    }
  }

  if (typeof record.url === 'string') return record.url;
  if (typeof record.b64_json === 'string') return `data:image/png;base64,${record.b64_json}`;

  return '';
}

function loadImageElement(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image loading failed for background removal.'));
    image.src = src;
  });
}

async function removeWhiteBackground(src: string) {
  const image = await loadImageElement(src);
  const canvas = document.createElement('canvas');
  const maxSize = 1600;
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is not available.');

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = frame;
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];

  function isBackgroundPixel(index: number) {
    const offset = index * 4;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    return max > 232 && max - min < 24;
  }

  function enqueue(index: number) {
    if (index < 0 || index >= visited.length || visited[index] || !isBackgroundPixel(index)) return;
    visited[index] = 1;
    queue.push(index);
  }

  for (let x = 0; x < width; x += 1) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (queue.length) {
    const index = queue.shift()!;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) enqueue(index - 1);
    if (x < width - 1) enqueue(index + 1);
    if (y > 0) enqueue(index - width);
    if (y < height - 1) enqueue(index + width);
  }

  for (let index = 0; index < visited.length; index += 1) {
    if (!visited[index]) continue;
    const offset = index * 4;
    data[offset + 3] = 0;
  }

  context.putImageData(frame, 0, 0);
  return canvas.toDataURL('image/png');
}

function CommandButton({
  icon: Icon,
  children,
  accent = false,
  onClick,
  disabled = false,
}: {
  icon: typeof Save;
  children: ReactNode;
  accent?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button className={`command-button ${accent ? 'command-button-accent' : ''}`} onClick={onClick} disabled={disabled}>
      <Icon className="h-4 w-4" />
      {children}
    </button>
  );
}

function ToggleChip({ icon: Icon, active, onClick, children }: { icon: typeof Grid3X3; active: boolean; onClick: () => void; children: string }) {
  return (
    <button onClick={onClick} className={`toggle-chip ${active ? 'toggle-chip-active' : ''}`}>
      <Icon className="h-4 w-4" />
      <span>{children}</span>
    </button>
  );
}

export default App;

