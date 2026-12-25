// Neto Store Nova: catálogo + detalhes interativos
const SUPABASE_URL="https://ccimldvdzvlghjfmrkyc.supabase.co";const SUPABASE_KEY=window.NETO_SUPABASE_KEY||"";const products=[];let cart=[];
const grid=document.getElementById("grid"),search=document.getElementById("search"),category=document.getElementById("category");
const analyticsVisitor=(()=>{try{let id=localStorage.getItem("neto-analytics-visitor");if(!id){id=crypto.randomUUID();localStorage.setItem("neto-analytics-visitor",id)}return id}catch{return "visitor-"+Date.now()}})();
const analyticsSession=(()=>{try{let id=sessionStorage.getItem("neto-analytics-session");if(!id){id=crypto.randomUUID();sessionStorage.setItem("neto-analytics-session",id)}return id}catch{return "session-"+Date.now()}})();
function trackStoreEvent(event_name,details={}){if(!SUPABASE_KEY)return;const payload={event_name,visitor_id:analyticsVisitor,session_id:analyticsSession,page_path:location.pathname,referrer:document.referrer?new URL(document.referrer).hostname:null,search_term:details.search_term||null,product_id:details.product_id||null,product_name:details.product_name||null,metadata:details.metadata||{}};fetch(SUPABASE_URL+"/rest/v1/store_analytics_events",{method:"POST",headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});}
trackStoreEvent("page_view");

