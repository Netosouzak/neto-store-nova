import React,{useEffect,useMemo,useState} from "react";
import {ShoppingBag,ShoppingCart,Plus,Minus,ArrowLeft,LoaderCircle,CheckCircle2,Instagram,Share2} from "lucide-react";
const brl=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(n||0));
export default function Loja(){
 const [products,setProducts]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [cart,setCart]=useState({}),[name,setName]=useState(""),[phone,setPhone]=useState(""),[email,setEmail]=useState("");
 const [checkout,setCheckout]=useState(false),[busy,setBusy]=useState(false),[cartPage,setCartPage]=useState(false);
 const [galleryProduct,setGalleryProduct]=useState(null),[galleryIndex,setGalleryIndex]=useState(0),[shareStatus,setShareStatus]=useState("");
 const shareStore=async()=>{const url="https://neto-store-gestao-app.vercel.app/loja";try{if(navigator.share){await navigator.share({title:"Neto Store",text:"Confira os produtos da Neto Store!",url});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);setShareStatus("Link copiado!");setTimeout(()=>setShareStatus(""),2500);}else{window.prompt("Copie o link da loja:",url);}}catch(e){if(e.name!=="AbortError")setShareStatus("Não foi possível compartilhar agora.");}};
 useEffect(()=>{fetch("/api/catalog").then(r=>r.json().then(d=>{if(!r.ok)throw new Error(d.error);setProducts(d.products||[])})).catch(e=>setError(e.message||"Não foi possível carregar o catálogo.")).finally(()=>setLoading(false))},[]);
 const cartItems=useMemo(()=>Object.entries(cart).map(([id,quantity])=>({product:products.find(p=>p.id===id),quantity})).filter(x=>x.product),[cart,products]);
 const salePrice=p=>Number(p.promo_price>0&&p.promo_price<p.price?p.promo_price:p.price);
 const total=cartItems.reduce((s,x)=>s+salePrice(x.product)*x.quantity,0);
 const count=cartItems.reduce((s,x)=>s+x.quantity,0);
 const change=(id,delta)=>setCart(old=>{const next={...old},value=(next[id]||0)+delta;if(value<=0)delete next[id];else next[id]=value;return next});
 const addToCart=id=>{change(id,1);setCheckout(false);setCartPage(true)};
 async function pay(e){
  e.preventDefault();if(!cartItems.length||busy)return;
  setBusy(true);setError("");
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
   const r=await fetch("/api/create-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,phone,email,items:cartItems.map(x=>({id:x.product.id,quantity:x.quantity}))}),signal:controller.signal});
   const data=await r.json();if(!r.ok)throw new Error(data.error||"Não foi possível iniciar o pagamento.");
   if(!data.checkout_url)throw new Error("O Mercado Pago não retornou o link de pagamento.");
   window.location.assign(data.checkout_url);
  }catch(e){setError(e.name==="AbortError"?"A solicitação demorou demais. Nenhuma nova tentativa de pagamento foi iniciada automaticamente. Confira o pedido antes de tentar novamente.":e.message||"Erro ao iniciar pagamento.");setBusy(false)}
  finally{clearTimeout(timeout)}
 }
 const payment=new URLSearchParams(window.location.search).get("pagamento");
 return <div className="storefront">
  <header className="storefront-header"><div className="storefront-brand"><img className="storefront-logo" src="/neto-store-logo.svg" alt="Neto Store" /><div><b>NETO STORE</b><small>TECNOLOGIA • UTILIDADES • PRESENTES</small></div></div><nav className="storefront-header-links" aria-label="Links da loja"><a className="storefront-instagram-link" href="https://www.instagram.com/dunetostore/" target="_blank" rel="noopener noreferrer" aria-label="Instagram da Neto Store"><Instagram size={19}/><span>@dunetostore</span></a><button type="button" className="storefront-share-link" onClick={shareStore}><Share2 size={17}/><span>Compartilhar loja</span></button><a className="storefront-admin-link" href="/">Área da loja</a></nav>{shareStatus&&<div className="storefront-share-status" role="status">{shareStatus}</div>}</header>
  <main className="storefront-main">
   {payment&&<div className="storefront-alert">{payment==="sucesso"?"Pagamento em processamento. A confirmação será atualizada após o retorno do Mercado Pago.":payment==="pendente"?"Seu pagamento está pendente de confirmação.":"Não foi possível concluir o pagamento. Você pode tentar novamente."}</div>}
   {cartPage?<section className="storefront-cart-page">
    <div className="storefront-cart-page-head"><button type="button" className="storefront-back" onClick={()=>{setCartPage(false);setCheckout(false)}}><ArrowLeft size={17}/> Continuar comprando</button><p>SEU PEDIDO</p><h1>Meu carrinho</h1><small>Confira seus produtos e escolha como deseja continuar.</small></div>
    {cartItems.length===0?<div className="storefront-empty">Seu carrinho está vazio.<button type="button" className="storefront-main-btn" onClick={()=>setCartPage(false)}>Ver produtos</button></div>:<>
     <div className="storefront-cart-page-items">{cartItems.map(x=><div className="storefront-cart-page-item" key={x.product.id}>
      {x.product.image_url?<img src={x.product.image_url} alt={x.product.name}/>:<div className="storefront-cart-page-placeholder"><ShoppingBag size={20}/></div>}
      <div className="storefront-cart-page-info"><b>{x.product.name}</b><strong>{brl(salePrice(x.product))}{x.product.promo_price>0&&x.product.promo_price<x.product.price&&<small className="storefront-old-price">{brl(x.product.price)}</small>}</strong><div className="storefront-qty"><button type="button" onClick={()=>change(x.product.id,-1)}><Minus size={15}/></button><b>{x.quantity}</b><button type="button" onClick={()=>change(x.product.id,1)} disabled={x.quantity>=Math.min(20,x.product.stock)}><Plus size={15}/></button></div></div>
      <b className="storefront-cart-page-subtotal">{brl(x.quantity*salePrice(x.product))}</b>
     </div>)}</div>
     <div className="storefront-cart-page-total"><span>Total do pedido</span><strong>{brl(total)}</strong></div>
     {!checkout?<div className="storefront-cart-page-actions"><button type="button" className="storefront-main-btn" onClick={()=>setCheckout(true)}>Finalizar compra <CheckCircle2 size={18}/></button><button type="button" className="storefront-continue-btn" onClick={()=>setCartPage(false)}>Continuar comprando</button></div>:
      <form className="storefront-form storefront-cart-form" onSubmit={pay}><h2>Seus dados</h2><label>Seu nome<input value={name} onChange={e=>setName(e.target.value)} required minLength="2" placeholder="Nome completo"/></label><label>WhatsApp / telefone<input value={phone} onChange={e=>setPhone(e.target.value)} required minLength="8" placeholder="(00) 00000-0000"/></label><label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="seuemail@exemplo.com"/></label><p>Você será direcionado ao ambiente seguro do Mercado Pago para concluir o pagamento.</p>{error&&<div className="storefront-error">{error}</div>}<button className="storefront-main-btn" disabled={busy}>{busy?<><LoaderCircle className="spin"/> Abrindo Mercado Pago...</>:<>Pagar {brl(total)} com Mercado Pago <CheckCircle2 size={18}/></>}</button><button type="button" className="storefront-back" onClick={()=>setCheckout(false)}>Voltar ao carrinho</button></form>}
    </>}
   </section>:<>
   <section className="storefront-hero"><p>CATÁLOGO OFICIAL</p><h1>Encontre seu próximo<br/><span>favorito.</span></h1><small>Escolha seus produtos e finalize seu pedido com segurança pelo Mercado Pago.</small></section>
   <div className="storefront-title"><div><h2>Produtos disponíveis</h2><p>{products.length} produto(s) em estoque</p></div><button type="button" className="storefront-cart-count storefront-cart-open" onClick={()=>setCartPage(true)}><ShoppingCart size={17}/>{count} item(ns)</button></div>
   {loading?<div className="storefront-empty"><LoaderCircle className="spin"/>Carregando produtos...</div>:error&&!products.length?<div className="storefront-empty">{error}</div>:products.length===0?<div className="storefront-empty">Nenhum produto disponível no momento.</div>:
   <div className="storefront-grid">{products.map(p=><article className="storefront-card" key={p.id}>
    {p.image_url?<button type="button" className="storefront-image-button" onClick={()=>{setGalleryProduct(p);setGalleryIndex(0)}} aria-label={"Ver fotos de "+p.name}><img src={p.image_url} alt={p.name} loading="lazy"/>{(p.additional_images||[]).length>0&&<span className="storefront-photo-count">{(p.additional_images||[]).length+1} fotos</span>}</button>:<div className="storefront-no-image"><ShoppingBag size={34}/><span>NETO STORE</span></div>}
    <div className="storefront-card-body"><h3>{p.name}</h3>{p.sku&&<small>Ref. {p.sku}</small>}{p.promo_price>0&&p.promo_price<p.price?<><small className="storefront-old-price">{brl(p.price)}</small><strong className="storefront-sale-price">{brl(p.promo_price)}</strong><span className="storefront-discount-badge">OFERTA</span></>:<strong>{brl(p.price)}</strong>}<small className="storefront-stock">{p.stock} disponível(is)</small>
     <button onClick={()=>addToCart(p.id)} disabled={(cart[p.id]||0)>=Math.min(20,p.stock)}><Plus size={16}/> Adicionar ao carrinho</button>
     {cart[p.id]>0&&<div className="storefront-qty"><button onClick={()=>change(p.id,-1)}><Minus size={15}/></button><b>{cart[p.id]}</b><button onClick={()=>change(p.id,1)} disabled={cart[p.id]>=Math.min(20,p.stock)}><Plus size={15}/></button></div>}
    </div>
   </article>)}</div>}
   </>}
   {galleryProduct&&<div className="storefront-gallery-backdrop" role="dialog" aria-modal="true" aria-label={"Fotos de "+galleryProduct.name} onClick={()=>setGalleryProduct(null)}>
    <div className="storefront-gallery-modal" onClick={e=>e.stopPropagation()}>
     <button type="button" className="storefront-gallery-close" onClick={()=>setGalleryProduct(null)} aria-label="Fechar">×</button>
     <h2>{galleryProduct.name}</h2>
     <div className="storefront-gallery-main">
      <img src={[galleryProduct.image_url,...(galleryProduct.additional_images||[])].filter(Boolean)[galleryIndex]} alt={galleryProduct.name}/>
     </div>
     <div className="storefront-gallery-thumbs">
      {[galleryProduct.image_url,...(galleryProduct.additional_images||[])].filter(Boolean).map((url,index)=><button type="button" key={url} className={galleryIndex===index?"selected":""} onClick={()=>setGalleryIndex(index)}><img src={url} alt={"Foto "+(index+1)} loading="lazy"/></button>)}
     </div>
     <small>{galleryIndex+1} de {1+(galleryProduct.additional_images||[]).length} fotos</small>
    </div>
   </div>}
  </main>
  <footer className="storefront-footer"><span>NETO STORE · Compra protegida pelo Mercado Pago</span><a href="https://www.instagram.com/dunetostore/" target="_blank" rel="noopener noreferrer"><Instagram size={16}/> Siga a Neto Store no Instagram</a></footer>
 </div>
}
