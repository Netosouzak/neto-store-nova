import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Package, ShoppingCart, Wallet, BarChart3, LogOut, ArrowLeft, Bell, TicketPercent,
  Plus, Search, Menu, X, AlertTriangle, TrendingUp, Boxes, CircleDollarSign,
  Trash2, RefreshCw, ArrowDownToLine, UserPlus, Camera, ShieldCheck, BookOpen, FileDown, Contact, Store, ClipboardList, HandCoins
} from "lucide-react";
import { supabase, isConfigured } from "./supabase";

const money = n => new Intl.NumberFormat("pt-BR", { style:"currency", currency:"BRL" }).format(Number(n || 0));
const dateLabel = d => new Date(d).toLocaleDateString("pt-BR");
const emptyProduct = { name:"", sku:"", category:"", cost:"", price:"", promo_price:"", stock:"", min_stock:"1" };
const CARD_FEES = {
  Point: { Debito:[1.99], Credito:[4.98,9.90,11.28,12.64,13.97] },
  Tap: { Debito:[0.89], Credito:[3.09,5.79,6.09,7.99,8.09] }
};
const motivationalPhrases = [
  "Grandes negócios começam com pequenos passos.",
  "Sua dedicação de hoje constrói o sucesso de amanhã.",
  "Cada venda é uma conquista. Cada cliente, uma oportunidade.",
  "Não espere o momento perfeito. Faça acontecer!",
  "Consistência transforma esforço em resultado.",
  "Uma loja forte se constrói todos os dias.",
  "Seu sonho merece sua melhor versão todos os dias.",
  "Quem cuida dos detalhes cresce com solidez.",
  "Toda grande jornada começa com coragem para continuar.",
  "O sucesso é resultado de atitude, foco e persistência.",
  "Hoje é mais uma chance de chegar mais longe.",
  "Acredite no seu negócio e trabalhe para fazê-lo crescer."
];
async function compressProductImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return await new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(new File([blob], "produto.webp", { type:"image/webp" }));
    else reject(new Error("Não foi possível preparar a imagem."));
  }, "image/webp", 0.78));
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState("dashboard");
  const [motivationalPhrase] = useState(() => motivationalPhrases[Math.floor(Math.random() * motivationalPhrases.length)]);
  const [tabHistory, setTabHistory] = useState([]);
  function navigate(nextTab) {
    if (nextTab === tab) return;
    setTabHistory(history => [...history, tab].slice(-30));
    setTab(nextTab);
  }
  function goBack() {
    setTabHistory(history => {
      if (!history.length) { setTab("dashboard"); return []; }
      const previous = history[history.length - 1];
      setTab(previous);
      return history.slice(0, -1);
    });
  }
  const [mobileMenu, setMobileMenu] = useState(false);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [financialMovements, setFinancialMovements] = useState([]);
  const [financialCategories, setFinancialCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryType, setNewCategoryType] = useState("saida");
  const [movementForm, setMovementForm] = useState({ movement_type:"saida", amount:"", category:"Compra de mercadoria", description:"", recipient:"", payment_method:"Pix", movement_date:new Date().toLocaleDateString("en-CA") });
  const [mpStart, setMpStart] = useState(new Date(new Date().getFullYear(),new Date().getMonth(),1).toLocaleDateString("en-CA"));
  const [mpEnd, setMpEnd] = useState(new Date().toLocaleDateString("en-CA"));
  const [mpBusy, setMpBusy] = useState(false);
  const [mpMovements, setMpMovements] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomer, setShowCustomer] = useState(false);
  const [quickCustomerMode, setQuickCustomerMode] = useState(false);
  const [customerForm, setCustomerForm] = useState({ name: "", phone: "" });
  const [editCustomerId, setEditCustomerId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [showProduct, setShowProduct] = useState(false);
  const [showStockEntry, setShowStockEntry] = useState(false);
  const [stockForm, setStockForm] = useState({ product_id: "", quantity: "1", unit_cost: "" });
  const [productForm, setProductForm] = useState(emptyProduct);
  const [productImage, setProductImage] = useState(null);
  const [additionalImageFiles, setAdditionalImageFiles] = useState([]);
  const [existingAdditionalImages, setExistingAdditionalImages] = useState([]);
  const [editProductId, setEditProductId] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saleProduct, setSaleProduct] = useState("");
  const [saleCart, setSaleCart] = useState([]);
  const [saleManualDiscount, setSaleManualDiscount] = useState("0");
  const [saleDiscountMode, setSaleDiscountMode] = useState("fixed");
  const [saleCouponCode, setSaleCouponCode] = useState("");
  const [coupons, setCoupons] = useState([]);
  const [promoSettings, setPromoSettings] = useState({ active:true, discount_percent:"10", coupon_code:"BEMVINDO", title:"DESCONTO EXCLUSIVO!" });
  const [promoLeads, setPromoLeads] = useState([]);
  const [promoLeadSearch, setPromoLeadSearch] = useState("");
  const [couponForm, setCouponForm] = useState({ code:"", discount_type:"percent", value:"10", min_purchase:"0", starts_at:"", ends_at:"", max_uses:"", active:true });
  const [editingCouponId, setEditingCouponId] = useState(null);
  const [saleCustomer, setSaleCustomer] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [salePayment, setSalePayment] = useState("Pix");
  const [saleMachine, setSaleMachine] = useState("Point");
  const [saleCardType, setSaleCardType] = useState("Credito");
  const [saleInstallments, setSaleInstallments] = useState("1");
  const [creditDueDate, setCreditDueDate] = useState("");
  const [creditPayments, setCreditPayments] = useState([]);
  const [creditPaymentSale, setCreditPaymentSale] = useState(null);
  const [creditPaymentForm, setCreditPaymentForm] = useState({ amount:"", payment_method:"Pix", received_at:new Date().toLocaleDateString("en-CA"), notes:"" });
  const [editingSale, setEditingSale] = useState(null);
  const [selectedSale, setSelectedSale] = useState(null);
  const [resendingOrderEmail, setResendingOrderEmail] = useState(false);
  const [saleEditForm, setSaleEditForm] = useState({ total:"", payment_method:"Cartão", card_machine:"Point", card_type:"Crédito", installments:"3", fee_rate:"11.28", fee_amount:"16.93", net_amount:"133.07" });
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [member, setMember] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [showCollaborator, setShowCollaborator] = useState(false);
  const [collaboratorForm, setCollaboratorForm] = useState({ name: "", email: "", password: "", role: "collaborator" });
  const [teamRoleSaving, setTeamRoleSaving] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [profileName, setProfileName] = useState("");
  const [onlineOrders, setOnlineOrders] = useState([]);
  const [seenOnlineOrderIds, setSeenOnlineOrderIds] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setMember(null); setTeamMembers([]); return; }
    loadMember();
  }, [session]);

  useEffect(() => {
    if (!member?.owner_id || !session) return;
    let active = true;
    const storageKey = "neto-store-seen-online-orders-" + member.owner_id;
    const knownOrderIds = new Set();
    const loadOnlineOrders = async (initial = false) => {
      const { data, error } = await supabase.from("web_orders")
        .select("id,total,customer_name,customer_phone,customer_email,created_at,paid_at,sale_id,status,confirmation_email_status,confirmation_email_sent_at,mp_order_id,web_order_items(product_name,quantity,unit_price)")
        .eq("owner_id", member.owner_id).eq("status", "paid")
        .order("paid_at", { ascending:false }).limit(20);
      if (!active || error || !data) return;
      const stored = localStorage.getItem(storageKey);
      const previousSeen = stored ? JSON.parse(stored) : data.map(order => order.id);
      const fresh = data.filter(order => !knownOrderIds.has(order.id) && !previousSeen.includes(order.id));
      if (fresh.length) {
        setNotice("Nova venda online recebida! " + money(fresh[0].total) + " · " + fresh[0].customer_name);
        try {
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Neto Store · Nova venda!", { body: fresh[0].customer_name + " · " + money(fresh[0].total) });
          }
        } catch {}
      }
      const ids = data.map(order => order.id);
      ids.forEach(id => knownOrderIds.add(id));
      if (!stored) localStorage.setItem(storageKey, JSON.stringify(previousSeen));
      setSeenOnlineOrderIds(previousSeen);
      setOnlineOrders(data);
    };
    loadOnlineOrders(true);
    const timer = window.setInterval(() => loadOnlineOrders(false), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [member?.owner_id, session?.user?.id]);



  async function loadMember() {
    const { data, error } = await supabase.from("store_members").select("*").eq("user_id", session.user.id).single();
    if (error || !data) {
      setNotice("Não foi possível carregar seu perfil. Execute a atualização do banco de dados no Supabase.");
      return;
    }
    setMember(data);
    setProfileName(data.display_name || "");
    await refreshData(data.owner_id);
    if (data.role === "owner" || data.role === "admin") await loadTeam(data.owner_id);
  }

  async function loadTeam(ownerId = member?.owner_id) {
    if (!ownerId) return;
    const { data, error } = await supabase.from("store_members").select("user_id,owner_id,role,display_name,avatar_url,created_at").eq("owner_id", ownerId).order("created_at");
    if (!error) setTeamMembers(data || []);
  }

  async function refreshData(ownerId = member?.owner_id || session?.user?.id) {
    if (!supabase || !session || !ownerId) return;
    setLoading(true);
    const [p, s, c, m, fc, cp, cu, ps, pl] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending:false }),
      supabase.from("sales").select("*, customer:customers(name,phone,email), sale_items(*, products(name))").order("created_at", { ascending:false }).limit(100),
      supabase.from("customers").select("*").order("name", { ascending:true }),
      supabase.from("financial_movements").select("*").eq("owner_id", ownerId).order("movement_date", { ascending:false }).order("created_at", { ascending:false }).limit(200),
      supabase.from("financial_categories").select("*").eq("owner_id", ownerId).order("name", { ascending:true }),
      supabase.from("credit_payments").select("*").eq("owner_id", ownerId).order("received_at", { ascending:false }),
      supabase.from("promo_popup_settings").select("*").eq("id",1).maybeSingle(),
      supabase.from("promo_popup_leads").select("*").order("created_at", { ascending:false })
    ]);
    if (!p.error) setProducts(p.data || []);
    if (!s.error) setSales((s.data || []).map(row => ({ ...row, customer_name: row.customer?.name || null, customer_phone: row.customer?.phone || null, customer_email: row.customer?.email || null })));
    if (!c.error) setCustomers(c.data || []);
    if (!m.error) setFinancialMovements(m.data || []);
    if (!fc.error) setFinancialCategories(fc.data || []);
    if (!cp.error) setCreditPayments(cp.data || []);
    if (!cu.error) setCoupons(cu.data || []);
    if (!ps.error && ps.data) setPromoSettings({ active:ps.data.active, discount_percent:String(ps.data.discount_percent), coupon_code:ps.data.coupon_code, title:ps.data.title });
    if (!pl.error) setPromoLeads(pl.data || []);
    setLoading(false);
  }

  async function signIn(e) {
    e.preventDefault(); setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError("Não foi possível entrar. Confira seu e-mail e senha.");
  }

  async function signOut() { if (supabase) await supabase.auth.signOut({ scope: "global" }); setSession(null); setProducts([]); setSales([]); setMember(null); setTeamMembers([]); setOnlineOrders([]); setTab("dashboard"); setTabHistory([]); }
  async function exitToStore() { await signOut(); window.location.href = "https://netostore.com.br/"; }

  async function createCollaborator(e) {
    e.preventDefault(); setSaving(true);
    try {
      const response = await fetch("/api/collaborators", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify(collaboratorForm)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível criar o acesso.");
      setCollaboratorForm({ name: "", email: "", password: "", role: "collaborator" });
      setShowCollaborator(false);
      setNotice("Acesso criado. Compartilhe o e-mail e a senha temporária com sua esposa.");
      await loadTeam();
    } catch (error) { setNotice(error.message); }
    finally { setSaving(false); }
  }

  async function changeMemberRole(person, role) {
    if (!person || person.role === "owner" || person.user_id === session.user.id) return;
    setTeamRoleSaving(person.user_id);
    try {
      const response = await fetch("/api/manage-collaborators", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ user_id: person.user_id, role })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível alterar o acesso.");
      setNotice("Nível de acesso atualizado.");
      await loadTeam();
    } catch (error) { setNotice(error.message); }
    finally { setTeamRoleSaving(""); }
  }

  async function saveProfile(e) {
    e.preventDefault(); if (!member) return; setSaving(true);
    let avatarUrl = member.avatar_url || null;
    if (profileImage) {
      const ext = profileImage.name.split(".").pop() || "jpg";
      const path = `${session.user.id}/profile-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("user-avatars").upload(path, profileImage, { upsert: true });
      if (uploadError) { setSaving(false); return setNotice("Erro ao enviar foto: " + uploadError.message); }
      avatarUrl = supabase.storage.from("user-avatars").getPublicUrl(path).data.publicUrl;
    }
    const { data, error } = await supabase.from("store_members").update({ display_name: profileName.trim(), avatar_url: avatarUrl }).eq("user_id", session.user.id).select("*").single();
    setSaving(false);
    if (error) return setNotice("Não foi possível atualizar o perfil: " + error.message);
    setMember(data); setProfileImage(null); setAvatarPreview(""); setNotice("Perfil atualizado.");
  }

async function saveProduct(e) {
  e.preventDefault();
  if (!productForm.name.trim() || Number(productForm.price) <= 0) return setNotice("Informe nome e preço de venda válido.");
  if (productForm.promo_price !== "" && (Number(productForm.promo_price) <= 0 || Number(productForm.promo_price) >= Number(productForm.price))) return setNotice("O preço promocional deve ser maior que zero e menor que o preço normal.");
  if (existingAdditionalImages.length + additionalImageFiles.length > 3) return setNotice("Use no máximo 3 fotos complementares.");
  setSaving(true);
  try {
    const uploadImage = async file => {
      const compressed = await compressProductImage(file);
      const filePath = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
      const { error } = await supabase.storage.from("product-images").upload(filePath, compressed, { contentType:"image/webp", cacheControl:"31536000" });
      if (error) throw error;
      return supabase.storage.from("product-images").getPublicUrl(filePath).data.publicUrl;
    };
    let imageUrl = productForm.image_url || null;
    if (productImage) imageUrl = await uploadImage(productImage);
    const uploadedAdditional = [];
    for (const file of additionalImageFiles) uploadedAdditional.push(await uploadImage(file));
    const payload = {
      name: productForm.name.trim(), sku: productForm.sku.trim() || null, category: productForm.category || null,
      cost: Number(productForm.cost || 0), price: Number(productForm.price), promo_price: productForm.promo_price === "" ? null : Number(productForm.promo_price),
      stock: Number(productForm.stock || 0), min_stock: Number(productForm.min_stock || 0),
      image_url: imageUrl, additional_images: [...existingAdditionalImages, ...uploadedAdditional],
      user_id: member?.owner_id || session.user.id
    };
    const result = editProductId
      ? await supabase.from("products").update(payload).eq("id", editProductId)
      : await supabase.from("products").insert(payload);
    if (result.error) throw result.error;
    setProductForm(emptyProduct); setProductImage(null); setAdditionalImageFiles([]);
    setExistingAdditionalImages([]); setImagePreview(""); setEditProductId(null); setShowProduct(false);
    setNotice(editProductId ? "Produto atualizado!" : "Produto cadastrado.");
    await refreshData();
  } catch (error) {
    setNotice("Erro ao salvar produto: " + (error.message || "Tente novamente."));
  } finally { setSaving(false); }
}

async function registerStockEntry(e) {
    e.preventDefault();
    const product = products.find(p => p.id === stockForm.product_id);
    const quantity = Number(stockForm.quantity);
    if (!product) return setNotice("Selecione um produto para dar entrada.");
    if (!Number.isInteger(quantity) || quantity < 1) return setNotice("Informe uma quantidade inteira maior que zero.");
    setSaving(true);
    const payload = { stock: Number(product.stock || 0) + quantity };
    if (stockForm.unit_cost !== "") payload.cost = Number(stockForm.unit_cost);
    const { error } = await supabase.from("products").update(payload).eq("id", product.id);
    setSaving(false);
    if (error) return setNotice("Não foi possível registrar a entrada: " + error.message);
    setShowStockEntry(false);
    setStockForm({ product_id: "", quantity: "1", unit_cost: "" });
    setNotice("Entrada registrada: +" + quantity + " unidade(s) de " + product.name + ".");
    refreshData();
  }
  async function saveCustomer(e) {
    e.preventDefault();
    const name = customerForm.name.trim();
    const phone = customerForm.phone.trim();
    if (!name || !phone) return setNotice("Informe o nome e o telefone do cliente.");
    setSaving(true);
    const payload = { name, phone, owner_id: member?.owner_id || session.user.id };
    const result = editCustomerId
      ? await supabase.from("customers").update({ name, phone }).eq("id", editCustomerId)
      : await supabase.from("customers").insert(payload).select().single();
    setSaving(false);
    if (result.error) return setNotice("Não foi possível salvar o cliente: " + result.error.message);
    if (quickCustomerMode && !editCustomerId && result.data?.id) setSaleCustomer(result.data.id);
    setCustomerForm({ name: "", phone: "" });
    setEditCustomerId(null);
    setShowCustomer(false);
    setQuickCustomerMode(false);
    setNotice(quickCustomerMode ? "Cliente cadastrado e selecionado para esta venda." : editCustomerId ? "Cliente atualizado." : "Cliente cadastrado.");
    await refreshData();
  }

  async function deleteCustomer(customer) {
    if (!window.confirm("Excluir o cadastro de " + customer.name + "?")) return;
    const { error } = await supabase.from("customers").delete().eq("id", customer.id);
    if (error) return setNotice("Não foi possível excluir o cliente: " + error.message);
    setNotice("Cliente excluído.");
    await refreshData();
  }

  async function saveCreditPayment(e) {
    e.preventDefault();
    if (!creditPaymentSale) return;
    const amount=Number(creditPaymentForm.amount), balance=creditBalance(creditPaymentSale);
    if (!Number.isFinite(amount)||amount<=0||amount>balance+0.001) return setNotice("Informe um valor válido, igual ou menor que o saldo em aberto.");
    setSaving(true);
    const {error}=await supabase.from("credit_payments").insert({owner_id:member.owner_id,sale_id:creditPaymentSale.id,amount,payment_method:creditPaymentForm.payment_method,received_at:creditPaymentForm.received_at,notes:creditPaymentForm.notes||null});
    setSaving(false);
    if(error) return setNotice("Não foi possível registrar o recebimento: "+error.message);
    setCreditPaymentSale(null); setNotice("Recebimento registrado. O saldo do cliente foi atualizado."); await refreshData();
  }

  async function deleteProduct(id) {
    if (!confirm("Excluir este produto?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    setNotice(error ? "Não foi possível excluir. Verifique se há vendas vinculadas." : "Produto excluído.");
    refreshData();
  }

  async function deleteSale(sale) {
    if (saving) return;
    if (creditPayments.some(p=>p.sale_id===sale.id)) return setNotice("Esta venda possui recebimentos registrados no crediário. Não é possível excluí-la para preservar o histórico financeiro.");
    if (!window.confirm("Excluir esta venda de " + money(sale.total) + "? Os itens serão devolvidos ao estoque e o valor será removido dos relatórios.")) return;
    setSaving(true);
    const { error } = await supabase.rpc("delete_sale_and_restore_stock", { p_sale_id: sale.id });
    setSaving(false);
    if (error) return setNotice("Não foi possível excluir a venda: " + error.message);
    setNotice("Venda excluída. Estoque e financeiro atualizados.");
    await refreshData();
  }

  function openSaleDetails(sale) { setSelectedSale(sale); }

  async function resendOrderConfirmation(order) {
    if (!order?.id || resendingOrderEmail) return;
    setResendingOrderEmail(true);
    try {
      const response = await fetch("/api/resend-order-email", {
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({order_id:order.id})
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível reenviar o e-mail.");
      setNotice("E-mail de confirmação enviado para " + (order.customer_email || "o cliente") + ".");
      const {data,error}=await supabase.from("web_orders").select("id,total,customer_name,customer_phone,customer_email,created_at,paid_at,sale_id,status,confirmation_email_status,confirmation_email_sent_at,mp_order_id,web_order_items(product_name,quantity,unit_price)").eq("owner_id",member.owner_id).eq("status","paid").order("paid_at",{ascending:false}).limit(20);
      if (!error && data) setOnlineOrders(data);
    } catch(error) { setNotice(error.message || "Não foi possível reenviar o e-mail."); }
    finally { setResendingOrderEmail(false); }
  }

  function openEditSale(sale) {
    if (sale.payment_method === "Crediário" || creditPayments.some(p=>p.sale_id===sale.id)) return setNotice("Vendas do crediário não podem ter a forma de pagamento editada. Use Contas a receber para registrar os recebimentos.");
    const total = Number(sale.total || 0);
    const fee = Number(sale.fee_amount || 0);
    setEditingSale(sale);
    setSaleEditForm({ total:String(total.toFixed(2)), payment_method:sale.payment_method || "Pix", card_machine:sale.card_machine || "Point", card_type:sale.card_type || "Crédito", installments:String(sale.installments || 1), fee_rate:String(sale.fee_rate ?? 0), fee_amount:String(fee.toFixed(2)), net_amount:String(Number(sale.net_amount ?? (total-fee)).toFixed(2)) });
  }

  async function saveSaleEdit(e) {
    e.preventDefault();
    const total=Number(saleEditForm.total), fee=Number(saleEditForm.fee_amount), net=Number(saleEditForm.net_amount);
    if (!editingSale || total<=0 || fee<0 || net<0) return setNotice("Confira os valores informados.");
    setSaving(true);
    const isOnlineSale=onlineOrders.some(order=>order.sale_id===editingSale.id);
    const payload={ total, payment_method:isOnlineSale?editingSale.payment_method:saleEditForm.payment_method, card_machine:saleEditForm.payment_method==="Cartão"?saleEditForm.card_machine:null, card_type:saleEditForm.payment_method==="Cartão"?saleEditForm.card_type:null, installments:saleEditForm.payment_method==="Cartão"?Number(saleEditForm.installments):1, fee_rate:Number(saleEditForm.fee_rate||0), fee_amount:fee, net_amount:net };
    const {error}=await supabase.from("sales").update(payload).eq("id",editingSale.id);
    setSaving(false);
    if(error) return setNotice("Não foi possível atualizar a venda: "+error.message);
    setEditingSale(null); setNotice("Venda atualizada. O estoque não foi alterado."); await refreshData();
  }

  async function runMercadoPagoImport(action) {
    setMpBusy(true);
    try {
      const response = await fetch("/api/mercadopago-import", {
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({action,start:mpStart,end:mpEnd})
      });
      const result = await response.json();
      if(!response.ok) throw new Error(result.error||"Não foi possível consultar o Mercado Pago.");
      if(action==="start") setNotice(result.message||"Relatórios solicitados ao Mercado Pago.");
      else {
        setMpMovements(result.movements||[]);
        setNotice(result.pending ? `Importação em andamento. ${result.imported||0} movimentação(ões) importada(s); consulte novamente em alguns instantes.` : `Consulta concluída. ${result.imported||0} movimentação(ões) nova(s) importada(s).`);
      }
    } catch(error) { setNotice(error.message); }
    finally { setMpBusy(false); }
  }

  async function saveMercadoPagoMovement(item) {
    const {error}=await supabase.from("mercadopago_movements").update({category:item.category,description:item.description}).eq("id",item.id);
    if(error) return setNotice("Não foi possível salvar a classificação: "+error.message);
    setNotice("Classificação da movimentação atualizada.");
  }

  async function saveMovement(e) {
    e.preventDefault();
    if (!member?.owner_id || !Number(movementForm.amount) || Number(movementForm.amount) <= 0) return setNotice("Informe um valor válido.");
    setSaving(true);
    const { error } = await supabase.from("financial_movements").insert({
      owner_id: member.owner_id,
      movement_type: movementForm.movement_type,
      amount: Number(movementForm.amount),
      category: movementForm.category,
      description: movementForm.description.trim(),
      recipient: movementForm.recipient.trim() || null,
      payment_method: movementForm.payment_method,
      movement_date: movementForm.movement_date
    });
    setSaving(false);
    if (error) return setNotice("Não foi possível salvar a movimentação: " + error.message);
    setMovementForm({ movement_type:"saida", amount:"", category:"Compra de mercadoria", description:"", recipient:"", payment_method:"Pix", movement_date:new Date().toLocaleDateString("en-CA") });
    setNotice("Movimentação financeira registrada.");
    await refreshData();
  }

  async function deleteMovement(movement) {
    if (!window.confirm("Excluir esta movimentação de " + money(movement.amount) + "?")) return;
    const { error } = await supabase.from("financial_movements").delete().eq("id", movement.id);
    if (error) return setNotice("Não foi possível excluir: " + error.message);
    setNotice("Movimentação excluída.");
    await refreshData();
  }

  async function saveFinancialCategory(e) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name || !member?.owner_id) return;
    if (financialCategories.some(c => c.category_type === newCategoryType && c.name.toLowerCase() === name.toLowerCase())) {
      return setNotice("Essa categoria já está cadastrada.");
    }
    setSaving(true);
    const { error } = await supabase.from("financial_categories").insert({
      owner_id: member.owner_id, category_type: newCategoryType, name
    });
    setSaving(false);
    if (error) return setNotice("Não foi possível cadastrar a categoria: " + error.message);
    setNewCategory("");
    setNotice("Categoria cadastrada.");
    await refreshData();
  }

  async function deleteFinancialCategory(category) {
    if (!window.confirm("Excluir a categoria " + category.name + "? Os lançamentos antigos não serão apagados.")) return;
    const { error } = await supabase.from("financial_categories").delete().eq("id", category.id);
    if (error) return setNotice("Não foi possível excluir a categoria: " + error.message);
    setNotice("Categoria excluída. O histórico anterior foi preservado.");
    await refreshData();
  }

  const saleGross = Number(products.find(p=>p.id===saleProduct)?.price || 0) * Number(saleQty || 0);
  const saleFeeRate = salePayment === "Cartão" ? (CARD_FEES[saleMachine]?.[saleCardType]?.[Number(saleInstallments)-1] ?? null) : 0;
  const saleFeeAmount = saleFeeRate == null ? 0 : Math.round(saleGross * saleFeeRate) / 100;
  const saleNetAmount = saleGross - saleFeeAmount;

  async function registerSale(e) {
    e.preventDefault(); if(!saleCart.length)return setNotice("Adicione pelo menos um produto à venda.");
    for(const item of saleCart){const p=products.find(x=>x.id===item.product_id);if(!p||!Number.isInteger(Number(item.quantity))||Number(item.quantity)<1)return setNotice("Confira produtos e quantidades.");if(saleCart.filter(x=>x.product_id===item.product_id).reduce((n,x)=>n+Number(x.quantity),0)>Number(p.stock))return setNotice("Estoque insuficiente para "+p.name+".");}
    if(salePayment==="Cartão"&&saleFeeRate==null)return setNotice("Não há taxa cadastrada para essa combinação de maquininha e parcelas.");if(salePayment==="Crediário"&&!saleCustomer)return setNotice("Selecione um cliente para registrar no crediário.");
    setSaving(true);const {data,error}=await supabase.rpc("register_sale_multi",{p_items:saleCart.map(x=>({product_id:x.product_id,quantity:Number(x.quantity)})),p_payment_method:salePayment,p_customer_id:saleCustomer||null,p_manual_discount:Number(saleManualDiscount||0),p_manual_discount_mode:saleDiscountMode,p_coupon_code:saleCouponCode.trim().toUpperCase()||null});
    if(error){setSaving(false);return setNotice("Não foi possível registrar. Execute primeiro o SQL de atualização do módulo de cupons no Supabase. "+error.message);}
    const saleId=typeof data==="string"?data:data?.id||data?.sale_id||null;
    if(salePayment==="Crediário"&&creditDueDate&&saleId){const {error:dueError}=await supabase.from("sales").update({credit_due_date:creditDueDate}).eq("id",saleId);if(dueError){setSaving(false);setNotice("Venda registrada, mas vencimento não salvo: "+dueError.message);await refreshData();return;}}
    if(salePayment==="Cartão"&&saleId){const {error:feeError}=await supabase.from("sales").update({card_machine:saleMachine,card_type:saleCardType==="Credito"?"Crédito":"Débito",installments:Number(saleInstallments),fee_rate:saleFeeRate,fee_amount:saleFeeAmount,net_amount:Number(data?.total||saleGross)-Number(saleFeeAmount||0)}).eq("id",saleId);if(feeError){setSaving(false);setNotice("Venda registrada, mas houve erro ao salvar taxa: "+feeError.message);await refreshData();return;}}
    setSaving(false);setSaleProduct("");setSaleCart([]);setSaleQty("1");setSaleCustomer("");setSalePayment("Pix");setSaleInstallments("1");setCreditDueDate("");setSaleManualDiscount("0");setSaleCouponCode("");setNotice("Venda com vários produtos registrada e estoque atualizado.");await refreshData();
  }
  function addSaleItem(){const p=products.find(x=>x.id===saleProduct),q=Number(saleQty);if(!p||!Number.isInteger(q)||q<1)return setNotice("Selecione produto e quantidade válida.");const old=saleCart.find(x=>x.product_id===p.id),total=q+Number(old?.quantity||0);if(total>Number(p.stock))return setNotice("Estoque insuficiente para "+p.name+".");setSaleCart(c=>old?c.map(x=>x.product_id===p.id?{...x,quantity:total}:x):[...c,{product_id:p.id,quantity:q,unit_price:Number(p.promo_price||p.price),name:p.name}]);setSaleProduct("");setSaleQty("1");}
  const saleCartSubtotal=saleCart.reduce((n,x)=>n+Number(x.unit_price)*Number(x.quantity),0);
  const saleManualAmount=saleDiscountMode==="percent"?saleCartSubtotal*Math.min(100,Math.max(0,Number(saleManualDiscount)||0))/100:Math.min(saleCartSubtotal,Math.max(0,Number(saleManualDiscount)||0));
  const activeCoupon=coupons.find(c=>c.code.toUpperCase()===saleCouponCode.trim().toUpperCase()&&c.active);
  const couponAmount=activeCoupon?(activeCoupon.discount_type==="percent"?Math.min(saleCartSubtotal-saleManualAmount,Math.max(0,saleCartSubtotal-saleManualAmount)*Number(activeCoupon.value)/100):Math.min(saleCartSubtotal-saleManualAmount,Number(activeCoupon.value))):0;
  const saleGross=Math.max(0,saleCartSubtotal-saleManualAmount-couponAmount);
  const saleFeeAmount=saleFeeRate==null?0:Math.round(saleGross*saleFeeRate)/100;
  const saleNetAmount=saleGross-saleFeeAmount;
  async function saveCoupon(e){e.preventDefault();const code=couponForm.code.trim().toUpperCase(),value=Number(couponForm.value);if(!code||value<=0||(couponForm.discount_type==="percent"&&value>100))return setNotice("Informe código e desconto válido.");setSaving(true);const payload={...couponForm,code,value,min_purchase:Number(couponForm.min_purchase||0),max_uses:couponForm.max_uses===""?null:Number(couponForm.max_uses),starts_at:couponForm.starts_at||null,ends_at:couponForm.ends_at||null,owner_id:member?.owner_id||session.user.id};const result=editingCouponId?await supabase.from("discount_coupons").update(payload).eq("id",editingCouponId):await supabase.from("discount_coupons").insert(payload);setSaving(false);if(result.error)return setNotice("Erro ao salvar cupom: "+result.error.message);setCouponForm({code:"",discount_type:"percent",value:"10",min_purchase:"0",starts_at:"",ends_at:"",max_uses:"",active:true});setEditingCouponId(null);setNotice("Cupom salvo.");await refreshData();}
  async function toggleCoupon(c){const {error}=await supabase.from("discount_coupons").update({active:!c.active}).eq("id",c.id);if(error)return setNotice("Não foi possível alterar cupom: "+error.message);await refreshData();}
  const filteredProducts = products.filter(p => `${p.name} ${p.sku || ""}`.toLowerCase().includes(query.toLowerCase()));
  const monthSales = sales.filter(s => new Date(s.created_at).getMonth() === new Date().getMonth() && new Date(s.created_at).getFullYear() === new Date().getFullYear());
  const saleNet = s => {
    const gross = Number(s.total || 0);
    if (s.payment_method !== "Cartão") return gross;
    const savedNet = Number(s.net_amount);
    if (s.net_amount != null && savedNet > 0) return savedNet;
    return Math.max(0, gross - Number(s.fee_amount || 0));
  };
  const currentMonth = new Date().getMonth(), currentYear = new Date().getFullYear();
  const creditSales = sales.filter(s => s.payment_method === "Crediário");
  const creditPaidBySale = creditPayments.reduce((acc,p) => ({...acc,[p.sale_id]:(acc[p.sale_id]||0)+Number(p.amount||0)}), {});
  const creditBalance = s => Math.max(0, Number(s.total||0) - Number(creditPaidBySale[s.id]||0));
  const creditReceivedThisMonth = creditPayments.filter(p => { const d=new Date(p.received_at+"T12:00:00"); return d.getMonth()===currentMonth && d.getFullYear()===currentYear; }).reduce((a,p)=>a+Number(p.amount||0),0);
  const revenue = monthSales.filter(s=>s.payment_method!=="Crediário").reduce((a,s)=>a+saleNet(s),0) + creditReceivedThisMonth;
  const grossRevenue = monthSales.filter(s=>s.payment_method!=="Crediário").reduce((a,s) => a + Number(s.total || 0), 0) + creditReceivedThisMonth;
  const cardFeesTotal = monthSales.reduce((a,s) => a + (s.payment_method === "Cartão" ? Number(s.fee_amount || 0) : 0), 0);
  const lowStock = products.filter(p => Number(p.stock) <= Number(p.min_stock));
  const inventoryCost = products.reduce((a,p) => a + Number(p.cost) * Number(p.stock), 0);
  async function savePromoSettings(e) {
    e.preventDefault();
    const pct=Number(promoSettings.discount_percent);
    const code=String(promoSettings.coupon_code||"").trim().toUpperCase().replace(/\s/g,"");
    if(!Number.isFinite(pct)||pct<=0||pct>100||!code) return setNotice("Informe uma porcentagem entre 0,01 e 100 e um código de cupom.");
    setSaving(true);
    const {error}=await supabase.from("promo_popup_settings").upsert({id:1,active:promoSettings.active,discount_percent:pct,coupon_code:code,title:promoSettings.title||"DESCONTO EXCLUSIVO!",updated_at:new Date().toISOString()},{onConflict:"id"});
    if(error){setSaving(false);return setNotice("Erro ao salvar popup: "+error.message);}
    const couponResult=await supabase.from("discount_coupons").upsert({owner_id:member?.owner_id||session.user.id,code,discount_type:"percent",value:pct,min_purchase:0,max_uses:null,active:promoSettings.active,starts_at:null,ends_at:null},{onConflict:"owner_id,code"});
    setSaving(false);
    if(couponResult.error) return setNotice("Popup salvo, mas não foi possível sincronizar o cupom com o caixa. Verifique se a migração de cupons foi executada: "+couponResult.error.message);
    setPromoSettings({...promoSettings,discount_percent:String(pct),coupon_code:code});
    setNotice("Popup salvo e cupom sincronizado com os cupons do caixa.");
    await refreshData();
  }

  const nav = [
    ["dashboard","Visão geral",LayoutDashboard], ["products","Produtos",Package], ["marketing","Popup & Leads",TicketPercent],
    ["sales","Nova venda",ShoppingCart], ["coupons","Cupons de desconto",TicketPercent], ["receivables","Contas a receber",HandCoins], ["sales-history","Vendas realizadas",ClipboardList], ["online-orders","Pedidos online",Store], ["customers","Clientes",Contact], ["catalog","Catálogo",BookOpen], ["finance","Financeiro",Wallet], ["reports","Relatórios",BarChart3],
    ...(member?.role === "owner" || member?.role === "admin" ? [["team","Equipe",UserPlus]] : [])
  ];

  if (!authReady) return <div className="center-screen">Carregando Neto Store Gestão...</div>;

  if (!isConfigured) return <SetupScreen />;
  if (!session) return <div className="login-wrap"><div className="login-card">
    <img className="brand-logo login-logo" src="/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store" /><p className="eyebrow">PAINEL ADMINISTRATIVO</p>
    <h1>Neto Store <span>Gestão</span></h1><p className="muted">Entre para administrar seus produtos, estoque e vendas.</p>
    <form onSubmit={signIn} className="stack">
      <label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="seu@email.com" /></label>
      <label>Senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Sua senha" /></label>
      {authError && <p className="error">{authError}</p>}
      <button className="primary full">Entrar no sistema</button>
    </form>
    <p className="tiny muted">O primeiro usuário deve ser criado no painel de autenticação do Supabase.</p>
  </div></div>;

  return <div className="app-shell">
    {mobileMenu && <div className="scrim" onClick={()=>setMobileMenu(false)} />}
    <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
      <div className="brand"><img className="brand-logo sidebar-logo" src="/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store" /><div><b>Neto Store</b><small>GESTÃO</small></div><button className="icon-btn close-menu" onClick={()=>setMobileMenu(false)}><X /></button></div>
      <div className="nav-label">MENU PRINCIPAL</div>
      <nav>{nav.map(([id,label,Icon])=><button key={id} className={`nav-item ${tab===id?"active":""}`} onClick={()=>{navigate(id);setMobileMenu(false)}}><Icon size={18}/>{label}</button>)}</nav>
      <a className="nav-item" href="https://netostore.com.br/" target="_blank" rel="noreferrer" onClick={()=>setMobileMenu(false)}><Store size={18}/>Loja online</a>
      <div className="sidebar-bottom">
        <form className="profile-box" onSubmit={saveProfile}>
          <label className="profile-photo-control" title="Alterar foto de perfil">
            {avatarPreview || member?.avatar_url ? <img className="avatar profile-avatar" src={avatarPreview || member.avatar_url} alt="Foto do perfil" /> : <div className="avatar profile-avatar">{(member?.display_name || session.user.email || "N").slice(0,1).toUpperCase()}</div>}
            <span><Camera size={13}/></span>
            <input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0] || null;setProfileImage(file);setAvatarPreview(file ? URL.createObjectURL(file) : "");}} />
          </label>
          <div className="user-text"><b>{member?.display_name || "Usuário"}</b><small>{session.user.email}</small></div>
          {profileImage && <button className="profile-save" disabled={saving} title="Salvar foto"><ShieldCheck size={16}/></button>}
        </form>
        <button className="nav-item logout" onClick={signOut}><LogOut size={18}/>Sair</button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><button type="button" className="icon-btn exit-store" onClick={signOut} title="Sair da Gestão" aria-label="Sair da Gestão"><LogOut size={18}/><span>SAIR</span></button><button className="icon-btn mobile-only" onClick={()=>setMobileMenu(true)}><Menu/></button>{tab!=="dashboard" && <button type="button" className="icon-btn back-button" onClick={goBack} title="Voltar" aria-label="Voltar"><ArrowLeft size={19}/></button>}<div className="topbar-brand"><img src="/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store"/><div><p className="eyebrow">GESTÃO · NETO STORE</p><h2>{nav.find(n=>n[0]===tab)?.[1]}</h2></div></div><div className="top-actions"><span className="sync"><span/> Dados online</span><div className="notification-wrap"><button className={`icon-btn notification-trigger ${onlineOrders.some(order=>!seenOnlineOrderIds.includes(order.id))?"has-unread":""}`} onClick={()=>setShowNotifications(v=>!v)} title="Notificações" aria-label="Notificações"><Bell size={19}/>{onlineOrders.some(order=>!seenOnlineOrderIds.includes(order.id))&&<i>{onlineOrders.filter(order=>!seenOnlineOrderIds.includes(order.id)).length}</i>}</button>{showNotifications&&<div className="notification-popover"><div className="notification-head"><b>Vendas online</b><button onClick={()=>setShowNotifications(false)} aria-label="Fechar"><X size={15}/></button></div>{onlineOrders.length===0?<p className="notification-empty">Nenhuma venda online aprovada ainda.</p>:onlineOrders.map(order=><button className="notification-order" key={order.id} onClick={()=>{setSeenOnlineOrderIds(ids=>{const next=[...new Set([...ids,order.id])];localStorage.setItem("neto-store-seen-online-orders-"+member.owner_id,JSON.stringify(next));return next;});setShowNotifications(false);navigate("sales-history");}}><span className="notification-dot"/><span><b>Venda online · {money(order.total)}</b><small>{order.customer_name} · {dateLabel(order.created_at)}</small><small>{(order.web_order_items||[]).map(item=>item.quantity+"x "+item.product_name).join(", ")}</small></span></button>)}</div>}</div><button className="icon-btn" onClick={refreshData} title="Atualizar"><RefreshCw size={18}/></button></div></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}><X size={16}/></button></div>}
      {loading && <div className="loading-line">Atualizando dados...</div>}

      {tab==="dashboard" && <section className="content">
        <div className="welcome"><div><p className="eyebrow">RESUMO DA OPERAÇÃO</p><h1>{motivationalPhrase}</h1><p className="muted">Aqui está o resumo da Neto Store.</p></div><div className="date-pill">{dateLabel(new Date())}</div></div>
        <div className="stat-grid">
          <Stat icon={CircleDollarSign} label="Vendas líquidas no mês" value={money(revenue)} hint={`${monthSales.length} venda(s) · líquido após taxas`} onClick={()=>navigate("sales-history")} />
          <Stat icon={Package} label="Produtos cadastrados" value={products.length} hint="Itens no catálogo" onClick={()=>navigate("products")} />
          <Stat icon={AlertTriangle} label="Estoque baixo" value={lowStock.length} hint="Produtos no limite mínimo" warn={lowStock.length>0} onClick={()=>navigate("products")} />
          <Stat icon={Boxes} label="Valor em estoque (custo)" value={money(inventoryCost)} hint="Estimativa pelo custo cadastrado" onClick={()=>navigate("products")} />
        </div>
        <div className="two-col dashboard-sales-actions">
          <button type="button" className="panel dashboard-action-card" onClick={()=>navigate("sales")}><ShoppingCart size={22}/><div><h3>Gerar nova venda</h3><p className="muted">Registrar uma venda e baixar o estoque</p></div><span>›</span></button>
          <button type="button" className="panel dashboard-action-card" onClick={()=>navigate("sales-history")}><ClipboardList size={22}/><div><h3>Vendas realizadas</h3><p className="muted">Consultar vendas e movimentações</p></div><span>›</span></button>
        </div>
        <div className="two-col">
          <div className="panel"><div className="panel-head"><div><h3>Estoque que precisa de atenção</h3><p className="muted">Produtos no mínimo ou abaixo dele</p></div><button className="text-btn" onClick={()=>navigate("products")}>Ver produtos</button></div>
            {lowStock.length===0 ? <Empty text="Nenhum produto com estoque baixo."/> : lowStock.slice(0,6).map(p=><div className="stock-row" key={p.id}><div className="product-dot">{p.name.slice(0,1).toUpperCase()}</div><div className="grow"><b>{p.name}</b><small>Limite: {p.min_stock} un.</small></div><span className="stock-count">{p.stock} un.</span></div>)}
          </div>
          <div className="panel"><div className="panel-head"><div><h3>Vendas recentes</h3><p className="muted">Últimas movimentações</p></div><button className="text-btn" onClick={()=>navigate("sales")}>Ver vendas</button></div>
            {sales.length===0 ? <Empty text="As vendas registradas aparecerão aqui."/> : sales.slice(0,5).map(s=><div className="sale-row" key={s.id}><div className="sale-icon"><ShoppingCart size={16}/></div><div className="grow"><b>Venda #{String(s.id).slice(0,8)}</b><small>{dateLabel(s.created_at)} · {onlineOrders.some(order=>order.sale_id===s.id)?"Venda loja online":s.payment_method}{s.customer_name ? " · " + s.customer_name : ""}</small></div><strong>{money(s.total)}</strong></div>)}
          </div>
        </div>
      </section>}

      {tab==="products" && <section className="content">
        <div className="section-head">
          <div>
            <h1>Produtos</h1>
            <p className="muted">Cadastre e acompanhe os itens da loja.</p>
          </div>
          <div className="section-actions">
            <button className="secondary" onClick={()=>{
              setStockForm({ product_id: products[0]?.id || "", quantity: "1", unit_cost: "" });
              setShowStockEntry(true);
            }}>
              <ArrowDownToLine size={17}/> Entrada de estoque
            </button>
          <button className="primary" onClick={()=>{
            setEditProductId(null);
            setProductForm(emptyProduct);
            setProductImage(null);
            setAdditionalImageFiles([]);
            setExistingAdditionalImages([]);
            setImagePreview("");
            setShowProduct(true);
          }}>
            <Plus size={17}/> Novo produto
          </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search">
            <Search size={17}/>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome ou código..." />
          </div>
          <span className="muted small-text">{filteredProducts.length} produto(s)</span>
        </div>

        <div className="panel table-panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Produto</th><th>Código</th><th>Custo</th><th>Venda</th>
                  <th>Estoque</th><th>Margem bruta/un.</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(p=><tr key={p.id} className="product-edit-row" role="button" tabIndex={0} title="Toque para editar produto" onClick={()=>{setEditProductId(p.id);setProductForm({name:p.name,sku:p.sku || "",category:p.category || "",cost:String(p.cost),price:String(p.price),promo_price:p.promo_price == null ? "" : String(p.promo_price),stock:String(p.stock),min_stock:String(p.min_stock),image_url:p.image_url || null});setExistingAdditionalImages(Array.isArray(p.additional_images) ? p.additional_images : []);setAdditionalImageFiles([]);setImagePreview(p.image_url || "");setProductImage(null);setShowProduct(true);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();setEditProductId(p.id);setProductForm({name:p.name,sku:p.sku || "",cost:String(p.cost),price:String(p.price),promo_price:p.promo_price == null ? "" : String(p.promo_price),stock:String(p.stock),min_stock:String(p.min_stock),image_url:p.image_url || null});setExistingAdditionalImages(Array.isArray(p.additional_images) ? p.additional_images : []);setAdditionalImageFiles([]);setImagePreview(p.image_url || "");setProductImage(null);setShowProduct(true);}}}>
                  <td>
                    <div style={{display:"flex",alignItems:"center",gap:"10px"}}>
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} style={{width:"48px",height:"48px",objectFit:"cover",borderRadius:"8px"}} />
                      ) : (
                        <div className="product-dot">{p.name.slice(0,1).toUpperCase()}</div>
                      )}
                      <b>{p.name}</b>
                    </div>
                  </td>
                  <td>{p.sku||"—"}</td>
                  <td>{money(p.cost)}</td>
                  <td>{money(p.price)}</td>
                  <td><span className={Number(p.stock)<=Number(p.min_stock)?"pill warn":"pill"}>{p.stock} un.</span></td>
                  <td className="profit">{money(Number(p.price)-Number(p.cost))}</td>
                  <td>
                    <div style={{display:"flex",gap:"6px"}}>
                      <button
                        className="icon-btn"
                        onClick={e=>{e.stopPropagation();
                          setEditProductId(p.id);
                          setProductForm({
                            name:p.name,
                            sku:p.sku || "",
                            category:p.category || "",
                            cost:String(p.cost),
                            price:String(p.price),
                            promo_price:p.promo_price == null ? "" : String(p.promo_price),
                            stock:String(p.stock),
                            min_stock:String(p.min_stock),
                            image_url:p.image_url || null
                          });
                          setExistingAdditionalImages(Array.isArray(p.additional_images) ? p.additional_images : []);
                          setAdditionalImageFiles([]);
                          setImagePreview(p.image_url || "");
                          setProductImage(null);
                          setShowProduct(true);
                        }}
                        title="Editar"
                      >
                        <Package size={16}/>
                      </button>
                      <button className="icon-btn danger" onClick={()=>deleteProduct(p.id)} title="Excluir">
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
          {filteredProducts.length===0 && <Empty text="Nenhum produto encontrado."/>}
        </div>

        {showStockEntry && <Modal title="Entrada de estoque" onClose={()=>setShowStockEntry(false)}>
          <form className="form-grid" onSubmit={registerStockEntry}>
            <label className="span-2">Produto
              <select value={stockForm.product_id} onChange={e=>setStockForm({...stockForm,product_id:e.target.value})} required>
                <option value="">Selecione um produto</option>
                {products.map(p=><option key={p.id} value={p.id}>{p.name} — estoque atual: {p.stock}</option>)}
              </select>
            </label>
            <label>Quantidade recebida
              <input type="number" min="1" step="1" value={stockForm.quantity} onChange={e=>setStockForm({...stockForm,quantity:e.target.value})} required />
            </label>
            <label>Novo custo unitário (R$)
              <input type="number" min="0" step="0.01" value={stockForm.unit_cost} onChange={e=>setStockForm({...stockForm,unit_cost:e.target.value})} placeholder="Opcional" />
            </label>
            <p className="span-2 muted tiny">A quantidade será somada ao estoque atual. Se informar um novo custo, ele substituirá o custo cadastrado.</p>
            <div className="span-2 modal-actions">
              <button type="button" className="secondary" onClick={()=>setShowStockEntry(false)}>Cancelar</button>
              <button className="primary" disabled={saving || products.length===0}>{saving ? "Registrando..." : "Confirmar entrada"}</button>
            </div>
          </form>
        </Modal>}
        {showProduct && <Modal
          title={editProductId ? "Editar produto" : "Cadastrar produto"}
          onClose={()=>{
            setShowProduct(false);
            setEditProductId(null);
            setProductForm(emptyProduct);
            setProductImage(null);
            setAdditionalImageFiles([]);
            setExistingAdditionalImages([]);
            setImagePreview("");
          }}
        >
          <form className="form-grid" onSubmit={saveProduct}>
            <label className="span-2">
              Nome do produto
              <input
                value={productForm.name}
                onChange={e=>setProductForm({...productForm,name:e.target.value})}
                required
                placeholder="Ex.: Adaptador Bluetooth"
              />
            </label>
            <label className="span-2">
              Foto principal do produto
              <input type="file" accept="image/*" onChange={e=>{
                const file=e.target.files?.[0]; if(!file)return;
                setProductImage(file); setImagePreview(URL.createObjectURL(file));
              }} />
              {imagePreview && <img src={imagePreview} alt="Prévia da foto principal" style={{width:"120px",height:"120px",objectFit:"cover",borderRadius:"10px",marginTop:"8px"}} />}
              <small className="muted">As imagens são reduzidas automaticamente antes do envio.</small>
            </label>
            <label className="span-2">
              Fotos complementares (até 3)
              <input type="file" accept="image/*" multiple onChange={e=>{
                const files=Array.from(e.target.files || []);
                const room=Math.max(0,3-existingAdditionalImages.length);
                setAdditionalImageFiles(files.slice(0,room));
                if(files.length>room)setNotice("Foram selecionadas apenas "+room+" foto(s) complementar(es), para manter o limite de 3.");
              }} />
              <small className="muted">{existingAdditionalImages.length + additionalImageFiles.length} de 3 fotos complementares</small>
              {(existingAdditionalImages.length>0 || additionalImageFiles.length>0) && <div style={{display:"flex",gap:"8px",flexWrap:"wrap",marginTop:"8px"}}>
                {existingAdditionalImages.map((url,i)=><img key={url} src={url} alt={"Foto complementar "+(i+1)} loading="lazy" style={{width:"64px",height:"64px",objectFit:"cover",borderRadius:"8px"}} />)}
                {additionalImageFiles.map((file,i)=><img key={file.name+i} src={URL.createObjectURL(file)} alt={"Nova foto "+(i+1)} style={{width:"64px",height:"64px",objectFit:"cover",borderRadius:"8px"}} />)}
              </div>}
            </label>
            <label className="span-2">
              Categoria do produto
              <select value={productForm.category || ""} onChange={e=>setProductForm({...productForm,category:e.target.value})}>
                <option value="">Sem categoria</option>
                <option value="Setup Gamer">Setup Gamer</option>
                <option value="Action Figures">Action Figures</option>
                <option value="Áudio">Áudio</option>
                <option value="Cabos & Carregadores">Cabos & Carregadores</option>
                <option value="Ferramentas & Utilidades">Ferramentas & Utilidades</option>
                <option value="Tech">Tech</option>
              </select>
              <small className="muted">A categoria Setup Gamer alimenta o filtro Gamer do cabeçalho da loja.</small>
            </label>
            <label>
              Código / SKU
              <input value={productForm.sku} onChange={e=>setProductForm({...productForm,sku:e.target.value})} placeholder="Opcional" />
            </label>
            <label>
              Preço de custo (R$)
              <input type="number" min="0" step="0.01" value={productForm.cost} onChange={e=>setProductForm({...productForm,cost:e.target.value})} />
            </label>
            <label>
              Preço de venda (R$)
              <input type="number" min="0.01" step="0.01" value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})} required />
            </label>
            <label>
              Preço promocional (R$)
              <input type="number" min="0" step="0.01" value={productForm.promo_price ?? ""} onChange={e=>setProductForm({...productForm,promo_price:e.target.value})} placeholder="Opcional" />
              <small className="muted">Deixe vazio para não aplicar promoção. Deve ser menor que o preço normal.</small>
            </label>
            <label>
              Estoque
              <input type="number" min="0" step="1" value={productForm.stock} onChange={e=>setProductForm({...productForm,stock:e.target.value})} />
            </label>
            <label>
              Estoque mínimo
              <input type="number" min="0" step="1" value={productForm.min_stock} onChange={e=>setProductForm({...productForm,min_stock:e.target.value})} />
            </label>
            <div className="span-2 modal-actions">
              <button type="button" className="secondary" onClick={()=>{
                setShowProduct(false);
                setEditProductId(null);
                setProductForm(emptyProduct);
                setProductImage(null);
                setAdditionalImageFiles([]);
                setExistingAdditionalImages([]);
                setImagePreview("");
              }}>Cancelar</button>
              <button className="primary" disabled={saving}>
                {saving ? "Salvando..." : editProductId ? "Salvar alterações" : "Cadastrar produto"}
              </button>
            </div>
          </form>
        </Modal>}
      </section>}

      {tab==="team" && (member?.role === "owner" || member?.role === "admin") && <section className="content">
        <div className="section-head"><div><h1>Equipe</h1><p className="muted">Gerencie quem tem acesso à Neto Store Gestão.</p></div>
          <button className="primary" onClick={()=>setShowCollaborator(true)}><UserPlus size={17}/> Adicionar colaborador</button>
        </div>
        <div className="panel">
          <h3>Usuários da loja</h3><p className="muted tiny">Todos os membros compartilham produtos, estoque, vendas, financeiro e relatórios.</p>
          {teamMembers.map(person=><div className="team-row" key={person.user_id}>
            {person.avatar_url ? <img className="avatar" src={person.avatar_url} alt="" /> : <div className="avatar">{(person.display_name || "U").slice(0,1).toUpperCase()}</div>}
            <div className="grow"><b>{person.display_name || "Usuário"}</b><small>{person.user_id === session.user.id ? session.user.email : "Conta vinculada"}</small></div>
            {person.role === "owner" ? <span className="pill">Administrador principal</span> :
              member.role === "owner" ? <select aria-label={"Nível de acesso de "+(person.display_name||"usuário")} value={person.role} disabled={teamRoleSaving===person.user_id} onChange={e=>changeMemberRole(person,e.target.value)}><option value="admin">Administrador</option><option value="collaborator">Usuário comum</option></select> :
              <span className="pill">{person.role === "admin" ? "Administrador" : "Usuário comum"}</span>}
          </div>)}
        </div>
        {showCollaborator && <Modal title="Adicionar colaborador" onClose={()=>setShowCollaborator(false)}>
          <form className="stack" onSubmit={createCollaborator}>
            <label>Nome<input value={collaboratorForm.name} onChange={e=>setCollaboratorForm({...collaboratorForm,name:e.target.value})} placeholder="Nome da sua esposa" required /></label>
            <label>E-mail<input type="email" value={collaboratorForm.email} onChange={e=>setCollaboratorForm({...collaboratorForm,email:e.target.value})} placeholder="email@exemplo.com" required /></label>
            <label>Senha temporária<input type="password" minLength="8" value={collaboratorForm.password} onChange={e=>setCollaboratorForm({...collaboratorForm,password:e.target.value})} placeholder="Mínimo de 8 caracteres" required /></label>
            {member.role === "owner" && <label>Nível de acesso<select value={collaboratorForm.role} onChange={e=>setCollaboratorForm({...collaboratorForm,role:e.target.value})}><option value="collaborator">Usuário comum</option><option value="admin">Administrador</option></select></label>}
            <p className="tiny muted">O usuário comum acessa a operação da loja. O administrador também pode gerenciar os acessos da equipe.</p>
            <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowCollaborator(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Criando acesso..." : "Criar acesso"}</button></div>
          </form>
        </Modal>}
      </section>}

      {tab==="customers" && <section className="content">
        <div className="section-head">
          <div><h1>Clientes</h1><p className="muted">Cadastre o nome e o telefone dos seus clientes.</p></div>
          <button className="primary" onClick={()=>{setCustomerForm({name:"",phone:""});setEditCustomerId(null);setShowCustomer(true);}}>
            <Plus size={17}/> Novo cliente
          </button>
        </div>
        <div className="toolbar">
          <div className="search"><Search size={17}/><input value={customerSearch} onChange={e=>setCustomerSearch(e.target.value)} placeholder="Buscar por nome ou telefone..."/></div>
          <span className="muted small-text">{customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(customerSearch.toLowerCase())).length} cliente(s)</span>
        </div>
        <div className="panel table-panel">
          <div className="table-scroll"><table>
            <thead><tr><th>Nome</th><th>Telefone</th><th></th></tr></thead>
            <tbody>
              {customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(customerSearch.toLowerCase())).map(c=>
                <tr key={c.id}><td><b>{c.name}</b></td><td>{c.phone}</td><td><div className="customer-actions">
                  <button className="secondary small-action" onClick={()=>{setCustomerForm({name:c.name,phone:c.phone});setEditCustomerId(c.id);setShowCustomer(true);}}>Editar</button>
                  <button className="icon-btn danger" title="Excluir cliente" aria-label="Excluir cliente" onClick={()=>deleteCustomer(c)}><Trash2 size={16}/></button>
                </div></td></tr>
              )}
            </tbody>
          </table></div>
          {customers.length===0 && <Empty text="Nenhum cliente cadastrado ainda."/>}
        </div>
        {showCustomer && <Modal title={editCustomerId ? "Editar cliente" : "Novo cliente"} onClose={()=>setShowCustomer(false)}>
          <form className="stack" onSubmit={saveCustomer}>
            <label>Nome<input value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})} placeholder="Nome do cliente" required/></label>
            <label>Telefone / WhatsApp<input type="tel" value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})} placeholder="(00) 00000-0000" required/></label>
            <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowCustomer(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Salvando..." : "Salvar cliente"}</button></div>
          </form>
        </Modal>}
      </section>}

      {tab==="catalog" && <section className="content catalog-content">
        <div className="section-head catalog-heading">
          <div>
            <p className="eyebrow">NETO STORE</p>
            <h1>Catálogo de produtos</h1>
            <p className="muted">Produtos disponíveis para seus clientes.</p>
          </div>
          <button className="primary" onClick={()=>window.print()} disabled={products.filter(p=>Number(p.stock)>0).length===0}>
            <FileDown size={17}/> Exportar catálogo em PDF
          </button>
        </div>
        <div className="catalog-banner">
          <div><b>NETO STORE</b><span>Produtos disponíveis</span></div>
          <span className="catalog-count">{products.filter(p=>Number(p.stock)>0).length} produto(s)</span>
        </div>
        {products.filter(p=>Number(p.stock)>0).length===0
          ? <div className="panel"><Empty text="Nenhum produto disponível no estoque para o catálogo."/></div>
          : <div className="catalog-grid">{products.filter(p=>Number(p.stock)>0).slice().sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")).map(p=>
              <article className="catalog-card" key={p.id}>
                {p.image_url
                  ? <img className="catalog-image" src={p.image_url} alt={p.name}/>
                  : <div className="catalog-image catalog-placeholder"><Package size={30}/><span>NETO STORE</span></div>}
                <div className="catalog-card-info">
                  <h3>{p.name}</h3>
                  {p.sku && <small>Código: {p.sku}</small>}
                  <strong>{money(p.price)}</strong>
                  <span className="catalog-available">Disponível</span>
                </div>
              </article>
            )}</div>}
        <p className="catalog-note">Para salvar em PDF, escolha “Salvar como PDF” na janela de impressão.</p>
      </section>}

      {tab==="sales" && <section className="content"><div className="section-head"><div><h1>Vendas</h1><p className="muted">Registre uma venda e atualize o estoque.</p></div></div>
        <div className="two-col sales-layout"><div className="panel"><div className="panel-head"><div><h3>Registrar venda</h3><p className="muted">A quantidade será descontada do estoque.</p></div></div>
          <form className="stack" onSubmit={registerSale}><label>Produto<select value={saleProduct} onChange={e=>setSaleProduct(e.target.value)} required><option value="">Selecione um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} — {p.stock} un. disponíveis</option>)}</select></label>
            <div className="sale-customer-field"><label>Cliente (opcional)<select value={saleCustomer} onChange={e=>setSaleCustomer(e.target.value)}><option value="">Venda sem cliente identificado</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select></label><button type="button" className="text-btn" onClick={()=>{setCustomerForm({name:"",phone:""});setEditCustomerId(null);setQuickCustomerMode(true);setShowCustomer(true);}}><Plus size={15}/> Cadastrar novo cliente</button></div>
            {saleProduct && <div className="sale-preview"><span>Preço unitário</span><b>{money(products.find(p=>p.id===saleProduct)?.price)}</b></div>}
            <label>Quantidade<input type="number" min="1" step="1" value={saleQty} onChange={e=>setSaleQty(e.target.value)} required /></label>
            <label>Forma de pagamento<select value={salePayment} onChange={e=>setSalePayment(e.target.value)}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Outro</option><option>Crediário</option></select></label>
            {salePayment==="Crediário" && <><label>Vencimento (opcional)<input type="date" value={creditDueDate} onChange={e=>setCreditDueDate(e.target.value)}/></label><p className="tiny muted">A venda ficará pendente até o cliente realizar os pagamentos. É necessário selecionar o cliente acima.</p></>}
            {salePayment==="Cartão" && <><label>Maquininha<select value={saleMachine} onChange={e=>setSaleMachine(e.target.value)}><option value="Point">Point</option><option value="Tap">Tap</option></select></label><label>Tipo de cartão<select value={saleCardType} onChange={e=>{setSaleCardType(e.target.value);setSaleInstallments("1");}}><option value="Debito">Débito</option><option value="Credito">Crédito</option></select></label><label>Parcelas<select value={saleInstallments} onChange={e=>setSaleInstallments(e.target.value)}>{(saleCardType==="Debito"?[1]:[1,2,3,4,5]).map(n=><option key={n} value={String(n)}>{n}x</option>)}</select></label><div className="sale-preview"><span>Taxa ({saleFeeRate ?? "não cadastrada"}%)</span><b>{saleFeeRate==null?"Consulte a taxa":money(saleFeeAmount)}</b></div></>}
            {saleProduct && <div className="sale-preview"><span>{salePayment==="Cartão"?"Valor líquido previsto":"Total da venda"}</span><b>{money(salePayment==="Cartão"?saleNetAmount:saleGross)}</b></div>}
            <button className="primary full" disabled={saving || products.length===0}><ShoppingCart size={17}/>{saving?"Registrando...":"Confirmar venda"}</button>
          </form>
          {showCustomer && quickCustomerMode && <Modal title="Cadastrar cliente" onClose={()=>{setShowCustomer(false);setQuickCustomerMode(false);}}><form className="stack" onSubmit={saveCustomer}><label>Nome<input value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})} placeholder="Nome do cliente" required/></label><label>Telefone / WhatsApp<input type="tel" value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})} placeholder="(00) 00000-0000" required/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setShowCustomer(false);setQuickCustomerMode(false);}}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Salvando..." : "Salvar e selecionar"}</button></div></form></Modal>}
        </div><div className="panel"><h3>Histórico de vendas</h3><p className="muted">Registros mais recentes</p>
          {sales.length===0?<Empty text="Nenhuma venda registrada ainda."/>:sales.map(s=><div className="history-row" key={s.id}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrders.some(order=>order.sale_id===s.id)?"Venda loja online":s.payment_method}{s.payment_method==="Cartão" && s.net_amount!=null ? " · Líquido: "+money(s.net_amount) : ""}</small></div><span className="pill">{s.sale_items?.length||1} item(ns)</span><button type="button" className="secondary small-action" disabled={saving} onClick={()=>openEditSale(s)}>Editar</button><button type="button" className="icon-btn danger" title="Excluir venda e devolver itens ao estoque" aria-label="Excluir venda" disabled={saving} onClick={()=>deleteSale(s)}><Trash2 size={17}/></button></div>)}
        </div></div>
      </section>}

      {tab==="marketing" && <section className="content">
        <div className="section-head"><div><h1>Popup de desconto & Leads</h1><p className="muted">Configure a oferta que aparece na loja e consulte os clientes que se cadastraram.</p></div></div>
        <div className="panel"><h3>Configuração do popup</h3><form className="stack" onSubmit={savePromoSettings}>
          <label>Porcentagem do desconto (%)<input type="number" min="0.01" max="100" step="0.01" value={promoSettings.discount_percent} onChange={e=>setPromoSettings({...promoSettings,discount_percent:e.target.value})} required/><small className="muted">Defina o desconto de 0,01% até 100%.</small></label>
          <label>Código do cupom<input value={promoSettings.coupon_code} onChange={e=>setPromoSettings({...promoSettings,coupon_code:e.target.value.toUpperCase().replace(/\s/g,"")})} maxLength={30} required placeholder="BEMVINDO10"/></label>
          <label>Chamada do popup<input value={promoSettings.title||""} onChange={e=>setPromoSettings({...promoSettings,title:e.target.value})} maxLength={80} placeholder="DESCONTO EXCLUSIVO!"/></label>
          <label className="checkbox-label"><input type="checkbox" checked={promoSettings.active} onChange={e=>setPromoSettings({...promoSettings,active:e.target.checked})}/> Popup ativo na loja</label>
          <div className="modal-actions"><button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar promoção"}</button></div>
        </form></div>
        <div className="panel"><div className="panel-head"><div><h3>Cadastros do popup</h3><p className="muted">Contatos que aceitaram receber ofertas da loja.</p></div><span className="pill">{promoLeads.length} cadastro(s)</span></div>
          <div className="toolbar"><div className="search"><Search size={17}/><input value={promoLeadSearch} onChange={e=>setPromoLeadSearch(e.target.value)} placeholder="Buscar por nome, e-mail ou telefone..."/></div></div>
          <div className="table-scroll"><table><thead><tr><th>Nome completo</th><th>E-mail</th><th>Telefone / WhatsApp</th><th>Cupom</th><th>Desconto</th><th>Cadastro</th></tr></thead><tbody>
          {promoLeads.filter(l=>(l.full_name+" "+l.email+" "+l.phone).toLowerCase().includes(promoLeadSearch.toLowerCase())).map(l=><tr key={l.id}><td><b>{l.full_name}</b></td><td>{l.email}</td><td>{l.phone}</td><td>{l.coupon_code}</td><td>{l.discount_percent}%</td><td>{dateLabel(l.created_at)}</td></tr>)}
          </tbody></table></div>{promoLeads.length===0&&<Empty text="Ainda não há cadastros pelo popup. Os contatos aparecerão aqui após o cadastro."/>}
        </div>
      </section>}

      {tab==="coupons" && <section className="content"><div className="section-head"><div><h1>Cupons de desconto</h1><p className="muted">Crie códigos promocionais para usar no caixa.</p></div></div><div className="panel"><h3>{editingCouponId?"Editar cupom":"Cadastrar cupom"}</h3><form className="stack" onSubmit={saveCoupon}><label>Código do cupom<input value={couponForm.code} onChange={e=>setCouponForm({...couponForm,code:e.target.value.toUpperCase().replace(/\s/g,"")})} placeholder="NATAL10" required maxLength={30}/></label><label>Tipo de desconto<select value={couponForm.discount_type} onChange={e=>setCouponForm({...couponForm,discount_type:e.target.value})}><option value="percent">Percentual (%)</option><option value="fixed">Valor fixo (R$)</option></select></label><label>Desconto<input type="number" min="0.01" max={couponForm.discount_type==="percent"?100:undefined} step="0.01" value={couponForm.value} onChange={e=>setCouponForm({...couponForm,value:e.target.value})} required/></label><label>Compra mínima (R$)<input type="number" min="0" step="0.01" value={couponForm.min_purchase} onChange={e=>setCouponForm({...couponForm,min_purchase:e.target.value})}/></label><label>Começa em (opcional)<input type="date" value={couponForm.starts_at} onChange={e=>setCouponForm({...couponForm,starts_at:e.target.value})}/></label><label>Válido até (opcional)<input type="date" value={couponForm.ends_at} onChange={e=>setCouponForm({...couponForm,ends_at:e.target.value})}/></label><label>Limite de usos (opcional)<input type="number" min="1" step="1" value={couponForm.max_uses} onChange={e=>setCouponForm({...couponForm,max_uses:e.target.value})} placeholder="Sem limite"/></label><label className="checkbox-label"><input type="checkbox" checked={couponForm.active} onChange={e=>setCouponForm({...couponForm,active:e.target.checked})}/> Cupom ativo</label><div className="modal-actions">{editingCouponId&&<button type="button" className="secondary" onClick={()=>{setEditingCouponId(null);setCouponForm({code:"",discount_type:"percent",value:"10",min_purchase:"0",starts_at:"",ends_at:"",max_uses:"",active:true});}}>Cancelar edição</button>}<button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar cupom"}</button></div></form></div><div className="panel"><h3>Cupons cadastrados</h3>{coupons.length===0?<Empty text="Nenhum cupom cadastrado ainda."/>:coupons.map(c=><div className="history-row" key={c.id}><div><b>{c.code}</b><small>{c.discount_type==="percent"?c.value+"% de desconto":money(c.value)+" de desconto"} · Mínimo {money(c.min_purchase||0)} · Usos {c.used_count||0}{c.max_uses?" / "+c.max_uses:" / ilimitado"}</small><small>{c.starts_at?"De "+dateLabel(c.starts_at):"Sem início"} · {c.ends_at?"Até "+dateLabel(c.ends_at):"Sem validade final"}</small></div><span className={c.active?"pill":"pill warn"}>{c.active?"Ativo":"Inativo"}</span><button type="button" className="secondary small-action" onClick={()=>{setEditingCouponId(c.id);setCouponForm({...c,value:String(c.value),min_purchase:String(c.min_purchase||0),max_uses:c.max_uses==null?"":String(c.max_uses),starts_at:c.starts_at||"",ends_at:c.ends_at||""});}}>Editar</button><button type="button" className="secondary small-action" onClick={()=>toggleCoupon(c)}>{c.active?"Desativar":"Ativar"}</button></div>)}</div></section>}
      {tab==="receivables" && <section className="content"><div className="section-head"><div><h1>Contas a receber</h1><p className="muted">Acompanhe vendas no crediário e registre pagamentos totais ou parciais.</p></div></div><div className="stat-grid"><Stat icon={HandCoins} label="Em aberto" value={money(creditSales.reduce((a,s)=>a+creditBalance(s),0))} hint="Saldo total dos clientes"/><Stat icon={TrendingUp} label="Recebido neste mês" value={money(creditReceivedThisMonth)} hint="Pagamentos do crediário"/><Stat icon={ClipboardList} label="Vendas no crediário" value={creditSales.length} hint="Registros realizados"/></div><div className="panel"><h3>Vendas a prazo</h3>{creditSales.length===0?<Empty text="Nenhuma venda no crediário ainda."/>:creditSales.map(s=>{const paid=Number(creditPaidBySale[s.id]||0), balance=creditBalance(s);return <div className="history-row" key={s.id}><div><b>{s.customer_name||"Cliente"} · {money(balance)} em aberto</b><small>Venda {dateLabel(s.created_at)} · Total {money(s.total)} · Recebido {money(paid)}{s.credit_due_date?" · Vence "+dateLabel(s.credit_due_date):""}</small></div><span className="pill">{balance<=0?"Quitado":paid>0?"Parcial":"Pendente"}</span>{balance>0&&<button className="primary small-action" type="button" onClick={()=>{setCreditPaymentSale(s);setCreditPaymentForm({...creditPaymentForm,amount:balance.toFixed(2)});}}>Receber</button>}</div>})}</div>{creditPaymentSale&&<Modal title="Registrar recebimento" onClose={()=>setCreditPaymentSale(null)}><form className="stack" onSubmit={saveCreditPayment}><p className="muted">{creditPaymentSale.customer_name||"Cliente"} · Saldo: {money(creditBalance(creditPaymentSale))}</p><label>Valor recebido<input type="number" min="0.01" step="0.01" max={creditBalance(creditPaymentSale)} value={creditPaymentForm.amount} onChange={e=>setCreditPaymentForm({...creditPaymentForm,amount:e.target.value})} required/></label><label>Forma de recebimento<select value={creditPaymentForm.payment_method} onChange={e=>setCreditPaymentForm({...creditPaymentForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option><option>Outro</option></select></label><label>Data do recebimento<input type="date" value={creditPaymentForm.received_at} onChange={e=>setCreditPaymentForm({...creditPaymentForm,received_at:e.target.value})} required/></label><label>Observação (opcional)<input value={creditPaymentForm.notes} onChange={e=>setCreditPaymentForm({...creditPaymentForm,notes:e.target.value})}/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setCreditPaymentSale(null)}>Cancelar</button><button className="primary" disabled={saving}>Salvar recebimento</button></div></form></Modal>}</section>}

      {tab==="sales-history" && <section className="content"><div className="section-head"><div><h1>Vendas realizadas</h1><p className="muted">Histórico das vendas registradas na Neto Store.</p></div><button className="primary" onClick={()=>navigate("sales")}><Plus size={17}/> Nova venda</button></div><div className="panel"><h3>Histórico de vendas</h3><p className="muted">Registros mais recentes</p>{sales.length===0?<Empty text="Nenhuma venda registrada ainda."/>:sales.map(s=>{const onlineOrder=onlineOrders.find(order=>order.sale_id===s.id);return <div className="history-row" key={s.id} role="button" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>openSaleDetails(s)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openSaleDetails(s);}}}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrder?"Venda loja online":s.payment_method}{s.customer_name ? " · Cliente: "+s.customer_name : " · Sem cliente"}{s.sale_items?.length ? " · "+s.sale_items.map(item=>(item.quantity||1)+"x "+(item.products?.name||"Produto")).join(", ") : ""}{onlineOrder&&s.customer_phone ? " · "+s.customer_phone : ""}{s.payment_method==="Cartão" && s.net_amount!=null ? " · Líquido: "+money(s.net_amount) : ""}</small></div><span className="pill">{s.sale_items?.length||1} item(ns)</span><button type="button" className="secondary small-action" disabled={saving} onClick={e=>{e.stopPropagation();openEditSale(s);}}>Editar</button><button type="button" className="icon-btn danger" title="Excluir venda e devolver itens ao estoque" aria-label="Excluir venda" disabled={saving} onClick={e=>{e.stopPropagation();deleteSale(s);}}><Trash2 size={17}/></button></div>})}</div></section>}

      {tab==="online-orders" && <section className="content">
        <div className="section-head"><div><h1>Pedidos online</h1><p className="muted">Veja quem comprou na loja e entre em contato para combinar a entrega.</p></div><button type="button" className="secondary" onClick={async()=>{await refreshData();setNotice("Dados da gestão atualizados.");}}><RefreshCw size={16}/> Atualizar</button></div>
        <div className="panel"><h3>Compras aprovadas</h3><p className="muted">Os pedidos aparecem aqui depois que o pagamento é confirmado.</p>
          {onlineOrders.length===0?<Empty text="Nenhum pedido online aprovado ainda."/>:onlineOrders.map(order=>{
            const digits=String(order.customer_phone||"").replace(/\D/g,"");
            const whatsapp=digits?(digits.startsWith("55")?digits:"55"+digits):"";
            return <div className="online-order-card" key={order.id}>
              <div className="online-order-top"><div><b>{order.customer_name}</b><small>{dateLabel(order.created_at)} · Pedido pago</small></div><strong>{money(order.total)}</strong></div>
              <div className="online-order-contact"><span><Contact size={15}/>{order.customer_phone||"Telefone não informado"}</span><span>{order.customer_email}</span></div>
              <div className="online-order-items">{(order.web_order_items||[]).map((item,index)=><span key={index}>{item.quantity}x {item.product_name}</span>)}</div>
              <div className="online-order-actions">{whatsapp&&<a className="primary online-order-whatsapp" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Conversar pelo WhatsApp</a>}{order.customer_email&&<a className="secondary online-order-email" href={`mailto:${order.customer_email}`}>Enviar e-mail</a>}</div>
            </div>;
          })}
        </div>
      </section>}

      {tab==="finance" && <section className="content"><div className="section-head"><div><h1>Financeiro</h1><p className="muted">Vendas, entradas, saídas e controle do dinheiro da loja.</p></div></div>
        <div className="stat-grid"><Stat icon={TrendingUp} label="Total líquido do mês" value={money(revenue)} hint="Vendas após descontos das taxas"/><Stat icon={ShoppingCart} label="Vendas no mês" value={monthSales.length} hint="Quantidade de pedidos"/><Stat icon={Wallet} label="Entradas manuais" value={money(financialMovements.filter(m=>m.movement_type==="entrada" && new Date(m.movement_date+"T12:00:00").getMonth()===new Date().getMonth()).reduce((a,m)=>a+Number(m.amount),0))} hint="Outros recebimentos"/><Stat icon={Boxes} label="Saídas manuais" value={money(financialMovements.filter(m=>m.movement_type==="saida" && new Date(m.movement_date+"T12:00:00").getMonth()===new Date().getMonth()).reduce((a,m)=>a+Number(m.amount),0))} hint="Despesas e retiradas"/></div>
        <div className="panel">
          <div className="panel-head"><div><h3>Conta Mercado Pago</h3><p className="muted">Importe recebimentos, taxas, estornos, ajustes e saques da sua conta.</p></div></div>
          <div className="form-grid">
            <label>Data inicial<input type="date" value={mpStart} onChange={e=>setMpStart(e.target.value)}/></label>
            <label>Data final<input type="date" value={mpEnd} onChange={e=>setMpEnd(e.target.value)}/></label>
          </div>
          <p className="tiny muted">A importação não altera o saldo das vendas da loja. Operações repetidas não serão duplicadas.</p>
          <div className="modal-actions">
            <button type="button" className="primary" disabled={mpBusy||!mpStart||!mpEnd||mpStart>mpEnd} onClick={()=>runMercadoPagoImport("start")}>{mpBusy?"Solicitando...":"Importar período"}</button>
            <button type="button" className="secondary" disabled={mpBusy} onClick={()=>runMercadoPagoImport("status")}>{mpBusy?"Consultando...":"Consultar / importar relatórios"}</button>
          </div>
          {mpMovements.length>0 && <div className="category-list"><b>Movimentações importadas</b>{mpMovements.map(item=><div className="history-row" key={item.id}>
            <div className="grow">
              <b style={{color:item.movement_type==="entrada"?"#a6ff76":"#ff9b91"}}>{item.movement_type==="entrada"?"+ ":"− "}{money(item.net_amount)}</b>
              <small>{item.movement_date?dateLabel(item.movement_date):"Data não informada"} · {item.operation_type||item.report_type} · {item.payment_method||"—"}{item.counterpart?" · "+item.counterpart:""}</small>
              <input aria-label="Categoria da movimentação" value={item.category||""} onChange={e=>setMpMovements(list=>list.map(x=>x.id===item.id?{...x,category:e.target.value}:x))} placeholder="Categoria"/>
              <input aria-label="Descrição da movimentação" value={item.description||""} onChange={e=>setMpMovements(list=>list.map(x=>x.id===item.id?{...x,description:e.target.value}:x))} placeholder="Descrição"/>
              <button type="button" className="secondary small-action" onClick={()=>saveMercadoPagoMovement(item)}>Salvar classificação</button>
            </div>
          </div>)}</div>}
        </div>
        <div className="panel"><div className="panel-head"><div><h3>Minhas categorias</h3><p className="muted">Cadastre categorias próprias para entradas e saídas.</p></div></div>
          <form className="stack" onSubmit={saveFinancialCategory}>
            <label>Tipo de categoria<select value={newCategoryType} onChange={e=>setNewCategoryType(e.target.value)}><option value="saida">Saída</option><option value="entrada">Entrada</option></select></label>
            <label>Nome da categoria<input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Ex.: Compra de action figures" maxLength={60} required/></label>
            <button className="secondary full" disabled={saving || !newCategory.trim()}><Plus size={16}/> Cadastrar categoria</button>
          </form>
          <div className="category-list">{["saida","entrada"].map(type=><div key={type}><b>{type==="saida"?"Categorias de saída":"Categorias de entrada"}</b>{financialCategories.filter(c=>c.category_type===type).map(c=><div className="history-row" key={c.id}><span>{c.name}</span><button type="button" className="icon-btn danger" title="Excluir categoria" onClick={()=>deleteFinancialCategory(c)}><Trash2 size={15}/></button></div>)}</div>)}</div>
        </div>
        <div className="panel"><div className="panel-head"><div><h3>Nova movimentação</h3><p className="muted">Registre compras, Pix enviados, retiradas ou outros recebimentos.</p></div></div>
          <form className="stack" onSubmit={saveMovement}>
            <label>Tipo<select value={movementForm.movement_type} onChange={e=>{const type=e.target.value;const first=financialCategories.find(c=>c.category_type===type);setMovementForm({...movementForm,movement_type:type,category:first?.name||""});}}><option value="saida">Saída de dinheiro</option><option value="entrada">Entrada de dinheiro</option></select></label>
            <label>Valor (R$)<input type="number" min="0.01" step="0.01" value={movementForm.amount} onChange={e=>setMovementForm({...movementForm,amount:e.target.value})} placeholder="0,00" required/></label>
            <label>Categoria<select value={movementForm.category} onChange={e=>setMovementForm({...movementForm,category:e.target.value})} required>{financialCategories.filter(c=>c.category_type===movementForm.movement_type).map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></label>
            <label>Descrição<input value={movementForm.description} onChange={e=>setMovementForm({...movementForm,description:e.target.value})} placeholder="Ex.: compra de carrinhos para revenda" required/></label>
            <label>Para quem? / De quem? (opcional)<input value={movementForm.recipient} onChange={e=>setMovementForm({...movementForm,recipient:e.target.value})} placeholder="Nome da pessoa ou fornecedor"/></label>
            <label>Forma de pagamento<select value={movementForm.payment_method} onChange={e=>setMovementForm({...movementForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option><option>Outro</option></select></label>
            <label>Data<input type="date" value={movementForm.movement_date} onChange={e=>setMovementForm({...movementForm,movement_date:e.target.value})} required/></label>
            <button className="primary full" disabled={saving}><Plus size={16}/>{saving?"Salvando...":"Salvar movimentação"}</button>
          </form>
        </div>
        <div className="panel"><h3>Movimentações recentes</h3><p className="muted">Últimos lançamentos manuais</p>{financialMovements.length===0?<Empty text="Nenhuma movimentação registrada ainda."/>:financialMovements.map(m=><div className="history-row" key={m.id}><div><b style={{color:m.movement_type==="entrada"?"#a6ff76":"#ff9b91"}}>{m.movement_type==="entrada"?"+ ":"− "}{money(m.amount)}</b><small>{m.movement_date.split("-").reverse().join("/")} · {m.category} · {m.payment_method}{m.recipient?" · "+m.recipient:""}<br/>{m.description}</small></div><button type="button" className="icon-btn danger" title="Excluir movimentação" onClick={()=>deleteMovement(m)}><Trash2 size={16}/></button></div>)}</div>
        <div className="panel"><h3>Vendas por forma de pagamento</h3>{["Pix","Dinheiro","Cartão","Venda loja online","Outro"].map(method=>{const total=monthSales.filter(s=>method==="Venda loja online"?onlineOrders.some(order=>order.sale_id===s.id):s.payment_method===method&&!onlineOrders.some(order=>order.sale_id===s.id)).reduce((a,s)=>a+saleNet(s),0);return <div className="payment-row" key={method}><span>{method}</span><b>{money(total)}</b></div>})}</div>
        <p className="tiny muted">Transferências entre suas próprias contas não devem ser lançadas como despesas. Taxas de cartão e conciliação Mercado Pago serão adicionadas na próxima etapa.</p>
      </section>}

      {tab==="reports" && <section className="content"><div className="section-head"><div><h1>Relatórios</h1><p className="muted">Resumo dos dados disponíveis.</p></div></div>
        <div className="panel"><h3>Desempenho dos produtos</h3><p className="muted">Margem bruta estimada por unidade, com base nos valores cadastrados.</p>
          {products.length===0?<Empty text="Cadastre produtos para gerar o relatório."/>:products.slice().sort((a,b)=>(b.price-b.cost)-(a.price-a.cost)).map(p=><div className="report-row" key={p.id}><div className="grow"><b>{p.name}</b><small>{p.stock} unidade(s) em estoque</small></div><div className="report-value"><b>{money(Number(p.price)-Number(p.cost))}</b><small>por unidade</small></div></div>)}
        </div>
        <div className="panel"><h3>Vendas recentes</h3>{sales.length===0?<Empty text="Nenhuma venda para exibir."/>:sales.map(s=><div className="history-row" key={s.id}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrders.some(order=>order.sale_id===s.id)?"Venda loja online":s.payment_method}</small></div><span className="muted tiny">#{String(s.id).slice(0,8)}</span></div>)}</div>
      </section>}
      {selectedSale && (()=>{const onlineOrder=onlineOrders.find(order=>order.sale_id===selectedSale.id);return <Modal title="Detalhes da venda" onClose={()=>setSelectedSale(null)}><div className="stack"><div className="panel"><h3>Informações do cliente</h3><p><b>{selectedSale.customer_name||"Cliente não identificado"}</b></p><p className="muted">{selectedSale.customer_phone||"Telefone não informado"}</p><p className="muted">{selectedSale.customer_email||"E-mail não informado"}</p></div><div className="panel"><h3>Resumo da compra</h3>{(selectedSale.sale_items||[]).map((item,index)=><div className="history-row" key={item.id||index}><div><b>{item.quantity||1}x {item.products?.name||"Produto"}</b><small>Unitário: {money(item.unit_price)}</small></div><strong>{money(Number(item.unit_price||0)*Number(item.quantity||1))}</strong></div>)}<div className="payment-row"><span>Total</span><b>{money(selectedSale.total)}</b></div><div className="payment-row"><span>Data</span><b>{dateLabel(selectedSale.created_at)}</b></div><div className="payment-row"><span>Forma de pagamento</span><b>{onlineOrder?"Venda loja online":selectedSale.payment_method}</b></div><div className="payment-row"><span>Status do pagamento</span><b>{onlineOrder?.status==="paid"?"Aprovado":onlineOrder?"Pendente":"Registrado"}</b></div></div>{onlineOrder&&<div className="panel"><h3>Confirmação por e-mail</h3><p className="muted">{onlineOrder.confirmation_email_status==="sent"?"Enviado em "+(onlineOrder.confirmation_email_sent_at?new Date(onlineOrder.confirmation_email_sent_at).toLocaleString("pt-BR"):"") : onlineOrder.confirmation_email_status==="sending"?"Envio em andamento":"Ainda não enviado ou envio pendente"}</p><button type="button" className="secondary full" disabled={resendingOrderEmail||!onlineOrder.customer_email} onClick={()=>resendOrderConfirmation(onlineOrder)}>{resendingOrderEmail?"Enviando...":"Reenviar confirmação por e-mail"}</button></div>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>setSelectedSale(null)}>Fechar</button><button type="button" className="primary" onClick={()=>{setSelectedSale(null);openEditSale(selectedSale);}}>Editar venda</button></div></div></Modal>})()}
      {editingSale && <Modal title="Editar venda" onClose={()=>setEditingSale(null)}><form className="stack" onSubmit={saveSaleEdit}>
        <p className="tiny muted">Altere os valores financeiros e os dados do pagamento. Os produtos e o estoque permanecem iguais.</p>{editingSale.customer_name && <div className="panel"><b>Cliente: {editingSale.customer_name}</b>{editingSale.customer_phone && <p className="muted">Telefone: {editingSale.customer_phone}</p>}{editingSale.customer_email && <p className="muted">E-mail: {editingSale.customer_email}</p>}{editingSale.sale_items?.length>0 && <p className="muted">Produtos: {editingSale.sale_items.map(item=>(item.quantity||1)+"x "+(item.products?.name||"Produto")).join(", ")}</p>}{onlineOrders.some(order=>order.sale_id===editingSale.id) && <span className="pill">Venda realizada pela loja online</span>}</div>}
        <label>Valor bruto da venda (R$)<input type="number" min="0.01" step="0.01" value={saleEditForm.total} onChange={e=>setSaleEditForm({...saleEditForm,total:e.target.value})} required/></label>
        {onlineOrders.some(order=>order.sale_id===editingSale.id)?<label>Origem do pagamento<input value="Venda loja online" readOnly/></label>:<label>Forma de pagamento<select value={saleEditForm.payment_method} onChange={e=>setSaleEditForm({...saleEditForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Outro</option></select></label>}
        {saleEditForm.payment_method==="Cartão" && <><label>Maquininha<select value={saleEditForm.card_machine} onChange={e=>setSaleEditForm({...saleEditForm,card_machine:e.target.value})}><option>Point</option><option>Tap</option></select></label><label>Tipo<select value={saleEditForm.card_type} onChange={e=>setSaleEditForm({...saleEditForm,card_type:e.target.value})}><option>Débito</option><option>Crédito</option></select></label><label>Parcelas<input type="number" min="1" max="18" step="1" value={saleEditForm.installments} onChange={e=>setSaleEditForm({...saleEditForm,installments:e.target.value})}/></label><label>Taxa (%)<input type="number" min="0" step="0.01" value={saleEditForm.fee_rate} onChange={e=>setSaleEditForm({...saleEditForm,fee_rate:e.target.value})}/></label><label>Taxa descontada (R$)<input type="number" min="0" step="0.01" value={saleEditForm.fee_amount} onChange={e=>setSaleEditForm({...saleEditForm,fee_amount:e.target.value,net_amount:(Number(saleEditForm.total)-Number(e.target.value)).toFixed(2)})}/></label></>}
        <label>Valor líquido recebido (R$)<input type="number" min="0" step="0.01" value={saleEditForm.net_amount} onChange={e=>setSaleEditForm({...saleEditForm,net_amount:e.target.value})} required/></label>
        <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setEditingSale(null)}>Cancelar</button><button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar alterações"}</button></div>
      </form></Modal>}
      <footer>NETO STORE GESTÃO <span>·</span> Controle simples, loja organizada.</footer>
    </main>
  </div>;
}

function Stat({icon:Icon,label,value,hint,warn,onClick}) { const content=<><div className={`stat-icon ${warn?"warning":""}`}><Icon size={19}/></div><p>{label}</p><strong>{value}</strong><small>{hint}</small></>; return onClick ? <button type="button" className="stat-card stat-card-clickable" onClick={onClick} aria-label={`${label}. Abrir detalhes`}>{content}</button> : <div className="stat-card">{content}</div>; }
function Empty({text}) { return <div className="empty"><Package size={22}/><span>{text}</span></div>; }
function Modal({title,onClose,children}) { return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</div></div>; }
function SetupScreen() { return <div className="login-wrap"><div className="login-card setup-card"><img className="brand-logo login-logo" src="/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store" /><p className="eyebrow">PRIMEIRA CONFIGURAÇÃO</p><h1>Neto Store <span>Gestão</span></h1><p className="muted">O projeto está pronto para conectar ao banco de dados online.</p><ol><li>Crie um projeto gratuito no Supabase.</li><li>Execute o arquivo <b>supabase/schema.sql</b> no SQL Editor.</li><li>Crie seu usuário em Authentication → Users.</li><li>Copie a URL e a chave anon para um arquivo <b>.env</b>, seguindo o exemplo abaixo.</li></ol><pre>VITE_SUPABASE_URL=...{"\n"}VITE_SUPABASE_ANON_KEY=...</pre><p className="tiny muted">Depois, reinicie o servidor com <code>npm run dev</code>. Nunca coloque a chave service_role no aplicativo.</p></div></div>; }          <form className="stack" onSubmit={registerSale}>
            <label>Adicionar produto<select value={saleProduct} onChange={e=>setSaleProduct(e.target.value)}><option value="">Selecione um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} — {p.stock} un. disponíveis · {money(p.promo_price||p.price)}</option>)}</select></label>
            <label>Quantidade<input type="number" min="1" step="1" value={saleQty} onChange={e=>setSaleQty(e.target.value)}/></label>
            <button type="button" className="secondary full" onClick={addSaleItem} disabled={!saleProduct}><Plus size={16}/> Adicionar ao carrinho</button>
            {saleCart.length>0&&<div className="panel"><h3>Produtos desta venda</h3>{saleCart.map(item=><div className="history-row" key={item.product_id}><div><b>{item.name}</b><small>{item.quantity} × {money(item.unit_price)}</small></div><strong>{money(item.quantity*item.unit_price)}</strong><button type="button" className="icon-btn danger" onClick={()=>setSaleCart(cart=>cart.filter(x=>x.product_id!==item.product_id))} aria-label="Remover item"><Trash2 size={16}/></button></div>)}</div>}
            <div className="sale-customer-field"><label>Cliente (opcional)<select value={saleCustomer} onChange={e=>setSaleCustomer(e.target.value)}><option value="">Venda sem cliente identificado</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select></label><button type="button" className="text-btn" onClick={()=>{setCustomerForm({name:"",phone:""});setEditCustomerId(null);setQuickCustomerMode(true);setShowCustomer(true);}}><Plus size={15}/> Cadastrar novo cliente</button></div>
            <label>Desconto manual<select value={saleDiscountMode} onChange={e=>setSaleDiscountMode(e.target.value)}><option value="fixed">Valor em R$</option><option value="percent">Percentual (%)</option></select><input type="number" min="0" step="0.01" value={saleManualDiscount} onChange={e=>setSaleManualDiscount(e.target.value)} placeholder="0,00"/></label>
            <label>Cupom de desconto<input value={saleCouponCode} onChange={e=>setSaleCouponCode(e.target.value.toUpperCase())} placeholder="Ex.: NATAL10"/></label>
            {saleCouponCode&&<p className="tiny muted">{activeCoupon?("Cupom localizado: "+(activeCoupon.discount_type==="percent"?activeCoupon.value+"%":money(activeCoupon.value))+" de desconto. As regras serão conferidas ao finalizar."):"Cupom será validado no momento de confirmar a venda."}</p>}
            <div className="sale-preview"><span>Subtotal</span><b>{money(saleCartSubtotal)}</b></div><div className="sale-preview"><span>Desconto manual</span><b>− {money(saleManualAmount)}</b></div><div className="sale-preview"><span>Desconto cupom estimado</span><b>− {money(couponAmount)}</b></div><div className="sale-preview"><span>Total final</span><b>{money(saleGross)}</b></div>
            <label>Forma de pagamento<select value={salePayment} onChange={e=>setSalePayment(e.target.value)}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Outro</option><option>Crediário</option></select></label>
            {salePayment==="Crediário"&&<><label>Vencimento (opcional)<input type="date" value={creditDueDate} onChange={e=>setCreditDueDate(e.target.value)}/></label><p className="tiny muted">A venda ficará pendente até o cliente realizar os pagamentos. É necessário selecionar o cliente acima.</p></>}
            {salePayment==="Cartão"&&<><label>Maquininha<select value={saleMachine} onChange={e=>setSaleMachine(e.target.value)}><option value="Point">Point</option><option value="Tap">Tap</option></select></label><label>Tipo de cartão<select value={saleCardType} onChange={e=>{setSaleCardType(e.target.value);setSaleInstallments("1");}}><option value="Debito">Débito</option><option value="Credito">Crédito</option></select></label><label>Parcelas<select value={saleInstallments} onChange={e=>setSaleInstallments(e.target.value)}>{(saleCardType==="Debito"?[1]:[1,2,3,4,5]).map(n=><option key={n} value={String(n)}>{n}x</option>)}</select></label><div className="sale-preview"><span>Taxa ({saleFeeRate??"não cadastrada"}%)</span><b>{saleFeeRate==null?"Consulte a taxa":money(saleFeeAmount)}</b></div></>}
            <button className="primary full" disabled={saving||saleCart.length===0}><ShoppingCart size={17}/>{saving?"Registrando...":"Confirmar venda"}</button>
          </form>
        </Modal>}
        {showProduct && <Modal
          title={editProductId ? "Editar produto" : "Cadastrar produto"}
          onClose={()=>{
            setShowProduct(false);
            setEditProductId(null);
            setProductForm(emptyProduct);
            setProductImage(null);
            setAdditionalImageFiles([]);
            setExistingAdditionalImages([]);
            setImagePreview("");
          }}
        >
          <form className="form-grid" onSubmit={saveProduct}>
            <label className="span-2">
              Nome do produto
              <input
                value={productForm.name}
                onChange={e=>setProductForm({...productForm,name:e.target.value})}
                required
                placeholder="Ex.: Adaptador Bluetooth"
              />
            </label>
            <label className="span-2">
              Foto principal do produto
              <input type="file" accept="image/*" onChange={e=>{
                const file=e.target.files?.[0]; if(!file)return;
                setProductImage(file); setImagePreview(URL.createObjectURL(file));
              }} />
              {imagePreview && <img src={imagePreview} alt="Prévia da foto principal" style={{width:"120px",height:"120px",objectFit:"cover",borderRadius:"10px",marginTop:"8px"}} />}
              <small className="muted">As imagens são reduzidas automaticamente antes do envio.</small>
            </label>
            <label className="span-2">
              Fotos complementares (até 3)
              <input type="file" accept="image/*" multiple onChange={e=>{
                const files=Array.from(e.target.files || []);
                const room=Math.max(0,3-existingAdditionalImages.length);
                setAdditionalImageFiles(files.slice(0,room));
                if(files.length>room)setNotice("Foram selecionadas apenas "+room+" foto(s) complementar(es), para manter o limite de 3.");
              }} />
              <small className="muted">{existingAdditionalImages.length + additionalImageFiles.length} de 3 fotos complementares</small>
              {(existingAdditionalImages.length>0 || additionalImageFiles.length>0) && <div style={{display:"flex",gap:"8px",flexWrap:"wrap",marginTop:"8px"}}>
                {existingAdditionalImages.map((url,i)=><img key={url} src={url} alt={"Foto complementar "+(i+1)} loading="lazy" style={{width:"64px",height:"64px",objectFit:"cover",borderRadius:"8px"}} />)}
                {additionalImageFiles.map((file,i)=><img key={file.name+i} src={URL.createObjectURL(file)} alt={"Nova foto "+(i+1)} style={{width:"64px",height:"64px",objectFit:"cover",borderRadius:"8px"}} />)}
              </div>}
            </label>
            <label>
              Código / SKU
              <input value={productForm.sku} onChange={e=>setProductForm({...productForm,sku:e.target.value})} placeholder="Opcional" />
            </label>
            <label>
              Preço de custo (R$)
              <input type="number" min="0" step="0.01" value={productForm.cost} onChange={e=>setProductForm({...productForm,cost:e.target.value})} />
            </label>
            <label>
              Preço de venda (R$)
              <input type="number" min="0.01" step="0.01" value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})} required />
            </label>
            <label>
              Preço promocional (R$)
              <input type="number" min="0" step="0.01" value={productForm.promo_price ?? ""} onChange={e=>setProductForm({...productForm,promo_price:e.target.value})} placeholder="Opcional" />
              <small className="muted">Deixe vazio para não aplicar promoção. Deve ser menor que o preço normal.</small>
            </label>
            <label>
              Estoque
              <input type="number" min="0" step="1" value={productForm.stock} onChange={e=>setProductForm({...productForm,stock:e.target.value})} />
            </label>
            <label>
              Estoque mínimo
              <input type="number" min="0" step="1" value={productForm.min_stock} onChange={e=>setProductForm({...productForm,min_stock:e.target.value})} />
            </label>
            <div className="span-2 modal-actions">
              <button type="button" className="secondary" onClick={()=>{
                setShowProduct(false);
                setEditProductId(null);
                setProductForm(emptyProduct);
                setProductImage(null);
                setAdditionalImageFiles([]);
                setExistingAdditionalImages([]);
                setImagePreview("");
              }}>Cancelar</button>
              <button className="primary" disabled={saving}>
                {saving ? "Salvando..." : editProductId ? "Salvar alterações" : "Cadastrar produto"}
              </button>
            </div>
          </form>
        </Modal>}
      </section>}

      {tab==="team" && (member?.role === "owner" || member?.role === "admin") && <section className="content">
        <div className="section-head"><div><h1>Equipe</h1><p className="muted">Gerencie quem tem acesso à Neto Store Gestão.</p></div>
          <button className="primary" onClick={()=>setShowCollaborator(true)}><UserPlus size={17}/> Adicionar colaborador</button>
        </div>
        <div className="panel">
          <h3>Usuários da loja</h3><p className="muted tiny">Todos os membros compartilham produtos, estoque, vendas, financeiro e relatórios.</p>
          {teamMembers.map(person=><div className="team-row" key={person.user_id}>
            {person.avatar_url ? <img className="avatar" src={person.avatar_url} alt="" /> : <div className="avatar">{(person.display_name || "U").slice(0,1).toUpperCase()}</div>}
            <div className="grow"><b>{person.display_name || "Usuário"}</b><small>{person.user_id === session.user.id ? session.user.email : "Conta vinculada"}</small></div>
            {person.role === "owner" ? <span className="pill">Administrador principal</span> :
              member.role === "owner" ? <select aria-label={"Nível de acesso de "+(person.display_name||"usuário")} value={person.role} disabled={teamRoleSaving===person.user_id} onChange={e=>changeMemberRole(person,e.target.value)}><option value="admin">Administrador</option><option value="collaborator">Usuário comum</option></select> :
              <span className="pill">{person.role === "admin" ? "Administrador" : "Usuário comum"}</span>}
          </div>)}
        </div>
        {showCollaborator && <Modal title="Adicionar colaborador" onClose={()=>setShowCollaborator(false)}>
          <form className="stack" onSubmit={createCollaborator}>
            <label>Nome<input value={collaboratorForm.name} onChange={e=>setCollaboratorForm({...collaboratorForm,name:e.target.value})} placeholder="Nome da sua esposa" required /></label>
            <label>E-mail<input type="email" value={collaboratorForm.email} onChange={e=>setCollaboratorForm({...collaboratorForm,email:e.target.value})} placeholder="email@exemplo.com" required /></label>
            <label>Senha temporária<input type="password" minLength="8" value={collaboratorForm.password} onChange={e=>setCollaboratorForm({...collaboratorForm,password:e.target.value})} placeholder="Mínimo de 8 caracteres" required /></label>
            {member.role === "owner" && <label>Nível de acesso<select value={collaboratorForm.role} onChange={e=>setCollaboratorForm({...collaboratorForm,role:e.target.value})}><option value="collaborator">Usuário comum</option><option value="admin">Administrador</option></select></label>}
            <p className="tiny muted">O usuário comum acessa a operação da loja. O administrador também pode gerenciar os acessos da equipe.</p>
            <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowCollaborator(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Criando acesso..." : "Criar acesso"}</button></div>
          </form>
        </Modal>}
      </section>}

      {tab==="customers" && <section className="content">
        <div className="section-head">
          <div><h1>Clientes</h1><p className="muted">Cadastre o nome e o telefone dos seus clientes.</p></div>
          <button className="primary" onClick={()=>{setCustomerForm({name:"",phone:""});setEditCustomerId(null);setShowCustomer(true);}}>
            <Plus size={17}/> Novo cliente
          </button>
        </div>
        <div className="toolbar">
          <div className="search"><Search size={17}/><input value={customerSearch} onChange={e=>setCustomerSearch(e.target.value)} placeholder="Buscar por nome ou telefone..."/></div>
          <span className="muted small-text">{customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(customerSearch.toLowerCase())).length} cliente(s)</span>
        </div>
        <div className="panel table-panel">
          <div className="table-scroll"><table>
            <thead><tr><th>Nome</th><th>Telefone</th><th></th></tr></thead>
            <tbody>
              {customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(customerSearch.toLowerCase())).map(c=>
                <tr key={c.id}><td><b>{c.name}</b></td><td>{c.phone}</td><td><div className="customer-actions">
                  <button className="secondary small-action" onClick={()=>{setCustomerForm({name:c.name,phone:c.phone});setEditCustomerId(c.id);setShowCustomer(true);}}>Editar</button>
                  <button className="icon-btn danger" title="Excluir cliente" aria-label="Excluir cliente" onClick={()=>deleteCustomer(c)}><Trash2 size={16}/></button>
                </div></td></tr>
              )}
            </tbody>
          </table></div>
          {customers.length===0 && <Empty text="Nenhum cliente cadastrado ainda."/>}
        </div>
        {showCustomer && <Modal title={editCustomerId ? "Editar cliente" : "Novo cliente"} onClose={()=>setShowCustomer(false)}>
          <form className="stack" onSubmit={saveCustomer}>
            <label>Nome<input value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})} placeholder="Nome do cliente" required/></label>
            <label>Telefone / WhatsApp<input type="tel" value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})} placeholder="(00) 00000-0000" required/></label>
            <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowCustomer(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Salvando..." : "Salvar cliente"}</button></div>
          </form>
        </Modal>}
      </section>}

      {tab==="catalog" && <section className="content catalog-content">
        <div className="section-head catalog-heading">
          <div>
            <p className="eyebrow">NETO STORE</p>
            <h1>Catálogo de produtos</h1>
            <p className="muted">Produtos disponíveis para seus clientes.</p>
          </div>
          <button className="primary" onClick={()=>window.print()} disabled={products.filter(p=>Number(p.stock)>0).length===0}>
            <FileDown size={17}/> Exportar catálogo em PDF
          </button>
        </div>
        <div className="catalog-banner">
          <div><b>NETO STORE</b><span>Produtos disponíveis</span></div>
          <span className="catalog-count">{products.filter(p=>Number(p.stock)>0).length} produto(s)</span>
        </div>
        {products.filter(p=>Number(p.stock)>0).length===0
          ? <div className="panel"><Empty text="Nenhum produto disponível no estoque para o catálogo."/></div>
          : <div className="catalog-grid">{products.filter(p=>Number(p.stock)>0).slice().sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")).map(p=>
              <article className="catalog-card" key={p.id}>
                {p.image_url
                  ? <img className="catalog-image" src={p.image_url} alt={p.name}/>
                  : <div className="catalog-image catalog-placeholder"><Package size={30}/><span>NETO STORE</span></div>}
                <div className="catalog-card-info">
                  <h3>{p.name}</h3>
                  {p.sku && <small>Código: {p.sku}</small>}
                  <strong>{money(p.price)}</strong>
                  <span className="catalog-available">Disponível</span>
                </div>
              </article>
            )}</div>}
        <p className="catalog-note">Para salvar em PDF, escolha “Salvar como PDF” na janela de impressão.</p>
      </section>}

      {tab==="sales" && <section className="content"><div className="section-head"><div><h1>Vendas</h1><p className="muted">Registre uma venda e atualize o estoque.</p></div></div>
        <div className="two-col sales-layout"><div className="panel"><div className="panel-head"><div><h3>Registrar venda</h3><p className="muted">A quantidade será descontada do estoque.</p></div></div>
          <form className="stack" onSubmit={registerSale}><label>Produto<select value={saleProduct} onChange={e=>setSaleProduct(e.target.value)} required><option value="">Selecione um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} — {p.stock} un. disponíveis</option>)}</select></label>
            <div className="sale-customer-field"><label>Cliente (opcional)<select value={saleCustomer} onChange={e=>setSaleCustomer(e.target.value)}><option value="">Venda sem cliente identificado</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select></label><button type="button" className="text-btn" onClick={()=>{setCustomerForm({name:"",phone:""});setEditCustomerId(null);setQuickCustomerMode(true);setShowCustomer(true);}}><Plus size={15}/> Cadastrar novo cliente</button></div>
            {saleProduct && <div className="sale-preview"><span>Preço unitário</span><b>{money(products.find(p=>p.id===saleProduct)?.price)}</b></div>}
            <label>Quantidade<input type="number" min="1" step="1" value={saleQty} onChange={e=>setSaleQty(e.target.value)} required /></label>
            <label>Forma de pagamento<select value={salePayment} onChange={e=>setSalePayment(e.target.value)}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Outro</option><option>Crediário</option></select></label>
            {salePayment==="Crediário" && <><label>Vencimento (opcional)<input type="date" value={creditDueDate} onChange={e=>setCreditDueDate(e.target.value)}/></label><p className="tiny muted">A venda ficará pendente até o cliente realizar os pagamentos. É necessário selecionar o cliente acima.</p></>}
            {salePayment==="Cartão" && <><label>Maquininha<select value={saleMachine} onChange={e=>setSaleMachine(e.target.value)}><option value="Point">Point</option><option value="Tap">Tap</option></select></label><label>Tipo de cartão<select value={saleCardType} onChange={e=>{setSaleCardType(e.target.value);setSaleInstallments("1");}}><option value="Debito">Débito</option><option value="Credito">Crédito</option></select></label><label>Parcelas<select value={saleInstallments} onChange={e=>setSaleInstallments(e.target.value)}>{(saleCardType==="Debito"?[1]:[1,2,3,4,5]).map(n=><option key={n} value={String(n)}>{n}x</option>)}</select></label><div className="sale-preview"><span>Taxa ({saleFeeRate ?? "não cadastrada"}%)</span><b>{saleFeeRate==null?"Consulte a taxa":money(saleFeeAmount)}</b></div></>}
            {saleProduct && <div className="sale-preview"><span>{salePayment==="Cartão"?"Valor líquido previsto":"Total da venda"}</span><b>{money(salePayment==="Cartão"?saleNetAmount:saleGross)}</b></div>}
            <button className="primary full" disabled={saving || products.length===0}><ShoppingCart size={17}/>{saving?"Registrando...":"Confirmar venda"}</button>
          </form>
          {showCustomer && quickCustomerMode && <Modal title="Cadastrar cliente" onClose={()=>{setShowCustomer(false);setQuickCustomerMode(false);}}><form className="stack" onSubmit={saveCustomer}><label>Nome<input value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})} placeholder="Nome do cliente" required/></label><label>Telefone / WhatsApp<input type="tel" value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})} placeholder="(00) 00000-0000" required/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setShowCustomer(false);setQuickCustomerMode(false);}}>Cancelar</button><button className="primary" disabled={saving}>{saving ? "Salvando..." : "Salvar e selecionar"}</button></div></form></Modal>}
        </div><div className="panel"><h3>Histórico de vendas</h3><p className="muted">Registros mais recentes</p>
          {sales.length===0?<Empty text="Nenhuma venda registrada ainda."/>:sales.map(s=><div className="history-row" key={s.id}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrders.some(order=>order.sale_id===s.id)?"Venda loja online":s.payment_method}{s.payment_method==="Cartão" && s.net_amount!=null ? " · Líquido: "+money(s.net_amount) : ""}</small></div><span className="pill">{s.sale_items?.length||1} item(ns)</span><button type="button" className="secondary small-action" disabled={saving} onClick={()=>openEditSale(s)}>Editar</button><button type="button" className="icon-btn danger" title="Excluir venda e devolver itens ao estoque" aria-label="Excluir venda" disabled={saving} onClick={()=>deleteSale(s)}><Trash2 size={17}/></button></div>)}
        </div></div>
      </section>}

      {tab==="receivables" && <section className="content"><div className="section-head"><div><h1>Contas a receber</h1><p className="muted">Acompanhe vendas no crediário e registre pagamentos totais ou parciais.</p></div></div><div className="stat-grid"><Stat icon={HandCoins} label="Em aberto" value={money(creditSales.reduce((a,s)=>a+creditBalance(s),0))} hint="Saldo total dos clientes"/><Stat icon={TrendingUp} label="Recebido neste mês" value={money(creditReceivedThisMonth)} hint="Pagamentos do crediário"/><Stat icon={ClipboardList} label="Vendas no crediário" value={creditSales.length} hint="Registros realizados"/></div><div className="panel"><h3>Vendas a prazo</h3>{creditSales.length===0?<Empty text="Nenhuma venda no crediário ainda."/>:creditSales.map(s=>{const paid=Number(creditPaidBySale[s.id]||0), balance=creditBalance(s);return <div className="history-row" key={s.id}><div><b>{s.customer_name||"Cliente"} · {money(balance)} em aberto</b><small>Venda {dateLabel(s.created_at)} · Total {money(s.total)} · Recebido {money(paid)}{s.credit_due_date?" · Vence "+dateLabel(s.credit_due_date):""}</small></div><span className="pill">{balance<=0?"Quitado":paid>0?"Parcial":"Pendente"}</span>{balance>0&&<button className="primary small-action" type="button" onClick={()=>{setCreditPaymentSale(s);setCreditPaymentForm({...creditPaymentForm,amount:balance.toFixed(2)});}}>Receber</button>}</div>})}</div>{creditPaymentSale&&<Modal title="Registrar recebimento" onClose={()=>setCreditPaymentSale(null)}><form className="stack" onSubmit={saveCreditPayment}><p className="muted">{creditPaymentSale.customer_name||"Cliente"} · Saldo: {money(creditBalance(creditPaymentSale))}</p><label>Valor recebido<input type="number" min="0.01" step="0.01" max={creditBalance(creditPaymentSale)} value={creditPaymentForm.amount} onChange={e=>setCreditPaymentForm({...creditPaymentForm,amount:e.target.value})} required/></label><label>Forma de recebimento<select value={creditPaymentForm.payment_method} onChange={e=>setCreditPaymentForm({...creditPaymentForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option><option>Outro</option></select></label><label>Data do recebimento<input type="date" value={creditPaymentForm.received_at} onChange={e=>setCreditPaymentForm({...creditPaymentForm,received_at:e.target.value})} required/></label><label>Observação (opcional)<input value={creditPaymentForm.notes} onChange={e=>setCreditPaymentForm({...creditPaymentForm,notes:e.target.value})}/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setCreditPaymentSale(null)}>Cancelar</button><button className="primary" disabled={saving}>Salvar recebimento</button></div></form></Modal>}</section>}

      {tab==="sales-history" && <section className="content"><div className="section-head"><div><h1>Vendas realizadas</h1><p className="muted">Histórico das vendas registradas na Neto Store.</p></div><button className="primary" onClick={()=>navigate("sales")}><Plus size={17}/> Nova venda</button></div><div className="panel"><h3>Histórico de vendas</h3><p className="muted">Registros mais recentes</p>{sales.length===0?<Empty text="Nenhuma venda registrada ainda."/>:sales.map(s=>{const onlineOrder=onlineOrders.find(order=>order.sale_id===s.id);return <div className="history-row" key={s.id} role="button" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>openSaleDetails(s)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openSaleDetails(s);}}}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrder?"Venda loja online":s.payment_method}{s.customer_name ? " · "+s.customer_name : ""}{onlineOrder&&s.customer_phone ? " · "+s.customer_phone : ""}{s.payment_method==="Cartão" && s.net_amount!=null ? " · Líquido: "+money(s.net_amount) : ""}</small></div><span className="pill">{s.sale_items?.length||1} item(ns)</span><button type="button" className="secondary small-action" disabled={saving} onClick={e=>{e.stopPropagation();openEditSale(s);}}>Editar</button><button type="button" className="icon-btn danger" title="Excluir venda e devolver itens ao estoque" aria-label="Excluir venda" disabled={saving} onClick={e=>{e.stopPropagation();deleteSale(s);}}><Trash2 size={17}/></button></div>})}</div></section>}

      {tab==="online-orders" && <section className="content">
        <div className="section-head"><div><h1>Pedidos online</h1><p className="muted">Veja quem comprou na loja e entre em contato para combinar a entrega.</p></div><button type="button" className="secondary" onClick={async()=>{await refreshData();setNotice("Dados da gestão atualizados.");}}><RefreshCw size={16}/> Atualizar</button></div>
        <div className="panel"><h3>Compras aprovadas</h3><p className="muted">Os pedidos aparecem aqui depois que o pagamento é confirmado.</p>
          {onlineOrders.length===0?<Empty text="Nenhum pedido online aprovado ainda."/>:onlineOrders.map(order=>{
            const digits=String(order.customer_phone||"").replace(/\D/g,"");
            const whatsapp=digits?(digits.startsWith("55")?digits:"55"+digits):"";
            return <div className="online-order-card" key={order.id}>
              <div className="online-order-top"><div><b>{order.customer_name}</b><small>{dateLabel(order.created_at)} · Pedido pago</small></div><strong>{money(order.total)}</strong></div>
              <div className="online-order-contact"><span><Contact size={15}/>{order.customer_phone||"Telefone não informado"}</span><span>{order.customer_email}</span></div>
              <div className="online-order-items">{(order.web_order_items||[]).map((item,index)=><span key={index}>{item.quantity}x {item.product_name}</span>)}</div>
              <div className="online-order-actions">{whatsapp&&<a className="primary online-order-whatsapp" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Conversar pelo WhatsApp</a>}{order.customer_email&&<a className="secondary online-order-email" href={`mailto:${order.customer_email}`}>Enviar e-mail</a>}</div>
            </div>;
          })}
        </div>
      </section>}

      {tab==="finance" && <section className="content"><div className="section-head"><div><h1>Financeiro</h1><p className="muted">Vendas, entradas, saídas e controle do dinheiro da loja.</p></div></div>
        <div className="stat-grid"><Stat icon={TrendingUp} label="Total líquido do mês" value={money(revenue)} hint="Vendas após descontos das taxas"/><Stat icon={ShoppingCart} label="Vendas no mês" value={monthSales.length} hint="Quantidade de pedidos"/><Stat icon={Wallet} label="Entradas manuais" value={money(financialMovements.filter(m=>m.movement_type==="entrada" && new Date(m.movement_date+"T12:00:00").getMonth()===new Date().getMonth()).reduce((a,m)=>a+Number(m.amount),0))} hint="Outros recebimentos"/><Stat icon={Boxes} label="Saídas manuais" value={money(financialMovements.filter(m=>m.movement_type==="saida" && new Date(m.movement_date+"T12:00:00").getMonth()===new Date().getMonth()).reduce((a,m)=>a+Number(m.amount),0))} hint="Despesas e retiradas"/></div>
        <div className="panel">
          <div className="panel-head"><div><h3>Conta Mercado Pago</h3><p className="muted">Importe recebimentos, taxas, estornos, ajustes e saques da sua conta.</p></div></div>
          <div className="form-grid">
            <label>Data inicial<input type="date" value={mpStart} onChange={e=>setMpStart(e.target.value)}/></label>
            <label>Data final<input type="date" value={mpEnd} onChange={e=>setMpEnd(e.target.value)}/></label>
          </div>
          <p className="tiny muted">A importação não altera o saldo das vendas da loja. Operações repetidas não serão duplicadas.</p>
          <div className="modal-actions">
            <button type="button" className="primary" disabled={mpBusy||!mpStart||!mpEnd||mpStart>mpEnd} onClick={()=>runMercadoPagoImport("start")}>{mpBusy?"Solicitando...":"Importar período"}</button>
            <button type="button" className="secondary" disabled={mpBusy} onClick={()=>runMercadoPagoImport("status")}>{mpBusy?"Consultando...":"Consultar / importar relatórios"}</button>
          </div>
          {mpMovements.length>0 && <div className="category-list"><b>Movimentações importadas</b>{mpMovements.map(item=><div className="history-row" key={item.id}>
            <div className="grow">
              <b style={{color:item.movement_type==="entrada"?"#a6ff76":"#ff9b91"}}>{item.movement_type==="entrada"?"+ ":"− "}{money(item.net_amount)}</b>
              <small>{item.movement_date?dateLabel(item.movement_date):"Data não informada"} · {item.operation_type||item.report_type} · {item.payment_method||"—"}{item.counterpart?" · "+item.counterpart:""}</small>
              <input aria-label="Categoria da movimentação" value={item.category||""} onChange={e=>setMpMovements(list=>list.map(x=>x.id===item.id?{...x,category:e.target.value}:x))} placeholder="Categoria"/>
              <input aria-label="Descrição da movimentação" value={item.description||""} onChange={e=>setMpMovements(list=>list.map(x=>x.id===item.id?{...x,description:e.target.value}:x))} placeholder="Descrição"/>
              <button type="button" className="secondary small-action" onClick={()=>saveMercadoPagoMovement(item)}>Salvar classificação</button>
            </div>
          </div>)}</div>}
        </div>
        <div className="panel"><div className="panel-head"><div><h3>Minhas categorias</h3><p className="muted">Cadastre categorias próprias para entradas e saídas.</p></div></div>
          <form className="stack" onSubmit={saveFinancialCategory}>
            <label>Tipo de categoria<select value={newCategoryType} onChange={e=>setNewCategoryType(e.target.value)}><option value="saida">Saída</option><option value="entrada">Entrada</option></select></label>
            <label>Nome da categoria<input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Ex.: Compra de action figures" maxLength={60} required/></label>
            <button className="secondary full" disabled={saving || !newCategory.trim()}><Plus size={16}/> Cadastrar categoria</button>
          </form>
          <div className="category-list">{["saida","entrada"].map(type=><div key={type}><b>{type==="saida"?"Categorias de saída":"Categorias de entrada"}</b>{financialCategories.filter(c=>c.category_type===type).map(c=><div className="history-row" key={c.id}><span>{c.name}</span><button type="button" className="icon-btn danger" title="Excluir categoria" onClick={()=>deleteFinancialCategory(c)}><Trash2 size={15}/></button></div>)}</div>)}</div>
        </div>
        <div className="panel"><div className="panel-head"><div><h3>Nova movimentação</h3><p className="muted">Registre compras, Pix enviados, retiradas ou outros recebimentos.</p></div></div>
          <form className="stack" onSubmit={saveMovement}>
            <label>Tipo<select value={movementForm.movement_type} onChange={e=>{const type=e.target.value;const first=financialCategories.find(c=>c.category_type===type);setMovementForm({...movementForm,movement_type:type,category:first?.name||""});}}><option value="saida">Saída de dinheiro</option><option value="entrada">Entrada de dinheiro</option></select></label>
            <label>Valor (R$)<input type="number" min="0.01" step="0.01" value={movementForm.amount} onChange={e=>setMovementForm({...movementForm,amount:e.target.value})} placeholder="0,00" required/></label>
            <label>Categoria<select value={movementForm.category} onChange={e=>setMovementForm({...movementForm,category:e.target.value})} required>{financialCategories.filter(c=>c.category_type===movementForm.movement_type).map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></label>
            <label>Descrição<input value={movementForm.description} onChange={e=>setMovementForm({...movementForm,description:e.target.value})} placeholder="Ex.: compra de carrinhos para revenda" required/></label>
            <label>Para quem? / De quem? (opcional)<input value={movementForm.recipient} onChange={e=>setMovementForm({...movementForm,recipient:e.target.value})} placeholder="Nome da pessoa ou fornecedor"/></label>
            <label>Forma de pagamento<select value={movementForm.payment_method} onChange={e=>setMovementForm({...movementForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option><option>Outro</option></select></label>
            <label>Data<input type="date" value={movementForm.movement_date} onChange={e=>setMovementForm({...movementForm,movement_date:e.target.value})} required/></label>
            <button className="primary full" disabled={saving}><Plus size={16}/>{saving?"Salvando...":"Salvar movimentação"}</button>
          </form>
        </div>
        <div className="panel"><h3>Movimentações recentes</h3><p className="muted">Últimos lançamentos manuais</p>{financialMovements.length===0?<Empty text="Nenhuma movimentação registrada ainda."/>:financialMovements.map(m=><div className="history-row" key={m.id}><div><b style={{color:m.movement_type==="entrada"?"#a6ff76":"#ff9b91"}}>{m.movement_type==="entrada"?"+ ":"− "}{money(m.amount)}</b><small>{m.movement_date.split("-").reverse().join("/")} · {m.category} · {m.payment_method}{m.recipient?" · "+m.recipient:""}<br/>{m.description}</small></div><button type="button" className="icon-btn danger" title="Excluir movimentação" onClick={()=>deleteMovement(m)}><Trash2 size={16}/></button></div>)}</div>
        <div className="panel"><h3>Vendas por forma de pagamento</h3>{["Pix","Dinheiro","Cartão","Venda loja online","Outro"].map(method=>{const total=monthSales.filter(s=>method==="Venda loja online"?onlineOrders.some(order=>order.sale_id===s.id):s.payment_method===method&&!onlineOrders.some(order=>order.sale_id===s.id)).reduce((a,s)=>a+saleNet(s),0);return <div className="payment-row" key={method}><span>{method}</span><b>{money(total)}</b></div>})}</div>
        <p className="tiny muted">Transferências entre suas próprias contas não devem ser lançadas como despesas. Taxas de cartão e conciliação Mercado Pago serão adicionadas na próxima etapa.</p>
      </section>}

      {tab==="reports" && <section className="content"><div className="section-head"><div><h1>Relatórios</h1><p className="muted">Resumo dos dados disponíveis.</p></div></div>
        <div className="panel"><h3>Desempenho dos produtos</h3><p className="muted">Margem bruta estimada por unidade, com base nos valores cadastrados.</p>
          {products.length===0?<Empty text="Cadastre produtos para gerar o relatório."/>:products.slice().sort((a,b)=>(b.price-b.cost)-(a.price-a.cost)).map(p=><div className="report-row" key={p.id}><div className="grow"><b>{p.name}</b><small>{p.stock} unidade(s) em estoque</small></div><div className="report-value"><b>{money(Number(p.price)-Number(p.cost))}</b><small>por unidade</small></div></div>)}
        </div>
        <div className="panel"><h3>Vendas recentes</h3>{sales.length===0?<Empty text="Nenhuma venda para exibir."/>:sales.map(s=><div className="history-row" key={s.id}><div><b>{money(s.total)}</b><small>{dateLabel(s.created_at)} · {onlineOrders.some(order=>order.sale_id===s.id)?"Venda loja online":s.payment_method}</small></div><span className="muted tiny">#{String(s.id).slice(0,8)}</span></div>)}</div>
      </section>}
      {selectedSale && (()=>{const onlineOrder=onlineOrders.find(order=>order.sale_id===selectedSale.id);return <Modal title="Detalhes da venda" onClose={()=>setSelectedSale(null)}><div className="stack"><div className="panel"><h3>Informações do cliente</h3><p><b>{selectedSale.customer_name||"Cliente não identificado"}</b></p><p className="muted">{selectedSale.customer_phone||"Telefone não informado"}</p><p className="muted">{selectedSale.customer_email||"E-mail não informado"}</p></div><div className="panel"><h3>Resumo da compra</h3>{(selectedSale.sale_items||[]).map((item,index)=><div className="history-row" key={item.id||index}><div><b>{item.quantity||1}x {item.products?.name||"Produto"}</b><small>Unitário: {money(item.unit_price)}</small></div><strong>{money(Number(item.unit_price||0)*Number(item.quantity||1))}</strong></div>)}<div className="payment-row"><span>Total</span><b>{money(selectedSale.total)}</b></div><div className="payment-row"><span>Data</span><b>{dateLabel(selectedSale.created_at)}</b></div><div className="payment-row"><span>Forma de pagamento</span><b>{onlineOrder?"Venda loja online":selectedSale.payment_method}</b></div><div className="payment-row"><span>Status do pagamento</span><b>{onlineOrder?.status==="paid"?"Aprovado":onlineOrder?"Pendente":"Registrado"}</b></div></div>{onlineOrder&&<div className="panel"><h3>Confirmação por e-mail</h3><p className="muted">{onlineOrder.confirmation_email_status==="sent"?"Enviado em "+(onlineOrder.confirmation_email_sent_at?new Date(onlineOrder.confirmation_email_sent_at).toLocaleString("pt-BR"):"") : onlineOrder.confirmation_email_status==="sending"?"Envio em andamento":"Ainda não enviado ou envio pendente"}</p><button type="button" className="secondary full" disabled={resendingOrderEmail||!onlineOrder.customer_email} onClick={()=>resendOrderConfirmation(onlineOrder)}>{resendingOrderEmail?"Enviando...":"Reenviar confirmação por e-mail"}</button></div>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>setSelectedSale(null)}>Fechar</button><button type="button" className="primary" onClick={()=>{setSelectedSale(null);openEditSale(selectedSale);}}>Editar venda</button></div></div></Modal>})()}
      {editingSale && <Modal title="Editar venda" onClose={()=>setEditingSale(null)}><form className="stack" onSubmit={saveSaleEdit}>
        <p className="tiny muted">Altere os valores financeiros e os dados do pagamento. Os produtos e o estoque permanecem iguais.</p>{editingSale.customer_name && <div className="panel"><b>Cliente: {editingSale.customer_name}</b>{editingSale.customer_phone && <p className="muted">Telefone: {editingSale.customer_phone}</p>}{editingSale.customer_email && <p className="muted">E-mail: {editingSale.customer_email}</p>}{editingSale.sale_items?.length>0 && <p className="muted">Produtos: {editingSale.sale_items.map(item=>(item.quantity||1)+"x "+(item.products?.name||"Produto")).join(", ")}</p>}{onlineOrders.some(order=>order.sale_id===editingSale.id) && <span className="pill">Venda realizada pela loja online</span>}</div>}
        <label>Valor bruto da venda (R$)<input type="number" min="0.01" step="0.01" value={saleEditForm.total} onChange={e=>setSaleEditForm({...saleEditForm,total:e.target.value})} required/></label>
        {onlineOrders.some(order=>order.sale_id===editingSale.id)?<label>Origem do pagamento<input value="Venda loja online" readOnly/></label>:<label>Forma de pagamento<select value={saleEditForm.payment_method} onChange={e=>setSaleEditForm({...saleEditForm,payment_method:e.target.value})}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Outro</option></select></label>}
        {saleEditForm.payment_method==="Cartão" && <><label>Maquininha<select value={saleEditForm.card_machine} onChange={e=>setSaleEditForm({...saleEditForm,card_machine:e.target.value})}><option>Point</option><option>Tap</option></select></label><label>Tipo<select value={saleEditForm.card_type} onChange={e=>setSaleEditForm({...saleEditForm,card_type:e.target.value})}><option>Débito</option><option>Crédito</option></select></label><label>Parcelas<input type="number" min="1" max="18" step="1" value={saleEditForm.installments} onChange={e=>setSaleEditForm({...saleEditForm,installments:e.target.value})}/></label><label>Taxa (%)<input type="number" min="0" step="0.01" value={saleEditForm.fee_rate} onChange={e=>setSaleEditForm({...saleEditForm,fee_rate:e.target.value})}/></label><label>Taxa descontada (R$)<input type="number" min="0" step="0.01" value={saleEditForm.fee_amount} onChange={e=>setSaleEditForm({...saleEditForm,fee_amount:e.target.value,net_amount:(Number(saleEditForm.total)-Number(e.target.value)).toFixed(2)})}/></label></>}
        <label>Valor líquido recebido (R$)<input type="number" min="0" step="0.01" value={saleEditForm.net_amount} onChange={e=>setSaleEditForm({...saleEditForm,net_amount:e.target.value})} required/></label>
        <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setEditingSale(null)}>Cancelar</button><button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar alterações"}</button></div>
      </form></Modal>}
      <footer>NETO STORE GESTÃO <span>·</span> Controle simples, loja organizada.</footer>
    </main>
  </div>;
}

function Stat({icon:Icon,label,value,hint,warn,onClick}) { const content=<><div className={`stat-icon ${warn?"warning":""}`}><Icon size={19}/></div><p>{label}</p><strong>{value}</strong><small>{hint}</small></>; return onClick ? <button type="button" className="stat-card stat-card-clickable" onClick={onClick} aria-label={`${label}. Abrir detalhes`}>{content}</button> : <div className="stat-card">{content}</div>; }
function Empty({text}) { return <div className="empty"><Package size={22}/><span>{text}</span></div>; }
function Modal({title,onClose,children}) { return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</div></div>; }
function SetupScreen() { return <div className="login-wrap"><div className="login-card setup-card"><img className="brand-logo login-logo" src="/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store" /><p className="eyebrow">PRIMEIRA CONFIGURAÇÃO</p><h1>Neto Store <span>Gestão</span></h1><p className="muted">O projeto está pronto para conectar ao banco de dados online.</p><ol><li>Crie um projeto gratuito no Supabase.</li><li>Execute o arquivo <b>supabase/schema.sql</b> no SQL Editor.</li><li>Crie seu usuário em Authentication → Users.</li><li>Copie a URL e a chave anon para um arquivo <b>.env</b>, seguindo o exemplo abaixo.</li></ol><pre>VITE_SUPABASE_URL=...{"\n"}VITE_SUPABASE_ANON_KEY=...</pre><p className="tiny muted">Depois, reinicie o servidor com <code>npm run dev</code>. Nunca coloque a chave service_role no aplicativo.</p></div></div>; }
