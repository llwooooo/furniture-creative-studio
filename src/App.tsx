import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, OrbitControls, useGLTF, useTexture } from '@react-three/drei';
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

type ReferenceViewKey = 'frontView' | 'sideView' | 'perspectiveView' | 'detailView';

const referenceSlots: Array<{ key: ReferenceViewKey; label: string; shortLabel: string }> = [
  { key: 'frontView', label: 'Front View', shortLabel: '正面' },
  { key: 'sideView', label: 'Front Side 3/4', shortLabel: '3/4 正侧' },
  { key: 'perspectiveView', label: 'Rear Side 3/4', shortLabel: '3/4 后侧' },
  { key: 'detailView', label: 'Back View', shortLabel: '背面' },
];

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

const materialPresets: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  'Aluminum Alloy 铝合金': { color: '#d7dde2', metalness: 0.92, roughness: 0.2, clearcoat: 0.22, clearcoatRoughness: 0.18, envMapIntensity: 1.45 },
  'Recycled Plastic 再生塑料': { color: '#8fb8b2', metalness: 0.02, roughness: 0.55, clearcoat: 0.08, clearcoatRoughness: 0.45, envMapIntensity: 0.68 },
  'Solid Wood 实木': { color: '#b58a5b', metalness: 0.02, roughness: 0.42, clearcoat: 0.28, clearcoatRoughness: 0.34, envMapIntensity: 0.88 },
  'Carbon Fiber 碳纤维': { color: '#1b2028', metalness: 0.42, roughness: 0.24, clearcoat: 0.65, clearcoatRoughness: 0.16, envMapIntensity: 1.2 },
  'Fabric Upholstery 织物软包': { color: '#b9b1a5', metalness: 0.01, roughness: 0.88, sheen: 0.72, sheenRoughness: 0.72, envMapIntensity: 0.36 },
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

function deriveDesignTags(selection: SelectionState) {
  const tags = new Set<string>();

  if (selection.style.includes('Bauhaus')) {
    tags.add('理性秩序');
    tags.add('几何克制');
  } else if (selection.style.includes('Parametric')) {
    tags.add('参数节奏');
    tags.add('算法生长');
  } else if (selection.style.includes('Minimal')) {
    tags.add('静默留白');
    tags.add('轻量纯净');
  } else if (selection.style.includes('Organic')) {
    tags.add('有机流动');
    tags.add('身体亲和');
  } else if (selection.style.includes('Brutalist')) {
    tags.add('粗粝力量');
    tags.add('雕塑重量');
  }

  if (selection.structure.includes('M-shape')) {
    tags.add('折叠张力');
    tags.add('结构显影');
  } else if (selection.structure.includes('Cantilever')) {
    tags.add('悬浮平衡');
    tags.add('受力诗意');
  } else if (selection.structure.includes('Modular')) {
    tags.add('模块秩序');
    tags.add('可变系统');
  } else if (selection.structure.includes('Stackable')) {
    tags.add('层叠效率');
    tags.add('空间收纳');
  } else if (selection.structure.includes('Monocoque')) {
    tags.add('一体壳体');
    tags.add('连续包裹');
  }

  if (selection.material.includes('Aluminum')) {
    tags.add('冷峻精密');
    tags.add('金属反光');
  } else if (selection.material.includes('Recycled Plastic')) {
    tags.add('再生颗粒');
    tags.add('柔和工业');
  } else if (selection.material.includes('Solid Wood')) {
    tags.add('温润木性');
    tags.add('自然纹理');
  } else if (selection.material.includes('Carbon Fiber')) {
    tags.add('高性能轻量');
    tags.add('暗色速度感');
  } else if (selection.material.includes('Fabric Upholstery')) {
    tags.add('柔软包裹');
    tags.add('触觉安定');
  }

  if (selection.scenario.includes('Luxury Retail')) {
    tags.add('精品陈列');
  } else if (selection.scenario.includes('Minimal Gallery')) {
    tags.add('画廊静场');
  } else if (selection.scenario.includes('Academic Studio')) {
    tags.add('实验理性');
  } else if (selection.scenario.includes('Concept Exhibition')) {
    tags.add('观念装置');
  } else if (selection.scenario.includes('Modern Apartment')) {
    tags.add('日常精致');
  }

  return Array.from(tags).slice(0, 8);
}