function money(v){return Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function escapeHTML(value){return String(value??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;","'":"&#39;"}[c]))}
function canonicalCategory(value){const c=String(value||"").trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");if(/setup gamer|gamer|games|gaming|setup gaming/.test(c))return"Setup Gamer";if(/action figure|action figures|figures|bonecos/.test(c))return"Action Figures";if(/áudio|audio|fone/.test(c))return"Áudio";if(/cabos|carregadores|cabo|carregador/.test(c))return"Cabos & Carregadores";if(/ferramentas|utilidades/.test(c))return"Ferramentas & Utilidades";if(c==="tech"||c==="tecnologia")return"Tech";return String(value||"").trim()}function productCategory(p){const saved=canonicalCategory(p.category||p.categoria||p.category_name||p.categoryName||p.category_title||p.categoria_nome||p.category_slug||p.categoria_slug);if(saved)return saved;const n=(p.name||"").toLowerCase();if(/naruto|action figure|boneco|star wars|darth vader|yoda|deadpool|homem aranha|spider/.test(n))return"Action Figures";if(/ferrament|chave |alicate|parafus|furadeira|lavadora|pressão|utilidade|cozinha|casa|balança/.test(n))return"Ferramentas & Utilidades";if(/cabo|carreg|usb|adaptador|conector|power bank|fonte/.test(n))return"Cabos & Carregadores";if(/bluetooth|caixa de som|speaker|fone|earbud|auricular|headphone/.test(n))return"Áudio";if(/gamer|game|mouse|teclado|controle|headset|monitor|setup|redragon/.test(n))return"Setup Gamer";return"Tech"}
function copyFor(p){let n=p.name.toLowerCase();if(/naruto|action figure|boneco|star wars|darth vader|yoda/.test(n))return"Uma peça para quem carrega seus universos favoritos para além da tela. Destaque na coleção, decoração com personalidade e aquele detalhe que todo fã reconhece.";if(/bluetooth|adaptador|usb/.test(n))return"Pequeno no tamanho, grande na praticidade. Uma solução simples para conectar, aproveitar melhor seus equipamentos e deixar o dia a dia mais funcional.";if(/balança/.test(n))return"Mais informação para acompanhar sua rotina. Um recurso prático para observar seus dados e apoiar seus objetivos, com facilidade no uso cotidiano.";if(/mouse|teclado|headset|controle|gamer/.test(n))return"Seu setup merece um upgrade. Mais conforto, personalidade e funcionalidade para acompanhar suas partidas, tarefas e momentos de lazer.";return"Encontramos esse item pensando em funcionalidade, estilo e praticidade. Conheça os detalhes e descubra como ele pode fazer parte do seu dia a dia."}
function normalize(p){return{id:String(p.id),name:p.name,category:productCategory(p),price:Number(p.promo_price>0&&Number(p.promo_price)<Number(p.price)?p.promo_price:p.price),normal_price:Number(p.price),promo_active:Number(p.promo_price)>0&&Number(p.promo_price)<Number(p.price),tag:productCategory(p),desc:copyFor(p),image:p.image_url||((p.additional_images||[])[0]||""),images:[p.image_url,...(p.additional_images||[])].filter(Boolean)}}
async function loadProducts(){grid.innerHTML="<p>Carregando produtos...</p>";if(!SUPABASE_KEY){grid.innerHTML="<p>Configuração pública do Supabase não encontrada.</p>";return}try{const headers={apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY};let res=await fetch(SUPABASE_URL+"/rest/v1/storefront_products?select=id,name,category,price,promo_price,image_url,additional_images&order=name.asc",{headers});if(!res.ok){console.warn("Consulta com categoria e promo_price falhou; tentando sem categoria e preservando promo_price",await res.text());res=await fetch(SUPABASE_URL+"/rest/v1/storefront_products?select=id,name,price,promo_price,image_url,additional_images&order=name.asc",{headers});}if(!res.ok){console.warn("Consulta com categoria falhou; usando compatibilidade antiga",await res.text());res=await fetch(SUPABASE_URL+"/rest/v1/storefront_products?select=id,name,price,image_url,additional_images&order=name.asc",{headers});}if(!res.ok)throw new Error("Consulta do catálogo falhou: "+res.status+" "+await res.text());const rows=await res.json();products.splice(0,products.length,...rows.map(normalize));category.innerHTML='<option value="Todos">Todas categorias</option>'+["Setup Gamer","Action Figures","Áudio","Cabos & Carregadores","Ferramentas & Utilidades","Tech"].map(c=>'<option value="'+c+'">'+c+"</option>").join("");render()}catch(e){grid.innerHTML="<p>Estamos atualizando a vitrine. Tente novamente em instantes.</p>";console.error(e)}}
let catalogView="compact",offersOnly=false;function renderDailyOffers(){const target=document.getElementById("dailyOffersProducts");if(!target)return;const promos=products.filter(p=>p.promo_active);target.innerHTML=promos.map(p=>'<article class="dailyOfferCard" data-product="'+escapeHTML(p.id)+'" tabindex="0" role="button"><span class="dailyOfferBadge">OFERTA</span>'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'" loading="lazy">':'<div class="productPlaceholder">NETO</div>')+'<h3>'+escapeHTML(p.name)+'</h3><div class="dailyOfferPrices"><span class="dailyOfferOld">'+money(p.normal_price)+'</span><span class="dailyOfferNew">'+money(p.price)+'</span></div></article>').join("")||'<p class="dailyOffersEmpty">Novas ofertas em breve.</p>';target.querySelectorAll("[data-product]").forEach(card=>card.addEventListener("click",()=>showDetails(card.dataset.product)));}
function render(){let q=search.value.toLowerCase(),cat=category.value;renderDailyOffers();grid.classList.toggle("catalogLarge",catalogView==="large");grid.innerHTML=products.filter(p=>(!offersOnly||p.promo_active)&&(cat==="Todos"||canonicalCategory(p.category)===canonicalCategory(cat))&&(p.name.toLowerCase().includes(q)||p.desc.toLowerCase().includes(q))).map(p=>'<article class="product minimalistProduct" data-product="'+escapeHTML(p.id)+'" tabindex="0" role="button" aria-label="Ver detalhes de '+escapeHTML(p.name)+'"><div class="productImg">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'" loading="lazy">':'<div class="productPlaceholder">NS</div>')+'</div><div class="productInfo"><span class="productCategoryLabel">'+escapeHTML(p.category)+'</span><h3>'+escapeHTML(p.name)+'</h3><div class="price">'+(p.promo_active?'<span class="oldPrice">'+money(p.normal_price)+'</span><span class="promoPrice">'+money(p.price)+'</span><span class="promoBadge">OFERTA</span>':money(p.price))+'</div><button class="add minimalistAdd" data-add="'+escapeHTML(p.id)+'" aria-label="Adicionar '+escapeHTML(p.name)+' à sacola">＋</button></div></article>').join("")||"<p>Nenhum produto encontrado.</p>"}
function showDetails(id){let p=products.find(x=>x.id===String(id));if(!p)return;trackStoreEvent("product_view",{product_id:p.id,product_name:p.name});let modal=document.getElementById("productModal");modal.innerHTML='<div class="detailPanel"><button class="detailClose" id="detailClose" aria-label="Fechar">×</button><div class="detailVisual">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'">':'<div class="productPlaceholder">NS</div>')+'<span class="detailTag">'+escapeHTML(p.category)+' / NETO STORE</span></div><div class="detailContent"><p class="eyebrow">SELEÇÃO NETO STORE</p><h2>'+escapeHTML(p.name)+'</h2><div class="detailPrice">'+(p.promo_active?'<span class="oldPrice">'+money(p.normal_price)+'</span><span class="promoPrice">'+money(p.price)+'</span>':'<span>'+money(p.price)+'</span>')+'</div><p class="detailDescription">'+escapeHTML(p.desc)+'</p><div class="detailFeature"><span>✦</span><div><strong>Por que vale a pena?</strong><p>Uma escolha selecionada para combinar utilidade, personalidade e uma experiência de compra simples.</p></div></div><div class="detailFeature"><span>↗</span><div><strong>Compra direta</strong><p>Adicione à sua sacola e confira seu pedido antes de finalizar.</p></div></div><button class="detailAdd" data-detail-add="'+escapeHTML(p.id)+'">ADICIONAR À SACOLA — '+money(p.price)+' <span>＋</span></button></div></div>';modal.classList.add("show");modal.setAttribute("aria-hidden","false");document.body.classList.add("modalOpen")}
function closeDetails(){let modal=document.getElementById("productModal");modal.classList.remove("show");modal.setAttribute("aria-hidden","true");modal.innerHTML="";document.body.classList.remove("modalOpen")}
function add(id){let p=products.find(x=>x.id===String(id)),i=cart.find(x=>x.id===String(id));if(!p)return;i?i.qty++:cart.push({...p,qty:1});trackStoreEvent("add_to_cart",{product_id:p.id,product_name:p.name,metadata:{quantity:i?i.qty:1,price:p.price}});renderCart();toggleCart(true)}
function renderCart(){const cartCount=cart.reduce((a,b)=>a+b.qty,0);document.getElementById("count").textContent=cartCount;const headerCount=document.getElementById("headerCartCount");if(headerCount)headerCount.textContent=cartCount;document.getElementById("cartItems").innerHTML=cart.map(p=>'<div class="cartItem"><span>'+escapeHTML(p.name)+' × '+p.qty+'</span><strong>'+money(p.price*p.qty)+'</strong></div>').join("");document.getElementById("total").textContent="TOTAL: "+money(cart.reduce((a,b)=>a+b.price*b.qty,0))}
grid.addEventListener("click",event=>{const button=event.target.closest("[data-add]");if(button){event.stopPropagation();add(button.getAttribute("data-add"));return}const card=event.target.closest("[data-product]");if(card)showDetails(card.getAttribute("data-product"))});grid.addEventListener("keydown",event=>{const card=event.target.closest("[data-product]");if(card&&(event.key==="Enter"||event.key===" ")){event.preventDefault();showDetails(card.getAttribute("data-product"))}});
document.getElementById("productModal").addEventListener("click",event=>{if(event.target.id==="productModal"||event.target.closest("#detailClose"))closeDetails();const button=event.target.closest("[data-detail-add]");if(button){const id=button.getAttribute("data-detail-add");closeDetails();add(id)}});
document.querySelectorAll(".viewBtn").forEach(b=>b.addEventListener("click",()=>{catalogView=b.dataset.view;document.querySelectorAll(".viewBtn").forEach(x=>x.classList.toggle("active",x===b));render()}));let searchTrackTimer;search.addEventListener("input",()=>{render();clearTimeout(searchTrackTimer);const term=search.value.trim();if(term.length>=2)searchTrackTimer=setTimeout(()=>trackStoreEvent("search",{search_term:term.slice(0,100)}),700)});category.addEventListener("change",()=>{render();trackStoreEvent("category_filter",{metadata:{category:category.value}})});document.getElementById("cartToggle").onclick=()=>toggleCart(true);document.getElementById("closeCart").onclick=()=>toggleCart(false);document.getElementById("overlay").onclick=()=>toggleCart(false);function toggleCart(v){document.getElementById("cart").classList.toggle("open",v);document.getElementById("overlay").classList.toggle("show",v)}
document.getElementById("checkout").onclick=()=>{if(!cart.length){alert("Sua sacola está vazia.");return}trackStoreEvent("checkout_started",{metadata:{items:cart.length,quantity:cart.reduce((sum,p)=>sum+p.qty,0),total:cart.reduce((sum,p)=>sum+p.price*p.qty,0)}});openCheckoutForm()};
function openCheckoutForm(){let box=document.getElementById("checkoutForm");if(!box){box=document.createElement("div");box.id="checkoutForm";box.className="checkoutModal";box.innerHTML='<div class="checkoutPanel"><button type="button" class="checkoutClose" aria-label="Fechar">×</button><h2>Finalizar compra</h2><p>Informe seus dados para seguir ao pagamento seguro.</p><form id="mpCheckoutForm"><label>Nome completo<input name="name" required minlength="2" autocomplete="name"></label><label>WhatsApp<input name="phone" required minlength="8" autocomplete="tel"></label><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Cupom de desconto (opcional)<input name="coupon_code" type="text" maxlength="30" autocomplete="off" placeholder="Digite seu cupom"/></label><button class="cta" type="submit">PAGAR COM MERCADO PAGO</button><div class="checkoutError" role="alert"></div></form></div>';document.body.appendChild(box);box.querySelector(".checkoutClose").onclick=()=>box.remove();box.addEventListener("click",e=>{if(e.target===box)box.remove()});box.querySelector("#mpCheckoutForm").onsubmit=async e=>{e.preventDefault();const form=e.target,btn=form.querySelector("button[type=submit]"),err=form.querySelector(".checkoutError");btn.disabled=true;btn.textContent="GERANDO PAGAMENTO...";err.textContent="";const paymentTab=window.open("about:blank","_blank");try{const payload={name:form.elements.name.value,phone:form.elements.phone.value,email:form.elements.email.value,coupon_code:form.elements.coupon_code.value,analytics_visitor_id:analyticsVisitor,analytics_session_id:analyticsSession,items:cart.map(p=>({id:p.id,quantity:p.qty}))};const response=await fetch("/api/create-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok||!data.checkout_url)throw new Error(data.error||"Não foi possível iniciar o pagamento.");if(paymentTab){paymentTab.document.write("<title>Mercado Pago</title><p style='font-family:Arial;padding:24px'>Abrindo pagamento seguro...</p>");paymentTab.location.href=data.checkout_url;}else{window.location.href=data.checkout_url;return;}
 box.remove();toggleCart(false);
 const orderId=data.order_id;const monitor=document.createElement("div");monitor.id="paymentMonitor";monitor.style.cssText="position:fixed;inset:0;z-index:100000;background:#050605;color:#fff;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit";monitor.innerHTML='<div style="width:min(100%,460px);border:1px solid #333;border-radius:22px;background:#111;padding:28px;text-align:center"><div style="font-size:36px;color:#a3ff00">↻</div><h2 id="pmHeading">Aguardando confirmação do Mercado Pago</h2><p id="pmMessage" style="color:#bbb;line-height:1.6">Conclua o pagamento na aba do Mercado Pago. Esta página continuará verificando automaticamente.</p><div id="pmActions"></div></div>';document.body.appendChild(monitor);const pmH=monitor.querySelector("#pmHeading"),pmM=monitor.querySelector("#pmMessage"),pmA=monitor.querySelector("#pmActions");let resolved=false;
 for(let attempt=0;attempt<90&&!resolved;attempt++){try{const st=await fetch("/api/order-status?order_id="+encodeURIComponent(orderId));if(st.ok){const d=await st.json();if(d.status==="paid"){resolved=true;try{if(paymentTab&&!paymentTab.closed)paymentTab.close();}catch(closeError){console.warn("Não foi possível fechar a aba do Mercado Pago automaticamente",closeError);}pmH.textContent="Pagamento confirmado!";pmM.textContent="O Mercado Pago confirmou o pagamento. Seu pedido está registrado na Neto Store.";pmA.innerHTML='<button id="pmDone" style="background:#a3ff00;color:#111;font-weight:900;border:0;padding:15px 22px;border-radius:12px;margin-top:14px">CONTINUAR NA LOJA</button>';monitor.querySelector("#pmDone").onclick=()=>monitor.remove();cart=[];renderCart();break;}if(d.status==="not_paid"){resolved=true;pmH.textContent="Pagamento não aprovado";pmM.textContent="O Mercado Pago informou que o pagamento não foi aprovado. Você pode tentar novamente.";pmA.innerHTML='<button id="pmRetry" style="background:#a3ff00;color:#111;font-weight:900;border:0;padding:15px 22px;border-radius:12px;margin-top:14px">TENTAR NOVAMENTE</button><button id="pmBack" style="display:block;background:transparent;color:#a3ff00;border:1px solid #444;padding:12px 22px;border-radius:12px;margin:12px auto">VOLTAR</button>';monitor.querySelector("#pmRetry").onclick=()=>{monitor.remove();openCheckoutForm()};monitor.querySelector("#pmBack").onclick=()=>monitor.remove();break;}}}catch{}await new Promise(r=>setTimeout(r,3000));}
 if(!resolved){pmH.textContent="Pagamento ainda não confirmado";pmM.textContent="O Mercado Pago ainda não confirmou o pagamento. Se você concluiu o Pix, aguarde a atualização. Se não concluiu, pode fechar a aba de pagamento e tentar novamente.";pmA.innerHTML='<button id="pmReturn" style="background:#a3ff00;color:#111;font-weight:900;border:0;padding:15px 22px;border-radius:12px;margin-top:14px">VOLTAR À LOJA</button>';monitor.querySelector("#pmReturn").onclick=()=>monitor.remove();}}catch(error){err.textContent=error.message;btn.disabled=false;btn.textContent="PAGAR COM MERCADO PAGO"}}}box.classList.add("show");box.querySelector("input")?.focus()}
const menu=document.getElementById("menuToggle");const nav=document.querySelector("header nav");if(menu&&nav){menu.setAttribute("aria-expanded","false");menu.onclick=()=>{const open=nav.classList.toggle("menu-open");menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Fechar menu":"Abrir menu");menu.textContent=open?"×":"☰";};nav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{nav.classList.remove("menu-open");menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Abrir menu");menu.textContent="☰";}));}
// Retorno do checkout: verifica confirmação real e oferece contato pelo WhatsApp.
(async()=>{
 const params=new URLSearchParams(window.location.search), paidReturn=params.get("pagamento"), orderId=params.get("pedido")||params.get("external_reference");
 if(!orderId || (paidReturn && paidReturn!=="sucesso" && params.get("status")!=="approved" && params.get("collection_status")!=="approved"))return;
 if(params.get("external_reference") && !params.get("pedido")){window.location.replace("/pagamento-confirmado.html?pedido="+encodeURIComponent(orderId));return;}
 const screen=document.createElement("div");screen.id="paymentReturnScreen";screen.style.cssText="position:fixed;inset:0;z-index:99999;background:#050605;color:#fff;display:flex;align-items:center;justify-content:center;padding:22px;font-family:inherit";
 screen.innerHTML='<div style="width:min(100%,440px);border:1px solid #333;border-radius:22px;background:#111;padding:28px;text-align:center;box-shadow:0 20px 70px #000"><div style="font-size:42px;color:#a3ff00;margin-bottom:12px">✓</div><h1 style="font-size:26px;margin:0 0 10px">Verificando pagamento</h1><p id="paymentReturnText" style="color:#bbb;line-height:1.6">Estamos confirmando seu pagamento com segurança. Aguarde alguns instantes.</p><div id="paymentReturnActions"></div></div>';
 document.body.appendChild(screen);
 const textEl=screen.querySelector("#paymentReturnText"),actions=screen.querySelector("#paymentReturnActions");
 const wa="5532998249327";
 for(let attempt=0;attempt<40;attempt++){
  try{const r=await fetch("/api/order-status?order_id="+encodeURIComponent(orderId));if(r.ok){const data=await r.json();if(data.status==="paid"){
   textEl.innerHTML="Pagamento confirmado! Seu pedido foi recebido pela Neto Store. Em breve entraremos em contato para combinar a entrega.";
   const msg="Olá! Meu pagamento na Neto Store foi confirmado. Meu pedido: "+orderId+". Gostaria de combinar a entrega.";
   actions.innerHTML='<a href="https://wa.me/'+wa+'?text='+encodeURIComponent(msg)+'" style="display:block;margin-top:20px;background:#a3ff00;color:#111;font-weight:900;text-decoration:none;padding:16px 18px;border-radius:12px;letter-spacing:1px">FALAR COM A NETO STORE NO WHATSAPP</a><p style="font-size:12px;color:#777;margin-top:14px">Pedido '+orderId+'</p><button id="closePaymentReturn" style="margin-top:14px;background:transparent;color:#aaa;border:1px solid #444;border-radius:10px;padding:10px 16px">Voltar à loja</button>';
   screen.querySelector("#closePaymentReturn").onclick=()=>{screen.remove();history.replaceState(null,"",window.location.pathname);};return;
  }else if(data.status==="pending_payment"){textEl.textContent="Estamos aguardando a confirmação do Mercado Pago. Esta página continuará verificando automaticamente.";}}
  }catch{}
  await new Promise(resolve=>setTimeout(resolve,3000));
 }
 textEl.textContent="Ainda não recebemos a confirmação automática. Se você já pagou, entre em contato conosco pelo WhatsApp e informe o número do pedido.";
 const msg="Olá! Fiz o pagamento na Neto Store e gostaria de confirmar meu pedido: "+orderId+".";
 actions.innerHTML='<a href="https://wa.me/'+wa+'?text='+encodeURIComponent(msg)+'" style="display:block;margin-top:20px;background:#a3ff00;color:#111;font-weight:900;text-decoration:none;padding:16px;border-radius:12px">CONTATAR A NETO STORE NO WHATSAPP</a><p style="font-size:12px;color:#777;margin-top:14px">Pedido '+orderId+'</p><button id="closePaymentReturn" style="margin-top:14px;background:transparent;color:#aaa;border:1px solid #444;border-radius:10px;padding:10px 16px">Voltar à loja</button>';
 screen.querySelector("#closePaymentReturn").onclick=()=>{screen.remove();history.replaceState(null,"",window.location.pathname);};
})();

loadProducts();renderCart();
// Showcase carousel: on desktop show 3 and shift one card (1-2-3, 2-3-4, 3-4-5); then loop
(()=>{const track=document.querySelector('.showcaseTrack');if(!track)return;const cards=[...track.querySelectorAll('.showcaseCard')];let index=0,pauseUntil=0;function desktop(){return window.matchMedia('(min-width:701px)').matches;}function step(){return cards[0].getBoundingClientRect().width+(parseFloat(getComputedStyle(track).gap)||0);}function position(){track.scrollTo({left:index*step(),behavior:'smooth'});}function advance(dir=1){if(desktop()){index+=dir;if(index>cards.length-3)index=0;if(index<0)index=cards.length-3;position();}else{const max=track.scrollWidth-track.clientWidth;track.scrollTo({left:dir>0?(track.scrollLeft>=max-5?0:track.scrollLeft+step()):(track.scrollLeft<=5?max:track.scrollLeft-step()),behavior:'smooth'});}pauseUntil=Date.now()+7000;}document.querySelector('.showcaseNext')?.addEventListener('click',()=>advance(1));document.querySelector('.showcasePrev')?.addEventListener('click',()=>advance(-1));track.addEventListener('touchstart',()=>pauseUntil=Date.now()+7000,{passive:true});track.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){track.dataset.drag='1';track.dataset.startX=e.clientX;track.dataset.startScroll=track.scrollLeft;track.style.cursor='grabbing';pauseUntil=Date.now()+7000}});track.addEventListener('pointermove',e=>{if(track.dataset.drag==='1'&&e.pointerType==='mouse')track.scrollLeft=Number(track.dataset.startScroll)-(e.clientX-Number(track.dataset.startX));});['pointerup','pointercancel','pointerleave'].forEach(ev=>track.addEventListener(ev,()=>{track.dataset.drag='0';track.style.cursor=''}));setInterval(()=>{if(Date.now()>=pauseUntil)advance(1);},5000);})();
// Theme switch (dark/light) and contact anchor in dropdown
(()=>{const btn=document.getElementById('themeToggle');const apply=t=>{document.body.classList.toggle('light-theme',t==='light');if(btn){btn.textContent=t==='light'?'☾':'☀';btn.setAttribute('aria-label',t==='light'?'Ativar tema escuro':'Ativar tema claro');}};let saved='dark';try{saved=localStorage.getItem('netostore-theme')||'dark'}catch(e){}apply(saved);if(btn)btn.addEventListener('click',()=>{const next=document.body.classList.contains('light-theme')?'dark':'light';apply(next);try{localStorage.setItem('netostore-theme',next)}catch(e){}});const nav=document.querySelector('header nav'),menu=document.getElementById('menuToggle');if(nav&&menu){nav.querySelectorAll('a[href="#contato"]').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('menu-open');menu.textContent='☰';menu.setAttribute('aria-expanded','false')}));}})();

