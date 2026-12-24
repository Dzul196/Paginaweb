import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  EyeOff,
  Heart,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Save,
  Send,
  Settings2,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useScrollReveal } from '@/lib/useScrollReveal';

type Category = {
  id: string;
  name: string;
  description: string;
  accent: string;
  sort_order: number;
  is_active: boolean;
};

type Product = {
  id: string;
  category_id: string | null;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_active: boolean;
};

type Launch = {
  id: string;
  name: string;
  description: string;
  image_url: string;
  release_label: string;
  is_published: boolean;
};

type Opinion = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: 'new' | 'reviewed';
  created_at: string;
};

type CartItem = Product & { quantity: number };

type ProductDraft = {
  id?: string;
  category_id: string;
  name: string;
  description: string;
  price: string;
  image_url: string;
  is_active: boolean;
};

type CategoryDraft = {
  id?: string;
  name: string;
  description: string;
  accent: string;
  is_active: boolean;
};

type LaunchDraft = {
  id?: string;
  name: string;
  description: string;
  image_url: string;
  release_label: string;
  is_published: boolean;
};

const logoImage = '/IMG-20261213-WA5496.jpg';
const cartStorageKey = 'mora-bites-cart';
const emptyProductDraft: ProductDraft = {
  category_id: '',
  name: '',
  description: '',
  price: '',
  image_url: '',
  is_active: true,
};
const emptyCategoryDraft: CategoryDraft = {
  name: '',
  description: '',
  accent: 'berry',
  is_active: true,
};
const emptyLaunchDraft: LaunchDraft = {
  name: '',
  description: '',
  image_url: '',
  release_label: 'Muy pronto',
  is_published: true,
};