function createCanvasTexture(draw: (context: CanvasRenderingContext2D, size: number) => void, repeat = 1) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createBrushedMetalTexture() {
  return createCanvasTexture((context, size) => {
    const gradient = context.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, '#aab2ba');
    gradient.addColorStop(0.45, '#f4f7f8');
    gradient.addColorStop(0.7, '#8d969f');
    gradient.addColorStop(1, '#d8dee3');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const value = 170 + Math.random() * 70;
      context.strokeStyle = `rgba(${value}, ${value + 4}, ${value + 10}, ${0.18 + Math.random() * 0.24})`;
      context.lineWidth = Math.random() > 0.82 ? 1.7 : 0.8;
      context.beginPath();
      context.moveTo(-40, y);
      context.lineTo(size + 40, y + Math.sin(y * 0.04) * 4);
      context.stroke();
    }
  }, 2.4);
}

function createMicroSurfaceTexture(kind: 'metal' | 'plastic' | 'carbon' | 'fabric') {
  return createCanvasTexture((context, size) => {
    context.fillStyle = kind === 'fabric' ? '#86827c' : kind === 'carbon' ? '#20242a' : '#9ca3af';
    context.fillRect(0, 0, size, size);
    if (kind === 'carbon') {
      for (let i = -size; i < size * 2; i += 18) {
        context.strokeStyle = 'rgba(255,255,255,0.24)';
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(i, 0);
        context.lineTo(i + size, size);
        context.stroke();
        context.strokeStyle = 'rgba(0,0,0,0.22)';
        context.beginPath();
        context.moveTo(i + 9, 0);
        context.lineTo(i + size + 9, size);
        context.stroke();
      }
      for (let i = -size; i < size * 2; i += 18) {
        context.strokeStyle = 'rgba(255,255,255,0.12)';
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(i, size);
        context.lineTo(i + size, 0);
        context.stroke();
      }
      return;
    }
    const step = kind === 'fabric' ? 7 : 4;
    for (let y = 0; y < size; y += step) {
      context.strokeStyle = kind === 'fabric' ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.12)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(size, y + Math.sin(y * 0.08) * 1.5);
      context.stroke();
    }
    for (let x = 0; x < size; x += step) {
      context.strokeStyle = kind === 'fabric' ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.08)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + Math.sin(x * 0.08) * 1.2, size);
      context.stroke();
    }
    if (kind === 'plastic') {
      for (let i = 0; i < 1400; i += 1) {
        const value = 120 + Math.random() * 80;
        context.fillStyle = `rgba(${value},${value},${value},0.13)`;
        context.fillRect(Math.random() * size, Math.random() * size, 1.2, 1.2);
      }
    }
  }, kind === 'carbon' ? 3.2 : kind === 'fabric' ? 4 : 2.2);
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
  const languageTags = deriveDesignTags(selection);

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
  const [captureSlot, setCaptureSlot] = useState<ReferenceViewKey>('perspectiveView');
  const [referenceTrayHidden, setReferenceTrayHidden] = useState(false);

  function handleCurrentViewCaptured(imageUrl: string) {
    const nextPack: ChairReferencePack = {
      id: chairReferencePack?.id || `chair-ref-${Date.now()}`,
      frontView: chairReferencePack?.frontView,
      sideView: chairReferencePack?.sideView,
      perspectiveView: chairReferencePack?.perspectiveView,
      detailView: chairReferencePack?.detailView,
      generatedAt: new Date().toISOString(),
      sourceModelPath: '/models/chair.glb',
      [captureSlot]: imageUrl,
    };
    onReferencePackCapture(nextPack);
    setCapturing(false);
    setReferenceTrayHidden(false);
  }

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
          捕获当前视图
        </button>
      </div>

      <div className="reference-slot-selector mt-3">
        <span>保存到参考槽位</span>
        <div>
          {referenceSlots.map((slot) => (
            <button key={slot.key} className={`mode-button ${captureSlot === slot.key ? 'mode-button-active' : ''}`} onClick={() => setCaptureSlot(slot.key)}>
              {slot.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div
        className="studio-canvas relative mt-4 min-h-[330px] flex-1 overflow-hidden rounded-[22px] border border-white/10"
        onPointerDown={() => setReferenceTrayHidden(true)}
      >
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
        <Canvas camera={{ position: [3.25, 1.45, 3.85], fov: 36, near: 0.01, far: 100 }} gl={{ preserveDrawingBuffer: true, antialias: true }} shadows dpr={[1, 2]}>
          <color attach="background" args={['#030403']} />
          <fog attach="fog" args={['#030403', 5.8, 10]} />
          <ambientLight intensity={0.1} />
          <spotLight position={[0, 4.35, 2.35]} angle={0.48} penumbra={0.82} intensity={8.8} castShadow shadow-mapSize={[2048, 2048]} />
          <spotLight position={[-2.6, 2.4, -1.4]} angle={0.55} penumbra={0.9} intensity={1.55} color="#dfe7d8" />
          <directionalLight position={[3.6, 2.8, 2.4]} intensity={0.85} />
          <pointLight position={[2.2, 1.2, -1.8]} intensity={0.7} color="#fff6dc" />
          <Suspense fallback={<Html center className="text-sm text-slate-200">Loading chair model...</Html>}>
            <ChairModel materialName={selection.material} wireframe={wireframe} analysis={structureMode === 'analysis'} />
            <SpotlightStage />
            <Environment preset="warehouse" />
            {shadow && <ContactShadows position={[0, -1.04, 0]} opacity={0.82} scale={4.4} blur={2.8} far={2.4} color="#050604" />}
            {dimensions && <DimensionGuide />}
            <CurrentViewCapture requestId={captureRequest} onCaptured={handleCurrentViewCaptured} />
          </Suspense>
          <OrbitControls makeDefault enablePan={false} minDistance={2.4} maxDistance={7} autoRotate autoRotateSpeed={0.45} />
        </Canvas>
      </div>

      <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">当前模型</span>
          <p className="text-sm font-medium text-slate-100">
            {cleanLabel(selection.style)} / {cleanLabel(selection.structure)} / {cleanLabel(selection.material)}
          </p>
        </div>
        <div className="text-xs text-slate-500">真实模型来源：/models/chair.glb</div>
      </div>

      {referenceTrayHidden ? (
        <button className="reference-tray-collapsed" onClick={() => setReferenceTrayHidden(false)}>
          显示已捕获参考图
        </button>
      ) : (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {referenceSlots.map((slot) => (
            <ReferenceThumb key={slot.key} label={slot.label} src={chairReferencePack?.[slot.key]} />
          ))}
        </div>
      )}
    </section>
  );
}

function ChairModel({ materialName, wireframe, analysis }: { materialName: string; wireframe: boolean; analysis: boolean }) {
  const gltf = useGLTF('/models/chair.glb');
  const woodTexture = useTexture('/textures/screen.png');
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
  const material = useMemo(() => {
    const preset = materialPresets[materialName] ?? materialPresets['Aluminum Alloy 铝合金'];
    const isMetal = materialName.includes('Aluminum');
    const isPlastic = materialName.includes('Plastic');
    const isWood = materialName.includes('Wood');
    const isCarbon = materialName.includes('Carbon');
    const isFabric = materialName.includes('Fabric');
    const surfaceMap = isMetal
      ? createBrushedMetalTexture()
      : isPlastic
        ? createMicroSurfaceTexture('plastic')
        : isCarbon
          ? createMicroSurfaceTexture('carbon')
          : isFabric
            ? createMicroSurfaceTexture('fabric')
            : null;

    if (isWood) {
      woodTexture.wrapS = THREE.RepeatWrapping;
      woodTexture.wrapT = THREE.RepeatWrapping;
      woodTexture.repeat.set(2.2, 2.2);
      woodTexture.anisotropy = 8;
      woodTexture.colorSpace = THREE.SRGBColorSpace;
      woodTexture.needsUpdate = true;
    }

    const textureMap = isWood ? woodTexture : surfaceMap;
    const bumpMap = isWood ? woodTexture : surfaceMap;
    const physicalMaterial = new THREE.MeshPhysicalMaterial({
      ...preset,
      map: textureMap ?? undefined,
      bumpMap: bumpMap ?? undefined,
      bumpScale: isMetal ? 0.026 : isCarbon ? 0.018 : isFabric ? 0.055 : isPlastic ? 0.012 : isWood ? 0.038 : 0,
      roughnessMap: textureMap ?? undefined,
      side: THREE.DoubleSide,
      wireframe,
      emissive: analysis ? new THREE.Color('#0f4ea8') : new THREE.Color('#000000'),
      emissiveIntensity: analysis ? 0.12 : 0,
    });
    physicalMaterial.needsUpdate = true;
    return physicalMaterial;
  }, [analysis, materialName, wireframe, woodTexture]);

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

function CurrentViewCapture({ requestId, onCaptured }: { requestId: number; onCaptured: (imageUrl: string) => void }) {
  const { gl, scene, camera } = useThree();
  const handledRequest = useRef(0);

  useEffect(() => {
    if (!requestId) return;
    if (handledRequest.current === requestId) return;
    handledRequest.current = requestId;
    const frame = window.requestAnimationFrame(() => {
      gl.render(scene, camera);
      onCaptured(gl.domElement.toDataURL('image/png'));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [camera, gl, onCaptured, requestId, scene]);

  return null;
}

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
        <div className="section-label">设计气质语言</div>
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
  const designTags = deriveDesignTags(selection);
  const materialQualityRule = materialRule.prompt;
  const furnitureRealismRule = getFurnitureRealismDetailRule(selection.material);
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

    onMarketingAssetsChange(selectedAssets.filter((asset) => asset.type === 'Commercial Scene Render' || asset.type === 'Concept Image'));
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

  async function callOpenAI(systemPrompt: string, userText: string, model?: string) {
    const response = await fetch('/api/openai/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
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
    const imageSize = mode === 'Commercial Scene Render' || mode === 'Concept Image' ? '1024x1536' : '1024x1024';
    const response = await fetch('/api/openai/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        images,
        consistency_mode: consistencyMode,
        size: imageSize,
        quality: 'high',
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
        `You are GPT-5.5 acting as a senior luxury retail interior photography prompt director. Return JSON only with keys optimizedPrompt and reply.

Rewrite the user's需求 into a high-quality structured image prompt in Chinese, following this exact section style:
1. 主画面:
2. 家具细节:
3. 家具真实质感细节:
4. 品牌门店与陈列元素:
5. 背景和环境:
6. 地面与空间关系:
7. 照明和摄影风格:
8. 构图与约束:

The prompt must keep these controls: captured reference views provide the chair's design identity, M-fold silhouette, material direction, and approximate proportions, selected brand store, selected scene distance, and selected material. Do not copy the reference screenshot as a flat cutout, and do not preserve the low-poly preview or white-model look. The chair must be photographically reinterpreted as a real manufactured furniture object in the new scene. It may receive refined bevels, more natural thickness, softened manufacturing edges, realistic metal/plastic/wood/fabric response, and slight perspective variation as long as the recognizable M-fold design language, faceted seat/back relationship, leg logic, and selected material remain clear. Re-render the chair inside the new scene with the same lighting direction, color temperature, perspective, shadow softness, floor reflections, and material response as the environment. Its surfaces must pick up warm/cool reflections from surrounding trunks, leather goods, wall panels, glass cases, rugs, floor tiles, and boutique lighting. Include concrete objects around it, scale cues, contact shadows, shared floor plane, matching perspective, reflections, and rich material details. Use vertical 9:16 social-commerce photography language. If the selected brand is Louis Vuitton Boutique, brand elements may include visible LV-style monogram canvas panels, luxury trunks, leather goods, brass details, warm wood, glass display cases, boutique logos or large brand emblems, and museum-quality boutique lighting. Avoid vague words such as "premium atmosphere" unless supported by concrete visual details.

The final prompt must strongly avoid AI/CGI feeling. Require real photography signals: physically correct floor contact, contact shadows, bounced light, environment-color contamination on the chair, material roughness variation, micro scratches or texture pores, realistic edge wear, lens depth of field, mild vignette, natural exposure, subtle sensor noise, and non-perfect surfaces. Add a dedicated furniture realism detail section using this rule: ${furnitureRealismRule}`,
        `Brand Retail Scene Preset: ${retailPreset}
Store Zone / Scene Type: ${storeZone}
Scene Distance: ${sceneDistancePrompt}
Design brief:
${designBrief}
Current prompt:
${optimizedPrompt}
User refinement:
${userText}`,
        'gpt-5.5',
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
        `You are a realistic furniture photography art director. Return JSON only with key directions, an array of 3-5 items with title and prompt.

Concept Image mode is NOT abstract illustration. It should generate realistic photographed environments where the chair is physically placed into a specific place. The design tags are NOT technical render requirements; they are mood, temperament, sensory association, and conceptual keywords derived from the chair's model parameters and design story. Use those tags to imagine what the chair feels like, what kind of space or object memory it evokes, and what atmosphere can express its character. Each direction should be an environment prompt, for example: cement wall room, desert dunes, stone courtyard, empty gallery corner, raw concrete architecture, quarry, coastal concrete terrace. The reference views only define the chair's design language; the chair should be re-photographed as a believable manufactured object, not pasted as a 3D preview. The furniture must look like a real object photographed in that environment with natural light, contact shadows, material micro-details, dust, environment reflections, lens depth, and believable scale.`,
        `Design story:
${designStory}

Selected material:
${cleanLabel(selection.material)}

Design temperament tags / association words:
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
              title: 'Concrete Quiet Room',
              prompt:
                'A real photograph of the M-fold chair placed in a quiet room with raw cement walls, matte concrete floor, soft window light from the left, visible wall texture, subtle dust, grounded contact shadows, restrained interior atmosphere.',
            },
            {
              id: 'concept-2',
              title: 'Desert Object Study',
              prompt:
                'A realistic desert furniture photograph where the M-fold chair is partially embedded in warm sand dunes, low morning sunlight, long natural shadow, fine sand grains touching the chair legs, distant pale horizon, no fantasy elements.',
            },
            {
              id: 'concept-3',
              title: 'Stone Courtyard Light',
              prompt:
                'A real architectural courtyard photograph with textured stone walls, the M-fold chair placed on a rough stone floor, indirect sunlight, soft bounced shadows, visible material wear, quiet gallery-like atmosphere.',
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
          ? `Create a premium catalog-grade single furniture asset from the captured reference views. Preserve the exact chair design, silhouette, structure, proportions, M-shaped folding geometry, seat-back relationship, leg geometry, joint relationship, and material logic. Do not redesign or invent a new chair. ${materialQualityRule} ${furnitureRealismRule} Render one complete chair only, fully visible, centered, with clean product-photography lighting, crisp readable edges, realistic thickness, high material fidelity, and no cropping. Use a pure solid white background for background-removal preprocessing, but keep the chair silhouette clearly separated from the white background with controlled exposure and no blown-out white metal edges. No checkerboard background, no transparent background simulation, no floor line, no wall line, no environment, no props, no background objects, no cast shadow.`
          : mode === 'Commercial Scene Render'
            ? `参考图约束：第一页捕获的椅子参考视图只作为设计语言参考，不是需要直接抠图粘贴或严格复刻的图片素材。请把它重新摄影化为真实制造出来的家具，允许为了真实摄影效果优化倒角、厚度、边缘、金属反射、表面粗糙度和视角，但保留可识别的 M-fold 轮廓、刻面座背关系、腿部逻辑、开孔语言和 ${cleanLabel(selection.material)} 材质身份。不要保留 3D 预览里的白模感、低多边形感或过硬的截图边缘。椅子必须接受同一空间的灯光、色温、阴影、景深和透视，表面要反射周围的皮革箱、木质墙面、玻璃柜、地毯纹理、地面色彩和暖色灯带。${materialQualityRule} ${furnitureRealismRule} 椅子必须与地面、周边家具和背景光线融为一体，像现场拍摄出来的家具，而不是后期合成物。`
            : `概念图参考约束：参考图只用于识别椅子的 M-fold 设计语言、刻面座背、腿部关系和材质身份，不要把参考截图直接贴入画面，也不要保留 3D 白模或低多边形预览感。请把同一设计语言的椅子重新摄影化到指定真实环境里，允许为了真实相机效果优化边缘倒角、厚度、材质反射和局部比例，使椅子接受环境的自然光、阴影、反射、灰尘、地面接触、环境色和透视。${materialQualityRule} ${furnitureRealismRule} 重点是像真实摄影，不要插画、不要 CG、不要悬浮、不要白模贴片。`;

      let nextCards: RenderCard[];
      if (mode === 'Single Object Asset') {
        nextCards = createProductAssetCards(referenceRule, selection.material);
      } else if (mode === 'Concept Image') {
        const conceptBasePrompt =
          conceptPrompt ||
          'A real furniture photograph of the M-fold chair placed in a quiet raw concrete room, soft window light from the left, textured cement wall, matte floor, natural contact shadows, visible material micro-details, realistic camera depth and exposure.';
        nextCards = createConceptCards(referenceRule, conceptBasePrompt, selection.material);
      } else {
        const text = await callOpenAI(
          `You are a senior art director for luxury furniture photography. Return JSON only. Create an array named renders with 4 items. Each item must include title, prompt, seed, styleScore, materialAccuracy, sceneQuality. Scores are 0-100.

Each prompt must use the same structured Chinese section format:
主画面 / 家具细节 / 家具真实质感细节 / 品牌门店与陈列元素 / 背景和环境 / 地面与空间关系 / 照明和摄影风格 / 构图与约束.

Use the captured chair reference views as a design identity guide, not as a flat image to paste into the scene and not as a low-poly model to preserve. Keep the brand store preset and scene distance. Make each render concrete, detailed, and photographic, with real retail objects and spatial cues. The chair must be re-photographed/re-rendered as a believable manufactured product: refined bevels, natural thickness, softened edges, real material response, and slight perspective variation are allowed. The chair surface must inherit the scene's lighting, shadows, warm/cool color casts, blurred reflections, floor bounce, nearby object reflections, and material response so it feels native to the room. Visible boutique logos, monogram walls, brand emblems, and branded product displays are allowed when they match the selected brand. Do not write generic luxury background, pedestal display, cutout look, floating object, showroom poster composition, white model pasted into a room, low-poly preview, or abstract mood words without concrete objects.

Make realism the highest priority: describe exact light source, soft shadow direction, surface texture, camera lens, depth of field, floor material, dust or small imperfections, natural foreground/background overlap, and how the chair physically touches and reflects the environment. Avoid CGI, AI render, over-smooth, waxy, fake reflection, toy-like, and product-composite language.`,
          `Render mode: ${mode}
Consistency mode: ${consistencyMode}
Reference source: Creative Hub chairReferencePack ${activeReferencePack.id}
Brand Retail Scene Preset: ${retailPreset}
Store Zone / Scene Type: ${storeZone}
Scene Distance: ${sceneDistancePrompt}
Design brief:
${designBrief}
Current Scene Prompt:
${optimizedPrompt}
Reference rule:
${referenceRule}
Material quality rule:
${materialQualityRule}
Furniture realism detail rule:
${furnitureRealismRule}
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
              ? `${card.prompt}\n\nGenerate a pure solid white background preprocessing image only. Do not request transparent background from the model. The app will remove the white background after generation.\n\nNegative prompt: ${productNegative}`
              : `${card.prompt}\n\nVertical 9:16 portrait composition, full social media story frame, natural camera height, no horizontal banner crop.\n\nNegative prompt: ${negativePrompt}`;
          const imageReferences =
            mode === 'Commercial Scene Render' || mode === 'Concept Image'
              ? [activeReferencePack.frontView, activeReferencePack.perspectiveView].filter((image): image is string => Boolean(image))
              : referenceImages;
          const generatedImage = await generateImage(imagePrompt, imageReferences);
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
              <div className="grid grid-cols-2 gap-2">
                <ReferenceThumb label="正面" src={activeReferencePack.frontView} />
                <ReferenceThumb label="3/4 正侧" src={activeReferencePack.sideView} />
                <ReferenceThumb label="3/4 后侧" src={activeReferencePack.perspectiveView} />
                <ReferenceThumb label="背面" src={activeReferencePack.detailView} />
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
                <PromptBlock title="场景距离">
                  <input className="scene-slider" type="range" min={0} max={100} value={sceneDistance} onChange={(event) => setSceneDistance(Number(event.target.value))} />
                  <div className="mt-2 text-xs text-slate-500">{sceneDistancePrompt}</div>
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
                <PromptBlock title="设计气质标签">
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
            <PanelTitle icon={Camera} title="图像生成画布" subtitle={mode === 'Single Object Asset' ? '白底抠图单体资产 · 2 张' : mode === 'Commercial Scene Render' ? '9:16 竖屏商业场景 · 2 x 2' : '概念图方向'} />
            <button className="command-button command-button-accent" onClick={generateSet} disabled={loading !== null}>
              {loading === 'generate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              生成图像
            </button>
          </div>
          <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.035] p-3 text-xs text-slate-400">{apiStatus}</div>
          <div className={`mt-4 grid min-h-0 flex-1 grid-cols-2 gap-4 overflow-y-auto pr-1 ${mode === 'Single Object Asset' ? 'product-render-grid' : ''} ${mode === 'Commercial Scene Render' ? 'commercial-scene-grid' : ''}`}>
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
                <div className="render-card-meta mt-3 flex items-center justify-between">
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
              <MetaRow label="场景方向" value={mode === 'Commercial Scene Render' ? `${retailPreset} / ${storeZone}` : mode === 'Concept Image' ? (conceptDirections.find((item) => item.prompt === conceptPrompt)?.title || '概念方向') : '白底抠图单体资产'} />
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
          <h2 className="mt-4 text-3xl font-semibold">还没有选择营销资产</h2>
          <p className="mt-3 text-slate-400">请先在图像生成页选择一张或多张商业场景图 / 概念图，再进入营销生成页。</p>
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
  const commercialScenes = [
    {
      title: 'LV Lounge Furniture Scene',
      prompt: createStructuredCommercialPrompt(material, 'Louis Vuitton Boutique', 'VIP lounge seating composition with a low metal side table, leather-bound catalog book, aviator sunglasses, and LV-style hard trunk beside the chair', 'mid-distance composition'),
    },
    {
      title: 'Monogram Wall Seating',
      prompt: createStructuredCommercialPrompt(material, 'Louis Vuitton Boutique', 'chair placed in front of a warm monogram canvas feature wall with a large brass-toned brand emblem, glass display shelves on the right', 'wide spatial composition'),
    },
    {
      title: 'Fitting Lounge Application',
      prompt: createStructuredCommercialPrompt(material, 'Louis Vuitton Boutique', 'private fitting lounge with rug, soft upholstered sofa, leather wall panels, brass rail, and nearby handbag display cabinet', 'close interior detail composition'),
    },
    {
      title: 'Boutique Service Seating',
      prompt: createStructuredCommercialPrompt(material, 'Louis Vuitton Boutique', 'service consultation area with stone counter, leather samples, illuminated vitrines, and a blurred staff member in the distant retail floor', 'mid-distance composition'),
    },
  ];

  return Array.from({ length: count }, (_, index) => ({
    id: `render-${String(index + 1).padStart(2, '0')}`,
    title:
      type === 'Single Object Asset'
        ? `Single Object Asset ${String(index + 1).padStart(2, '0')}`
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
  const furnitureRealismRule = getFurnitureRealismDetailRule(material);
  return views.map((view, index) => ({
    id: `render-${String(index + 1).padStart(2, '0')}`,
    title: `Single Object Asset ${String(index + 1).padStart(2, '0')}`,
    type: 'Single Object Asset' as const,
    seed: Math.floor(240000 + Math.random() * 690000),
    styleScore: 94 + index,
    materialAccuracy: 97,
    sceneQuality: 90,
    selected: index === 0,
    prompt: `${referenceRule}

Reference-driven generation only. Use the captured chair reference views as the source of truth.
Material: ${cleanLabel(material)}. ${getMaterialQualityRule(material).prompt}
Furniture realism detail: ${furnitureRealismRule}
Lighting: premium catalog studio lighting, large softbox reflections, gentle top-left key light, subtle rim light, controlled highlights, no blown-out white highlights, clean edge separation from the pure white background, realistic occlusion inside joints.
Camera: ${view}, centered composition, full chair visible, no cropping, high resolution product asset, pure solid white preprocessing background only, no checkerboard pattern.`,
  }));
}

function createConceptCards(referenceRule: string, prompt: string, material: string): RenderCard[] {
  const furnitureRealismRule = getFurnitureRealismDetailRule(material);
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

真实环境提示词：
${prompt}

家具真实质感细节：
${furnitureRealismRule}

拍摄要求：
这是一张真实家具摄影照片，不是 3D 渲染图、不是 AI 概念插画、不是海报合成。椅子必须真实落在环境地面上，腿部有自然接触阴影，周围环境光、地面反光、墙面颜色和附近物体会自然反射到椅子材质上。参考图只用于保留设计语言，不要复制白模、低多边形预览或截图边缘。保留真实相机特征：35mm 或 50mm 镜头、自然景深、轻微镜头暗角、真实曝光、不过度锐化、不过度光滑、没有塑料玩具感。环境必须有具体材质细节，例如水泥墙面纹理、砂粒、石材孔隙、地面划痕、灰尘、微小污渍或自然磨损。`,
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
      'Material fidelity requirement: the chair must look like real brushed stainless aluminum alloy photographed in the scene, not plastic, not a flat gray render, and not a white 3D model. Show visible directional metal grain, anisotropic brushed texture, mixed warm and cool reflections from nearby leather trunks, wood panels, glass cases, floor tiles and boutique lighting, softened bevel highlights, crisp but believable faceted reflections, subtle micro-scratches, folded sheet-metal thickness, dark occlusion in seams, and environment reflections that vary across each face.',
  };
}

function getFurnitureRealismDetailRule(material: string) {
  const shared =
    'Furniture realism detail requirement: add believable human-scale manufacturing traces and use marks, but keep the furniture premium and clean. Include tiny edge wear, slight surface unevenness, dust caught in inner corners, subtle contact marks near joints, natural roughness variation, and small imperfections visible only under close inspection. These details must follow the selected material and scene lighting, not look dirty, damaged, exaggerated, or decorative.';

  if (material.includes('Recycled Plastic')) {
    return `${shared} For recycled plastic, show fine injection-mold parting lines, softened molded radii, small scuffs on high-touch edges, faint recycled speckles inside the polymer, slight satin sheen variation, shallow abrasion marks, and tiny color-density variations in the plastic body.`;
  }
  if (material.includes('Solid Wood')) {
    return `${shared} For solid wood, show real wood pores, directional grain continuity, end-grain on exposed edges, tiny dents, hairline scratches in the varnish, subtle darker wear on corners, natural knots or mineral streaks, and mild finish variation where light catches the surface.`;
  }
  if (material.includes('Carbon Fiber')) {
    return `${shared} For carbon fiber, show woven fiber direction changes, clear-coat micro scratches, slight resin depth, tiny edge lamination lines, glossy highlights broken by the weave, and subtle wear on sharp corners without making the surface look like plain plastic.`;
  }
  if (material.includes('Fabric Upholstery')) {
    return `${shared} For fabric upholstery, show woven fibers, small lint, seam tension, soft compression wrinkles, pile direction changes, tiny fabric fuzz on edges, and realistic shadowing in stitched seams and padded corners.`;
  }
  return `${shared} For brushed aluminum alloy, show directional hairline brushing, anisotropic highlight streaks, tiny machining marks, faint fingerprints, micro scratches on seat and back edges, subtle bevel wear, folded sheet-metal edges, small dark occlusion lines in seams, slight tone differences between facets, and soft blurred reflections of nearby trunks, wall panels, rugs, glass shelves and warm boutique lights across the metal faces.`;
}

function createDefaultCommercialPrompt(material: string) {
  return createStructuredCommercialPrompt(
    material,
    'Louis Vuitton Boutique',
    'modern luxury retail lounge with LV-style trunks, leather goods, warm wood display wall, glass cabinets, and a low side table near the chair',
    'mid-distance 9:16 vertical social-commerce composition',
  );
}

function createStructuredCommercialPrompt(material: string, brandPreset: string, sceneDetails: string, distanceControl: string) {
  const materialName = cleanLabel(material);
  const furnitureRealismRule = getFurnitureRealismDetailRule(material);
  return `一张高分辨率的奢侈品牌零售店室内设计照片，品牌门店参考：${brandPreset}。第一页捕获的椅子参考图只用于识别设计语言和主要轮廓，不需要严格复刻 3D 预览的白模质感或低多边形边缘。画面中的椅子必须像真实制造并被现场拍摄出来的家具。

主画面：
在真实可使用的高端零售空间中展示这把 M-fold 椅子，椅子不是展台陈列品，而是顾客可以坐下体验的功能性家具。场景设定为：${sceneDetails}。空间距离控制：${distanceControl}。

家具细节：
椅子材质必须严格遵循设计摘要：${materialName}。${getMaterialQualityRule(material).prompt} 椅子保留 M-fold 的复杂几何语言、多面刻面、折纸式折叠结构、座背关系、开孔语言和腿部逻辑，但允许为了真实产品摄影优化倒角、厚度、边缘高光、局部比例和材质反射。椅子不能像截图抠图或白模，必须被现场灯光重新照亮：高光、阴影、反射、粗糙度、环境色和暗部遮蔽都要跟环境一致。

家具真实质感细节：
${furnitureRealismRule}

品牌门店与陈列元素：
加入与 ${brandPreset} 相符的奢侈品陈列语言，例如硬箱、皮革制品、玻璃展柜、暖色木质墙面、黄铜细节、精品店陈列层板、精装书、墨镜、材质样本或低矮边桌。品牌元素应该服务于空间真实感，不要压过椅子主体。

背景和环境：
背景需要有明确空间层次：右侧可见照明玻璃陈列柜，左侧可见开放零售区域或模糊顾客/店员，远处有柔和景深。允许前景或侧边有皮革箱、边桌、书本、地毯纹理对椅子形成自然遮挡和重叠，让椅子像真实处在空间里。不要空洞背景，不要抽象墙面，不要把椅子孤立在海报式背景中。

地面与空间关系：
椅子必须落在同一块地面上，脚部与地面有真实接触阴影。地面可以是大理石瓷砖、低饱和几何地毯或细腻石材地面，需要反映椅子和灯光。所有物体透视一致，比例真实。

照明和摄影风格：
温暖、豪华、细节丰富的博物馆式零售照明，强调金属、皮革、帆布、木材或当前材质的真实质感。椅子表面必须吸收并反射周围环境：暖色木墙、棕色皮革箱、玻璃柜高光、地毯图案、石材地面和灯带都应该以模糊反射、色温污染或暗部反光的方式出现在家具表面。照片风格必须像真实相机拍摄：35mm 或 50mm 室内摄影，自然景深，真实曝光，柔和高光，真实阴影，轻微镜头暗角，细腻噪点，不要过度锐化，不要过度 HDR，不要 AI 插画感。

构图与约束：
9:16 竖屏商业摄影构图，椅子自然融入环境，可以有轻微前景遮挡、局部重叠和真实摄影角度，不要总是正面居中展示。保留椅子的 M-fold 设计语言和关键结构特征，但必须像真实摄影中的家具一样重新接受现场灯光、反射、阴影和材质细节。不要展台、不要漂浮、不要白底产品图、不要截图贴片感、不要白模感、不要低多边形预览感、不要错误材质、不要多余椅腿、不要扭曲结构、不要廉价样板间。`;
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

  return `deformed legs, unstable structure, unrealistic joints, broken geometry, messy background, extra chair legs, low resolution, overexposed lighting, wrong material, generic gray surface, ${wrongMaterials}, distorted perspective, CGI look, 3D render look, AI generated look, low-poly preview, white 3D model, copied reference screenshot edges, plastic toy surface, clay model, white model pasted into scene, cutout collage, floating chair, no contact shadow, mismatched lighting, mismatched perspective, over-smooth material, waxy surface, fake reflections, poster mockup`;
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
    const average = (red + green + blue) / 3;
    const colorSpread = max - min;

    // Keep this deliberately conservative. Brushed aluminum often contains
    // near-white highlights; removing anything below true paper-white causes
    // holes in the chair body.
    return average > 248 && min > 242 && colorSpread < 12;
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