(()=>{const cta=document.getElementById("showOffers");if(cta)cta.addEventListener("click",()=>{offersOnly=true;search.value="";category.value="Todos";render();document.getElementById("vitrine")?.scrollIntoView({behavior:"smooth",block:"start"});});})();


/* Ações dos controles do cabeçalho reconstruído */
(()=> {
 const headerCart=document.getElementById("netoHeaderCart");
 const headerSearch=document.getElementById("netoHeaderSearch");
 const headerMenu=document.getElementById("netoHeaderMenu");
 const headerCep=document.getElementById("netoHeaderCep");
 const searchField=document.getElementById("search");
 const shortcuts=document.querySelector(".categoryShortcuts");
 headerCart?.addEventListener("click",()=>document.getElementById("cartToggle")?.click());
 headerSearch?.addEventListener("click",()=>{searchField?.scrollIntoView({behavior:"smooth",block:"center"});searchField?.focus({preventScroll:true});});
 headerMenu?.addEventListener("click",()=>{shortcuts?.scrollIntoView({behavior:"smooth",block:"start"});});
 headerCep?.addEventListener("click",()=>{
   const value=prompt("Digite seu CEP (8 números):");
   if(value===null)return;
   const cep=value.replace(/\D/g,"").slice(0,8);
   if(cep.length!==8){alert("Digite um CEP válido com 8 números.");return;}
   headerCep.textContent=cep.replace(/^(\d{5})(\d{3})$/,"$1-$2");
   try{localStorage.setItem("netostore-cep",cep)}catch(e){}
 });
 try{const saved=localStorage.getItem("netostore-cep");if(saved&&saved.length===8&&headerCep)headerCep.textContent=saved.replace(/^(\d{5})(\d{3})$/,"$1-$2")}catch(e){}
})();