const formatPrice = (price: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(price);

const publicErrorMessage = 'No pudimos cargar esta información. Intenta de nuevo en un momento.';
const adminErrorMessage = 'No pudimos guardar este cambio. Revisa la información e inténtalo otra vez.';

function App() {
  useScrollReveal();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [opinions, setOpinions] = useState<Opinion[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const storedCart = localStorage.getItem(cartStorageKey);
      return storedCart ? JSON.parse(storedCart) as CartItem[] : [];
    } catch {
      return [];
    }
  });
  const [activeCategory, setActiveCategory] = useState('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOpinionOpen, setIsOpinionOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [publicError, setPublicError] = useState('');
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [adminTab, setAdminTab] = useState<'products' | 'categories' | 'launches' | 'opinions' | 'settings'>('products');
  const [adminMessage, setAdminMessage] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [productDraft, setProductDraft] = useState<ProductDraft>(emptyProductDraft);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft>(emptyCategoryDraft);
  const [launchDraft, setLaunchDraft] = useState<LaunchDraft>(emptyLaunchDraft);
  const [newOpinion, setNewOpinion] = useState({ name: '', email: '', message: '' });
  const [opinionMessage, setOpinionMessage] = useState('');
  const [opinionLoading, setOpinionLoading] = useState(false);

  const visibleProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    return products.filter((product) => product.category_id === activeCategory);
  }, [activeCategory, products]);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const newOpinionsCount = opinions.filter((opinion) => opinion.status === 'new').length;

  useEffect(() => {
    void loadPublicData();
    void (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        setSession(null);
        setAuthMessage('No pudimos restaurar tu sesión.');
      } else {
        setSession(data.session);
        if (data.session) await syncAdminAccess();
      }
      setAuthReady(true);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void (async () => {
        if (!nextSession) {
          setIsAdmin(false);
          setAuthReady(true);
          return;
        }
        await syncAdminAccess();
        setAuthReady(true);
      })();
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
  }, [cart]);

  async function syncAdminAccess(): Promise<boolean> {
    const { data: claimResult, error } = await supabase.rpc('claim_initial_admin');
    if (error) {
      console.error('No se pudo comprobar el acceso administrativo.', error);
      setIsAdmin(false);
      return false;
    }
    const adminAccess = claimResult === true;
    setIsAdmin(adminAccess);
    return adminAccess;
  }

  async function loadPublicData() {
    setLoading(true);
    setPublicError('');
    const [productResponse, categoryResponse, launchResponse, settingsResponse] = await Promise.all([
      supabase.from('products').select('*').eq('is_active', true).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('launches').select('*').eq('is_published', true).order('created_at', { ascending: false }),
      supabase.from('store_settings').select('whatsapp_number').eq('id', 'main').maybeSingle(),
    ]);

    if (productResponse.error || categoryResponse.error || launchResponse.error || settingsResponse.error) {
      setPublicError(publicErrorMessage);
    } else {
      setProducts(productResponse.data ?? []);
      setCategories(categoryResponse.data ?? []);
      setLaunches(launchResponse.data ?? []);
      setWhatsappNumber(settingsResponse.data?.whatsapp_number ?? '');
    }
    setLoading(false);
  }

  async function loadAdminData() {
    if (!isAdmin) return;
    setAdminLoading(true);
    const [productResponse, categoryResponse, launchResponse, opinionResponse, settingsResponse] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('launches').select('*').order('created_at', { ascending: false }),
      supabase.from('opinions').select('*').order('created_at', { ascending: false }),
      supabase.from('store_settings').select('whatsapp_number').eq('id', 'main').maybeSingle(),
    ]);

    if (!productResponse.error && !categoryResponse.error && !launchResponse.error && !opinionResponse.error && !settingsResponse.error) {
      setProducts(productResponse.data ?? []);
      setCategories(categoryResponse.data ?? []);
      setLaunches(launchResponse.data ?? []);
      setOpinions(opinionResponse.data ?? []);
      setWhatsappNumber(settingsResponse.data?.whatsapp_number ?? '');
    } else {
      setAdminMessage(adminErrorMessage);
    }
    setAdminLoading(false);
  }

  function addToCart(product: Product) {
    setCart((currentCart) => {
      const existingItem = currentCart.find((item) => item.id === product.id);
      if (existingItem) {
        return currentCart.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...currentCart, { ...product, quantity: 1 }];
    });
    setIsCartOpen(true);
  }

  function updateCartQuantity(productId: string, quantity: number) {
    if (quantity < 1) {
      setCart((currentCart) => currentCart.filter((item) => item.id !== productId));
      return;
    }
    setCart((currentCart) => currentCart.map((item) => item.id === productId ? { ...item, quantity } : item));
  }

  function sendOrderToWhatsapp() {
    const phone = whatsappNumber.replace(/\D/g, '');
    if (!phone) {
      setAdminMessage('El número de WhatsApp aún no está configurado.');
      setIsCartOpen(false);
      setIsAdminOpen(true);
      setAdminTab('settings');
      return;
    }
    const lines = cart.map((item) => `• ${item.quantity} x ${item.name} — ${formatPrice(item.price * item.quantity)}`);
    const message = `Hola, Mora Bites. Quiero hacer este pedido:\n\n${lines.join('\n')}\n\nTotal: ${formatPrice(cartTotal)}\n\n¿Me comparten disponibilidad y envío?`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthMessage('');
    const response = authMode === 'login'
      ? await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
      : await supabase.auth.signUp({ email: authEmail, password: authPassword });

    if (response.error) {
      setSession(null);
      setIsAdmin(false);
      setAuthMessage('No pudimos completar el acceso. Revisa tu correo y contraseña.');
    } else if (!response.data.session) {
      setSession(null);
      setAuthMessage(authMode === 'signup' ? 'Tu cuenta fue creada. Revisa tu correo para confirmar el acceso.' : 'No se pudo abrir la sesión. Inténtalo de nuevo.');
    } else {
      setSession(response.data.session);
      await syncAdminAccess();
      setAuthMessage('Sesión iniciada correctamente.');
    }
    setAuthLoading(false);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
    setIsAdminOpen(false);
  }

  async function handleOpinionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpinionLoading(true);
    setOpinionMessage('');
    const { error } = await supabase.from('opinions').insert(newOpinion);
    if (error) {
      setOpinionMessage('No pudimos enviar tu opinión. Inténtalo de nuevo.');
    } else {
      setOpinionMessage('Gracias por ayudarnos a crear el próximo antojo.');
      setNewOpinion({ name: '', email: '', message: '' });
    }
    setOpinionLoading(false);
  }

  async function handleProductSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminLoading(true);
    setAdminMessage('');
    const payload = {
      name: productDraft.name.trim(),
      description: productDraft.description.trim(),
      price: Number(productDraft.price),
      category_id: productDraft.category_id || null,
      image_url: productDraft.image_url.trim(),
      is_active: productDraft.is_active,
    };
    const response = productDraft.id
      ? await supabase.from('products').update(payload).eq('id', productDraft.id)
      : await supabase.from('products').insert(payload);
    if (response.error) {
      setAdminMessage(adminErrorMessage);
    } else {
      setAdminMessage(productDraft.id ? 'Producto actualizado.' : 'Producto agregado al catálogo.');
      setProductDraft(emptyProductDraft);
      await loadPublicData();
      await loadAdminData();
    }
    setAdminLoading(false);
  }

  async function handleProductImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setAdminMessage('Elige una imagen de hasta 5 MB.');
      return;
    }
    setAdminLoading(true);
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
    const path = `products/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type });
    if (error) {
      setAdminMessage(adminErrorMessage);
    } else {
      const { data } = supabase.storage.from('product-images').getPublicUrl(path);
      setProductDraft((draft) => ({ ...draft, image_url: data.publicUrl }));
      setAdminMessage('Fotografía lista para guardar.');
    }
    setAdminLoading(false);
  }

  async function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminLoading(true);
    setAdminMessage('');
    const payload = {
      name: categoryDraft.name.trim(),
      description: categoryDraft.description.trim(),
      accent: categoryDraft.accent,
      is_active: categoryDraft.is_active,
    };
    const response = categoryDraft.id
      ? await supabase.from('categories').update(payload).eq('id', categoryDraft.id)
      : await supabase.from('categories').insert({ ...payload, sort_order: categories.length + 1 });
    if (response.error) {
      setAdminMessage(adminErrorMessage);
    } else {
      setAdminMessage(categoryDraft.id ? 'Categoría actualizada.' : 'Categoría creada.');
      setCategoryDraft(emptyCategoryDraft);
      await loadPublicData();
      await loadAdminData();
    }
    setAdminLoading(false);
  }

  async function handleLaunchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminLoading(true);
    setAdminMessage('');
    const payload = {
      name: launchDraft.name.trim(),
      description: launchDraft.description.trim(),
      image_url: launchDraft.image_url.trim(),
      release_label: launchDraft.release_label.trim() || 'Muy pronto',
      is_published: launchDraft.is_published,
    };
    const response = launchDraft.id
      ? await supabase.from('launches').update(payload).eq('id', launchDraft.id)
      : await supabase.from('launches').insert(payload);
    if (response.error) {
      setAdminMessage(adminErrorMessage);
    } else {
      setAdminMessage(launchDraft.id ? 'Lanzamiento actualizado.' : 'Lanzamiento publicado.');
      setLaunchDraft(emptyLaunchDraft);
      await loadPublicData();
      await loadAdminData();
    }
    setAdminLoading(false);
  }

  async function updateOpinionStatus(opinion: Opinion) {
    const { error } = await supabase.from('opinions').update({ status: opinion.status === 'new' ? 'reviewed' : 'new' }).eq('id', opinion.id);
    if (!error) await loadAdminData();
  }

  async function deleteRecord(table: 'products' | 'categories' | 'launches' | 'opinions', id: string, label: string) {
    if (!window.confirm(`¿Eliminar ${label}? Esta acción no se puede deshacer.`)) return;
    setAdminLoading(true);
    const { error } = await supabase.from(table).delete().eq('id', id);
    setAdminMessage(error ? adminErrorMessage : `${label} eliminado.`);
    if (!error) {
      await loadPublicData();
      await loadAdminData();
    }
    setAdminLoading(false);
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminLoading(true);
    const { error } = await supabase.from('store_settings').update({ whatsapp_number: whatsappNumber.trim() }).eq('id', 'main');
    setAdminMessage(error ? adminErrorMessage : 'Configuración guardada.');
    if (!error) await loadPublicData();
    setAdminLoading(false);
  }

  function openAdmin() {
    setIsAdminOpen(true);
    setAdminMessage('');
    if (isAdmin) void loadAdminData();
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f8f4ec] text-[#152a49]">
      <div className="bg-[#152a49] px-4 py-2 text-center text-[10px] font-bold uppercase tracking-[0.24em] text-[#fffaf1]">
        El antojo no pide permiso · pedidos por WhatsApp
      </div>

      <header className="sticky top-0 z-30 border-b border-[#152a49]/10 bg-[#f8f4ec]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <a href="#inicio" className="flex items-center gap-3" onClick={() => setMobileMenuOpen(false)}>
            <div className="h-11 w-11 overflow-hidden rounded-full border border-[#152a49]/15 bg-[#fffaf1] shadow-sm">
              <img src={logoImage} alt="Mono de Mora Bites" className="h-full w-full object-cover object-center" />
            </div>
            <div>
              <p className="serif text-2xl font-bold leading-none tracking-tight">Mora</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.4em]">bites</p>
            </div>
          </a>

          <div className="hidden items-center gap-3 border-l border-[#152a49]/15 pl-4 md:flex">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1eaa61] text-white">
              <MessageCircle size={17} />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.13em] text-[#ad345c]">Contáctanos para tus antojos</p>
              <p className="mt-0.5 text-lg font-black leading-none tracking-tight">{whatsappNumber || 'Configura tu WhatsApp'}</p>
            </div>
          </div>

          <nav className="hidden items-center gap-8 text-xs font-bold uppercase tracking-[0.15em] lg:flex">
            <a className="transition hover:text-[#ad345c]" href="#catalogo">Catálogo</a>
            <a className="transition hover:text-[#ad345c]" href="#proximamente">Próximamente</a>
            <button className="transition hover:text-[#ad345c]" onClick={() => setIsOpinionOpen(true)}>Buzón</button>
          </nav>

          <div className="flex items-center gap-2">
            <button aria-label="Abrir administración" className="hidden rounded-full p-3 transition hover:bg-[#152a49]/10 sm:block" onClick={openAdmin}>
              {isAdmin ? <LayoutDashboard size={18} /> : <LockKeyhole size={18} />}
            </button>
            <button aria-label="Abrir carrito" className="relative rounded-full bg-[#152a49] p-3 text-[#fffaf1] transition hover:bg-[#ad345c]" onClick={() => setIsCartOpen(true)}>
              <ShoppingBag size={18} />
              {cartCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d99a27] px-1 text-[10px] font-black text-[#152a49]">{cartCount}</span>}
            </button>
            <button aria-label="Abrir menú" className="rounded-full p-3 transition hover:bg-[#152a49]/10 lg:hidden" onClick={() => setMobileMenuOpen((open) => !open)}>
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-[#152a49]/10 px-5 py-3 md:hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1eaa61] text-white"><MessageCircle size={15} /></div>
          <div className="min-w-0">
            <p className="truncate text-[9px] font-black uppercase tracking-[0.11em] text-[#ad345c]">Contáctanos para tus antojos</p>
            <p className="mt-0.5 truncate text-base font-black leading-none tracking-tight">{whatsappNumber || 'Configura tu WhatsApp'}</p>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="border-t border-[#152a49]/10 px-5 py-4 lg:hidden">
            <div className="flex flex-col gap-4 text-xs font-bold uppercase tracking-[0.15em]">
              <a href="#catalogo" onClick={() => setMobileMenuOpen(false)}>Catálogo</a>
              <a href="#proximamente" onClick={() => setMobileMenuOpen(false)}>Próximamente</a>
              <button className="text-left" onClick={() => { setIsOpinionOpen(true); setMobileMenuOpen(false); }}>Buzón de opiniones</button>
              <button className="flex items-center gap-2 text-left" onClick={() => { openAdmin(); setMobileMenuOpen(false); }}><LockKeyhole size={14} /> Administración</button>
            </div>
          </nav>
        )}
      </header>

      <main>
        <section id="inicio" className="relative mx-auto grid max-w-7xl gap-10 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-24">
          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#ad345c]/20 bg-[#fffaf1] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#ad345c] shadow-sm">
              <Sparkles size={13} /> Dulces con actitud
            </div>
            <h1 className="serif max-w-2xl text-6xl font-bold leading-[0.94] tracking-[-0.05em] sm:text-7xl lg:text-[6.8rem]">
              El antojo <span className="text-[#ad345c]">no pide</span> permiso.
            </h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-[#152a49]/70 sm:text-lg">
              Snacks que llegan con sabor, color y una dosis extra de personalidad. Descubre la mordida favorita de tu próximo momento.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a href="#catalogo" className="group inline-flex items-center gap-3 rounded-full bg-[#152a49] px-6 py-3.5 text-sm font-bold text-[#fffaf1] shadow-soft transition hover:-translate-y-0.5 hover:bg-[#ad345c]">
                Ver catálogo <ArrowRight size={17} className="transition group-hover:translate-x-1" />
              </a>
              <button onClick={() => setIsOpinionOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-[#152a49]/20 px-6 py-3.5 text-sm font-bold transition hover:border-[#ad345c] hover:text-[#ad345c]">
                Cuéntanos tu antojo <MessageCircle size={16} />
              </button>
            </div>
            <div className="mt-12 flex items-center gap-7 border-t border-[#152a49]/10 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-[#152a49]/60">
              <span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#ad345c]" /> Hecho con cariño</span>
              <span className="hidden items-center gap-2 sm:flex"><CheckCircle2 size={15} className="text-[#ad345c]" /> Sabor sin reglas</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:justify-self-end">
            <div className="absolute -right-3 -top-5 z-10 flex h-24 w-24 animate-float items-center justify-center rounded-full bg-[#d99a27] text-center text-[10px] font-black uppercase leading-4 tracking-[0.1em] text-[#152a49] shadow-card sm:-right-6 sm:h-28 sm:w-28">
              Nuevo<br />antojo
            </div>
            <div className="holo-border overflow-hidden rounded-[2.5rem] bg-[#fffaf1] p-2 shadow-soft">
              <div className="relative aspect-[0.95] overflow-hidden rounded-[2rem] bg-[#e8dfd2]">
                <img src={logoImage} alt="Mora Bites y sus gomitas" className="h-full w-full object-cover" />
                <div className="absolute inset-x-5 bottom-5 rounded-2xl bg-[#fffaf1]/90 p-4 backdrop-blur-sm sm:inset-x-8 sm:bottom-8">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Mora Bites</p>
                      <p className="serif mt-1 text-2xl font-bold">Muerde la vibra.</p>
                    </div>
                    <div className="rounded-full bg-[#152a49] p-3 text-[#fffaf1]"><ArrowRight size={18} /></div>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-4 text-right text-[10px] font-bold uppercase tracking-[0.18em] text-[#152a49]/45">Azul marino · crema · mucho sabor</p>
          </div>
        </section>

        <section data-reveal className="border-y border-[#152a49]/10 bg-[#fffaf1]">
          <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:grid-cols-3 lg:px-8">
            <div className="flex items-center gap-4 border-b border-[#152a49]/10 pb-6 sm:border-b-0 sm:border-r sm:pb-0"><span className="serif text-4xl font-bold text-[#ad345c]">01</span><div><p className="text-sm font-bold">Sabor con carácter</p><p className="mt-1 text-xs text-[#152a49]/60">Cada mordida tiene su propia personalidad.</p></div></div>
            <div className="flex items-center gap-4 border-b border-[#152a49]/10 pb-6 sm:border-b-0 sm:border-r sm:pb-0 sm:pl-5"><span className="serif text-4xl font-bold text-[#d99a27]">02</span><div><p className="text-sm font-bold">Empaque que brilla</p><p className="mt-1 text-xs text-[#152a49]/60">Detalles holográficos para antojos inolvidables.</p></div></div>
            <div className="flex items-center gap-4 sm:pl-5"><span className="serif text-4xl font-bold text-[#557e9f]">03</span><div><p className="text-sm font-bold">Pide sin complicarte</p><p className="mt-1 text-xs text-[#152a49]/60">Arma tu pedido y mándalo directo por WhatsApp.</p></div></div>
          </div>
        </section>

        <section id="catalogo" data-reveal className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ad345c]">La vitrina</p>
              <h2 className="serif mt-3 text-5xl font-bold tracking-[-0.04em] sm:text-6xl">Elige tu antojo.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#152a49]/60">Gomitas, snacks y pequeños momentos de felicidad para compartir o guardar en secreto.</p>
          </div>

          <div className="mt-10 flex gap-2 overflow-x-auto pb-2">
            <button onClick={() => setActiveCategory('all')} className={`shrink-0 rounded-full px-5 py-3 text-xs font-bold transition ${activeCategory === 'all' ? 'bg-[#152a49] text-[#fffaf1]' : 'border border-[#152a49]/15 bg-[#fffaf1] hover:border-[#ad345c] hover:text-[#ad345c]'}`}>Todo</button>
            {categories.map((category) => (
              <button key={category.id} onClick={() => setActiveCategory(category.id)} className={`shrink-0 rounded-full px-5 py-3 text-xs font-bold transition ${activeCategory === category.id ? 'bg-[#152a49] text-[#fffaf1]' : 'border border-[#152a49]/15 bg-[#fffaf1] hover:border-[#ad345c] hover:text-[#ad345c]'}`}>{category.name}</button>
            ))}
          </div>

          {publicError && <div className="mt-8 rounded-2xl border border-[#ad345c]/25 bg-[#ad345c]/10 px-5 py-4 text-sm text-[#8a2648]">{publicError}</div>}
          {loading ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><div className="h-80 animate-pulse rounded-3xl bg-[#eae2d6]" /><div className="h-80 animate-pulse rounded-3xl bg-[#eae2d6]" /><div className="hidden h-80 animate-pulse rounded-3xl bg-[#eae2d6] lg:block" /></div>
          ) : visibleProducts.length === 0 ? (
            <div className="pattern-dots mt-10 rounded-[2rem] border border-dashed border-[#152a49]/20 px-6 py-16 text-center sm:px-12">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fffaf1] text-[#ad345c] shadow-sm"><Package size={23} /></div>
              <h3 className="serif mt-5 text-3xl font-bold">La vitrina se está preparando.</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#152a49]/60">Muy pronto encontrarás aquí los sabores de Mora Bites. Si quieres recomendar el primero, escríbenos en el buzón.</p>
              <button onClick={() => setIsOpinionOpen(true)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#152a49] px-5 py-3 text-xs font-bold text-[#fffaf1] transition hover:bg-[#ad345c]">Recomendar un sabor <ArrowRight size={15} /></button>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product, index) => (
                <article key={product.id} className={`group overflow-hidden rounded-[1.7rem] border border-[#152a49]/10 bg-[#fffaf1] shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-soft ${index === 0 ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
                  <div className="relative aspect-[1.1] overflow-hidden bg-[#ebe1d4]">
                    {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="h-full w-full pattern-dots" />}
                    <span className="absolute left-4 top-4 rounded-full bg-[#fffaf1]/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#152a49]">Mora Bites</span>
                    <button aria-label={`Agregar ${product.name} al carrito`} onClick={() => addToCart(product)} className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#152a49] text-[#fffaf1] shadow-lg transition hover:bg-[#ad345c]"><Plus size={19} /></button>
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-4"><h3 className="serif text-2xl font-bold leading-tight">{product.name}</h3><span className="shrink-0 text-sm font-black text-[#ad345c]">{formatPrice(product.price)}</span></div>
                    <p className="mt-2 text-sm leading-6 text-[#152a49]/60">{product.description}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="proximamente" data-reveal className="bg-[#152a49] px-5 py-20 text-[#fffaf1] lg:px-8 lg:py-28">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div><p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#e6b7c7]">Spoiler delicioso</p><h2 className="serif mt-3 text-5xl font-bold tracking-[-0.04em] sm:text-6xl">Próximamente.</h2></div>
              <p className="max-w-sm text-sm leading-6 text-[#fffaf1]/60">Nuevos sabores, nuevas combinaciones y más formas de decir “solo uno más”.</p>
            </div>
            {launches.length === 0 ? (
              <div className="mt-10 rounded-[2rem] border border-[#fffaf1]/15 bg-[#fffaf1]/5 px-6 py-14 text-center"><Megaphone className="mx-auto text-[#e6b7c7]" size={28} /><p className="serif mt-4 text-3xl font-bold">Hay algo rico en camino.</p><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#fffaf1]/60">Las próximas novedades aparecerán aquí. Mientras tanto, puedes decirnos qué sabor te gustaría ver.</p><button onClick={() => setIsOpinionOpen(true)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#fffaf1] px-5 py-3 text-xs font-bold text-[#152a49] transition hover:bg-[#e6b7c7]">Abrir el buzón <ArrowRight size={15} /></button></div>
            ) : <div className="mt-10 grid gap-6 md:grid-cols-2">{launches.map((launch) => <article key={launch.id} className="holo-card overflow-hidden rounded-[1.7rem] p-2 text-[#152a49]"><div className="grid min-h-64 gap-5 rounded-[1.3rem] bg-[#fffaf1] p-5 sm:grid-cols-[0.8fr_1fr] sm:items-center"><div className="aspect-square overflow-hidden rounded-2xl bg-[#e8dfd2]">{launch.image_url ? <img src={launch.image_url} alt={launch.name} className="h-full w-full object-cover" /> : <img src={logoImage} alt="Mora Bites" className="h-full w-full object-cover" />}</div><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">{launch.release_label}</p><h3 className="serif mt-2 text-3xl font-bold">{launch.name}</h3><p className="mt-3 text-sm leading-6 text-[#152a49]/65">{launch.description}</p></div></div></article>)}</div>}
          </div>
        </section>

        <section data-reveal className="mx-auto grid max-w-7xl gap-8 px-5 py-20 lg:grid-cols-[1fr_0.8fr] lg:px-8 lg:py-28">
          <div className="rounded-[2rem] bg-[#dbe7ed] p-8 sm:p-12"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#152a49] text-[#fffaf1]"><Heart size={21} /></div><p className="mt-10 text-[10px] font-black uppercase tracking-[0.25em] text-[#557e9f]">Hecho para compartir</p><h2 className="serif mt-3 max-w-xl text-5xl font-bold tracking-[-0.04em]">El snack también puede ser parte del plan.</h2><p className="mt-5 max-w-lg text-sm leading-7 text-[#152a49]/65">Mora Bites nació para ponerle un poco más de intención a esos pequeños momentos que saben mejor cuando se disfrutan sin reglas.</p><button onClick={() => setIsOpinionOpen(true)} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#152a49] px-5 py-3 text-xs font-bold text-[#fffaf1] transition hover:bg-[#ad345c]">Dinos qué piensas <MessageCircle size={15} /></button></div>
          <div className="pattern-dots rounded-[2rem] border border-[#152a49]/10 p-8 sm:p-12"><p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ad345c]">¿Tienes una idea?</p><h2 className="serif mt-3 text-4xl font-bold">Tu sabor podría ser el próximo.</h2><p className="mt-4 text-sm leading-7 text-[#152a49]/65">Queremos escucharte: combinaciones, antojos, recomendaciones y todo eso que todavía no existe pero debería.</p><button onClick={() => setIsOpinionOpen(true)} className="mt-8 inline-flex items-center gap-2 border-b-2 border-[#152a49] pb-2 text-sm font-bold transition hover:border-[#ad345c] hover:text-[#ad345c]">Ir al buzón <ArrowRight size={15} /></button></div>
        </section>
      </main>

      <footer className="bg-[#fffaf1] px-5 py-10 lg:px-8"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 border-t border-[#152a49]/10 pt-8 sm:flex-row sm:items-end"><div><div className="flex items-center gap-3"><div className="h-10 w-10 overflow-hidden rounded-full border border-[#152a49]/15"><img src={logoImage} alt="Mora Bites" className="h-full w-full object-cover" /></div><div><p className="serif text-2xl font-bold leading-none">Mora</p><p className="text-[8px] font-bold uppercase tracking-[0.4em]">bites</p></div></div><p className="mt-4 text-xs text-[#152a49]/55">El antojo no pide permiso.</p></div><div className="flex items-center gap-5"><button onClick={openAdmin} className="text-xs font-bold text-[#152a49]/60 transition hover:text-[#ad345c]">Administración</button><span className="h-1 w-1 rounded-full bg-[#ad345c]" /><span className="text-xs text-[#152a49]/45">© {new Date().getFullYear()} Mora Bites</span></div></div></footer>

      {isCartOpen && <div className="fixed inset-0 z-50"><button aria-label="Cerrar carrito" className="absolute inset-0 bg-[#152a49]/35 backdrop-blur-sm" onClick={() => setIsCartOpen(false)} /><aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-[#fffaf1] shadow-2xl"><div className="flex items-center justify-between border-b border-[#152a49]/10 p-6"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Tu selección</p><h2 className="serif mt-1 text-3xl font-bold">Carrito</h2></div><button aria-label="Cerrar carrito" onClick={() => setIsCartOpen(false)} className="rounded-full p-2 hover:bg-[#152a49]/10"><X size={20} /></button></div><div className="flex-1 overflow-y-auto p-6">{cart.length === 0 ? <div className="flex h-full flex-col items-center justify-center text-center"><ShoppingBag size={32} className="text-[#ad345c]" /><h3 className="serif mt-4 text-2xl font-bold">Tu carrito está esperando.</h3><p className="mt-2 max-w-xs text-sm leading-6 text-[#152a49]/55">Agrega algo rico desde el catálogo y aquí aparecerá tu pedido.</p></div> : <div className="space-y-5">{cart.map((item) => <div key={item.id} className="flex gap-4 border-b border-[#152a49]/10 pb-5"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#e8dfd2]">{item.image_url ? <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" /> : <div className="h-full w-full pattern-dots" />}</div><div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><h3 className="font-bold">{item.name}</h3><button aria-label={`Eliminar ${item.name}`} onClick={() => updateCartQuantity(item.id, 0)} className="text-[#152a49]/40 hover:text-[#ad345c]"><Trash2 size={15} /></button></div><p className="mt-1 text-sm font-bold text-[#ad345c]">{formatPrice(item.price)}</p><div className="mt-3 inline-flex items-center gap-3 rounded-full border border-[#152a49]/15 px-2 py-1"><button aria-label="Disminuir cantidad" onClick={() => updateCartQuantity(item.id, item.quantity - 1)}><Minus size={13} /></button><span className="min-w-4 text-center text-xs font-bold">{item.quantity}</span><button aria-label="Aumentar cantidad" onClick={() => updateCartQuantity(item.id, item.quantity + 1)}><Plus size={13} /></button></div></div></div>)}</div>}</div>{cart.length > 0 && <div className="border-t border-[#152a49]/10 p-6"><div className="flex items-center justify-between"><span className="text-sm text-[#152a49]/60">Total</span><span className="serif text-3xl font-bold">{formatPrice(cartTotal)}</span></div><button onClick={sendOrderToWhatsapp} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#1eaa61] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#178b4e]"><MessageCircle size={18} /> Pedir por WhatsApp</button><p className="mt-3 text-center text-[10px] leading-4 text-[#152a49]/45">Confirmaremos disponibilidad y entrega por mensaje.</p></div>}</aside></div>}

      {isOpinionOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#152a49]/35 p-0 backdrop-blur-sm sm:items-center sm:p-6"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-[#fffaf1] p-6 shadow-2xl sm:rounded-[2rem] sm:p-8"><div className="flex items-start justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Buzón abierto</p><h2 className="serif mt-2 text-4xl font-bold">Cuéntanos tu antojo.</h2></div><button aria-label="Cerrar buzón" onClick={() => { setIsOpinionOpen(false); setOpinionMessage(''); }} className="rounded-full p-2 hover:bg-[#152a49]/10"><X size={20} /></button></div><p className="mt-4 text-sm leading-6 text-[#152a49]/60">Queremos saber qué sabor, combinación o snack te gustaría ver en Mora Bites.</p><form onSubmit={handleOpinionSubmit} className="mt-7 space-y-4"><input required value={newOpinion.name} onChange={(event) => setNewOpinion({ ...newOpinion, name: event.target.value })} placeholder="Tu nombre" className="w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#ad345c]" /><input type="email" value={newOpinion.email} onChange={(event) => setNewOpinion({ ...newOpinion, email: event.target.value })} placeholder="Tu correo (opcional)" className="w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#ad345c]" /><textarea required value={newOpinion.message} onChange={(event) => setNewOpinion({ ...newOpinion, message: event.target.value })} placeholder="Quiero probar..." rows={5} className="w-full resize-none rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#ad345c]" /><button disabled={opinionLoading} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c] disabled:cursor-wait disabled:opacity-60">{opinionLoading ? 'Enviando...' : 'Enviar opinión'} <Send size={16} /></button></form>{opinionMessage && <p className="mt-4 flex items-center gap-2 text-sm font-bold text-[#278154]"><CheckCircle2 size={16} /> {opinionMessage}</p>}</div></div>}

      {isAdminOpen && <AdminModal session={session} isAdmin={isAdmin} authReady={authReady} authMode={authMode} setAuthMode={setAuthMode} authEmail={authEmail} setAuthEmail={setAuthEmail} authPassword={authPassword} setAuthPassword={setAuthPassword} authMessage={authMessage} authLoading={authLoading} handleAuthSubmit={handleAuthSubmit} handleSignOut={handleSignOut} adminTab={adminTab} setAdminTab={setAdminTab} adminMessage={adminMessage} adminLoading={adminLoading} productDraft={productDraft} setProductDraft={setProductDraft} categoryDraft={categoryDraft} setCategoryDraft={setCategoryDraft} launchDraft={launchDraft} setLaunchDraft={setLaunchDraft} products={products} categories={categories} launches={launches} opinions={opinions} newOpinionsCount={newOpinionsCount} whatsappNumber={whatsappNumber} setWhatsappNumber={setWhatsappNumber} handleProductSubmit={handleProductSubmit} handleProductImage={handleProductImage} handleCategorySubmit={handleCategorySubmit} handleLaunchSubmit={handleLaunchSubmit} updateOpinionStatus={updateOpinionStatus} deleteRecord={deleteRecord} saveSettings={saveSettings} onClose={() => setIsAdminOpen(false)} />}
    </div>
  );
}

type AdminModalProps = {
  session: Session | null;
  isAdmin: boolean;
  authReady: boolean;
  authMode: 'login' | 'signup';
  setAuthMode: (mode: 'login' | 'signup') => void;
  authEmail: string;
  setAuthEmail: (value: string) => void;
  authPassword: string;
  setAuthPassword: (value: string) => void;
  authMessage: string;
  authLoading: boolean;
  handleAuthSubmit: (event: FormEvent<HTMLFormElement>) => void;
  handleSignOut: () => Promise<void>;
  adminTab: 'products' | 'categories' | 'launches' | 'opinions' | 'settings';
  setAdminTab: (tab: 'products' | 'categories' | 'launches' | 'opinions' | 'settings') => void;
  adminMessage: string;
  adminLoading: boolean;
  productDraft: ProductDraft;
  setProductDraft: (draft: ProductDraft) => void;
  categoryDraft: CategoryDraft;
  setCategoryDraft: (draft: CategoryDraft) => void;
  launchDraft: LaunchDraft;
  setLaunchDraft: (draft: LaunchDraft) => void;
  products: Product[];
  categories: Category[];
  launches: Launch[];
  opinions: Opinion[];
  newOpinionsCount: number;
  whatsappNumber: string;
  setWhatsappNumber: (value: string) => void;
  handleProductSubmit: (event: FormEvent<HTMLFormElement>) => void;
  handleProductImage: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handleCategorySubmit: (event: FormEvent<HTMLFormElement>) => void;
  handleLaunchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  updateOpinionStatus: (opinion: Opinion) => Promise<void>;
  deleteRecord: (table: 'products' | 'categories' | 'launches' | 'opinions', id: string, label: string) => Promise<void>;
  saveSettings: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
};

function AdminModal(props: AdminModalProps) {
  const {
    session, isAdmin, authReady, authMode, setAuthMode, authEmail, setAuthEmail, authPassword, setAuthPassword, authMessage, authLoading,
    handleAuthSubmit, handleSignOut, adminTab, setAdminTab, adminMessage, adminLoading, productDraft, setProductDraft,
    categoryDraft, setCategoryDraft, launchDraft, setLaunchDraft, products, categories, launches, opinions, newOpinionsCount,
    whatsappNumber, setWhatsappNumber, handleProductSubmit, handleProductImage, handleCategorySubmit, handleLaunchSubmit,
    updateOpinionStatus, deleteRecord, saveSettings, onClose,
  } = props;

  const tabs = [
    { id: 'products' as const, label: 'Productos', icon: Package },
    { id: 'categories' as const, label: 'Categorías', icon: Tag },
    { id: 'launches' as const, label: 'Novedades', icon: Megaphone },
    { id: 'opinions' as const, label: 'Opiniones', icon: Mail },
    { id: 'settings' as const, label: 'Configuración', icon: Settings2 },
  ];

  return <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#152a49]/45 p-0 backdrop-blur-sm sm:items-center sm:p-5"><div className="flex max-h-[94vh] w-full max-w-6xl overflow-hidden rounded-t-[2rem] bg-[#f8f4ec] shadow-2xl sm:rounded-[2rem]">{!authReady ? <div className="relative mx-auto w-full max-w-md overflow-y-auto p-7 sm:p-12"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#152a49] text-[#fffaf1]"><LockKeyhole size={27} /></div><p className="mt-8 text-center text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Zona privada</p><h2 className="serif mt-2 text-center text-4xl font-bold">Restaurando sesión</h2><p className="mt-4 text-center text-sm leading-6 text-[#152a49]/60">Estamos comprobando tu acceso seguro.</p></div> : !session ? <div className="relative mx-auto w-full max-w-md overflow-y-auto p-7 sm:p-12"><button aria-label="Cerrar administración" onClick={onClose} className="absolute right-5 top-5 rounded-full p-2 hover:bg-[#152a49]/10"><X size={20} /></button><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#152a49] text-[#fffaf1]"><LockKeyhole size={27} /></div><p className="mt-8 text-center text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Zona privada</p><h2 className="serif mt-2 text-center text-4xl font-bold">Panel de Mora Bites</h2><p className="mt-4 text-center text-sm leading-6 text-[#152a49]/60">Accede para administrar productos, lanzamientos y las ideas de tu comunidad.</p><form onSubmit={handleAuthSubmit} className="mt-8 space-y-4"><input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="Correo electrónico" className="w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /><input required minLength={6} type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="Contraseña (mínimo 6 caracteres)" className="w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /><button disabled={authLoading} className="w-full rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c] disabled:opacity-60">{authLoading ? 'Verificando...' : authMode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</button></form>{authMessage && <p className="mt-4 text-center text-sm font-bold text-[#ad345c]">{authMessage}</p>}<button onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); }} className="mt-6 w-full text-center text-xs font-bold text-[#152a49]/60 underline decoration-[#ad345c] underline-offset-4">{authMode === 'login' ? 'Crear una cuenta de administración' : 'Ya tengo una cuenta'}</button></div> : !isAdmin ? <div className="relative mx-auto w-full max-w-md overflow-y-auto p-7 sm:p-12"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#dbe7ed] text-[#152a49]"><CheckCircle2 size={27} /></div><p className="mt-8 text-center text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Sesión activa</p><h2 className="serif mt-2 text-center text-4xl font-bold">Acceso pendiente</h2><p className="mt-4 text-center text-sm leading-6 text-[#152a49]/60">Tu sesión está iniciada como {session.user.email}, pero esta cuenta todavía no tiene permisos de administración.</p><button onClick={() => void handleSignOut()} className="mt-8 w-full rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c]">Cerrar sesión</button></div> : <><aside className="hidden w-60 shrink-0 flex-col bg-[#152a49] p-5 text-[#fffaf1] md:flex"><div className="flex items-center gap-3 border-b border-[#fffaf1]/15 pb-6"><div className="h-10 w-10 overflow-hidden rounded-full"><img src={logoImage} alt="Mora Bites" className="h-full w-full object-cover" /></div><div><p className="serif text-xl font-bold leading-none">Mora</p><p className="text-[8px] font-bold uppercase tracking-[0.35em]">admin</p></div></div><nav className="mt-7 flex flex-1 flex-col gap-2">{tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} onClick={() => setAdminTab(tab.id)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-xs font-bold transition ${adminTab === tab.id ? 'bg-[#fffaf1] text-[#152a49]' : 'text-[#fffaf1]/65 hover:bg-[#fffaf1]/10 hover:text-[#fffaf1]'}`}><Icon size={16} />{tab.label}{tab.id === 'opinions' && newOpinionsCount > 0 && <span className="ml-auto rounded-full bg-[#ad345c] px-2 py-0.5 text-[10px] text-white">{newOpinionsCount}</span>}</button>; })}</nav><button onClick={() => void handleSignOut()} className="flex items-center gap-3 border-t border-[#fffaf1]/15 pt-5 text-left text-xs font-bold text-[#fffaf1]/65 transition hover:text-white"><LogOut size={16} /> Cerrar sesión</button></aside><div className="min-w-0 flex-1 overflow-y-auto"><div className="flex items-center justify-between border-b border-[#152a49]/10 bg-[#fffaf1] px-5 py-4 sm:px-8"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Administración</p><h2 className="serif mt-1 text-3xl font-bold">{tabs.find((tab) => tab.id === adminTab)?.label}</h2></div><div className="flex items-center gap-2"><span className="hidden text-xs text-[#152a49]/45 sm:block">{session.user.email}</span><button aria-label="Cerrar administración" onClick={onClose} className="rounded-full p-2 hover:bg-[#152a49]/10"><X size={20} /></button></div></div><div className="flex gap-2 overflow-x-auto border-b border-[#152a49]/10 bg-[#fffaf1] px-5 py-3 md:hidden">{tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} onClick={() => setAdminTab(tab.id)} className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${adminTab === tab.id ? 'bg-[#152a49] text-[#fffaf1]' : 'bg-[#f8f4ec]'}`}><Icon size={14} />{tab.label}</button>; })}</div><div className="p-5 sm:p-8">{adminMessage && <div className="mb-6 flex items-center gap-2 rounded-2xl border border-[#278154]/20 bg-[#278154]/10 px-4 py-3 text-sm font-bold text-[#278154]"><CheckCircle2 size={16} />{adminMessage}</div>}{adminTab === 'products' && <ProductAdmin productDraft={productDraft} setProductDraft={setProductDraft} products={products} categories={categories} handleProductSubmit={handleProductSubmit} handleProductImage={handleProductImage} deleteRecord={deleteRecord} adminLoading={adminLoading} />}{adminTab === 'categories' && <CategoryAdmin categoryDraft={categoryDraft} setCategoryDraft={setCategoryDraft} categories={categories} handleCategorySubmit={handleCategorySubmit} deleteRecord={deleteRecord} adminLoading={adminLoading} />}{adminTab === 'launches' && <LaunchAdmin launchDraft={launchDraft} setLaunchDraft={setLaunchDraft} launches={launches} handleLaunchSubmit={handleLaunchSubmit} deleteRecord={deleteRecord} adminLoading={adminLoading} />}{adminTab === 'opinions' && <OpinionAdmin opinions={opinions} updateOpinionStatus={updateOpinionStatus} deleteRecord={deleteRecord} />}{adminTab === 'settings' && <form onSubmit={saveSettings} className="max-w-xl"><div className="rounded-3xl border border-[#152a49]/10 bg-[#fffaf1] p-5 sm:p-7"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Pedidos</p><h3 className="serif mt-2 text-3xl font-bold">Conexión de WhatsApp</h3><p className="mt-3 text-sm leading-6 text-[#152a49]/60">Escribe el número con lada, sin espacios ni símbolos. Se usará para preparar el mensaje completo del carrito.</p><label className="mt-6 block text-xs font-bold">Número de WhatsApp<input required value={whatsappNumber} onChange={(event) => setWhatsappNumber(event.target.value)} placeholder="5215512345678" className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><button disabled={adminLoading} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#152a49] px-5 py-3 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c]"><Save size={16} /> Guardar configuración</button></div></form>}</div></div></>}</div></div>;
}

type ProductAdminProps = { productDraft: ProductDraft; setProductDraft: (draft: ProductDraft) => void; products: Product[]; categories: Category[]; handleProductSubmit: (event: FormEvent<HTMLFormElement>) => void; handleProductImage: (event: React.ChangeEvent<HTMLInputElement>) => void; deleteRecord: (table: 'products', id: string, label: string) => Promise<void>; adminLoading: boolean };
function ProductAdmin({ productDraft, setProductDraft, products, categories, handleProductSubmit, handleProductImage, deleteRecord, adminLoading }: ProductAdminProps) {
  return <div className="grid gap-8 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"><form onSubmit={handleProductSubmit} className="rounded-3xl border border-[#152a49]/10 bg-[#fffaf1] p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Catálogo</p><h3 className="serif mt-2 text-3xl font-bold">{productDraft.id ? 'Editar producto' : 'Nuevo producto'}</h3></div>{productDraft.id && <button type="button" onClick={() => setProductDraft(emptyProductDraft)} className="text-xs font-bold text-[#ad345c]">Cancelar</button>}</div><div className="mt-6 space-y-4"><label className="block text-xs font-bold">Nombre<input required value={productDraft.name} onChange={(event) => setProductDraft({ ...productDraft, name: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Descripción<textarea required rows={3} value={productDraft.description} onChange={(event) => setProductDraft({ ...productDraft, description: event.target.value })} className="mt-2 w-full resize-none rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-bold">Precio<input required min="0" step="0.01" type="number" value={productDraft.price} onChange={(event) => setProductDraft({ ...productDraft, price: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Categoría<select value={productDraft.category_id} onChange={(event) => setProductDraft({ ...productDraft, category_id: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]"><option value="">Sin categoría</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div><label className="block text-xs font-bold">Fotografía<div className="mt-2 flex gap-2"><input value={productDraft.image_url} onChange={(event) => setProductDraft({ ...productDraft, image_url: event.target.value })} placeholder="URL de imagen (opcional)" className="min-w-0 flex-1 rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /><label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-[#dbe7ed] px-3 text-xs font-bold"><Upload size={15} />Subir<input type="file" accept="image/*" onChange={handleProductImage} className="hidden" /></label></div></label><label className="flex items-center gap-3 text-xs font-bold"><input type="checkbox" checked={productDraft.is_active} onChange={(event) => setProductDraft({ ...productDraft, is_active: event.target.checked })} className="h-4 w-4 accent-[#ad345c]" /> Visible en el catálogo</label><button disabled={adminLoading} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c]"><Save size={16} /> {productDraft.id ? 'Guardar cambios' : 'Agregar producto'}</button></div></form><div><div className="mb-4 flex items-center justify-between"><h3 className="serif text-3xl font-bold">Productos guardados</h3><span className="rounded-full bg-[#dbe7ed] px-3 py-1 text-xs font-bold">{products.length}</span></div>{products.length === 0 ? <div className="rounded-3xl border border-dashed border-[#152a49]/20 px-5 py-12 text-center text-sm text-[#152a49]/55">Aún no hay productos. Usa el formulario para crear el primero.</div> : <div className="space-y-3">{products.map((product) => <div key={product.id} className="flex items-center gap-4 rounded-2xl border border-[#152a49]/10 bg-[#fffaf1] p-3"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#e8dfd2]">{product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" /> : <div className="h-full w-full pattern-dots" />}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold">{product.name}</h4>{!product.is_active && <span className="flex items-center gap-1 rounded-full bg-[#f3dddd] px-2 py-1 text-[10px] font-bold text-[#8a2648]"><EyeOff size={11} /> Oculto</span>}</div><p className="mt-1 text-xs text-[#152a49]/55">{formatPrice(product.price)}</p></div><button aria-label={`Editar ${product.name}`} onClick={() => setProductDraft({ id: product.id, category_id: product.category_id ?? '', name: product.name, description: product.description, price: String(product.price), image_url: product.image_url, is_active: product.is_active })} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#dbe7ed] hover:text-[#152a49]"><Edit3 size={16} /></button><button aria-label={`Eliminar ${product.name}`} onClick={() => void deleteRecord('products', product.id, 'producto')} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#f3dddd] hover:text-[#8a2648]"><Trash2 size={16} /></button></div>)}</div>}</div></div>;
}

type CategoryAdminProps = { categoryDraft: CategoryDraft; setCategoryDraft: (draft: CategoryDraft) => void; categories: Category[]; handleCategorySubmit: (event: FormEvent<HTMLFormElement>) => void; deleteRecord: (table: 'categories', id: string, label: string) => Promise<void>; adminLoading: boolean };
function CategoryAdmin({ categoryDraft, setCategoryDraft, categories, handleCategorySubmit, deleteRecord, adminLoading }: CategoryAdminProps) { return <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]"><form onSubmit={handleCategorySubmit} className="rounded-3xl border border-[#152a49]/10 bg-[#fffaf1] p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Organización</p><h3 className="serif mt-2 text-3xl font-bold">{categoryDraft.id ? 'Editar categoría' : 'Nueva categoría'}</h3></div>{categoryDraft.id && <button type="button" onClick={() => setCategoryDraft(emptyCategoryDraft)} className="text-xs font-bold text-[#ad345c]">Cancelar</button>}</div><div className="mt-6 space-y-4"><label className="block text-xs font-bold">Nombre<input required value={categoryDraft.name} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Descripción<textarea required rows={3} value={categoryDraft.description} onChange={(event) => setCategoryDraft({ ...categoryDraft, description: event.target.value })} className="mt-2 w-full resize-none rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Acento visual<select value={categoryDraft.accent} onChange={(event) => setCategoryDraft({ ...categoryDraft, accent: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]"><option value="berry">Mora</option><option value="blue">Azul</option><option value="cream">Crema</option><option value="orange">Naranja</option></select></label><label className="flex items-center gap-3 text-xs font-bold"><input type="checkbox" checked={categoryDraft.is_active} onChange={(event) => setCategoryDraft({ ...categoryDraft, is_active: event.target.checked })} className="h-4 w-4 accent-[#ad345c]" /> Visible en el catálogo</label><button disabled={adminLoading} className="w-full rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c]"><Save size={16} className="mr-2 inline" /> Guardar categoría</button></div></form><div><div className="mb-4 flex items-center justify-between"><h3 className="serif text-3xl font-bold">Categorías</h3><span className="rounded-full bg-[#dbe7ed] px-3 py-1 text-xs font-bold">{categories.length}</span></div><div className="grid gap-3 sm:grid-cols-2">{categories.map((category) => <div key={category.id} className="rounded-2xl border border-[#152a49]/10 bg-[#fffaf1] p-4"><div className="flex items-start justify-between gap-3"><div><h4 className="font-bold">{category.name}</h4><p className="mt-1 text-xs leading-5 text-[#152a49]/55">{category.description}</p></div><span className={`h-3 w-3 shrink-0 rounded-full ${category.accent === 'berry' ? 'bg-[#ad345c]' : category.accent === 'blue' ? 'bg-[#557e9f]' : category.accent === 'orange' ? 'bg-[#d99a27]' : 'bg-[#e3c69e]'}`} /></div><div className="mt-4 flex justify-end gap-1"><button onClick={() => setCategoryDraft({ id: category.id, name: category.name, description: category.description, accent: category.accent, is_active: category.is_active })} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#dbe7ed]"><Edit3 size={15} /></button><button onClick={() => void deleteRecord('categories', category.id, 'categoría')} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#f3dddd] hover:text-[#8a2648]"><Trash2 size={15} /></button></div></div>)}</div></div></div>; }

type LaunchAdminProps = { launchDraft: LaunchDraft; setLaunchDraft: (draft: LaunchDraft) => void; launches: Launch[]; handleLaunchSubmit: (event: FormEvent<HTMLFormElement>) => void; deleteRecord: (table: 'launches', id: string, label: string) => Promise<void>; adminLoading: boolean };
function LaunchAdmin({ launchDraft, setLaunchDraft, launches, handleLaunchSubmit, deleteRecord, adminLoading }: LaunchAdminProps) { return <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]"><form onSubmit={handleLaunchSubmit} className="rounded-3xl border border-[#152a49]/10 bg-[#fffaf1] p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Novedades</p><h3 className="serif mt-2 text-3xl font-bold">{launchDraft.id ? 'Editar lanzamiento' : 'Nuevo lanzamiento'}</h3></div>{launchDraft.id && <button type="button" onClick={() => setLaunchDraft(emptyLaunchDraft)} className="text-xs font-bold text-[#ad345c]">Cancelar</button>}</div><div className="mt-6 space-y-4"><label className="block text-xs font-bold">Nombre<input required value={launchDraft.name} onChange={(event) => setLaunchDraft({ ...launchDraft, name: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Descripción<textarea required rows={3} value={launchDraft.description} onChange={(event) => setLaunchDraft({ ...launchDraft, description: event.target.value })} className="mt-2 w-full resize-none rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-bold">Etiqueta<input required value={launchDraft.release_label} onChange={(event) => setLaunchDraft({ ...launchDraft, release_label: event.target.value })} className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label><label className="block text-xs font-bold">Imagen<input value={launchDraft.image_url} onChange={(event) => setLaunchDraft({ ...launchDraft, image_url: event.target.value })} placeholder="URL (opcional)" className="mt-2 w-full rounded-2xl border border-[#152a49]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ad345c]" /></label></div><label className="flex items-center gap-3 text-xs font-bold"><input type="checkbox" checked={launchDraft.is_published} onChange={(event) => setLaunchDraft({ ...launchDraft, is_published: event.target.checked })} className="h-4 w-4 accent-[#ad345c]" /> Publicado en Próximamente</label><button disabled={adminLoading} className="w-full rounded-full bg-[#152a49] px-5 py-3.5 text-sm font-bold text-[#fffaf1] transition hover:bg-[#ad345c]"><Save size={16} className="mr-2 inline" /> Guardar lanzamiento</button></div></form><div><div className="mb-4 flex items-center justify-between"><h3 className="serif text-3xl font-bold">Publicaciones</h3><span className="rounded-full bg-[#dbe7ed] px-3 py-1 text-xs font-bold">{launches.length}</span></div><div className="space-y-3">{launches.length === 0 ? <div className="rounded-3xl border border-dashed border-[#152a49]/20 px-5 py-12 text-center text-sm text-[#152a49]/55">Aún no hay lanzamientos.</div> : launches.map((launch) => <div key={launch.id} className="flex gap-4 rounded-2xl border border-[#152a49]/10 bg-[#fffaf1] p-4"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#e8dfd2]">{launch.image_url ? <img src={launch.image_url} alt={launch.name} className="h-full w-full object-cover" /> : <img src={logoImage} alt="Mora Bites" className="h-full w-full object-cover" />}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold">{launch.name}</h4>{!launch.is_published && <span className="rounded-full bg-[#f3dddd] px-2 py-1 text-[10px] font-bold text-[#8a2648]">Oculto</span>}</div><p className="mt-1 text-xs text-[#152a49]/55">{launch.release_label}</p></div><button onClick={() => setLaunchDraft({ id: launch.id, name: launch.name, description: launch.description, image_url: launch.image_url, release_label: launch.release_label, is_published: launch.is_published })} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#dbe7ed]"><Edit3 size={15} /></button><button onClick={() => void deleteRecord('launches', launch.id, 'lanzamiento')} className="rounded-full p-2 text-[#152a49]/55 hover:bg-[#f3dddd] hover:text-[#8a2648]"><Trash2 size={15} /></button></div>)}</div></div></div>; }

function OpinionAdmin({ opinions, updateOpinionStatus, deleteRecord }: { opinions: Opinion[]; updateOpinionStatus: (opinion: Opinion) => Promise<void>; deleteRecord: (table: 'opinions', id: string, label: string) => Promise<void> }) { return <div><div className="mb-6 flex items-end justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ad345c]">Comunidad</p><h3 className="serif mt-2 text-3xl font-bold">Lo que nos cuentan</h3></div><span className="rounded-full bg-[#dbe7ed] px-3 py-1 text-xs font-bold">{opinions.length} recibidas</span></div>{opinions.length === 0 ? <div className="rounded-3xl border border-dashed border-[#152a49]/20 px-5 py-14 text-center text-sm text-[#152a49]/55">Todavía no hay sugerencias en el buzón.</div> : <div className="grid gap-4 md:grid-cols-2">{opinions.map((opinion) => <article key={opinion.id} className="rounded-3xl border border-[#152a49]/10 bg-[#fffaf1] p-5"><div className="flex items-start justify-between gap-4"><div><h4 className="font-bold">{opinion.name}</h4><p className="mt-1 text-xs text-[#152a49]/45">{opinion.email || 'Sin correo'} · {new Date(opinion.created_at).toLocaleDateString('es-MX')}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${opinion.status === 'new' ? 'bg-[#f8e5bc] text-[#8a5b0c]' : 'bg-[#d9eee1] text-[#278154]'}`}>{opinion.status === 'new' ? 'Nueva' : 'Revisada'}</span></div><p className="mt-5 text-sm leading-6 text-[#152a49]/75">“{opinion.message}”</p><div className="mt-5 flex gap-2 border-t border-[#152a49]/10 pt-4"><button onClick={() => void updateOpinionStatus(opinion)} className="inline-flex items-center gap-2 rounded-full border border-[#152a49]/15 px-3 py-2 text-xs font-bold hover:border-[#278154] hover:text-[#278154]"><Check size={14} /> Marcar {opinion.status === 'new' ? 'revisada' : 'nueva'}</button><button onClick={() => void deleteRecord('opinions', opinion.id, 'opinión')} className="rounded-full p-2 text-[#152a49]/45 hover:bg-[#f3dddd] hover:text-[#8a2648]"><Trash2 size={15} /></button></div></article>)}</div>}</div>; }

export default App;