/* NETO STORE - POPUP PROMOCIONAL RECONSTRUÍDO */
(()=> {
 const style=document.createElement("style");
 style.textContent=`
 #netoPromoOverlay{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;visibility:hidden;transition:opacity .22s ease,visibility .22s ease}
 #netoPromoOverlay.is-open{opacity:1;visibility:visible}
 #netoPromoCard{position:relative;isolation:isolate;width:min(94vw,780px);max-height:calc(100dvh - 24px);overflow:auto;scrollbar-width:thin;scrollbar-color:#55e900 #080908;box-sizing:border-box;padding:22px 42px 26px;color:#f6f6f6;background:radial-gradient(ellipse at 50% 38%,#071006 0%,#030503 68%);border:0!important;outline:0!important;border-radius:32px;box-shadow:0 0 18px #55e90055,0 0 65px #000;font-family:Manrope,Arial,sans-serif}
 #netoPromoCard>*:not(.np-geometry-frame){position:relative;z-index:1}
 .np-geometry-frame{position:absolute;display:block;z-index:0;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;opacity:1;mix-blend-mode:screen;filter:drop-shadow(0 0 7px #55f000)}
 #netoPromoClose{position:absolute;right:34px;top:34px;width:48px;height:48px;border:2px solid #6af000;background:#050805;color:#fff;border-radius:50%;font-size:39px;line-height:1;cursor:pointer;z-index:5}
 .np-logo-wrap{height:132px;display:flex;align-items:center;justify-content:center;margin:-4px 0 4px}
 .np-logo{width:205px;height:100%;max-height:132px;object-fit:contain;filter:drop-shadow(0 0 12px #58e90066)}
 .np-head{display:grid;grid-template-columns:minmax(0,40%) minmax(0,1fr);gap:22px;align-items:center;margin:0 0 22px;padding:0 0 8px}
 .np-present{height:285px;display:grid;place-items:center;overflow:visible;min-width:0}
 .np-gift-img{width:132%;max-width:350px;height:100%;object-fit:contain;display:block;background:transparent;filter:drop-shadow(0 0 16px #48f00055)}
 .np-copy{min-width:0}
 #netoPromoEyebrow{display:block;margin:0 0 14px;color:#5df000;font-size:clamp(17px,2.2vw,25px);font-weight:850;letter-spacing:1.6px;text-transform:uppercase}
 #netoPromoTitle{margin:0 0 14px;font-size:clamp(38px,5vw,68px);line-height:1.02;letter-spacing:-1.6px;font-weight:950;text-transform:uppercase;color:#f4f4f4}
 #netoPromoTitle em{display:block;font-style:italic;color:#65ef00;font-size:1.08em}
 #netoPromoIntro{margin:0;color:#f2f2f2;font-size:clamp(20px,2.55vw,29px);line-height:1.27;font-weight:450}
 #netoPromoIntro strong{color:#69f000;font-weight:900}
 #netoPromoForm{display:grid;gap:13px;margin:0}
 #netoPromoForm>label:not(#netoPromoConsent){display:flex;align-items:center;gap:18px;min-height:70px;padding:0 22px;box-sizing:border-box;border:2px solid #64e900;border-radius:22px;background:rgba(5,9,5,.72);box-shadow:inset 0 0 12px #55e90008}
 .np-icon{flex:0 0 36px;display:grid;place-items:center;color:#68f000;font-size:33px;line-height:1}
 #netoPromoForm input:not([type=checkbox]){width:100%;min-width:0;min-height:64px;padding:8px 0;border:0;outline:0;background:transparent;color:#fff;font:inherit;font-size:25px;box-shadow:none}
 #netoPromoForm input:not([type=checkbox])::placeholder{color:#bdbdbd;opacity:1}
 #netoPromoForm>label:focus-within{box-shadow:0 0 0 2px #58e90033,0 0 14px #58e90033}
 #netoPromoConsent{display:flex!important;align-items:flex-start;gap:14px!important;margin:2px 0 0;padding:0 10px;color:#ddd!important;font-size:clamp(13px,1.55vw,17px)!important;line-height:1.4!important;font-weight:500!important}
 #netoPromoConsent input{flex:0 0 22px;width:22px;height:22px;min-height:22px;margin:2px 0 0;accent-color:#58e900}
 #netoPromoSubmit{display:block;width:100%;padding:0;margin:8px 0 0;border:0;background:transparent;cursor:pointer;line-height:0}
 #netoPromoSubmit img{display:block;width:100%;height:auto;max-height:142px;object-fit:contain;filter:drop-shadow(0 0 12px #58e90066)}
 #netoPromoSubmit:disabled{opacity:.65;cursor:wait}
 #netoPromoError{color:#ff9a9a;font-size:13px;line-height:1.4;margin:0}
 .np-benefits{display:flex;justify-content:center;align-items:center;gap:18px;margin:20px 0 0;color:#f1f1f1;font-size:clamp(13px,1.55vw,18px);flex-wrap:wrap}
 .np-benefits span{white-space:nowrap;display:flex;align-items:center;gap:10px}
 .np-benefits span:before{content:"✓";display:grid;place-items:center;width:29px;height:29px;border:2px solid #61ed00;border-radius:50%;color:#61ed00;font-weight:900;font-size:18px}
 .np-benefits b{height:34px;width:2px;background:#58e900}
 .np-legal{position:relative;z-index:1;text-align:center;color:#929292;font-size:14px;line-height:1.35;margin:14px 0 0}
 #netoPromoSuccess{text-align:center;padding:25px 0 4px}
 #netoPromoSuccess h3{font-size:clamp(25px,4vw,42px);color:#7dff1a;margin:0 0 12px}
 #netoPromoSuccess p{font-size:17px;line-height:1.5;color:#ddd}
 #netoPromoCode{display:flex;align-items:center;justify-content:center;gap:10px;margin:18px 0;padding:15px;border:1px dashed #58e900;border-radius:14px;background:#111;font-size:22px;font-weight:900;letter-spacing:1px;color:#7dff1a;overflow-wrap:anywhere}
 #netoPromoCopy,#netoPromoDone{border:0;background:#65ed00;color:#080908;border-radius:12px;padding:13px 17px;font-weight:900;cursor:pointer}
 #netoPromoDone{width:100%;min-height:52px}
 @media(max-width:700px){
  #netoPromoOverlay{padding:7px;align-items:center}
  #netoPromoCard{width:min(96vw,620px);max-height:calc(100dvh - 14px);padding:18px 23px 20px;border-radius:28px}
  #netoPromoClose{right:24px;top:25px;width:40px;height:40px;font-size:32px}
  .np-logo-wrap{height:112px;margin:0 0 5px}.np-logo{width:195px;max-height:112px}
  .np-head{grid-template-columns:minmax(0,38%) minmax(0,1fr);gap:12px;margin:0 0 17px;padding:0}
  .np-present{height:220px}.np-gift-img{width:155%;max-width:280px}
  #netoPromoEyebrow{font-size:clamp(13px,3.2vw,19px);letter-spacing:1px;margin-bottom:10px}
  #netoPromoTitle{font-size:clamp(29px,7vw,45px);letter-spacing:-.7px;margin-bottom:10px}
  #netoPromoIntro{font-size:clamp(16px,4.15vw,23px);line-height:1.27}
  #netoPromoForm{gap:10px}
  #netoPromoForm>label:not(#netoPromoConsent){min-height:62px;padding:0 15px;border-radius:17px;border-width:1.5px;gap:12px}
  .np-icon{flex-basis:30px;font-size:28px}
  #netoPromoForm input:not([type=checkbox]){min-height:58px;font-size:20px}
  #netoPromoConsent{font-size:12px!important;gap:11px!important;padding:0 3px}
  #netoPromoConsent input{width:20px;height:20px;flex-basis:20px}
  #netoPromoSubmit{margin-top:4px}#netoPromoSubmit img{max-height:112px}
  .np-benefits{gap:10px;margin:15px 0 0;font-size:clamp(10px,2.65vw,14px)}
  .np-benefits span{gap:6px}.np-benefits span:before{width:22px;height:22px;font-size:14px;border-width:1.5px}
  .np-benefits b{height:23px;width:1px}
  .np-legal{font-size:11px;margin:10px 0 0}
 }
 @media(max-width:420px){
  #netoPromoCard{padding:14px 15px 16px;border-radius:25px}
  #netoPromoClose{right:19px;top:19px;width:42px;height:42px;font-size:34px}
  .np-logo-wrap{height:138px}.np-logo{width:265px;max-height:138px}
  .np-head{grid-template-columns:40% minmax(0,1fr);gap:8px;margin-bottom:13px}
  .np-present{height:245px}.np-gift-img{width:170%;max-width:340px}
  #netoPromoEyebrow{font-size:11px;letter-spacing:.5px;margin-bottom:7px}
  #netoPromoTitle{font-size:clamp(23px,6.2vw,29px);margin-bottom:7px}
  #netoPromoIntro{font-size:clamp(13px,3.65vw,16px)}
  #netoPromoForm>label:not(#netoPromoConsent){min-height:52px;padding:0 10px;gap:9px;border-radius:14px}
  #netoPromoForm input:not([type=checkbox]){min-height:48px;font-size:16px}
  .np-icon{flex-basis:35px;font-size:32px}
  #netoPromoConsent{font-size:10px!important;gap:8px!important}
  #netoPromoConsent input{width:27px;height:27px;flex-basis:27px}
  #netoPromoSubmit img{max-height:106px}
  .np-benefits{font-size:9px;gap:5px;margin-top:10px}
  .np-benefits span{gap:5px}.np-benefits span:before{width:27px;height:27px;font-size:17px;border-width:1.5px}
  .np-benefits b{height:18px}.np-legal{font-size:9px;margin-top:7px}
 }
 @media(max-width:360px){
  #netoPromoCard{padding:12px 12px 14px}
  .np-logo-wrap{height:120px}.np-logo{width:225px;max-height:120px}
  .np-head{grid-template-columns:40% minmax(0,1fr);gap:7px}
  .np-present{height:215px}.np-gift-img{max-width:290px}
  #netoPromoTitle{font-size:22px}#netoPromoIntro{font-size:12px}
  .np-benefits{font-size:8px;gap:4px}.np-benefits span:before{width:24px;height:24px;font-size:15px}
 }
 @media(max-height:760px) and (min-width:701px){
  #netoPromoCard{padding-top:10px;padding-bottom:14px}
  .np-logo-wrap{height:100px}.np-logo{max-height:100px}
  .np-present{height:210px}#netoPromoSubmit img{max-height:95px}
  .np-benefits{margin-top:12px}
 }
 @media(prefers-reduced-motion:reduce){#netoPromoOverlay{transition:none}}
`;
 document.head.appendChild(style);
 let settings=null,opened=false;
 const close=()=>{const overlay=document.getElementById("netoPromoOverlay");if(!overlay)return;overlay.classList.remove("is-open");overlay.setAttribute("aria-hidden","true");document.body.style.overflow="";try{sessionStorage.setItem("neto-promo-popup-dismissed","1")}catch(e){}};
 const escapeText=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const giftSVG='<img class="np-gift-img" src="assets/02_presente_desconto.png" alt="Presente verde com etiqueta de desconto"/>';
 async function show(){
  if(opened)return;opened=true;
  const overlay=document.createElement("div");overlay.id="netoPromoOverlay";overlay.setAttribute("aria-hidden","true");
  overlay.innerHTML='<section id="netoPromoCard" role="dialog" aria-modal="true" aria-labelledby="netoPromoTitle"><img class="np-geometry np-geometry-frame" src="assets/01_linhas_geometricas_neon.png?v=20261216-1" alt="" aria-hidden="true"/><button type="button" id="netoPromoClose" aria-label="Fechar popup">×</button><div class="np-logo-wrap"><img class="np-logo" src="assets/a_high_resolution_clean_png_style_logo_on_a_trans.png" alt="Neto Store"/></div><div class="np-head"><div class="np-present" aria-hidden="true">'+giftSVG+'</div><div class="np-copy"><p id="netoPromoEyebrow">DESCONTO EXCLUSIVO</p><h2 id="netoPromoTitle">DESCONTO <em>'+escapeText(settings.discount_percent)+'% OFF!</em></h2><p id="netoPromoIntro">Cadastre-se e receba um cupom de <strong>'+escapeText(settings.discount_percent)+'% OFF</strong> na sua primeira compra!</p></div></div><form id="netoPromoForm"><label><span class="np-icon">♙</span><input name="full_name" autocomplete="name" required minlength="3" maxlength="120" placeholder="Nome completo"/></label><label><span class="np-icon">✉</span><input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="E-mail"/></label><label><span class="np-icon">◉</span><input name="phone" type="tel" autocomplete="tel" required minlength="8" maxlength="30" placeholder="Telefone (WhatsApp)"/></label><label id="netoPromoConsent"><input name="marketing_consent" type="checkbox" required/><span>Concordo em receber ofertas e novidades da Neto Store por e-mail ou WhatsApp. Posso cancelar esse consentimento quando quiser. Consulte nossa política de privacidade.</span></label><p id="netoPromoError" role="alert"></p><button id="netoPromoSubmit" type="submit" aria-label="Quero meu cupom"><img src="assets/03_botao_quero_meu_cupom.png" alt="QUERO MEU CUPOM"/></button></form><div class="np-benefits"><span>Ofertas exclusivas</span><b></b><span>Lançamentos</span><b></b><span>Promoções no WhatsApp</span></div><p class="np-legal">Cadastro gratuito · Desconto sujeito às condições da loja</p></section>';
  document.body.appendChild(overlay);document.body.style.overflow="hidden";requestAnimationFrame(()=>{overlay.classList.add("is-open");overlay.setAttribute("aria-hidden","false")});
  overlay.addEventListener("click",e=>{if(e.target===overlay)close()});overlay.querySelector("#netoPromoClose").addEventListener("click",close);
  overlay.querySelector("#netoPromoForm").addEventListener("submit",async e=>{
   e.preventDefault();const form=e.currentTarget,submit=form.querySelector("#netoPromoSubmit"),error=form.querySelector("#netoPromoError");submit.disabled=true;submit.textContent="ENVIANDO...";error.textContent="";
   const payload={full_name:form.elements.full_name.value,email:form.elements.email.value,phone:form.elements.phone.value,marketing_consent:form.elements.marketing_consent.checked};
   try{const response=await fetch("/api/promo-signup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Não foi possível concluir seu cadastro.");
    overlay.querySelector("#netoPromoCard").innerHTML='<button type="button" id="netoPromoClose" aria-label="Fechar popup">×</button><div id="netoPromoSuccess"><img class="np-logo" src="assets/logo-neto-header.svg" alt="Neto Store"/><h3>Seu desconto está liberado!</h3><p>Use o cupom abaixo na sua compra e aproveite <strong>'+escapeText(data.discount_percent)+'% de desconto</strong>.</p><div id="netoPromoCode"><span>'+escapeText(data.coupon_code)+'</span><button type="button" id="netoPromoCopy">COPIAR</button></div><p>Guarde esse código para aplicar no pedido.</p><button type="button" id="netoPromoDone">CONTINUAR COMPRANDO</button></div>';
    overlay.querySelector("#netoPromoClose").addEventListener("click",close);overlay.querySelector("#netoPromoDone").addEventListener("click",close);overlay.querySelector("#netoPromoCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(data.coupon_code);overlay.querySelector("#netoPromoCopy").textContent="COPIADO!";}catch(e){const range=document.createRange();range.selectNodeContents(overlay.querySelector("#netoPromoCode span"));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);overlay.querySelector("#netoPromoCopy").textContent="SELECIONADO";}});
   }catch(err){error.textContent=err.message||"Erro ao cadastrar. Tente novamente.";submit.disabled=false;submit.textContent="QUERO MEU CUPOM";}
  });
 }
 fetch("/api/promo-signup",{method:"GET",headers:{"Accept":"application/json"}}).then(r=>r.ok?r.json():null).then(data=>{settings=data;if(!settings?.active)return;let dismissed=false;try{dismissed=sessionStorage.getItem("neto-promo-popup-dismissed")==="1"}catch(e){}if(!dismissed)setTimeout(show,6500)}).catch(()=>{});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
})();
