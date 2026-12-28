var It=globalThis,St=It.ShadowRoot&&(It.ShadyCSS===void 0||It.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Ot=Symbol(),re=new WeakMap,pt=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==Ot)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(St&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=re.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&re.set(e,t))}return t}toString(){return this.cssText}},de=s=>new pt(typeof s=="string"?s:s+"",void 0,Ot),H=(s,...t)=>{let e=s.length===1?s[0]:t.reduce((i,n,o)=>i+(r=>{if(r._$cssResult$===!0)return r.cssText;if(typeof r=="number")return r;throw Error("Value passed to 'css' function must be a 'css' function result: "+r+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(n)+s[o+1],s[0]);return new pt(e,s,Ot)},le=(s,t)=>{if(St)s.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),n=It.litNonce;n!==void 0&&i.setAttribute("nonce",n),i.textContent=e.cssText,s.appendChild(i)}},zt=St?s=>s:s=>s instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return de(e)})(s):s;var{is:Ge,defineProperty:Ze,getOwnPropertyDescriptor:Je,getOwnPropertyNames:Qe,getOwnPropertySymbols:ti,getPrototypeOf:ei}=Object,Tt=globalThis,ce=Tt.trustedTypes,ii=ce?ce.emptyScript:"",ni=Tt.reactiveElementPolyfillSupport,ut=(s,t)=>s,Ft={toAttribute(s,t){switch(t){case Boolean:s=s?ii:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,t){let e=s;switch(t){case Boolean:e=s!==null;break;case Number:e=s===null?null:Number(s);break;case Object:case Array:try{e=JSON.parse(s)}catch{e=null}}return e}},ue=(s,t)=>!Ge(s,t),pe={attribute:!0,type:String,converter:Ft,reflect:!1,useDefault:!1,hasChanged:ue};Symbol.metadata??=Symbol("metadata"),Tt.litPropertyMetadata??=new WeakMap;var q=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=pe){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),n=this.getPropertyDescriptor(t,i,e);n!==void 0&&Ze(this.prototype,t,n)}}static getPropertyDescriptor(t,e,i){let{get:n,set:o}=Je(this.prototype,t)??{get(){return this[e]},set(r){this[e]=r}};return{get:n,set(r){let d=n?.call(this);o?.call(this,r),this.requestUpdate(t,d,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??pe}static _$Ei(){if(this.hasOwnProperty(ut("elementProperties")))return;let t=ei(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(ut("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ut("properties"))){let e=this.properties,i=[...Qe(e),...ti(e)];for(let n of i)this.createProperty(n,e[n])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,n]of e)this.elementProperties.set(i,n)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let n=this._$Eu(e,i);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let n of i)e.unshift(zt(n))}else t!==void 0&&e.push(zt(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return le(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),n=this.constructor._$Eu(t,i);if(n!==void 0&&i.reflect===!0){let o=(i.converter?.toAttribute!==void 0?i.converter:Ft).toAttribute(e,i.type);this._$Em=t,o==null?this.removeAttribute(n):this.setAttribute(n,o),this._$Em=null}}_$AK(t,e){let i=this.constructor,n=i._$Eh.get(t);if(n!==void 0&&this._$Em!==n){let o=i.getPropertyOptions(n),r=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:Ft;this._$Em=n;let d=r.fromAttribute(e,o.type);this[n]=d??this._$Ej?.get(n)??d,this._$Em=null}}requestUpdate(t,e,i,n=!1,o){if(t!==void 0){let r=this.constructor;if(n===!1&&(o=this[t]),i??=r.getPropertyOptions(t),!((i.hasChanged??ue)(o,e)||i.useDefault&&i.reflect&&o===this._$Ej?.get(t)&&!this.hasAttribute(r._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:n,wrapped:o},r){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,r??e??this[t]),o!==!0||r!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),n===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[n,o]of this._$Ep)this[n]=o;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[n,o]of i){let{wrapped:r}=o,d=this[n];r!==!0||this._$AL.has(n)||d===void 0||this.C(n,void 0,o,d)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};q.elementStyles=[],q.shadowRootOptions={mode:"open"},q[ut("elementProperties")]=new Map,q[ut("finalized")]=new Map,ni?.({ReactiveElement:q}),(Tt.reactiveElementVersions??=[]).push("2.1.2");var qt=globalThis,he=s=>s,Et=qt.trustedTypes,me=Et?Et.createPolicy("lit-html",{createHTML:s=>s}):void 0,xe="$lit$",X=`lit$${Math.random().toFixed(9).slice(2)}$`,ye="?"+X,oi=`<${ye}>`,J=document,mt=()=>J.createComment(""),bt=s=>s===null||typeof s!="object"&&typeof s!="function",Xt=Array.isArray,ai=s=>Xt(s)||typeof s?.[Symbol.iterator]=="function",Ut=`[ 	
\f\r]`,ht=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,be=/-->/g,_e=/>/g,G=RegExp(`>|${Ut}(?:([^\\s"'>=/]+)(${Ut}*=${Ut}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),fe=/'/g,ge=/"/g,ke=/^(?:script|style|textarea|title)$/i,Yt=s=>(t,...e)=>({_$litType$:s,strings:t,values:e}),c=Yt(1),$=Yt(2),Mi=Yt(3),Q=Symbol.for("lit-noChange"),A=Symbol.for("lit-nothing"),ve=new WeakMap,Z=J.createTreeWalker(J,129);function $e(s,t){if(!Xt(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return me!==void 0?me.createHTML(t):t}var si=(s,t)=>{let e=s.length-1,i=[],n,o=t===2?"<svg>":t===3?"<math>":"",r=ht;for(let d=0;d<e;d++){let p=s[d],b,f,_=-1,v=0;for(;v<p.length&&(r.lastIndex=v,f=r.exec(p),f!==null);)v=r.lastIndex,r===ht?f[1]==="!--"?r=be:f[1]!==void 0?r=_e:f[2]!==void 0?(ke.test(f[2])&&(n=RegExp("</"+f[2],"g")),r=G):f[3]!==void 0&&(r=G):r===G?f[0]===">"?(r=n??ht,_=-1):f[1]===void 0?_=-2:(_=r.lastIndex-f[2].length,b=f[1],r=f[3]===void 0?G:f[3]==='"'?ge:fe):r===ge||r===fe?r=G:r===be||r===_e?r=ht:(r=G,n=void 0);let k=r===G&&s[d+1].startsWith("/>")?" ":"";o+=r===ht?p+oi:_>=0?(i.push(b),p.slice(0,_)+xe+p.slice(_)+X+k):p+X+(_===-2?d:k)}return[$e(s,o+(s[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},_t=class s{constructor({strings:t,_$litType$:e},i){let n;this.parts=[];let o=0,r=0,d=t.length-1,p=this.parts,[b,f]=si(t,e);if(this.el=s.createElement(b,i),Z.currentNode=this.el.content,e===2||e===3){let _=this.el.content.firstChild;_.replaceWith(..._.childNodes)}for(;(n=Z.nextNode())!==null&&p.length<d;){if(n.nodeType===1){if(n.hasAttributes())for(let _ of n.getAttributeNames())if(_.endsWith(xe)){let v=f[r++],k=n.getAttribute(_).split(X),a=/([.?@])?(.*)/.exec(v);p.push({type:1,index:o,name:a[2],strings:k,ctor:a[1]==="."?jt:a[1]==="?"?Kt:a[1]==="@"?Wt:dt}),n.removeAttribute(_)}else _.startsWith(X)&&(p.push({type:6,index:o}),n.removeAttribute(_));if(ke.test(n.tagName)){let _=n.textContent.split(X),v=_.length-1;if(v>0){n.textContent=Et?Et.emptyScript:"";for(let k=0;k<v;k++)n.append(_[k],mt()),Z.nextNode(),p.push({type:2,index:++o});n.append(_[v],mt())}}}else if(n.nodeType===8)if(n.data===ye)p.push({type:2,index:o});else{let _=-1;for(;(_=n.data.indexOf(X,_+1))!==-1;)p.push({type:7,index:o}),_+=X.length-1}o++}}static createElement(t,e){let i=J.createElement("template");return i.innerHTML=t,i}};function rt(s,t,e=s,i){if(t===Q)return t;let n=i!==void 0?e._$Co?.[i]:e._$Cl,o=bt(t)?void 0:t._$litDirective$;return n?.constructor!==o&&(n?._$AO?.(!1),o===void 0?n=void 0:(n=new o(s),n._$AT(s,e,i)),i!==void 0?(e._$Co??=[])[i]=n:e._$Cl=n),n!==void 0&&(t=rt(s,n._$AS(s,t.values),n,i)),t}var Ht=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,n=(t?.creationScope??J).importNode(e,!0);Z.currentNode=n;let o=Z.nextNode(),r=0,d=0,p=i[0];for(;p!==void 0;){if(r===p.index){let b;p.type===2?b=new ft(o,o.nextSibling,this,t):p.type===1?b=new p.ctor(o,p.name,p.strings,this,t):p.type===6&&(b=new Vt(o,this,t)),this._$AV.push(b),p=i[++d]}r!==p?.index&&(o=Z.nextNode(),r++)}return Z.currentNode=J,n}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},ft=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,n){this.type=2,this._$AH=A,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=n,this._$Cv=n?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=rt(this,t,e),bt(t)?t===A||t==null||t===""?(this._$AH!==A&&this._$AR(),this._$AH=A):t!==this._$AH&&t!==Q&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):ai(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==A&&bt(this._$AH)?this._$AA.nextSibling.data=t:this.T(J.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,n=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=_t.createElement($e(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===n)this._$AH.p(e);else{let o=new Ht(n,this),r=o.u(this.options);o.p(e),this.T(r),this._$AH=o}}_$AC(t){let e=ve.get(t.strings);return e===void 0&&ve.set(t.strings,e=new _t(t)),e}k(t){Xt(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,n=0;for(let o of t)n===e.length?e.push(i=new s(this.O(mt()),this.O(mt()),this,this.options)):i=e[n],i._$AI(o),n++;n<e.length&&(this._$AR(i&&i._$AB.nextSibling,n),e.length=n)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=he(t).nextSibling;he(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},dt=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,n,o){this.type=1,this._$AH=A,this._$AN=void 0,this.element=t,this.name=e,this._$AM=n,this.options=o,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=A}_$AI(t,e=this,i,n){let o=this.strings,r=!1;if(o===void 0)t=rt(this,t,e,0),r=!bt(t)||t!==this._$AH&&t!==Q,r&&(this._$AH=t);else{let d=t,p,b;for(t=o[0],p=0;p<o.length-1;p++)b=rt(this,d[i+p],e,p),b===Q&&(b=this._$AH[p]),r||=!bt(b)||b!==this._$AH[p],b===A?t=A:t!==A&&(t+=(b??"")+o[p+1]),this._$AH[p]=b}r&&!n&&this.j(t)}j(t){t===A?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},jt=class extends dt{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===A?void 0:t}},Kt=class extends dt{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==A)}},Wt=class extends dt{constructor(t,e,i,n,o){super(t,e,i,n,o),this.type=5}_$AI(t,e=this){if((t=rt(this,t,e,0)??A)===Q)return;let i=this._$AH,n=t===A&&i!==A||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,o=t!==A&&(i===A||n);n&&this.element.removeEventListener(this.name,this,i),o&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},Vt=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){rt(this,t)}};var ri=qt.litHtmlPolyfillSupport;ri?.(_t,ft),(qt.litHtmlVersions??=[]).push("3.3.3");var we=(s,t,e)=>{let i=e?.renderBefore??t,n=i._$litPart$;if(n===void 0){let o=e?.renderBefore??null;i._$litPart$=n=new ft(t.insertBefore(mt(),o),o,void 0,e??{})}return n._$AI(s),n};var Gt=globalThis,L=class extends q{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=we(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return Q}};L._$litElement$=!0,L.finalized=!0,Gt.litElementHydrateSupport?.({LitElement:L});var di=Gt.litElementPolyfillSupport;di?.({LitElement:L});(Gt.litElementVersions??=[]).push("4.2.2");var gt=[{label:"Phone 390",width:390,height:844},{label:"Android 412",width:412,height:915},{label:"Tablet 768",width:768,height:1024},{label:"Small 1024",width:1024,height:768},{label:"Desktop 1280",width:1280,height:800},{label:"Wide 1440",width:1440,height:900}],Me=["ui-card","ui-card--hero","ui-card--tint","ui-card--bold","ui-btn","ui-btn--utility","ui-btn--danger","ui-btn--sm","ui-tag","ui-chip","ui-input","ui-banner","ui-stack","ui-row","ui-spread","ui-muted","ui-num"],vt={Surfaces:[{label:"Ground",token:"var(--ui-surface-ground)"},{label:"Card",token:"var(--ui-surface-card)"},{label:"Sunken",token:"var(--ui-surface-sunken)"},{label:"Hero",token:"var(--ui-surface-hero)"}],"Text & Accent":[{label:"Ink",token:"var(--ui-ink)"},{label:"Muted",token:"var(--ui-ink-muted)"},{label:"On Hero",token:"var(--ui-on-hero)"},{label:"Accent",token:"var(--ui-accent)"},{label:"Accent Soft",token:"var(--ui-accent-soft)"}],Semantic:[{label:"Info",token:"var(--ui-info-tint)"},{label:"Success",token:"var(--ui-ok-tint)"},{label:"Warning",token:"var(--ui-warn-tint)"},{label:"Danger",token:"var(--ui-bad-tint)"},{label:"Border",token:"var(--ui-border)"},{label:"Strong Rule",token:"var(--ui-border-strong)"}]},zi=Object.values(vt).flat(),li=[{group:"Layout",items:[{label:"Hero panel",kind:"hero",make:()=>({name:"Hero panel",kind:"hero",tag:"section",classes:["ui-card","ui-card--hero","ui-stack"],children:[{id:w("nd"),name:"Title",kind:"heading",tag:"h2",text:"Key highlight",style:{margin:"0"}},{id:w("nd"),name:"Subtitle",kind:"text",tag:"p",text:"Lead the screen with one clear summary.",style:{margin:"0",opacity:"0.9"}}]})},{label:"Card",kind:"card",make:()=>({name:"Card",kind:"card",tag:"section",classes:["ui-card","ui-stack"],children:[{id:w("nd"),name:"Card title",kind:"heading",tag:"h3",text:"Section title",style:{margin:"0"}},{id:w("nd"),name:"Card body",kind:"text",tag:"p",text:"Supporting detail goes here.",classes:["ui-muted"],style:{margin:"0"}}]})},{label:"Stack",kind:"stack",make:()=>({name:"Vertical stack",kind:"stack",tag:"div",classes:["ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"},children:[]})},{label:"Row",kind:"row",make:()=>({name:"Horizontal row",kind:"row",tag:"div",classes:["ui-row"],style:{display:"flex","flex-direction":"row",gap:"var(--ui-space-3)","align-items":"center"},children:[]})},{label:"2-Col Grid",kind:"grid",make:()=>({name:"2-Column grid",kind:"grid",tag:"div",style:{display:"grid","grid-template-columns":"1fr 1fr",gap:"var(--ui-space-3)"},children:[]})},{label:"Topbar",kind:"topbar",make:()=>({name:"Top bar",kind:"topbar",tag:"header",classes:["ui-spread"],children:[{id:w("nd"),name:"Title",kind:"heading",tag:"h1",text:"Workspace",classes:["ui-wordmark"]},{id:w("nd"),name:"Action",kind:"button",tag:"button",text:"Menu",classes:["ui-btn","ui-btn--utility","ui-btn--sm"],attrs:{type:"button"},style:{"min-height":"44px"}}]})},{label:"Divider",kind:"divider",make:()=>({name:"Divider",kind:"divider",tag:"hr",style:{border:"0","border-top":"1px solid var(--ui-border)",width:"100%",margin:"0"}})}]},{group:"Content",items:[{label:"Heading",kind:"heading",make:()=>({name:"Heading",kind:"heading",tag:"h2",text:"Section heading",style:{margin:"0"}})},{label:"Body text",kind:"text",make:()=>({name:"Body text",kind:"text",tag:"p",text:"Clear, concise body copy.",style:{margin:"0"}})},{label:"Metric tile",kind:"metric",make:()=>({name:"Metric tile",kind:"metric",tag:"section",classes:["ui-card","ui-stack"],attrs:{"data-tone":"info"},children:[{id:w("nd"),name:"Label",kind:"text",tag:"span",text:"Active users",classes:["ui-metric-label"]},{id:w("nd"),name:"Value",kind:"heading",tag:"strong",text:"1,284",classes:["ui-metric-value","ui-num"]}]})},{label:"Tag / Badge",kind:"badge",make:()=>({name:"Status tag",kind:"badge",tag:"span",text:"Ready",classes:["ui-tag"],attrs:{"data-tone":"ok"}})},{label:"Banner",kind:"card",make:()=>({name:"Notice banner",kind:"card",tag:"div",text:"Status synced 2 minutes ago.",classes:["ui-banner"]})}]},{group:"Controls",items:[{label:"Primary button",kind:"button",make:()=>({name:"Primary button",kind:"button",tag:"button",text:"Continue",classes:["ui-btn"],attrs:{type:"button"},style:{"min-height":"44px"}})},{label:"Utility button",kind:"button",make:()=>({name:"Utility button",kind:"button",tag:"button",text:"Cancel",classes:["ui-btn","ui-btn--utility"],attrs:{type:"button"},style:{"min-height":"44px"}})},{label:"Text input",kind:"input",make:()=>({name:"Text input",kind:"input",tag:"input",classes:["ui-input"],attrs:{type:"text",placeholder:"Type here\u2026"},style:{"min-height":"44px"}})},{label:"Textarea",kind:"textarea",make:()=>({name:"Note field",kind:"textarea",tag:"textarea",classes:["ui-input"],attrs:{rows:"3",placeholder:"Add a note\u2026"}})},{label:"Link",kind:"link",make:()=>({name:"Link",kind:"link",tag:"a",text:"View details",classes:["ui-link"],attrs:{href:"#"},style:{"min-height":"44px",display:"inline-flex","align-items":"center"}})}]},{group:"Lit Element",items:[{label:"Custom <ui-*>",kind:"lit-component",make:()=>({name:"Custom Lit component",kind:"lit-component",tag:"ui-widget-card",text:"<ui-widget-card>",classes:["ui-card"],attrs:{"data-tone":"info",range:"24h"},style:{border:"1px dashed var(--ui-accent)",padding:"var(--ui-space-4)"},children:[]})}]}];function w(s="id"){let t=new Uint8Array(4);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(t);else for(let e=0;e<t.length;e++)t[e]=Math.floor(Math.random()*256);return`${s}_${Array.from(t,e=>e.toString(16).padStart(2,"0")).join("")}`}function lt(s){return structuredClone(s)}function F(s,t){return s?.pages?.find(e=>e.id===t)||s?.pages?.[0]||null}function Ie(s){let t=[];for(let e of s?.pages||[])for(let i of e.frames||[])t.push({page:e,frame:i});return t}function I(s,t){for(let e of s?.pages||[]){let i=(e.frames||[]).find(n=>n.id===t);if(i)return{page:e,frame:i}}return null}function E(s,t){for(let e of s?.pages||[])for(let i of e.frames||[]){let n=Se(null,i.children||[],t);if(n)return{page:e,frame:i,...n}}return null}function Se(s,t,e){for(let i=0;i<t.length;i++){let n=t[i];if(n.id===e)return{parent:s,list:t,node:n,index:i};if(n.children?.length){let o=Se(n,n.children,e);if(o)return o}}return null}function xt(s){return!new Set(["input","hr","img","br"]).has(s.tag)}function et(s){let t=structuredClone(s),e=i=>{i.id=w("nd"),i.children&&i.children.forEach(e)};return e(t),t}function Te(s){let t=40;for(let e of s?.frames||[])t=Math.max(t,(e.x||0)+(e.width||390)+64);return{x:t,y:40}}var tt=[{id:"select",label:"Select",key:"V",iconName:"select",group:"primary",hint:"Select, move & resize (V)",actionHint:"Click to select, drag to move"},{id:"hand",label:"Pan",key:"H",iconName:"hand",group:"primary",hint:"Pan / drag canvas (H)",actionHint:"drag anywhere to move the canvas"},{id:"frame",label:"Frame",key:"F",iconName:"frame",group:"primary",hint:"Drag to draw a new blank frame (F)",actionHint:"drag on canvas to draw a new frame"},{id:"text",label:"Text",key:"T",iconName:"text",group:"primary",hint:"Click anywhere to type text (T)",actionHint:"click on a frame to place text"},{id:"pin",label:"Pin",key:"P",iconName:"pin",group:"primary",hint:"Drop a comment pin for agents (P)",actionHint:"click anywhere to drop a comment pin"},{id:"rect",label:"Rect",key:"R",iconName:"rect",group:"insert",hint:"Drag to draw a box/panel (R)",actionHint:"drag on a frame to draw a panel"},{id:"ellipse",label:"Circle",key:"O",iconName:"ellipse",group:"insert",hint:"Drag to draw an ellipse/circle (O)",actionHint:"drag on a frame to draw a circle"},{id:"line",label:"Line",key:"L",iconName:"line",group:"insert",hint:"Drag to draw a divider/line (L)",actionHint:"drag on a frame to draw a line"},{id:"button",label:"Button",key:"B",iconName:"button",group:"insert",hint:"Click or drag to draw a button (B)",actionHint:"drag on a frame to place a button"},{id:"input",label:"Input",key:"I",iconName:"input",group:"insert",hint:"Click or drag to draw an input (I)",actionHint:"drag on a frame to place an input"}],Ee=tt.filter(s=>s.group==="primary"),Zt=tt.filter(s=>s.group==="insert");function Dt(s){return tt.find(t=>t.id===s)||tt[0]}var Ce={"touch-target":"Touch target too small","a11y-label":"Missing accessible label","design-tokens":"Hardcoded color","prototype-link":"Broken prototype link","open-comment":"Open comment pin"};function De(s){return s?Ce[s]?Ce[s]:String(s).replace(/[-_]+/g," ").replace(/^\w/,t=>t.toUpperCase()):"Design check"}function Ne(s,t,e,i){let n=F(s,t),r=(e?I(s,e):null)?.frame||n?.frames?.[0]||null;if(!r)return{x:60,y:60};let d=Number(r.x)||0,p=Number(r.y)||0,b=Number(r.width)||390,_=(s?.comments||[]).filter(v=>v.frame_id===r.id).length%6*28;if(i){let v=E(s,i);if(v&&v.frame.id===r.id){let k=Number.parseFloat(v.node.style?.left),a=Number.parseFloat(v.node.style?.top);if(Number.isFinite(k)&&Number.isFinite(a))return{x:Math.round(d+k+24+_),y:Math.round(p+a+24+_)}}}return{x:Math.round(d+Math.min(48,b/4)+_),y:Math.round(p+48+_)}}function Pe(s,t,e){let i=Number.parseFloat(s?.style?.left),n=Number.parseFloat(s?.style?.top),o=Math.round((Number.isFinite(i)?i:0)+t),r=Math.round((Number.isFinite(n)?n:0)+e);return{position:"absolute",left:`${o}px`,top:`${r}px`}}function Nt(s,t,e){let i=Math.round(t.x),n=Math.round(t.y),o=Math.max(24,Math.round(t.width)),r=Math.max(s==="line"?2:24,Math.round(t.height)),d=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${o}px`,height:`${r}px`,"box-sizing":"border-box"}:{width:`${o}px`,"min-height":`${r}px`,"box-sizing":"border-box"};switch(s){case"rect":return{id:w("nd"),name:"Panel",kind:"container",tag:"div",classes:["ui-card"],style:{...d,background:"var(--ui-surface-card)",border:"1px solid var(--ui-border)","border-radius":"var(--ui-radius-md)",padding:"var(--ui-space-4)"},children:[]};case"ellipse":return{id:w("nd"),name:"Circle",kind:"ellipse",tag:"div",style:{...d,background:"var(--ui-accent-soft)",border:"1px solid var(--ui-accent)","border-radius":"999px"},children:[]};case"line":return{id:w("nd"),name:"Line",kind:"divider",tag:"hr",style:e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(40,o)}px`,height:"2px",border:"0",background:"var(--ui-border-strong)",margin:"0"}:{width:"100%",height:"2px",border:"0",background:"var(--ui-border-strong)",margin:"0"}};case"text":{let p=e?{position:"absolute",left:`${i}px`,top:`${n}px`,"min-width":`${Math.max(80,o)}px`,margin:"0","font-size":"1rem"}:{margin:"0","font-size":"1rem"};return{id:w("nd"),name:"Text",kind:"text",tag:"p",text:"Double-click to edit",style:p}}case"button":{let p=Math.max(44,r),b=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(96,o)}px`,"min-height":`${p}px`}:{"min-height":`${p}px`};return{id:w("nd"),name:"Button",kind:"button",tag:"button",text:"Button",classes:["ui-btn"],attrs:{type:"button"},style:b}}case"input":{let p=Math.max(44,r),b=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(160,o)}px`,"min-height":`${p}px`}:{"min-height":`${p}px`};return{id:w("nd"),name:"Text input",kind:"input",tag:"input",classes:["ui-input"],attrs:{type:"text",placeholder:"Enter text\u2026","aria-label":"Text input"},style:b}}default:return null}}function K(s){if(!s)return!1;let t=s.style?.display;return!t||t==="block"}function Ae(s){for(let t of li){let e=t.items.find(i=>i.kind===s||i.label.toLowerCase()===String(s||"").toLowerCase());if(e)return e}return null}function Le(s,t){for(let e of s?.pages||[])for(let i of e.frames||[]){let n=Be(i.children||[],t);if(n)return{page:e,frame:i,trail:n}}return null}function Be(s,t){for(let e of s){if(e.id===t)return[e];if(e.children?.length){let i=Be(e.children,t);if(i)return[e,...i]}}return null}function Re(s,t){if(!s?.children?.length)return!1;for(let e of s.children)if(e.id===t||Re(e,t))return!0;return!1}function Oe(s,t,e,i,n="after"){if(!t||t===i)return!1;let o=E(s,t);if(!o||i&&Re(o.node,i))return!1;let[r]=o.list.splice(o.index,1);if(!i){let b=I(s,e)?.frame;return b?(b.children=[...b.children||[],r],!0):(o.list.splice(o.index,0,r),!1)}let d=E(s,i);if(!d)return o.list.splice(o.index,0,r),!1;if(n==="inside"&&xt(d.node))return d.node.children=[...d.node.children||[],r],!0;let p=n==="before"?d.index:d.index+1;return d.list.splice(p,0,r),!0}function ct(s,t,e,i,n="after"){if(!i){let d=I(s,e)?.frame;return d?(d.children=[...d.children||[],t],!0):!1}let o=E(s,i);if(!o)return!1;if(n==="inside"&&xt(o.node))return o.node.children=[...o.node.children||[],t],!0;let r=n==="before"?o.index:o.index+1;return o.list.splice(r,0,t),!0}function ze(s,t,e){let i=E(s,t);if(!i)return null;let n={card:{name:"Card",kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"}},row:{name:"Row",kind:"row",tag:"div",classes:["ui-row"],style:{display:"flex","flex-direction":"row",gap:"var(--ui-space-3)","align-items":"center"}},stack:{name:"Stack",kind:"stack",tag:"div",classes:["ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"}}},o=n[e]||n.stack,r={id:w("nd"),...o,children:[i.node]};return i.list.splice(i.index,1,r),r.id}function it(s){let t=String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");return t?t.includes("-")?t:`ui-${t}`:"ui-component"}function R(s,t){return(s?.components||[]).find(e=>e.id===t)||null}function Pt(s,t){if(!s||!t)return 0;let e=0,i=n=>{for(let o of n||[])(o.attrs?.["data-component-id"]===t.id||t.tag&&o.tag===t.tag)&&e++,o.children?.length&&i(o.children)};for(let n of s.pages||[])for(let o of n.frames||[])i(o.children);return e}function yt(s,t){return s?.template?s.template.id===t?{parent:null,list:null,node:s.template,index:0,isRoot:!0}:Jt(s.template,s.template.children||[],t):null}function Jt(s,t,e){for(let i=0;i<t.length;i++){let n=t[i];if(n.id===e)return{parent:s,list:t,node:n,index:i,isRoot:!1};if(n.children?.length){let o=Jt(n,n.children,e);if(o)return o}}return null}function At(s){let t=et(s.template);return t.name=s.name,t.kind="lit-component",t.tag=s.tag,t.attrs={...t.attrs||{},...s.props||{},"data-component-id":s.id},t}function Fe(s,t,e,i,n=""){let o=E(s,t);if(!o)return null;let r=(e||o.node.name||"Custom Component").trim(),d=it(i||r),p=et(o.node);p.name=r,p.attrs&&delete p.attrs["data-component-id"];let b={id:w("cmp"),name:r,tag:d,description:n.trim(),props:{},template:p};return s.components=[...s.components||[],b],o.node.kind="lit-component",o.node.tag=d,o.node.attrs={...o.node.attrs||{},"data-component-id":b.id},b}function Ue(s,t){let e=R(s,t);if(!e)return 0;let i=0,n=o=>{for(let r=0;r<(o||[]).length;r++){let d=o[r];if(d.attrs?.["data-component-id"]===e.id||e.tag&&d.tag===e.tag){let p=At(e);p.id=d.id,d.interaction&&(p.interaction=d.interaction),o[r]=p,i++}else d.children?.length&&n(d.children)}};for(let o of s.pages||[])for(let r of o.frames||[])n(r.children);return i}function He(s,t,e="light",i=440){let n=R(s,t);return n?{...s,pages:[{id:"__comp_page__",name:n.name,frames:[{id:"__comp_frame__",name:`\u2756 ${n.name} (<${n.tag}>)`,x:40,y:40,width:i,height:360,theme:e,background:"var(--ui-surface-ground)",style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-6)"},children:[n.template]}]}],comments:[]}:null}function j(s,t){return(s?.blocks||[]).find(e=>e.id===t)||null}function Lt(s,t){return s?.template?s.template.id===t?{parent:null,list:null,node:s.template,index:0,isRoot:!0}:Jt(s.template,s.template.children||[],t):null}function Qt(s){return et(s.template)}function je(s,t,e="Custom",i=""){let n=(t||s?.name||"Custom Block").trim(),o=et(s);return o.name=n,o.attrs&&delete o.attrs["data-component-id"],{id:w("blk"),group:(e||"Custom").trim()||"Custom",name:n,description:(i||"").trim(),template:o}}function Ke(s,t,e="light",i=440){return t?{...s||{id:"blocks",version:1},pages:[{id:"__block_page__",name:t.name,frames:[{id:"__block_frame__",name:`\u25A6 ${t.name} (${t.group})`,x:40,y:40,width:i,height:360,theme:e,background:"var(--ui-surface-ground)",style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-6)"},children:[t.template]}]}],comments:[]}:null}var ci=new Set(["div","section","article","main","header","footer","nav","aside","h1","h2","h3","h4","h5","h6","p","span","strong","em","small","label","a","button","input","textarea","select","option","ul","ol","li","dl","dt","dd","hr","img","figure","figcaption","table","thead","tbody","tr","th","td","form","fieldset","legend","progress","time","code","pre","blockquote"]),pi=/^[a-z][a-z0-9]*-[a-z0-9-]+$/,te=new Set(["hr","img","input","br"]),ui=/^[a-zA-Z][a-zA-Z0-9_:-]{0,63}$/,hi=new Set(["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"]),W="application/x-studio-node",kt="application/x-studio-preset",nt="application/x-studio-component",ot="application/x-studio-block";function mi(s){let t=String(s.tag||"").toLowerCase().trim();return ci.has(t)||pi.test(t)?t:"div"}function bi(s,t){if(!(!t||typeof t!="object"))for(let[e,i]of Object.entries(t)){if(!i||typeof i!="string")continue;let n=i.toLowerCase();/[;{}<>]/.test(i)||n.includes("url(")||n.includes("expression(")||n.includes("javascript:")||s.style.setProperty(e,i)}}function _i(s,t,e){if(!(!t||typeof t!="object"))for(let[i,n]of Object.entries(t)){let o=i.toLowerCase().trim();if(!ui.test(o)||o.startsWith("on")||o==="srcdoc"||o==="style"||o==="class")continue;let r=String(n??""),d=r.trim().toLowerCase();if(!((o==="href"||o==="src"||o==="action")&&(d.startsWith("javascript:")||d.startsWith("vbscript:")||d.startsWith("data:text/html")))){if(!e&&o==="href"){s.setAttribute("data-href",r);continue}s.setAttribute(o,r)}}}function $t(s,t){let{preview:e=!1,selectedId:i="",mode:n="design",activeTool:o="select",frameId:r="",isFreeform:d=!1,onSelect:p,onInlineEdit:b,onNavigate:f,onContextMenu:_,onDropOnNode:v,onFreeformDragStart:k,flashHotspots:a=!1}=t,u=mi(s),l=document.createElement(u);if(l.dataset.nodeId=s.id,l.dataset.frameId=r,s.kind&&(l.dataset.nodeKind=s.kind),Array.isArray(s.classes)&&s.classes.length&&(l.className=s.classes.join(" ")),_i(l,s.attrs,e),bi(l,s.style),s.kind==="lit-component"&&(l.dataset.litTag=u),te.has(u))u==="input"&&s.text&&(l.value=s.text);else{s.text&&l.append(document.createTextNode(s.text));for(let m of s.children||[])l.append($t(m,t))}if(e)s.interaction?(l.dataset.interactive="true",l.style.cursor="pointer",a&&(l.dataset.hotspotFlash="true"),l.addEventListener("click",m=>{m.preventDefault(),m.stopPropagation(),f?.(s.interaction,s)})):u==="a"&&l.addEventListener("click",m=>m.preventDefault());else if(s.id===i&&(l.dataset.studioSelected="true"),s.interaction&&(l.dataset.hasLink="true"),n==="design"||n==="prototype"){(u==="input"||u==="textarea"||u==="select")&&l.setAttribute("tabindex","-1");let m=o&&o!=="select"&&o!=="hand",x=d||s.style?.position==="absolute";l.addEventListener("click",g=>{m||(g.preventDefault(),g.stopPropagation(),p?.(s.id))}),l.addEventListener("contextmenu",g=>{g.preventDefault(),g.stopPropagation(),p?.(s.id),_?.(g,r,s)}),!te.has(u)&&(!s.children||s.children.length===0)&&l.addEventListener("dblclick",g=>{m||(g.preventDefault(),g.stopPropagation(),ee(l,s,b))}),o==="select"&&x?(l.draggable=!1,l.addEventListener("pointerdown",g=>{g.button!==0||l.isContentEditable||(g.stopPropagation(),p?.(s.id),k?.(g,l,r,s))})):o==="select"&&(l.draggable=!0,l.addEventListener("dragstart",g=>{if(l.isContentEditable){g.preventDefault();return}g.stopPropagation(),l.dataset.dragging="true",g.dataTransfer.effectAllowed="move",g.dataTransfer.setData(W,s.id)}),l.addEventListener("dragend",()=>{delete l.dataset.dragging})),l.addEventListener("dragover",g=>{let M=g.dataTransfer?.types||[];if(!M.includes(W)&&!M.includes(kt)&&!M.includes(nt)&&!M.includes(ot))return;g.preventDefault(),g.stopPropagation();let S=l.getBoundingClientRect(),y=(g.clientY-S.top)/Math.max(1,S.height),T=!te.has(u)&&hi.has(s.kind),D="after";T&&y>.25&&y<.75?D="inside":y<=.5&&(D="before"),l.dataset.dropPos=D}),l.addEventListener("dragleave",g=>{(g.currentTarget===g.target||!l.contains(g.relatedTarget))&&delete l.dataset.dropPos}),l.addEventListener("drop",g=>{let M=g.dataTransfer?.getData(W),S=g.dataTransfer?.getData(kt),y=g.dataTransfer?.getData(nt),T=g.dataTransfer?.getData(ot);if(!M&&!S&&!y&&!T)return;g.preventDefault(),g.stopPropagation();let D=l.dataset.dropPos||"after";delete l.dataset.dropPos,v?.({dragNodeId:M,presetKey:S,componentId:y,blockId:T,targetFrameId:r,targetNodeId:s.id,position:D})})}return l}function ee(s,t,e){if(!e||!s)return;let i=t.text||"";s.contentEditable="true",s.draggable=!1,s.dataset.inlineEditing="true",s.focus();let n=document.createRange();n.selectNodeContents(s);let o=s.getRootNode().getSelection?.()||window.getSelection();o?.removeAllRanges(),o?.addRange(n);let r=b=>{if(s.contentEditable="false",s.draggable=!0,delete s.dataset.inlineEditing,s.removeEventListener("blur",d),s.removeEventListener("keydown",p),b){let f=s.textContent??"";f!==i&&e(t.id,f)}else s.textContent=i},d=()=>r(!0),p=b=>{b.stopPropagation(),b.key==="Escape"?(b.preventDefault(),r(!1)):b.key==="Enter"&&!b.shiftKey&&(b.preventDefault(),r(!0))};s.addEventListener("blur",d),s.addEventListener("keydown",p)}var We={menu:$`<path d="M4 7h16M4 12h16M4 17h16"/>`,select:$`<path d="M5 4l13 7-6 1.5L9.5 19z"/>`,hand:$`<path d="M18 11V6a1.5 1.5 0 0 0-3 0v4M15 10V4.5a1.5 1.5 0 0 0-3 0V10M12 10V5.5a1.5 1.5 0 0 0-3 0V12M9 12V8.5a1.5 1.5 0 0 0-3 0V14a6 6 0 0 0 12 0v-3z"/>`,frame:$`<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>`,rect:$`<rect x="4" y="6" width="16" height="12" rx="2"/>`,ellipse:$`<ellipse cx="12" cy="12" rx="8" ry="7"/>`,line:$`<path d="M5 19L19 5"/>`,text:$`<path d="M5 6h14M12 6v13M9 19h6"/>`,button:$`<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M8 12h8"/>`,input:$`<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4"/>`,pin:$`<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>`,undo:$`<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`,redo:$`<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>`,code:$`<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>`,play:$`<path d="M7 5l12 7-12 7z"/>`,component:$`<path d="M12 3l4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM5 10l4 2-4 2-2-2zM19 10l2 2-2 2-4-2z"/>`,block:$`<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,help:$`<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.1-2.3 3.7M12 17.5v.01"/>`,panelLeft:$`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>`,panelRight:$`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>`,search:$`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,duplicate:$`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,trash:$`<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>`,up:$`<path d="M12 19V5M6 11l6-6 6 6"/>`,down:$`<path d="M12 5v14M6 13l6 6 6-6"/>`,parent:$`<path d="M9 11L4 6l5-5"/><path d="M4 6h9a5 5 0 0 1 5 5v9"/>`,edit:$`<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16zM13 7l4 4"/>`,link:$`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>`,close:$`<path d="M6 6l12 12M18 6L6 18"/>`,plus:$`<path d="M12 5v14M5 12h14"/>`,back:$`<path d="M19 12H5M11 6l-6 6 6 6"/>`,refresh:$`<path d="M20 11a8 8 0 1 0 2 5.3M20 4v7h-7"/>`,sun:$`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,moon:$`<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>`,contrast:$`<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z"/>`,layers:$`<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 4.5 9-4.5"/>`,check:$`<path d="M5 12l5 5L20 7"/>`,chevronDown:$`<path d="M6 9l6 6 6-6"/>`,arrowRight:$`<path d="M5 12h14M13 6l6 6-6 6"/>`,stack:$`<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/>`,row:$`<rect x="4" y="5" width="6" height="14" rx="1.5"/><rect x="14" y="5" width="6" height="14" rx="1.5"/>`,grid:$`<path d="M4 10h16M4 14h16M10 4v16M14 4v16"/><rect x="4" y="4" width="16" height="16" rx="2"/>`,sync:$`<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>`};function h(s,t=18){let e=We[s]||We.rect;return $`<svg
    width=${t}
    height=${t}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    style="display:block;flex:none;"
  >${e}</svg>`}var wt=[{id:"layers",label:"Layers"},{id:"components",label:"Components"},{id:"blocks",label:"Blocks"}],ie=class extends L{static properties={doc:{type:Object},realDoc:{type:Object},blockLibrary:{type:Object},pageId:{type:String},selectedFrameId:{type:String},selectedNodeId:{type:String},editingComponentId:{type:String},editingBlockId:{type:String},_subtab:{state:!0},_filter:{state:!0}};static styles=H`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_info: var(--info, #2255c4);
      --_info-tint: var(--info-tint, #e8effd);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--_bg);
      border-right: 1px solid var(--_rule);
      color: var(--_ink);
      font-family: var(--_sans);
      font-size: 0.8125rem;
    }
    button, input { font: inherit; color: inherit; }
    button:focus-visible, input:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .subtabs {
      display: flex;
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      border-bottom: 1px solid var(--_rule);
      background: var(--_sunken);
      padding: 4px;
      gap: 3px;
    }
    .subtabs::-webkit-scrollbar { display: none; }
    .subtabs button {
      flex: 1 0 auto;
      border: 0;
      background: transparent;
      min-height: 32px;
      padding: 4px 8px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      white-space: nowrap;
    }
    .subtabs button:hover {
      color: var(--_ink);
    }
    .subtabs button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      box-shadow: var(--_shadow-xs);
    }
    .search-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-bottom: 1px solid var(--_rule);
      color: var(--_muted);
    }
    .search-wrap input {
      flex: 1;
      min-width: 0;
      min-height: 36px;
      padding: 4px 8px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      color: var(--_ink);
      font-size: 0.8125rem;
    }
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 10px 10px 4px;
      font-family: var(--_sans);
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
    }
    .mini-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      cursor: pointer;
    }
    .mini-btn:hover:not(:disabled) { background: var(--_sunken); }
    .mini-btn:disabled {
      background: var(--_sunken);
      color: var(--_muted);
      cursor: not-allowed;
    }
    .mini-btn--primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .mini-btn--primary:hover:not(:disabled) {
      background: var(--_ink);
      color: var(--_ground);
    }
    .mini-btn--tint {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 36%, transparent);
    }
    .mini-btn--tint:hover:not(:disabled) {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .tab-helper {
      margin: 0;
      padding: 6px 10px 8px;
      font-size: 0.75rem;
      line-height: 1.4;
      color: var(--_muted);
      border-bottom: 1px solid var(--_rule);
      background: var(--_ground);
    }
    .pages {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px 10px 8px;
      border-bottom: 1px solid var(--_rule);
    }
    .page-chip {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      overflow: hidden;
    }
    .page-chip[data-active="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 40%, transparent);
    }
    .page-pill {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      border: 0;
      background: transparent;
      color: inherit;
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .page-chip[data-active="false"] .page-pill:hover { background: var(--_sunken); }
    .page-act {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      min-height: 30px;
      border: 0;
      border-left: 1px solid color-mix(in oklch, var(--_accent) 22%, transparent);
      background: transparent;
      color: var(--_accent-text);
      padding: 0 5px;
      cursor: pointer;
    }
    .page-act:hover { background: color-mix(in oklch, var(--_accent) 16%, transparent); }
    .page-act.danger:hover { background: var(--_bad-tint); color: var(--_bad); }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 6px 6px 28px;
    }
    .tree-item {
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .tree-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 0;
      min-height: 34px;
      box-sizing: border-box;
      border: 0;
      background: transparent;
      border-radius: var(--_radius);
      padding: 4px 8px;
      text-align: left;
      cursor: pointer;
      color: var(--_ink);
    }
    .tree-row:hover { background: var(--_sunken); }
    .tree-row[data-selected="true"] {
      background: var(--_info-tint);
      font-weight: 600;
    }
    .kind-badge {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.625rem;
      font-family: var(--_mono);
      padding: 1px 4px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      color: var(--_muted);
    }
    .kind-badge.lit {
      background: var(--_info-tint);
      color: var(--_info);
      font-weight: 700;
    }
    .label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.8125rem;
    }
    .link-pill {
      display: inline-flex;
      align-items: center;
      color: var(--_accent);
    }
    .row-actions {
      display: none;
      gap: 1px;
      flex: none;
    }
    .tree-item:hover .row-actions,
    .tree-item:focus-within .row-actions,
    .tree-item[data-selected="true"] .row-actions {
      display: flex;
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      min-height: 26px;
      border: 0;
      background: transparent;
      cursor: pointer;
      border-radius: var(--_radius);
      padding: 3px;
      color: var(--_muted);
    }
    .icon-btn:hover {
      background: var(--_sunken);
      color: var(--_ink);
    }
    .icon-btn.danger:hover {
      background: var(--_bad-tint);
      color: var(--_bad);
    }
    .comp-list { display: flex; flex-direction: column; gap: 8px; padding: 4px; }
    .comp-card {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 10px;
      background: var(--_ground);
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: grab;
    }
    .comp-card[data-editing="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
    }
    .comp-card:active { cursor: grabbing; }
    .comp-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .comp-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.8125rem;
      font-weight: 700;
      min-width: 0;
    }
    .comp-title span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .comp-tag {
      font-family: var(--_mono);
      font-size: 0.75rem;
      color: var(--_info);
    }
    .comp-desc { font-size: 0.75rem; color: var(--_muted); margin: 0; line-height: 1.4; }
    .comp-meta { display: flex; gap: 6px; font-size: 0.75rem; color: var(--_muted); }
    .comp-actions { display: flex; gap: 6px; }
    .comp-actions button { flex: 1; }
    .palette-group { margin-bottom: 12px; }
    .empty { padding: 12px; color: var(--_muted); font-size: 0.8125rem; line-height: 1.45; }
    .empty p { margin: 0 0 8px; }
    @media (max-width: 63.99em) {
      .subtabs button, .search-wrap input, .mini-btn, .page-pill, .page-act, .tree-row, .icon-btn {
        min-height: 44px;
      }
      .icon-btn, .page-act { min-width: 44px; }
      .row-actions { display: flex; }
    }
  `;constructor(){super(),this._subtab="layers",this._filter=""}openComponentsTab(){this._subtab="components"}openBlocksTab(){this._subtab="blocks"}openLayersTab(){this._subtab="layers"}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_currentPage(){return this.doc?.pages?.find(t=>t.id===this.pageId)||this.doc?.pages?.[0]||null}_matchesFilter(...t){let e=this._filter.trim().toLowerCase();return e?t.some(i=>String(i||"").toLowerCase().includes(e)):!0}_nodeMatches(t){return!this._filter.trim()||this._matchesFilter(t.name,t.tag,t.kind,t.text)?!0:(t.children||[]).some(e=>this._nodeMatches(e))}_onTabKeydown(t){let e=t.key==="ArrowRight"?1:t.key==="ArrowLeft"?-1:0;if(!e)return;t.preventDefault();let i=wt.findIndex(o=>o.id===this._subtab),n=wt[(i+e+wt.length)%wt.length];this._subtab=n.id,this.updateComplete.then(()=>{this.renderRoot.querySelector(`#sidebar-tab-${n.id}`)?.focus()})}_renderNode(t,e,i){if(!this._nodeMatches(t))return"";let n=this.selectedNodeId===t.id,o=n?"0":"-1",r=t.kind==="lit-component"||!!t.attrs?.["data-component-id"];return c`
      <div class="tree-item" data-selected=${n?"true":"false"} style="padding-left:${i*10}px">
        <button
          type="button"
          class="tree-row"
          draggable="true"
          data-selected=${n?"true":"false"}
          @click=${()=>this._emit("select-node",{frameId:e,nodeId:t.id})}
          @dragstart=${d=>{d.dataTransfer.effectAllowed="move",d.dataTransfer.setData(W,t.id)}}
          @dragover=${d=>{d.dataTransfer?.types?.includes(W)&&d.preventDefault()}}
          @drop=${d=>{let p=d.dataTransfer?.getData(W);!p||p===t.id||(d.preventDefault(),this._emit("canvas-drop",{dragNodeId:p,targetFrameId:e,targetNodeId:t.id,position:"before"}))}}
        >
          <span class="kind-badge ${r?"lit":""}" aria-hidden="true">${r?h("component",14):t.tag||t.kind}</span>
          <span class="label">${t.name||t.text||t.kind}</span>
          ${t.interaction?c`<span class="link-pill" title="Prototype link" aria-label="Prototype link">${h("arrowRight",14)}</span>`:""}
        </button>
        <div class="row-actions">
          <button type="button" class="icon-btn" tabindex=${o} title="Move up" aria-label="Move ${t.name||t.kind} up" @click=${()=>this._emit("reorder-node",{nodeId:t.id,delta:-1})}>${h("up",14)}</button>
          <button type="button" class="icon-btn" tabindex=${o} title="Move down" aria-label="Move ${t.name||t.kind} down" @click=${()=>this._emit("reorder-node",{nodeId:t.id,delta:1})}>${h("down",14)}</button>
          <button type="button" class="icon-btn" tabindex=${o} title="Duplicate" aria-label="Duplicate ${t.name||t.kind}" @click=${()=>this._emit("duplicate-node",{nodeId:t.id})}>${h("duplicate",14)}</button>
          <button type="button" class="icon-btn danger" tabindex=${o} title="Delete" aria-label="Delete ${t.name||t.kind}" @click=${()=>this._emit("delete-node",{nodeId:t.id})}>${h("close",14)}</button>
        </div>
      </div>
      ${(t.children||[]).map(d=>this._renderNode(d,e,i+1))}
    `}_renderComponentsTab(){let t=this.realDoc||this.doc,e=(t?.components||[]).filter(i=>this._matchesFilter(i.name,i.tag,i.description));return c`
      <p class="tab-helper">Synced Lit components: editing updates all instances in this design.</p>
      <div class="section-head">
        <span>Project Components (${e.length})</span>
        <button type="button" class="mini-btn mini-btn--tint" @click=${()=>this._emit("open-new-component")}>${h("plus",14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-components">
        ${e.length?c`
          <div class="comp-list">
            ${e.map(i=>{let n=Object.keys(i.props||{}).length,o=Pt(t,i),r=this.editingComponentId===i.id;return c`
                <div
                  class="comp-card"
                  draggable="true"
                  data-editing=${r?"true":"false"}
                  title="Drag onto any frame to place an instance, or click Edit"
                  @dragstart=${d=>{d.dataTransfer.effectAllowed="copy",d.dataTransfer.setData(nt,i.id)}}
                >
                  <div class="comp-head">
                    <span class="comp-title">${h("component",16)}<span>${i.name}</span></span>
                    <button type="button" class="icon-btn danger" title="Delete component" aria-label="Delete component ${i.name}" @click=${()=>this._emit("delete-component",{componentId:i.id})}>${h("close",16)}</button>
                  </div>
                  <div class="comp-tag">&lt;${i.tag}&gt;</div>
                  ${i.description?c`<p class="comp-desc">${i.description}</p>`:""}
                  <div class="comp-meta">
                    <span>${n} props</span>
                    <span>·</span>
                    <span>${o} on screens</span>
                  </div>
                  <div class="comp-actions">
                    <button type="button" class="mini-btn mini-btn--tint" ?disabled=${!!this.editingComponentId} @click=${()=>this._emit("insert-component",{componentId:i.id})}>+ Use</button>
                    <button type="button" class="mini-btn" @click=${()=>this._emit("edit-component",{componentId:i.id})}>
                      ${r?"Editing\u2026":"Edit"}
                    </button>
                  </div>
                </div>
              `})}
          </div>
        `:c`
          <div class="empty">
            <p><strong>${this._filter?"No matching components.":"No project components yet."}</strong></p>
            <p>${this._filter?"Try a different filter term.":"Click New above to design a reusable Lit component, or select any element and click Make Component."}</p>
          </div>
        `}
      </div>
    `}_renderBlocksTab(){let t=(this.blockLibrary?.blocks||[]).filter(n=>this._matchesFilter(n.name,n.group,n.description)),e=new Map;for(let n of t){let o=n.group||"Custom";e.has(o)||e.set(o,[]),e.get(o).push(n)}let i=!!this.editingComponentId||!!this.editingBlockId;return c`
      <p class="tab-helper">Reusable starter blocks: drag or insert a copy onto any frame.</p>
      <div class="section-head">
        <span>Shared Blocks (${t.length})</span>
        <button type="button" class="mini-btn mini-btn--tint" @click=${()=>this._emit("open-new-block")}>${h("plus",14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-blocks">
        ${t.length?[...e.entries()].map(([n,o])=>c`
          <div class="palette-group">
            <div class="section-head"><span>${n}</span></div>
            <div class="comp-list">
              ${o.map(r=>{let d=this.editingBlockId===r.id;return c`
                  <div
                    class="comp-card"
                    draggable="true"
                    data-editing=${d?"true":"false"}
                    title="Drag onto any frame to insert a copy, or click Edit to customize this shared block"
                    @dragstart=${p=>{p.dataTransfer.effectAllowed="copy",p.dataTransfer.setData(ot,r.id)}}
                  >
                    <div class="comp-head">
                      <span class="comp-title">${h("block",16)}<span>${r.name}</span></span>
                      <button type="button" class="icon-btn danger" title="Delete block" aria-label="Delete block ${r.name}" @click=${()=>this._emit("delete-block",{blockId:r.id})}>${h("close",16)}</button>
                    </div>
                    ${r.description?c`<p class="comp-desc">${r.description}</p>`:""}
                    <div class="comp-actions">
                      <button type="button" class="mini-btn mini-btn--tint" ?disabled=${i} @click=${()=>this._emit("insert-block",{blockId:r.id})}>+ Use</button>
                      <button type="button" class="mini-btn" @click=${()=>this._emit("edit-block",{blockId:r.id})}>
                        ${d?"Editing\u2026":"Edit"}
                      </button>
                    </div>
                  </div>
                `})}
            </div>
          </div>
        `):c`
          <div class="empty">${this._filter?"No matching blocks. Try a different filter.":"No blocks yet. Click New to design a reusable workspace block."}</div>
        `}
      </div>
    `}render(){let t=this._currentPage(),e=(this.realDoc||this.doc)?.components?.length||0,i=this.blockLibrary?.blocks?.length||0,n=!!this.editingComponentId||!!this.editingBlockId,o=(t?.frames||[]).filter(r=>!this._filter.trim()||this._matchesFilter(r.name,r.theme)||(r.children||[]).some(d=>this._nodeMatches(d)));return c`
      <div class="subtabs" role="tablist" aria-label="Studio sidebar" @keydown=${this._onTabKeydown}>
        ${wt.map(r=>{let d=r.id==="components"?e:r.id==="blocks"?i:0,p=this._subtab===r.id;return c`
            <button
              id="sidebar-tab-${r.id}"
              type="button"
              role="tab"
              aria-selected=${p?"true":"false"}
              tabindex=${p?"0":"-1"}
              @click=${()=>{this._subtab=r.id}}
            >${r.label}${d?` (${d})`:""}</button>
          `})}
      </div>

      <div class="search-wrap">
        ${h("search",16)}
        <input
          type="search"
          aria-label="Filter ${this._subtab}"
          placeholder="Filter ${this._subtab}…"
          .value=${this._filter}
          @input=${r=>{this._filter=r.target.value}}
        >
        ${this._filter?c`
          <button type="button" class="icon-btn" aria-label="Clear filter" @click=${()=>{this._filter=""}}>${h("close",14)}</button>
        `:""}
      </div>

      ${this._subtab==="components"?this._renderComponentsTab():""}
      ${this._subtab==="blocks"?this._renderBlocksTab():""}

      ${this._subtab==="layers"?c`
        ${n?c`
          <div class="section-head">
            <span>${this.editingBlockId?"Block Layers":"Component Tree"}</span>
            <button type="button" class="mini-btn" @click=${()=>this._emit("exit-workbench")}>${h("back",14)} Pages</button>
          </div>
        `:c`
          <div class="section-head">
            <span>Pages</span>
            <button type="button" class="mini-btn" @click=${()=>this._emit("add-page")}>${h("plus",14)} Page</button>
          </div>
          <div class="pages">
            ${(this.doc?.pages||[]).map(r=>{let d=t?.id===r.id,p=(this.doc?.pages||[]).length;return c`
                <div class="page-chip" data-active=${d?"true":"false"}>
                  <button
                    type="button"
                    class="page-pill"
                    aria-current=${d?"page":"false"}
                    @click=${()=>this._emit("select-page",{pageId:r.id})}
                  >${r.name}</button>
                  ${d?c`
                    <button
                      type="button"
                      class="page-act"
                      title="Rename page"
                      aria-label="Rename page ${r.name}"
                      @click=${()=>this._emit("rename-page",{pageId:r.id})}
                    >${h("edit",13)}</button>
                    ${p>1?c`
                      <button
                        type="button"
                        class="page-act danger"
                        title="Delete page"
                        aria-label="Delete page ${r.name}"
                        @click=${()=>this._emit("delete-page",{pageId:r.id})}
                      >${h("close",13)}</button>
                    `:""}
                  `:""}
                </div>
              `})}
          </div>
        `}
        <div class="section-head">
          <span>${n?"Template Layers":"Frames & Layers"}</span>
          ${n?"":c`<button type="button" class="mini-btn" @click=${()=>this._emit("add-frame",{width:390,height:844,label:"Phone"})}>${h("plus",14)} Frame</button>`}
        </div>
        <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-layers">
          ${o.length?"":c`<p class="empty">${this._filter?"No matching frames or layers.":"No frames on this page yet. Press F or click Frame."}</p>`}
          ${o.map(r=>{let d=this.selectedFrameId===r.id&&!this.selectedNodeId,p=d?"0":"-1";return c`
              <div class="tree-item" data-selected=${d?"true":"false"}>
                <button
                  type="button"
                  class="tree-row"
                  data-selected=${d?"true":"false"}
                  title=${`${r.name} (${Math.round(r.width)}px \xB7 ${r.theme})`}
                  @click=${()=>this._emit("select-frame",{frameId:r.id})}
                >
                  <span class="kind-badge">${Math.round(r.width)}</span>
                  <span class="label">${r.name}</span>
                </button>
                ${n?"":c`
                  <div class="row-actions">
                    <button type="button" class="icon-btn" tabindex=${p} title="Duplicate frame" aria-label="Duplicate frame ${r.name}" @click=${()=>this._emit("duplicate-frame",{frameId:r.id})}>${h("duplicate",14)}</button>
                    <button type="button" class="icon-btn danger" tabindex=${p} title="Delete frame" aria-label="Delete frame ${r.name}" @click=${()=>this._emit("delete-frame",{frameId:r.id})}>${h("close",14)}</button>
                  </div>
                `}
              </div>
              ${(r.children||[]).map(b=>this._renderNode(b,r.id,1))}
            `})}
        </div>
      `:""}
    `}};customElements.define("studio-layers",ie);var Ve=new Set(["frame","rect","ellipse","line","text","button","input"]),B=(s,t)=>t?Math.round(s):Math.round(s/4)*4,ne=class extends L{static properties={doc:{type:Object},pageId:{type:String},selectedFrameId:{type:String},selectedNodeId:{type:String},mode:{type:String},activeTool:{type:String},zoom:{type:Number},panX:{type:Number},panY:{type:Number},editingComponent:{type:Object},editingBlock:{type:Object},componentInstanceCount:{type:Number},statusText:{type:String},statusTitle:{type:String},statusTone:{type:String},canRetrySave:{type:Boolean},_arrows:{state:!0},_hud:{state:!0},_selBox:{state:!0},_drawBox:{state:!0},_ctxMenu:{state:!0}};static styles=H`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_ok: var(--ok, #157347);
      --_ok-tint: var(--ok-tint, #e6f5ec);
      --_info: var(--info, #2255c4);
      --_info-tint: var(--info-tint, #e8effd);
      --_warn: var(--warn, #9a6000);
      --_warn-tint: var(--warn-tint, #fcf0d6);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      --_shadow-md: var(--shadow-md, 0 6px 18px -4px rgb(24 24 27 / 0.09));
      display: block;
      position: relative;
      height: 100%;
      width: 100%;
      overflow: hidden;
      background-color: var(--_ground);
      background-image: radial-gradient(var(--_rule-strong) 1px, transparent 1px);
      background-size: 20px 20px;
      font-family: var(--_sans);
      user-select: none;
    }
    button { font: inherit; color: inherit; }
    button:focus-visible, .sel-corner:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .viewport {
      position: absolute;
      inset: 0;
      overflow: hidden;
      cursor: default;
    }
    .viewport[data-tool="hand"] { cursor: grab; }
    .viewport.panning { cursor: grabbing; }
    .viewport[data-drawing="true"],
    .viewport[data-tool="pin"] { cursor: crosshair; }
    .viewport[data-tool="text"] { cursor: text; }

    .stage {
      position: absolute;
      top: 0;
      left: 0;
      transform-origin: 0 0;
      will-change: transform;
    }
    .artboard-wrap {
      position: absolute;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .artboard-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 6px;
      padding: 4px 8px;
      border-radius: var(--_radius);
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      cursor: move;
      font-size: 0.75rem;
      color: var(--_ink);
      box-sizing: border-box;
      max-width: 100%;
    }
    .artboard-wrap[data-selected="true"] .artboard-head {
      border-color: var(--_accent);
    }
    .artboard-title {
      font-weight: 700;
      flex: 1 1 110px;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .artboard-controls {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .artboard-dim {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      color: var(--_muted);
    }
    .mode-pill {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: var(--_radius);
      border: 1px solid var(--_rule-strong);
      background: var(--_sunken);
      color: var(--_ink);
      cursor: pointer;
    }
    .mode-pill[data-free="true"] {
      background: var(--_info-tint);
      border-color: var(--_info);
      color: var(--_info);
    }
    .theme-pills {
      display: inline-flex;
      gap: 2px;
      background: var(--_sunken);
      padding: 2px;
      border-radius: var(--_radius);
    }
    .theme-pills button {
      min-height: 28px;
      border: 0;
      background: transparent;
      color: var(--_muted);
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: var(--_radius);
      cursor: pointer;
    }
    .theme-pills button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      font-weight: 700;
    }
    .frame-act {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 30px;
      min-height: 30px;
      border: 0;
      background: transparent;
      color: var(--_muted);
      border-radius: var(--_radius);
      padding: 4px;
      cursor: pointer;
    }
    .frame-act:hover { background: var(--_sunken); color: var(--_ink); }
    .frame-act.danger:hover { background: var(--_bad-tint); color: var(--_bad); }

    .artboard-surface {
      position: relative;
      box-sizing: border-box;
      border-radius: 8px;
      border: 1px solid var(--_rule-strong);
      overflow: auto;
      background: var(--ui-surface-ground, #f1f0ec);
      color: var(--ui-ink, #14161a);
      font-family: var(--ui-font-sans, system-ui, sans-serif);
    }
    .artboard-surface[data-theme="light"] { color-scheme: light; }
    .artboard-surface[data-theme="dark"] { color-scheme: dark; }
    .artboard-surface[data-theme="hc"] { color-scheme: light; }
    .artboard-surface[data-drop-frame="true"] {
      outline: 2px dashed var(--_accent);
      outline-offset: 4px;
    }
    .artboard-wrap[data-selected="true"] .artboard-surface {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .artboard-surface [data-node-id] {
      cursor: pointer;
      transition: outline-color 100ms ease, opacity 100ms ease;
    }
    .viewport[data-drawing="true"] .artboard-surface [data-node-id] { cursor: inherit; }
    .artboard-surface [data-node-id]:hover {
      outline: 1.5px dashed var(--_accent);
      outline-offset: 1px;
    }
    .artboard-surface [data-studio-selected="true"] {
      outline: 2px solid var(--_accent) !important;
      outline-offset: 1px;
    }
    .artboard-surface [data-dragging="true"] { opacity: 0.4; }
    .artboard-surface [data-drop-pos="before"] { border-top: 3px solid var(--_accent); }
    .artboard-surface [data-drop-pos="after"] { border-bottom: 3px solid var(--_accent); }
    .artboard-surface [data-drop-pos="inside"] {
      outline: 2px dashed var(--_ok) !important;
      outline-offset: -2px;
      background-color: var(--_ok-tint);
    }
    .artboard-surface [data-inline-editing="true"] {
      outline: 2px solid var(--_info) !important;
      cursor: text;
      user-select: text;
    }
    .artboard-surface [data-has-link="true"] {
      position: relative;
    }
    .artboard-surface [data-has-link="true"]::after {
      content: "→";
      position: absolute;
      top: -8px;
      right: -8px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: var(--_accent);
      color: var(--_on-accent);
      font-size: 0.75rem;
      font-weight: 700;
      display: grid;
      place-items: center;
      pointer-events: none;
    }
    .resize-handle {
      position: absolute;
      right: -6px;
      bottom: -6px;
      width: 14px;
      height: 14px;
      border-radius: var(--_radius);
      background: var(--_accent);
      border: 2px solid var(--_bg);
      cursor: nwse-resize;
    }

    /* 4-corner resize overlay around the selected element */
    .sel-box {
      position: absolute;
      pointer-events: none;
      border: 1.5px solid var(--_accent);
      z-index: 23;
      box-sizing: border-box;
    }
    .sel-corner {
      position: absolute;
      width: 12px;
      height: 12px;
      background: var(--_bg);
      border: 2px solid var(--_accent);
      border-radius: var(--_radius);
      pointer-events: auto;
      box-sizing: border-box;
    }
    .sel-corner.nw { top: -6px; left: -6px; cursor: nwse-resize; }
    .sel-corner.ne { top: -6px; right: -6px; cursor: nesw-resize; }
    .sel-corner.sw { bottom: -6px; left: -6px; cursor: nesw-resize; }
    .sel-corner.se { bottom: -6px; right: -6px; cursor: nwse-resize; }
    .sel-dim {
      position: absolute;
      left: 50%;
      bottom: -26px;
      transform: translateX(-50%);
      padding: 2px 6px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      font: 600 0.6875rem/1.3 var(--_mono);
      white-space: nowrap;
    }

    /* Rubber-band drawing preview */
    .draw-box {
      position: absolute;
      z-index: 30;
      pointer-events: none;
      border: 1.5px solid var(--_accent);
      background: var(--_info-tint);
      opacity: 0.7;
      box-sizing: border-box;
    }
    .draw-box[data-shape="ellipse"] { border-radius: 999px; }

    /* Floating contextual HUD right above the selected element */
    .selection-hud {
      position: absolute;
      z-index: 25;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px 6px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      border: 1px solid var(--_rule-strong);
      font-size: 0.75rem;
      transform: translateY(-100%);
      margin-top: -10px;
      white-space: nowrap;
    }
    .selection-hud .hud-name {
      font-weight: 700;
      padding: 0 4px;
      max-width: 140px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .selection-hud .hud-tag {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      opacity: 0.8;
      padding-right: 4px;
    }
    .selection-hud button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 32px;
      border: 0;
      background: transparent;
      color: var(--_ground);
      border-radius: var(--_radius);
      padding: 4px;
      cursor: pointer;
    }
    .selection-hud button:hover {
      background: rgb(255 255 255 / 0.16);
    }
    .selection-hud button.danger:hover {
      background: var(--_bad);
      color: #ffffff;
    }

    /* Bottom breadcrumb bar */
    .breadcrumbs {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 36px;
      padding: 2px 10px;
      background: var(--_bg);
      border-top: 1px solid var(--_rule);
      font-size: 0.75rem;
      color: var(--_muted);
      overflow: hidden;
      white-space: nowrap;
    }
    .crumb-path {
      display: flex;
      align-items: center;
      gap: 3px;
      min-width: 0;
      overflow: hidden;
    }
    .crumb-path > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    .crumb-right {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex: none;
      min-width: 0;
    }
    @media (max-width: 74em) {
      .breadcrumbs .tip { display: none; }
    }
    .breadcrumbs button {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      border: 0;
      background: transparent;
      padding: 2px 7px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      white-space: nowrap;
      color: var(--_muted);
      flex: none;
    }
    .breadcrumbs button:hover { background: var(--_sunken); color: var(--_ink); }
    .breadcrumbs button[aria-current="location"] { font-weight: 700; color: var(--_ink); }
    .breadcrumbs .tip {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      font-family: var(--_mono);
      font-size: 0.6875rem;
      white-space: nowrap;
    }
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--_muted);
      padding: 3px 9px;
      border-radius: var(--_radius-sm);
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      white-space: nowrap;
      flex: none;
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--_muted);
      flex: none;
    }
    .status-pill[data-tone="saved"] .status-dot { background: var(--_ok); }
    .status-pill[data-tone="saving"] .status-dot { background: var(--_accent); }
    .status-pill[data-tone="live"] {
      background: var(--_ok-tint);
      border-color: color-mix(in oklch, var(--_ok) 35%, transparent);
      color: var(--_ok);
    }
    .status-pill[data-tone="live"] .status-dot { background: var(--_ok); }
    .status-pill[data-tone="error"] {
      background: var(--_bad-tint);
      border-color: color-mix(in oklch, var(--_bad) 40%, transparent);
      color: var(--_bad);
    }
    .status-pill[data-tone="error"] .status-dot { background: var(--_bad); }
    .status-pill[data-tone="conflict"] {
      background: var(--_warn-tint);
      border-color: color-mix(in oklch, var(--_warn) 45%, transparent);
      color: var(--_warn);
    }
    .status-pill[data-tone="conflict"] .status-dot { background: var(--_warn); }
    .breadcrumbs button.status-retry {
      min-height: 24px;
      padding: 1px 8px;
      margin-left: 2px;
      border: 1px solid var(--_bad);
      border-radius: var(--_radius-sm);
      background: var(--_bg);
      color: var(--_bad);
      font-family: var(--_sans);
      font-size: 0.72rem;
      font-weight: 700;
    }
    .breadcrumbs button.status-retry:hover {
      background: var(--_bad);
      color: #ffffff;
    }

    /* Context menu */
    .ctx-menu {
      position: fixed;
      z-index: 45;
      min-width: 200px;
      padding: 6px;
      border-radius: var(--_radius);
      background: var(--_bg);
      border: 1px solid var(--_ink);
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.8125rem;
    }
    .ctx-menu button {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 34px;
      border: 0;
      background: transparent;
      text-align: left;
      padding: 6px 10px;
      border-radius: var(--_radius);
      cursor: pointer;
      color: var(--_ink);
    }
    .ctx-menu button:hover { background: var(--_sunken); }
    .ctx-menu button.danger { color: var(--_bad); }
    .ctx-menu hr { border: 0; border-top: 1px solid var(--_rule); margin: 3px 0; }

    .proto-svg {
      position: absolute;
      top: 0;
      left: 0;
      width: 6000px;
      height: 6000px;
      pointer-events: none;
      overflow: visible;
    }
    .pin {
      position: absolute;
      transform: translate(-50%, -100%);
      min-width: 34px;
      min-height: 34px;
      border-radius: 999px 999px 999px 4px;
      border: 2px solid var(--_bg);
      background: var(--_accent);
      color: var(--_on-accent);
      font: 700 0.75rem/1 var(--_mono);
      display: grid;
      place-items: center;
      cursor: pointer;
      z-index: 15;
    }
    .pin[data-resolved="true"] {
      background: var(--_sunken);
      color: var(--_muted);
      border-color: var(--_rule-strong);
    }
    .empty-canvas {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--_muted);
      pointer-events: none;
      padding: 16px;
      text-align: center;
    }
    .canvas-banners {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 26;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      max-width: calc(100% - 20px);
      pointer-events: none;
    }
    .comp-banner {
      pointer-events: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: var(--_radius);
      background: var(--_ink);
      color: var(--_ground);
      border: 1px solid var(--_rule-strong);
      font-size: 0.8125rem;
      max-width: 100%;
    }
    .tool-banner {
      pointer-events: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px 10px;
      padding: 6px 10px 6px 12px;
      border-radius: var(--_radius);
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid color-mix(in oklch, var(--_accent) 45%, var(--_rule-strong));
      box-shadow: var(--_shadow-md);
      font-size: 0.8125rem;
      max-width: 100%;
    }
    .tool-banner-lead {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      color: var(--_ink);
    }
    .tool-banner-lead svg { color: var(--_accent-text); }
    .tool-banner-hint { color: var(--_muted); }
    .tool-banner-done {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 30px;
      border: 1px solid color-mix(in oklch, var(--_accent) 40%, transparent);
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-radius: var(--_radius-sm);
      padding: 3px 10px;
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
    }
    .tool-banner-done:hover {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
    }
    .tool-banner-done kbd {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      opacity: 0.85;
    }
    .comp-banner-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .comp-banner code {
      background: var(--_bg);
      color: var(--_ink);
      padding: 2px 6px;
      border-radius: var(--_radius);
      font-family: var(--_mono);
      font-size: 0.75rem;
    }
    .comp-banner button {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 32px;
      border: 1px solid var(--_ground);
      background: transparent;
      color: var(--_ground);
      border-radius: var(--_radius);
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .comp-banner button:hover {
      background: var(--_bg);
      color: var(--_ink);
    }
    @media (max-width: 63.99em) {
      .mode-pill, .theme-pills button, .frame-act, .selection-hud button, .breadcrumbs button:not(.status-retry), .ctx-menu button, .pin, .comp-banner button, .tool-banner-done {
        min-height: 44px;
      }
      .frame-act, .selection-hud button, .pin { min-width: 44px; }
      .breadcrumbs button.status-retry { min-height: 32px; padding: 2px 10px; }
      .breadcrumbs .tip { display: none; }
    }
  `;constructor(){super(),this.zoom=1,this.panX=24,this.panY=24,this.mode="design",this.activeTool="select",this._arrows=[],this._hud=null,this._selBox=null,this._drawBox=null,this._ctxMenu=null,this._panning=!1,this._closeCtx=()=>{this._ctxMenu&&(this._ctxMenu=null)}}connectedCallback(){super.connectedCallback(),window.addEventListener("pointerdown",this._closeCtx)}firstUpdated(){let t=this.renderRoot.querySelector(".viewport");t&&typeof ResizeObserver<"u"&&(this._lastVpW=Math.round(t.getBoundingClientRect().width),this._vpResizeObserver=new ResizeObserver(e=>{let i=Math.round(e[0]?.contentRect?.width||0);i>=120&&Math.abs(i-(this._lastVpW||0))>=40&&(this._lastVpW=i,this.fitToPage())}),this._vpResizeObserver.observe(t))}disconnectedCallback(){window.removeEventListener("pointerdown",this._closeCtx),this._vpResizeObserver?.disconnect(),super.disconnectedCallback()}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_currentPage(){return this.doc?.pages?.find(t=>t.id===this.pageId)||this.doc?.pages?.[0]||null}fitToPage(){let t=this._currentPage(),e=this.renderRoot.querySelector(".viewport");if(!t?.frames?.length||!e)return;let i=e.getBoundingClientRect();if(i.width<100||i.height<100)return;let n=t.frames[0],o=i.width<520,r=o?16:56,d=o?76:128,p=Math.max(180,i.width-r*2),b=Math.max(200,i.height-d),f=Math.min(1,Math.max(.32,+Math.min(p/(n.width||390),b/((n.height||780)+40)).toFixed(2))),_=Math.round(Math.max(r,(i.width-(n.width||390)*f)/2)-(n.x||0)*f),v=Math.round((o?24:52)-(n.y||0)*f);this._emit("viewport-change",{zoom:f,panX:_,panY:v})}focusTextNode(t){requestAnimationFrame(()=>this._triggerInlineEdit(t))}updated(t){this._syncArtboardDOM(),requestAnimationFrame(()=>{this._updateSelectionOverlays(),(this.mode==="prototype"||t.has("doc")||t.has("mode")||t.has("pageId"))&&this._computeArrows()})}_syncArtboardDOM(){let t=this._currentPage();if(t)for(let e of t.frames||[]){let i=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(e.id)}"]`);if(!i)continue;i.replaceChildren(),i.style.cssText="",i.style.width=`${e.width}px`,i.style.minHeight=`${e.height}px`,e.background&&(i.style.background=e.background);for(let[o,r]of Object.entries(e.style||{}))i.style.setProperty(o,r);let n=K(e);for(let o of e.children||[])i.append($t(o,{preview:!1,mode:this.mode,activeTool:this.activeTool,frameId:e.id,isFreeform:n,selectedId:this.selectedNodeId,onSelect:r=>{this.activeTool==="select"&&(this._ctxMenu=null,this._emit("select-node",{frameId:e.id,nodeId:r}))},onInlineEdit:(r,d)=>{this._emit("update-node-text",{nodeId:r,text:d})},onContextMenu:(r,d,p)=>{this._ctxMenu={kind:"node",x:r.clientX,y:r.clientY,frameId:d,node:p}},onDropOnNode:r=>{this._emit("canvas-drop",r)},onFreeformDragStart:(r,d,p,b)=>{this._startMoveFreeformNode(r,d,p,b)}}))}}_updateSelectionOverlays(){if(!this.selectedNodeId||this.activeTool==="pin"){this._hud&&(this._hud=null),this._selBox&&(this._selBox=null);return}let t=this.renderRoot.querySelector(".viewport"),e=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(this.selectedNodeId)}"]`),i=E(this.doc,this.selectedNodeId);if(!t||!e||!i){this._hud&&(this._hud=null),this._selBox&&(this._selBox=null);return}let n=t.getBoundingClientRect(),o=e.getBoundingClientRect(),r=this.zoom||1,d=Math.round(o.left-n.left),p=Math.round(o.top-n.top),b=Math.round(o.width),f=Math.round(o.height),_=Math.round(o.width/r),v=Math.round(o.height/r),k={left:d,top:p,width:b,height:f,realW:_,realH:v,node:i.node,frame:i.frame};(!this._selBox||this._selBox.left!==d||this._selBox.top!==p||this._selBox.width!==b||this._selBox.height!==f||this._selBox.node.id!==i.node.id)&&(this._selBox=k);let a=Math.max(8,Math.min(n.width-280,d)),u=Math.max(40,p),l={left:Math.round(a),top:Math.round(u),node:i.node,parentId:i.parent?.id||"",frameId:i.frame.id,canInlineEdit:!i.node.children?.length&&!["input","hr","img","br"].includes(i.node.tag)};(!this._hud||this._hud.left!==l.left||this._hud.top!==l.top||this._hud.node.id!==l.node.id||this._hud.node.name!==l.node.name)&&(this._hud=l)}_startMoveFreeformNode(t,e,i,n){let o=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(i)}"]`);if(!o)return;let r=this.zoom||1,d=t.clientX,p=t.clientY,b=o.getBoundingClientRect(),f=e.getBoundingClientRect(),_=Number.parseFloat(n.style?.left)||Math.round((f.left-b.left)/r),v=Number.parseFloat(n.style?.top)||Math.round((f.top-b.top)/r),k=!1,a=_,u=v,l=x=>{let g=(x.clientX-d)/r,M=(x.clientY-p)/r;!k&&Math.hypot(g,M)<3||(k=!0,a=B(_+g,x.altKey),u=B(v+M,x.altKey),e.style.position="absolute",e.style.left=`${a}px`,e.style.top=`${u}px`,this._updateSelectionOverlays())},m=()=>{window.removeEventListener("pointermove",l),window.removeEventListener("pointerup",m),k&&this._emit("batch-node-style",{nodeId:n.id,styles:{position:"absolute",left:`${a}px`,top:`${u}px`}})};window.addEventListener("pointermove",l),window.addEventListener("pointerup",m)}_startResizeNode(t,e){t.preventDefault(),t.stopPropagation();let i=this._selBox;if(!i)return;let n=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(i.node.id)}"]`),o=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(i.frame.id)}"]`);if(!n||!o)return;let r=this.zoom||1,d=K(i.frame)||i.node.style?.position==="absolute",p=o.getBoundingClientRect(),b=n.getBoundingClientRect(),f=t.clientX,_=t.clientY,v=Math.round(b.width/r),k=Math.round(b.height/r),a=Number.parseFloat(i.node.style?.left)||Math.round((b.left-p.left)/r),u=Number.parseFloat(i.node.style?.top)||Math.round((b.top-p.top)/r),l=v,m=k,x=a,g=u,M=y=>{let T=(y.clientX-f)/r,D=(y.clientY-_)/r,C=v,P=k,z=a,U=u;if(e.includes("e")&&(C=Math.max(16,B(v+T,y.altKey))),e.includes("s")&&(P=Math.max(16,B(k+D,y.altKey))),e.includes("w")&&(C=Math.max(16,B(v-T,y.altKey)),z=B(a+(v-C),y.altKey)),e.includes("n")&&(P=Math.max(16,B(k-D,y.altKey)),U=B(u+(k-P),y.altKey)),y.shiftKey){let V=Math.max(C,P);C=V,P=V}l=C,m=P,x=z,g=U,n.style.width=`${C}px`,n.style.height=`${P}px`,d&&(n.style.position="absolute",n.style.left=`${z}px`,n.style.top=`${U}px`),this._updateSelectionOverlays()},S=()=>{window.removeEventListener("pointermove",M),window.removeEventListener("pointerup",S);let y={width:`${l}px`,height:`${m}px`,"box-sizing":"border-box"};d&&(y.position="absolute",y.left=`${x}px`,y.top=`${g}px`),this._emit("batch-node-style",{nodeId:i.node.id,styles:y})};window.addEventListener("pointermove",M),window.addEventListener("pointerup",S)}_triggerInlineEdit(t){let e=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(t)}"]`),i=E(this.doc,t);e&&i&&ee(e,i.node,(n,o)=>this._emit("update-node-text",{nodeId:n,text:o}))}_computeArrows(){if(this.mode!=="prototype"){this._arrows.length&&(this._arrows=[]);return}let t=this._currentPage(),e=this.renderRoot.querySelector(".stage");if(!t||!e)return;let i=e.getBoundingClientRect(),n=this.zoom||1,o=[],r=(d,p)=>{for(let b of p||[]){if(b.interaction?.target_frame_id){let f=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(b.id)}"]`),_=this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(b.interaction.target_frame_id)}"]`);if(f&&_){let v=f.getBoundingClientRect(),k=_.getBoundingClientRect(),a=(v.right-i.left)/n,u=(v.top+v.height/2-i.top)/n,l=(k.left-i.left)/n,m=(k.top+80-i.top)/n,x=Math.max(60,Math.abs(l-a)*.45);o.push({id:`${b.id}->${b.interaction.target_frame_id}`,d:`M ${a} ${u} C ${a+x} ${u}, ${l-x} ${m}, ${l} ${m}`})}}b.children?.length&&r(d,b.children)}};for(let d of t.frames||[])r(d,d.children);this._arrows=o}_onWheel(t){if(t.ctrlKey||t.metaKey){t.preventDefault();let e=t.deltaY<0?1.1:.9,i=Math.min(2.5,Math.max(.25,+(this.zoom*e).toFixed(2)));this._emit("viewport-change",{zoom:i,panX:this.panX,panY:this.panY})}else t.composedPath().some(e=>e?.classList?.contains?.("artboard-surface"))||(t.preventDefault(),this._emit("viewport-change",{zoom:this.zoom,panX:this.panX-t.deltaX,panY:this.panY-t.deltaY}))}_onViewportPointerDown(t){if(t.button!==0&&t.button!==1)return;let e=this.renderRoot.querySelector(".viewport"),i=this.renderRoot.querySelector(".stage");if(!e||!i)return;if(this.activeTool==="pin"){let _=i.getBoundingClientRect(),v=Math.round((t.clientX-_.left)/(this.zoom||1)),k=Math.round((t.clientY-_.top)/(this.zoom||1)),a=t.composedPath().find(l=>l?.dataset?.frameWrap),u=t.composedPath().find(l=>l?.dataset?.nodeId);this._emit("drop-pin",{x:v,y:k,frameId:a?.dataset?.frameWrap||"",nodeId:u?.dataset?.nodeId||""});return}if(Ve.has(this.activeTool)&&t.button===0){t.preventDefault(),t.stopPropagation();let _=this.activeTool,v=e.getBoundingClientRect(),k=i.getBoundingClientRect(),a=this.zoom||1,u=t.composedPath().find(C=>C?.dataset?.frameSurface),l=u?.dataset?.frameSurface||"",m=u?.getBoundingClientRect()||null,x=t.clientX,g=t.clientY,M=x,S=g,y=C=>{let P=x,z=g,U=M,V=S,at=Math.abs(U-P),Y=Math.abs(V-z);if(C){let st=Math.max(at,Y);U=P+Math.sign(U-P||1)*st,V=z+Math.sign(V-z||1)*st,at=st,Y=st}let Mt=Math.min(P,U)-v.left,Rt=Math.min(z,V)-v.top;this._drawBox={left:Math.round(Mt),top:Math.round(Rt),width:Math.round(at),height:Math.round(Y),realW:Math.round(at/a),realH:Math.round(Y/a),shape:_}},T=C=>{M=C.clientX,S=C.clientY,y(C.shiftKey)},D=C=>{window.removeEventListener("pointermove",T),window.removeEventListener("pointerup",D),this._suppressNextClick=!0,setTimeout(()=>{this._suppressNextClick=!1},0);let P=this._drawBox;this._drawBox=null;let z=P&&(P.realW>8||P.realH>8);if(_==="frame"){let Rt=B((Math.min(x,C.clientX)-k.left)/a,C.altKey),st=B((Math.min(g,C.clientY)-k.top)/a,C.altKey),Xe=z?Math.max(200,B(P.realW,C.altKey)):390,Ye=z?Math.max(160,B(P.realH,C.altKey)):780;this._emit("draw-frame",{x:Rt,y:st,width:Xe,height:Ye});return}let U={rect:{w:220,h:120},ellipse:{w:72,h:72},line:{w:220,h:2},text:{w:180,h:28},button:{w:140,h:44},input:{w:240,h:44}}[_]||{w:160,h:80},V=z?Math.max(16,B(P.realW,C.altKey)):U.w,at=z?Math.max(_==="line"?2:16,B(P.realH,C.altKey)):U.h,Y=24,Mt=24;m&&(Y=Math.max(0,B((Math.min(x,C.clientX)-m.left)/a,C.altKey)),Mt=Math.max(0,B((Math.min(g,C.clientY)-m.top)/a,C.altKey))),this._emit("draw-node",{tool:_,frameId:l,rect:{x:Y,y:Mt,width:V,height:at}})};window.addEventListener("pointermove",T),window.addEventListener("pointerup",D);return}if(!(this.activeTool==="hand"||t.target.classList?.contains("viewport")||t.target.classList?.contains("stage")||t.button===1))return;t.preventDefault(),this._panning=!0;let o=t.clientX,r=t.clientY,d=this.panX,p=this.panY,b=_=>{this._emit("viewport-change",{zoom:this.zoom,panX:d+(_.clientX-o),panY:p+(_.clientY-r)})},f=()=>{this._panning=!1,window.removeEventListener("pointermove",b),window.removeEventListener("pointerup",f)};window.addEventListener("pointermove",b),window.addEventListener("pointerup",f)}_startMoveFrame(t,e){if(t.target.closest("button")||this.activeTool==="hand")return;t.preventDefault(),t.stopPropagation(),this._emit("select-frame",{frameId:e.id});let i=t.clientX,n=t.clientY,o=e.x||0,r=e.y||0,d=this.zoom||1,p=o,b=r,f=v=>{p=Math.round(o+(v.clientX-i)/d),b=Math.round(r+(v.clientY-n)/d);let k=this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(e.id)}"]`);k&&(k.style.transform=`translate(${p}px, ${b}px)`)},_=()=>{window.removeEventListener("pointermove",f),window.removeEventListener("pointerup",_),(p!==o||b!==r)&&this._emit("move-frame",{frameId:e.id,x:p,y:b})};window.addEventListener("pointermove",f),window.addEventListener("pointerup",_)}_startResizeFrame(t,e){t.preventDefault(),t.stopPropagation();let i=t.clientX,n=t.clientY,o=e.width||390,r=e.height||780,d=this.zoom||1,p=o,b=r,f=v=>{p=Math.max(200,Math.round(o+(v.clientX-i)/d)),b=Math.max(160,Math.round(r+(v.clientY-n)/d));let k=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(e.id)}"]`),a=this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(e.id)}"] .artboard-head`);k&&(k.style.width=`${p}px`,k.style.minHeight=`${b}px`),a&&(a.style.width=`${p}px`)},_=()=>{window.removeEventListener("pointermove",f),window.removeEventListener("pointerup",_),(p!==o||b!==r)&&this._emit("resize-frame",{frameId:e.id,width:p,height:b})};window.addEventListener("pointermove",f),window.addEventListener("pointerup",_)}_renderStatusPill(){return this.statusText?c`
      <span class="status-pill" data-tone=${this.statusTone||"saved"} role="status" aria-live="polite" title=${this.statusTitle||this.statusText}>
        <span class="status-dot" aria-hidden="true"></span>
        <span>${this.statusText}</span>
        ${this.canRetrySave?c`
          <button type="button" class="status-retry" @click=${()=>this._emit("retry-save")}>Retry</button>
        `:""}
      </span>
    `:""}_renderBreadcrumbs(){if(this.selectedNodeId){let e=Le(this.doc,this.selectedNodeId);if(e)return c`
          <div class="crumb-path">
            <button type="button" @click=${()=>this._emit("select-frame",{frameId:e.frame.id})}>${e.frame.name}</button>
            ${e.trail.map((i,n)=>c`
              <span>›</span>
              <button
                type="button"
                aria-current=${n===e.trail.length-1?"location":"false"}
                @click=${()=>this._emit("select-node",{frameId:e.frame.id,nodeId:i.id})}
              >${i.name}</button>
            `)}
          </div>
          <div class="crumb-right">
            <span class="tip">Drag corners to resize · Arrows nudge · Ctrl+D duplicate</span>
            ${this._renderStatusPill()}
          </div>
        `}let t=this.selectedFrameId?I(this.doc,this.selectedFrameId):null;return c`
      <div class="crumb-path">
        <span>${t?t.frame.name:"Canvas"}</span>
      </div>
      <div class="crumb-right">
        <span class="tip">F Frame · T Text · R Rect · B Button · Ctrl+0 Fit</span>
        ${this._renderStatusPill()}
      </div>
    `}render(){let t=this._currentPage(),e=(this.doc?.comments||[]).filter(o=>!o.page_id||o.page_id===t?.id),i=Ve.has(this.activeTool),n=!!this.editingComponent||!!this.editingBlock;return c`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div
        class="viewport ${this._panning?"panning":""}"
        data-tool=${this.activeTool}
        data-drawing=${i?"true":"false"}
        @wheel=${this._onWheel}
        @pointerdown=${this._onViewportPointerDown}
      >
        <div class="stage" style="transform: translate(${this.panX}px, ${this.panY}px) scale(${this.zoom});">
          ${(t?.frames||[]).map(o=>{let r=K(o);return c`
              <div
                class="artboard-wrap"
                data-frame-wrap=${o.id}
                data-selected=${this.selectedFrameId===o.id&&!this.selectedNodeId?"true":"false"}
                style="transform: translate(${o.x||0}px, ${o.y||0}px);"
              >
                <div
                  class="artboard-head"
                  style="width:${Math.round(o.width)}px;"
                  @pointerdown=${d=>this._startMoveFrame(d,o)}
                  @contextmenu=${d=>{n||(d.preventDefault(),d.stopPropagation(),this._emit("select-frame",{frameId:o.id}),this._ctxMenu={kind:"frame",x:d.clientX,y:d.clientY,frameId:o.id,frame:o})}}
                >
                  <span class="artboard-title">${o.name}</span>
                  <span class="artboard-dim">${Math.round(o.width)}×${Math.round(o.height)}</span>
                  <div class="artboard-controls">
                    ${n?"":c`
                      <button
                        type="button"
                        class="mode-pill"
                        data-free=${r?"true":"false"}
                        title="Toggle between Freeform (X/Y drawing) and Auto-Layout (Flex Stack)"
                        @click=${d=>{d.stopPropagation(),this._emit("toggle-frame-layout",{frameId:o.id,freeform:!r})}}
                      >${r?"Freeform":"Auto-Layout"}</button>
                    `}
                    <div class="theme-pills" role="group" aria-label="Frame theme">
                      ${["light","dark","hc"].map(d=>c`
                        <button
                          type="button"
                          aria-pressed=${o.theme===d}
                          @click=${p=>{p.stopPropagation(),this._emit("set-frame-theme",{frameId:o.id,theme:d})}}
                        >${d==="hc"?"HC":d[0].toUpperCase()+d.slice(1)}</button>
                      `)}
                    </div>
                    ${n?"":c`
                      <button type="button" class="frame-act" title="Duplicate frame" aria-label="Duplicate frame ${o.name}" @click=${d=>{d.stopPropagation(),this._emit("duplicate-frame",{frameId:o.id})}}>${h("duplicate",15)}</button>
                      <button type="button" class="frame-act danger" title="Delete frame" aria-label="Delete frame ${o.name}" @click=${d=>{d.stopPropagation(),this._emit("delete-frame",{frameId:o.id})}}>${h("close",15)}</button>
                    `}
                  </div>
                </div>
                <div
                  class="artboard-surface"
                  data-frame-surface=${o.id}
                  data-theme=${o.theme||"light"}
                  @contextmenu=${d=>{n||d.target!==d.currentTarget||(d.preventDefault(),d.stopPropagation(),this._emit("select-frame",{frameId:o.id}),this._ctxMenu={kind:"frame",x:d.clientX,y:d.clientY,frameId:o.id,frame:o})}}
                  @dragover=${d=>{let p=d.dataTransfer?.types||[];!p.includes(W)&&!p.includes(kt)&&!p.includes(nt)&&!p.includes(ot)||(d.preventDefault(),d.currentTarget.dataset.dropFrame="true")}}
                  @dragleave=${d=>{d.currentTarget===d.target&&delete d.currentTarget.dataset.dropFrame}}
                  @drop=${d=>{delete d.currentTarget.dataset.dropFrame;let p=d.dataTransfer?.getData(W),b=d.dataTransfer?.getData(kt),f=d.dataTransfer?.getData(nt),_=d.dataTransfer?.getData(ot);!p&&!b&&!f&&!_||(d.preventDefault(),this._emit("canvas-drop",{dragNodeId:p,presetKey:b,componentId:f,blockId:_,targetFrameId:o.id,targetNodeId:"",position:"inside"}))}}
                  @click=${d=>{this._suppressNextClick||this.activeTool!=="select"||d.target===d.currentTarget&&this._emit("select-frame",{frameId:o.id})}}
                ></div>
                <div
                  class="resize-handle"
                  title="Drag to resize frame"
                  @pointerdown=${d=>this._startResizeFrame(d,o)}
                ></div>
              </div>
            `})}

          ${this.mode==="prototype"?c`
            <svg class="proto-svg" aria-hidden="true">
              <defs>
                <marker id="studio-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_accent)"></path>
                </marker>
              </defs>
              ${this._arrows.map(o=>c`
                <path d=${o.d} fill="none" stroke="var(--_accent)" stroke-width="2.5" marker-end="url(#studio-arrow)"></path>
              `)}
            </svg>
          `:""}

          ${e.map((o,r)=>c`
            <button
              type="button"
              class="pin"
              data-resolved=${o.resolved?"true":"false"}
              style="left:${o.x}px; top:${o.y}px;"
              title="${o.author}: ${o.body}"
              @click=${d=>{d.stopPropagation(),this._emit("select-pin",{pinId:o.id})}}
            >${r+1}</button>
          `)}
        </div>

        <div class="canvas-banners">
          ${this.editingComponent?c`
            <div class="comp-banner" @pointerdown=${o=>o.stopPropagation()}>
              <span class="comp-banner-title">${h("component",16)} Component: <strong>${this.editingComponent.name}</strong> <code>&lt;${this.editingComponent.tag}&gt;</code></span>
              <button type="button" @click=${()=>this._emit("sync-component",{componentId:this.editingComponent.id})}>
                ${h("sync",14)} Sync to ${this.componentInstanceCount||0} instances
              </button>
              <button type="button" @click=${()=>this._emit("exit-workbench")}>${h("back",14)} Back to Pages</button>
            </div>
          `:this.editingBlock?c`
            <div class="comp-banner" @pointerdown=${o=>o.stopPropagation()}>
              <span class="comp-banner-title">${h("block",16)} Shared Block: <strong>${this.editingBlock.name}</strong> <code>${this.editingBlock.group}</code></span>
              <button type="button" @click=${()=>this._emit("exit-workbench")}>${h("back",14)} Done Editing</button>
            </div>
          `:""}

          ${this.activeTool&&this.activeTool!=="select"&&this.activeTool!=="hand"?(()=>{let o=Dt(this.activeTool);return c`
              <div class="tool-banner" role="status" aria-live="polite" @pointerdown=${r=>r.stopPropagation()}>
                <span class="tool-banner-lead">
                  ${h(o.iconName,15)}
                  <strong>${o.label} tool</strong>
                  <span class="tool-banner-hint">— ${o.actionHint} · Esc for Select</span>
                </span>
                <button type="button" class="tool-banner-done" @click=${()=>this._emit("set-tool",{tool:"select"})}>
                  Done <kbd>(Esc)</kbd>
                </button>
              </div>
            `})():""}
        </div>

        ${this._selBox&&this.activeTool==="select"?c`
          <div
            class="sel-box"
            style="left:${this._selBox.left}px; top:${this._selBox.top}px; width:${this._selBox.width}px; height:${this._selBox.height}px;"
          >
            <div class="sel-corner nw" title="Resize" @pointerdown=${o=>this._startResizeNode(o,"nw")}></div>
            <div class="sel-corner ne" title="Resize" @pointerdown=${o=>this._startResizeNode(o,"ne")}></div>
            <div class="sel-corner sw" title="Resize" @pointerdown=${o=>this._startResizeNode(o,"sw")}></div>
            <div class="sel-corner se" title="Resize" @pointerdown=${o=>this._startResizeNode(o,"se")}></div>
            <span class="sel-dim">${this._selBox.realW} × ${this._selBox.realH}</span>
          </div>
        `:""}

        ${this._drawBox?c`
          <div
            class="draw-box"
            data-shape=${this._drawBox.shape}
            style="left:${this._drawBox.left}px; top:${this._drawBox.top}px; width:${this._drawBox.width}px; height:${this._drawBox.height}px;"
          >
            <span class="sel-dim">${this._drawBox.realW} × ${this._drawBox.realH}</span>
          </div>
        `:""}

        ${this._hud&&this.activeTool==="select"?c`
          <div class="selection-hud" style="left:${this._hud.left}px; top:${this._hud.top}px;" @pointerdown=${o=>o.stopPropagation()}>
            <span class="hud-name">${this._hud.node.name}</span>
            <span class="hud-tag">&lt;${this._hud.node.tag}&gt;</span>
            ${this._hud.parentId?c`
              <button type="button" title="Select parent container" aria-label="Select parent container" @click=${()=>this._emit("select-node",{frameId:this._hud.frameId,nodeId:this._hud.parentId})}>${h("parent",15)}</button>
            `:c`
              <button type="button" title="Select frame" aria-label="Select frame" @click=${()=>this._emit("select-frame",{frameId:this._hud.frameId})}>${h("parent",15)}</button>
            `}
            ${this._hud.canInlineEdit?c`
              <button type="button" title="Edit text inline" aria-label="Edit text inline" @click=${()=>this._triggerInlineEdit(this._hud.node.id)}>${h("edit",15)}</button>
            `:""}
            ${n?"":c`
              <button type="button" title="Make reusable Lit Component" aria-label="Make reusable Lit Component" @click=${()=>this._emit("open-make-component",{nodeId:this._hud.node.id})}>${h("component",15)}</button>
            `}
            <button type="button" title="Move up" aria-label="Move up" @click=${()=>this._emit("reorder-node",{nodeId:this._hud.node.id,delta:-1})}>${h("up",15)}</button>
            <button type="button" title="Move down" aria-label="Move down" @click=${()=>this._emit("reorder-node",{nodeId:this._hud.node.id,delta:1})}>${h("down",15)}</button>
            <button type="button" title="Duplicate" aria-label="Duplicate" @click=${()=>this._emit("duplicate-node",{nodeId:this._hud.node.id})}>${h("duplicate",15)}</button>
            <button type="button" title="Link prototype action" aria-label="Link prototype action" @click=${()=>this._emit("inspector-tab",{tab:"prototype"})}>${h("link",15)}</button>
            <button type="button" class="danger" title="Delete (Del)" aria-label="Delete" @click=${()=>this._emit("delete-node",{nodeId:this._hud.node.id})}>${h("trash",15)}</button>
          </div>
        `:""}

        <div class="breadcrumbs" aria-label="Selection path" @pointerdown=${o=>o.stopPropagation()}>
          ${this._renderBreadcrumbs()}
        </div>

        ${t?.frames?.length?"":c`<div class="empty-canvas"><p>Press <strong>F</strong> (Frame) and drag to draw a blank artboard, or open Menu to add a preset.</p></div>`}
      </div>

      ${this._ctxMenu?.kind==="frame"?c`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth-220,this._ctxMenu.x)}px; top:${Math.min(window.innerHeight-360,this._ctxMenu.y)}px;" @pointerdown=${o=>o.stopPropagation()}>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("open-preview")}}>${h("play",16)} Preview from this frame</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("duplicate-frame",{frameId:o})}}>${h("duplicate",16)} Duplicate frame</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frame;this._ctxMenu=null,this._emit("toggle-frame-layout",{frameId:o.id,freeform:!K(o)})}}>${K(this._ctxMenu.frame)?h("stack",16):h("frame",16)} ${K(this._ctxMenu.frame)?"Switch to Auto-Layout":"Switch to Freeform X/Y"}</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"light"})}}>${h("sun",16)} Light theme</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"dark"})}}>${h("moon",16)} Dark theme</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"hc"})}}>${h("contrast",16)} High contrast theme</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"code"})}}>${h("code",16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("delete-frame",{frameId:o})}}>${h("trash",16)} Delete frame</button>
        </div>
      `:this._ctxMenu?c`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth-220,this._ctxMenu.x)}px; top:${Math.min(window.innerHeight-400,this._ctxMenu.y)}px;" @pointerdown=${o=>o.stopPropagation()}>
          ${this._ctxMenu.node.children?.length?"":c`
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._triggerInlineEdit(o)}}>${h("edit",16)} Edit text inline</button>
          `}
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("duplicate-node",{nodeId:o})}}>${h("duplicate",16)} Duplicate</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("reorder-node",{nodeId:o,delta:-1})}}>${h("up",16)} Move up</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("reorder-node",{nodeId:o,delta:1})}}>${h("down",16)} Move down</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"card"})}}>${h("rect",16)} Wrap in Card</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"row"})}}>${h("row",16)} Wrap in Row</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"stack"})}}>${h("stack",16)} Wrap in Stack</button>
          ${n?"":c`
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("open-make-component",{nodeId:o})}}>${h("component",16)} Make Lit Component…</button>
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("open-make-block",{nodeId:o})}}>${h("block",16)} Save as Shared Block…</button>
          `}
          <hr>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"prototype"})}}>${h("link",16)} Wire prototype link</button>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"code"})}}>${h("code",16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("delete-node",{nodeId:o})}}>${h("trash",16)} Delete</button>
        </div>
      `:""}
    `}};customElements.define("studio-canvas",ne);function fi(){return document.querySelector('meta[name="factory-token"]')?.content||""}async function O(s,t,e){let i={"X-Factory-Token":fi()};e!==void 0&&(i["Content-Type"]="application/json");let n=await fetch(t,{method:s,headers:i,body:e===void 0?void 0:JSON.stringify(e)}).catch(()=>{throw new Error("Can\u2019t reach the factory. Is it still running?")}),o=await n.json().catch(()=>({}));if(!n.ok){let r=new Error(o.error||`The factory couldn\u2019t do that (${n.status} ${n.statusText}).`);throw r.status=n.status,r}return o}var N={listDocs:()=>O("GET","/api/studio/docs"),createDoc:(s,t,e)=>O("POST","/api/studio/docs",{id:s,name:t,starter:e}),getDoc:s=>O("GET",`/api/studio/docs/${encodeURIComponent(s)}`),saveDoc:(s,t,e)=>O("PUT",`/api/studio/docs/${encodeURIComponent(s)}`,{document:t,expected_version:e}),deleteDoc:s=>O("DELETE",`/api/studio/docs/${encodeURIComponent(s)}`),exportCode:(s,t)=>O("GET",`/api/studio/docs/${encodeURIComponent(s)}/export${t?`?target=${encodeURIComponent(t)}`:""}`),auditDoc:(s,t)=>O("GET",`/api/studio/docs/${encodeURIComponent(s)}/audit${t?`?frame=${encodeURIComponent(t)}`:""}`),addComment:(s,t)=>O("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments`,t),replyComment:(s,t,e)=>O("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments/${encodeURIComponent(t)}/reply`,{body:e}),resolveComment:(s,t,e)=>O("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments/${encodeURIComponent(t)}/resolve`,{resolved:e}),tokens:()=>O("GET","/api/studio/tokens"),getBlocks:()=>O("GET","/api/studio/blocks"),saveBlocks:s=>O("PUT","/api/studio/blocks",s),setContext:s=>O("PUT","/api/studio/context",s),listChannels:()=>O("GET","/api/channels")};var Bt=[{label:"0",val:"0"},{label:"4",val:"var(--ui-space-1)"},{label:"8",val:"var(--ui-space-2)"},{label:"12",val:"var(--ui-space-3)"},{label:"16",val:"var(--ui-space-4)"},{label:"24",val:"var(--ui-space-6)"}],gi=[{label:"0",val:"0"},{label:"Sm",val:"var(--ui-radius-sm)"},{label:"Md",val:"var(--ui-radius-md)"},{label:"Lg",val:"var(--ui-radius-lg)"},{label:"Pill",val:"999px"}],vi=[{label:"XS",val:"0.75rem"},{label:"SM",val:"0.875rem"},{label:"Base",val:"1rem"},{label:"LG",val:"1.125rem"},{label:"XL",val:"1.375rem"},{label:"2XL",val:"1.75rem"}],xi=[{id:"",label:"Neutral",dot:"var(--rule-strong, #8f8e88)"},{id:"accent",label:"Accent",dot:"var(--accent, #f0500f)"},{id:"info",label:"Info",dot:"var(--info, #2456c9)"},{id:"ok",label:"Success",dot:"var(--ok, #17693f)"},{id:"warn",label:"Warning",dot:"var(--warn, #8a5a00)"},{id:"bad",label:"Danger",dot:"var(--bad, #b3261e)"}],Ct=[{id:"design",label:"Design"},{id:"prototype",label:"Prototype"},{id:"code",label:"Lit / CSS"},{id:"collab",label:"Collab"}],yi=new Set(["heading","text","badge","button","link","input","textarea","metric"]),qe=Object.keys(vt),oe=class extends L{static properties={doc:{type:Object},realDoc:{type:Object},editingComponent:{type:Object},editingBlock:{type:Object},selectedFrameId:{type:String},selectedNodeId:{type:String},selectedPinId:{type:String},channels:{type:Array},mentionHint:{type:String},activeTab:{type:String},_codeSubtab:{state:!0},_colorChannel:{state:!0},_swatchGroup:{state:!0},_exportData:{state:!0},_exportErr:{state:!0},_exportLoading:{state:!0},_copied:{state:!0},_audit:{state:!0},_auditLoading:{state:!0},_auditErr:{state:!0},_newCssKey:{state:!0},_newCssVal:{state:!0},_newAttrKey:{state:!0},_newAttrVal:{state:!0},_newPropKey:{state:!0},_newPropVal:{state:!0},_pinBody:{state:!0},_pinChannelId:{state:!0},_replyDrafts:{state:!0}};static styles=H`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_info: var(--info, #2255c4);
      --_info-tint: var(--info-tint, #e8effd);
      --_warn: var(--warn, #9a6000);
      --_warn-tint: var(--warn-tint, #fcf0d6);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--_bg);
      border-left: 1px solid var(--_rule);
      color: var(--_ink);
      font-family: var(--_sans);
      font-size: 0.8125rem;
    }
    button, input, select, textarea { font: inherit; color: inherit; }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px;
      padding: 4px;
      background: var(--_sunken);
      border-bottom: 1px solid var(--_rule);
    }
    .tabs button {
      border: 0;
      background: transparent;
      min-height: 32px;
      padding: 4px;
      border-radius: var(--_radius-sm);
      cursor: pointer;
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      white-space: nowrap;
    }
    .tabs button:hover {
      color: var(--_ink);
    }
    .tabs button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      box-shadow: var(--_shadow-xs);
    }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 12px 12px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--_rule);
    }
    .group:last-child { border-bottom: 0; }
    .blueprint {
      background: var(--_info-tint);
      border: 1px solid var(--_info);
      border-radius: var(--_radius);
      padding: 10px;
    }
    .group-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-family: var(--_sans);
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--_ink);
    }
    .group-sub {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
      display: flex;
      justify-content: space-between;
    }
    .id-badge {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 500;
      color: var(--_muted);
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      border-radius: var(--_radius-sm);
      padding: 1px 6px;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .finding-target {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_ink);
    }
    label.field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--_muted);
    }
    input[type="text"], input[type="number"], select, textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 34px;
      padding: 6px 8px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      color: var(--_ink);
      font-size: 0.8125rem;
    }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .seg {
      display: flex;
      background: var(--_sunken);
      padding: 2px;
      border-radius: var(--_radius);
      gap: 2px;
    }
    .seg button {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 32px;
      border: 0;
      background: transparent;
      padding: 4px 6px;
      border-radius: var(--_radius);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      color: var(--_muted);
      white-space: nowrap;
    }
    .seg button:hover { color: var(--_ink); }
    .seg button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_rule-strong);
    }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .chip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-width: 34px;
      min-height: 32px;
      box-sizing: border-box;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 9px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      cursor: pointer;
    }
    .chip:hover { background: var(--_sunken); }
    .chip[aria-pressed="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 45%, transparent);
    }
    .chip i.dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1px solid var(--_rule-strong);
      display: inline-block;
    }
    .swatches { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; }
    .swatch {
      display: flex;
      align-items: center;
      gap: 6px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      padding: 4px 8px;
      font-size: 0.75rem;
      background: var(--_bg);
      color: var(--_ink);
      cursor: pointer;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .swatch:hover { border-color: var(--_accent); }
    .swatch[aria-pressed="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
      font-weight: 700;
    }
    .swatch i {
      flex: none;
      width: 14px;
      height: 14px;
      border-radius: var(--_radius);
      border: 1px solid var(--_rule-strong);
      display: inline-block;
    }
    .color-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .color-row input[type="color"] {
      flex: none;
      width: 40px;
      min-height: 34px;
      padding: 2px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: transparent;
      cursor: pointer;
    }
    details.advanced {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 8px 10px;
    }
    details.advanced summary {
      cursor: pointer;
      min-height: 32px;
      display: flex;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--_muted);
    }
    .adv-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 8px;
    }
    .kv-row {
      display: grid;
      grid-template-columns: 1fr 1fr auto;
      gap: 4px;
      align-items: center;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 6px 12px;
      cursor: pointer;
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .btn:hover:not(:disabled) { background: var(--_sunken); }
    .btn--primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: var(--_ink);
    }
    .btn--primary:hover:not(:disabled) { background: var(--_ink); color: var(--_ground); }
    .btn--danger {
      color: var(--_bad);
      border-color: var(--_bad);
    }
    .btn--danger:hover:not(:disabled) { background: var(--_bad-tint); }
    .code-box {
      position: relative;
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      background: var(--_sunken);
      overflow: hidden;
    }
    .code-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      border-bottom: 1px solid var(--_rule);
      font-size: 0.75rem;
      font-weight: 700;
    }
    pre.code {
      margin: 0;
      padding: 10px;
      max-height: 360px;
      overflow: auto;
      font-family: var(--_mono);
      font-size: 0.75rem;
      line-height: 1.5;
      white-space: pre;
    }
    .error-card {
      border: 1px solid var(--_bad);
      background: var(--_bad-tint);
      color: var(--_bad);
      border-radius: var(--_radius);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 0.8125rem;
    }
    .pin-card {
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pin-card[data-active="true"] {
      border-color: var(--_accent);
      background: var(--_info-tint);
    }
    .pin-meta {
      font-size: 0.75rem;
      color: var(--_muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .reply {
      padding: 6px 8px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      font-size: 0.75rem;
    }
    .finding {
      width: 100%;
      text-align: left;
      border: 1px solid var(--_rule);
      border-radius: var(--_radius);
      padding: 8px 10px;
      background: var(--_bg);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .finding:hover { background: var(--_sunken); }
    .finding-head {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
    }
    .sev-badge {
      padding: 2px 6px;
      border-radius: var(--_radius);
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 700;
      background: var(--_info-tint);
      color: var(--_info);
    }
    .sev-badge[data-sev="error"] {
      background: var(--_bad-tint);
      color: var(--_bad);
    }
    .sev-badge[data-sev="warning"] {
      background: var(--_warn-tint);
      color: var(--_warn);
    }
    .empty-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 4px 0;
    }
    .muted { color: var(--_muted); font-size: 0.75rem; margin: 0; line-height: 1.45; }
    @media (max-width: 63.99em) {
      .tabs button, input[type="text"], input[type="number"], select, textarea, .seg button, .chip, .swatch, .btn, details.advanced summary, .color-row input[type="color"] {
        min-height: 44px;
      }
      .chip { min-width: 44px; }
      .color-row input[type="color"] { width: 44px; }
    }
  `;constructor(){super(),this.activeTab="design",this.mentionHint="@agent",this._codeSubtab="lit",this._colorChannel="background",this._swatchGroup=qe[0],this._exportData=null,this._exportErr="",this._exportLoading=!1,this._copied="",this._audit=null,this._auditLoading=!1,this._auditErr="",this._newCssKey="",this._newCssVal="",this._newAttrKey="",this._newAttrVal="",this._newPropKey="",this._newPropVal="",this._pinBody="",this._pinChannelId=0,this._replyDrafts={},this._lastExportKey=""}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_onTabKeydown(t){let e=t.key==="ArrowRight"?1:t.key==="ArrowLeft"?-1:0;if(!e)return;t.preventDefault();let i=Ct.findIndex(o=>o.id===this.activeTab),n=Ct[(i+e+Ct.length)%Ct.length];this._emit("inspector-tab",{tab:n.id}),this.updateComplete.then(()=>{this.renderRoot.querySelector(`#inspector-tab-${n.id}`)?.focus()})}updated(t){this.activeTab==="code"&&(t.has("activeTab")||t.has("doc")||t.has("editingComponent")||t.has("selectedFrameId")||t.has("selectedNodeId"))&&this._loadExport(),t.has("channels")&&!this._pinChannelId&&this.channels?.length&&(this._pinChannelId=this.channels[0].id)}async _loadExport(t=!1){if(!this.doc?.id)return;let e=this.editingComponent?this.editingComponent.id:this.selectedNodeId||this.selectedFrameId||"",i=`${this.doc.id}:${this.doc.version}:${e}`;if(!(!t&&i===this._lastExportKey&&this._exportData)){this._lastExportKey=i,this._exportLoading=!0,this._exportErr="";try{this._exportData=await N.exportCode(this.doc.id,e)}catch(n){this._exportErr=`Could not generate code: ${n.message}. Verify the server is running and try again.`,this._exportData=null}finally{this._exportLoading=!1}}}async _runAudit(){if(this.doc?.id){this._auditLoading=!0,this._auditErr="";try{this._audit=await N.auditDoc(this.doc.id,"")}catch(t){this._auditErr=`Audit failed: ${t.message}. Check your connection and retry.`}finally{this._auditLoading=!1}}}async _copy(t,e){try{await navigator.clipboard.writeText(e||""),this._copied=t,setTimeout(()=>{this._copied===t&&(this._copied="")},1600)}catch{this._emit("studio-toast",{message:"Could not copy to clipboard. Check browser clipboard permissions.",error:!0})}}_applyStyles(t,e){for(let[i,n]of Object.entries(e))this._emit("patch-node-style",{nodeId:t,prop:i,value:n})}_submitReply(t){let e=(this._replyDrafts[t]||"").trim();e&&(this._emit("reply-comment",{commentId:t,body:e}),this._replyDrafts={...this._replyDrafts,[t]:""})}_setVariant(t,e,i){let n=new Set(t.classes||[]);if(e==="button"){for(let o of["ui-btn","ui-btn--utility","ui-btn--danger","ui-btn--sm"])n.delete(o);n.add("ui-btn"),i==="utility"&&n.add("ui-btn--utility"),i==="danger"&&n.add("ui-btn--danger"),i==="small"&&n.add("ui-btn--sm")}else if(e==="surface"){for(let o of["ui-card","ui-card--hero","ui-card--tint","ui-banner"])n.delete(o);i==="card"&&n.add("ui-card"),i==="hero"&&(n.add("ui-card"),n.add("ui-card--hero")),i==="tint"&&(n.add("ui-card"),n.add("ui-card--tint")),i==="banner"&&n.add("ui-banner")}this._emit("patch-node",{nodeId:t.id,patch:{classes:[...n]}})}_renderComponentBlueprintSection(){let t=this.editingComponent;if(!t)return"";let e=Object.entries(t.props||{});return c`
      <div class="group blueprint">
        <div class="group-title">
          <span>${h("component",15)} Lit Component Blueprint</span>
        </div>
        <div class="row2">
          <label class="field">Name
            <input type="text" .value=${t.name||""} @change=${i=>this._emit("patch-component",{componentId:t.id,patch:{name:i.target.value}})}>
          </label>
          <label class="field">Custom Tag
            <input type="text" .value=${t.tag||""} placeholder="ui-my-widget" @change=${i=>this._emit("patch-component",{componentId:t.id,patch:{tag:i.target.value}})}>
          </label>
        </div>
        <label class="field">Description
          <input type="text" .value=${t.description||""} placeholder="What this Lit component does…" @change=${i=>this._emit("patch-component",{componentId:t.id,patch:{description:i.target.value}})}>
        </label>
        <div class="group-sub"><span>Reactive Props (static properties)</span></div>
        ${e.map(([i,n])=>c`
          <div class="kv-row">
            <input type="text" aria-label="Property name" .value=${i} readonly>
            <input type="text" aria-label="Default value for ${i}" .value=${n} @change=${o=>this._emit("patch-component-prop",{componentId:t.id,prop:i,value:o.target.value})}>
            <button type="button" class="btn" aria-label="Remove prop ${i}" @click=${()=>this._emit("patch-component-prop",{componentId:t.id,prop:i,value:null})}>${h("close",14)}</button>
          </div>
        `)}
        <div class="kv-row">
          <input type="text" aria-label="New property name" placeholder="propName" .value=${this._newPropKey} @input=${i=>{this._newPropKey=i.target.value}}>
          <input type="text" aria-label="New property default" placeholder="default" .value=${this._newPropVal} @input=${i=>{this._newPropVal=i.target.value}}>
          <button type="button" class="btn" aria-label="Add property" @click=${()=>{this._newPropKey.trim()&&(this._emit("patch-component-prop",{componentId:t.id,prop:this._newPropKey.trim(),value:this._newPropVal}),this._newPropKey="",this._newPropVal="")}}>${h("plus",14)}</button>
        </div>
      </div>
    `}_renderBlockBlueprintSection(){let t=this.editingBlock;return t?c`
      <div class="group blueprint">
        <div class="group-title">
          <span>${h("block",15)} Shared Workspace Block</span>
        </div>
        <div class="row2">
          <label class="field">Block Name
            <input type="text" .value=${t.name||""} @change=${e=>this._emit("patch-block",{blockId:t.id,patch:{name:e.target.value}})}>
          </label>
          <label class="field">Category Group
            <input type="text" .value=${t.group||""} placeholder="Layout / Content / Controls" @change=${e=>this._emit("patch-block",{blockId:t.id,patch:{group:e.target.value}})}>
          </label>
        </div>
        <label class="field">Description
          <input type="text" .value=${t.description||""} placeholder="Short description…" @change=${e=>this._emit("patch-block",{blockId:t.id,patch:{description:e.target.value}})}>
        </label>
      </div>
    `:""}_renderDesignTab(){let t=this.selectedNodeId?E(this.doc,this.selectedNodeId):null,e=this.selectedFrameId?I(this.doc,this.selectedFrameId):null,i=this.editingComponent?this._renderComponentBlueprintSection():this._renderBlockBlueprintSection();if(t){let n=t.node,o=n.style||{},r=new Set(n.classes||[]),d=Object.entries(o),p=Object.entries(n.attrs||{}),b=n.attrs?.["data-tone"]||"",f=(this.realDoc||this.doc)?.components?.find(m=>m.id===n.attrs?.["data-component-id"]||n.kind==="lit-component"&&m.tag===n.tag),_=n.tag==="button"||n.kind==="button",v=["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"].includes(n.kind)||n.children?.length>0,k=yi.has(n.kind)||!n.children?.length&&!["divider","ellipse"].includes(n.kind),a=o.display==="grid"?"grid":o.display==="flex"&&o["flex-direction"]==="row"?"row":o.display==="flex"?"stack":"auto",u=o[this._colorChannel]||"",l=vt[this._swatchGroup]||vt.Surfaces;return c`
        ${i}
        <div class="group">
          <div class="group-title">
            <span>${n.name}</span>
            ${!this.editingComponent&&!this.editingBlock?f?c`
              <button type="button" class="chip" @click=${()=>this._emit("edit-component",{componentId:f.id})}>${h("component",14)} Edit Component</button>
            `:c`
              <button type="button" class="chip" @click=${()=>this._emit("open-make-component",{nodeId:n.id})}>${h("component",14)} Make Component</button>
            `:""}
          </div>
          <label class="field">Name
            <input type="text" .value=${n.name||""} @input=${m=>this._emit("patch-node",{nodeId:n.id,patch:{name:m.target.value},coalesceKey:`node-name:${n.id}`})}>
          </label>
          ${!n.children?.length&&!["divider","ellipse","input"].includes(n.kind)?c`
            <label class="field">Text
              <textarea rows="2" placeholder="Double-click on canvas or edit here…" .value=${n.text||""} @input=${m=>this._emit("patch-node",{nodeId:n.id,patch:{text:m.target.value},coalesceKey:`node-text:${n.id}`})}></textarea>
            </label>
          `:""}
        </div>

        ${_?c`
          <div class="group">
            <div class="group-title">Button Style</div>
            <div class="seg">
              <button type="button" aria-pressed=${r.has("ui-btn")&&!r.has("ui-btn--utility")&&!r.has("ui-btn--danger")} @click=${()=>this._setVariant(n,"button","primary")}>Primary</button>
              <button type="button" aria-pressed=${r.has("ui-btn--utility")} @click=${()=>this._setVariant(n,"button","utility")}>Utility</button>
              <button type="button" aria-pressed=${r.has("ui-btn--danger")} @click=${()=>this._setVariant(n,"button","danger")}>Danger</button>
            </div>
          </div>
        `:v?c`
          <div class="group">
            <div class="group-title">Surface Style</div>
            <div class="seg">
              <button type="button" aria-pressed=${!r.has("ui-card")&&!r.has("ui-banner")} @click=${()=>this._setVariant(n,"surface","plain")}>Plain</button>
              <button type="button" aria-pressed=${r.has("ui-card")&&!r.has("ui-card--hero")&&!r.has("ui-card--tint")} @click=${()=>this._setVariant(n,"surface","card")}>Card</button>
              <button type="button" aria-pressed=${r.has("ui-card--hero")} @click=${()=>this._setVariant(n,"surface","hero")}>Hero</button>
              <button type="button" aria-pressed=${r.has("ui-card--tint")} @click=${()=>this._setVariant(n,"surface","tint")}>Tint</button>
            </div>
          </div>
        `:""}

        <div class="group">
          <div class="group-title">Semantic Tone</div>
          <div class="chips">
            ${xi.map(m=>c`
              <button
                type="button"
                class="chip"
                aria-pressed=${b===m.id}
                @click=${()=>this._emit("patch-node-attr",{nodeId:n.id,attr:"data-tone",value:m.id||null})}
              ><i class="dot" style="background:${m.dot}"></i>${m.label}</button>
            `)}
          </div>
        </div>

        ${v?c`
          <div class="group">
            <div class="group-title">Layout & Spacing</div>
            <div class="seg" aria-label="Layout direction">
              <button type="button" aria-pressed=${a==="stack"} @click=${()=>this._applyStyles(n.id,{display:"flex","flex-direction":"column","grid-template-columns":""})}>${h("stack",14)} Stack</button>
              <button type="button" aria-pressed=${a==="row"} @click=${()=>this._applyStyles(n.id,{display:"flex","flex-direction":"row","align-items":"center","grid-template-columns":""})}>${h("row",14)} Row</button>
              <button type="button" aria-pressed=${a==="grid"} @click=${()=>this._applyStyles(n.id,{display:"grid","grid-template-columns":"1fr 1fr","flex-direction":""})}>${h("grid",14)} Grid</button>
            </div>
            <div class="seg" aria-label="Alignment">
              <button type="button" aria-pressed=${o["justify-content"]==="flex-start"} @click=${()=>this._applyStyles(n.id,{"justify-content":"flex-start"})}>Start</button>
              <button type="button" aria-pressed=${o["justify-content"]==="center"} @click=${()=>this._applyStyles(n.id,{"justify-content":"center"})}>Center</button>
              <button type="button" aria-pressed=${o["justify-content"]==="flex-end"} @click=${()=>this._applyStyles(n.id,{"justify-content":"flex-end"})}>End</button>
              <button type="button" aria-pressed=${o["justify-content"]==="space-between"} @click=${()=>this._applyStyles(n.id,{"justify-content":"space-between"})}>Space</button>
            </div>
            <div class="group-sub"><span>Gap</span><span>${o.gap||"auto"}</span></div>
            <div class="chips">
              ${Bt.map(m=>c`
                <button type="button" class="chip" aria-pressed=${o.gap===m.val} @click=${()=>this._applyStyles(n.id,{gap:m.val})}>${m.label}</button>
              `)}
            </div>
            <div class="group-sub"><span>Padding</span><span>${o.padding||"auto"}</span></div>
            <div class="chips">
              ${Bt.map(m=>c`
                <button type="button" class="chip" aria-pressed=${o.padding===m.val} @click=${()=>this._applyStyles(n.id,{padding:m.val})}>${m.label}</button>
              `)}
            </div>
          </div>
        `:""}

        <div class="group">
          <div class="group-title">Size & Corners</div>
          <div class="chips">
            <button type="button" class="chip" aria-pressed=${!o.width&&!o.flex} @click=${()=>this._applyStyles(n.id,{width:"",flex:""})}>Fit content</button>
            <button type="button" class="chip" aria-pressed=${o.width==="100%"} @click=${()=>this._applyStyles(n.id,{width:"100%",flex:""})}>Full width</button>
            <button type="button" class="chip" aria-pressed=${o.flex==="1"} @click=${()=>this._applyStyles(n.id,{flex:"1",width:""})}>Grow</button>
            <button type="button" class="chip" aria-pressed=${o["min-height"]==="44px"} @click=${()=>this._applyStyles(n.id,{"min-height":"44px"})}>44px Touch</button>
          </div>
          <div class="row2">
            <label class="field">Width
              <input type="text" placeholder="auto" .value=${o.width||""} @change=${m=>this._applyStyles(n.id,{width:m.target.value.trim()})}>
            </label>
            <label class="field">Min height
              <input type="text" placeholder="auto" .value=${o["min-height"]||""} @change=${m=>this._applyStyles(n.id,{"min-height":m.target.value.trim()})}>
            </label>
          </div>
          <div class="chips">
            ${gi.map(m=>c`
              <button type="button" class="chip" aria-pressed=${o["border-radius"]===m.val} @click=${()=>this._applyStyles(n.id,{"border-radius":m.val})}>Corner: ${m.label}</button>
            `)}
          </div>
        </div>

        ${k?c`
          <div class="group">
            <div class="group-title">Typography</div>
            <div class="chips">
              ${vi.map(m=>c`
                <button type="button" class="chip" aria-pressed=${o["font-size"]===m.val} @click=${()=>this._applyStyles(n.id,{"font-size":m.val})}>${m.label}</button>
              `)}
            </div>
            <div class="seg" aria-label="Font weight">
              <button type="button" aria-pressed=${o["font-weight"]==="400"} @click=${()=>this._applyStyles(n.id,{"font-weight":"400"})}>Regular</button>
              <button type="button" aria-pressed=${o["font-weight"]==="600"} @click=${()=>this._applyStyles(n.id,{"font-weight":"600"})}>Semi</button>
              <button type="button" aria-pressed=${o["font-weight"]==="700"} @click=${()=>this._applyStyles(n.id,{"font-weight":"700"})}>Bold</button>
            </div>
            <div class="seg" aria-label="Text align">
              <button type="button" aria-pressed=${o["text-align"]==="left"} @click=${()=>this._applyStyles(n.id,{"text-align":"left"})}>Left</button>
              <button type="button" aria-pressed=${o["text-align"]==="center"} @click=${()=>this._applyStyles(n.id,{"text-align":"center"})}>Center</button>
              <button type="button" aria-pressed=${o["text-align"]==="right"} @click=${()=>this._applyStyles(n.id,{"text-align":"right"})}>Right</button>
            </div>
          </div>
        `:""}

        <div class="group">
          <div class="group-title">
            <span>Colors (Design Tokens)</span>
            ${u?c`<button type="button" class="chip" @click=${()=>this._applyStyles(n.id,{[this._colorChannel]:""})}>Reset</button>`:""}
          </div>
          <div class="seg" aria-label="Color property">
            <button type="button" aria-pressed=${this._colorChannel==="background"} @click=${()=>{this._colorChannel="background"}}>Fill</button>
            <button type="button" aria-pressed=${this._colorChannel==="color"} @click=${()=>{this._colorChannel="color"}}>Text</button>
            <button type="button" aria-pressed=${this._colorChannel==="border-color"} @click=${()=>{this._colorChannel="border-color"}}>Border</button>
          </div>
          <div class="seg" aria-label="Token group">
            ${qe.map(m=>c`
              <button type="button" aria-pressed=${this._swatchGroup===m} @click=${()=>{this._swatchGroup=m}}>${m}</button>
            `)}
          </div>
          <div class="swatches">
            ${l.map(m=>c`
              <button
                type="button"
                class="swatch"
                aria-pressed=${u===m.token}
                title=${m.token}
                @click=${()=>{let x={[this._colorChannel]:m.token};this._colorChannel==="border-color"&&!o.border&&(x.border=`1px solid ${m.token}`),this._applyStyles(n.id,x)}}
              ><i style="background:${m.token}"></i>${m.label}</button>
            `)}
          </div>
        </div>

        <details class="advanced">
          <summary>Advanced: Custom Color, Lit Tag, Classes & CSS</summary>
          <div class="adv-body">
            <p class="muted">Prefer design tokens above so light, dark, and high-contrast themes switch cleanly.</p>
            <div class="color-row">
              <input type="color" aria-label="Custom color picker" .value=${u.startsWith("#")?u:"#2456c9"} @change=${m=>{let x={[this._colorChannel]:m.target.value};this._colorChannel==="border-color"&&!o.border&&(x.border=`1px solid ${m.target.value}`),this._applyStyles(n.id,x)}}>
              <input type="text" aria-label="Raw color token or hex" placeholder="var(--ui-...)" .value=${u} @change=${m=>this._applyStyles(n.id,{[this._colorChannel]:m.target.value.trim()})}>
            </div>
            <div class="row2">
              <label class="field">Element type
                <input type="text" .value=${n.kind||""} @change=${m=>this._emit("patch-node",{nodeId:n.id,patch:{kind:m.target.value}})}>
              </label>
              <label class="field">HTML / Lit Tag
                <input type="text" .value=${n.tag||""} placeholder="div or ui-card" @change=${m=>this._emit("patch-node",{nodeId:n.id,patch:{tag:m.target.value}})}>
              </label>
            </div>
            <div class="chips">
              ${Me.map(m=>c`
                <button
                  type="button"
                  class="chip"
                  aria-pressed=${r.has(m)}
                  @click=${()=>{let x=new Set(r);x.has(m)?x.delete(m):x.add(m),this._emit("patch-node",{nodeId:n.id,patch:{classes:[...x]}})}}
                >.${m}</button>
              `)}
            </div>
            <div class="group-sub">Raw CSS</div>
            ${d.map(([m,x])=>c`
              <div class="kv-row">
                <input type="text" aria-label="CSS property" .value=${m} readonly>
                <input type="text" aria-label="Value for ${m}" .value=${x} @change=${g=>this._emit("patch-node-style",{nodeId:n.id,prop:m,value:g.target.value})}>
                <button type="button" class="btn" aria-label="Remove ${m}" @click=${()=>this._emit("patch-node-style",{nodeId:n.id,prop:m,value:""})}>${h("close",14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New CSS property" placeholder="property" .value=${this._newCssKey} @input=${m=>{this._newCssKey=m.target.value}}>
              <input type="text" aria-label="New CSS value" placeholder="value" .value=${this._newCssVal} @input=${m=>{this._newCssVal=m.target.value}}>
              <button type="button" class="btn" aria-label="Add CSS property" @click=${()=>{this._newCssKey.trim()&&(this._emit("patch-node-style",{nodeId:n.id,prop:this._newCssKey.trim(),value:this._newCssVal.trim()}),this._newCssKey="",this._newCssVal="")}}>${h("plus",14)}</button>
            </div>
            <div class="group-sub">Attributes & Lit Props</div>
            ${p.map(([m,x])=>c`
              <div class="kv-row">
                <input type="text" aria-label="Attribute name" .value=${m} readonly>
                <input type="text" aria-label="Value for ${m}" .value=${x} @change=${g=>this._emit("patch-node-attr",{nodeId:n.id,attr:m,value:g.target.value})}>
                <button type="button" class="btn" aria-label="Remove ${m}" @click=${()=>this._emit("patch-node-attr",{nodeId:n.id,attr:m,value:null})}>${h("close",14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New attribute name" placeholder="attr" .value=${this._newAttrKey} @input=${m=>{this._newAttrKey=m.target.value}}>
              <input type="text" aria-label="New attribute value" placeholder="value" .value=${this._newAttrVal} @input=${m=>{this._newAttrVal=m.target.value}}>
              <button type="button" class="btn" aria-label="Add attribute" @click=${()=>{this._newAttrKey.trim()&&(this._emit("patch-node-attr",{nodeId:n.id,attr:this._newAttrKey.trim(),value:this._newAttrVal}),this._newAttrKey="",this._newAttrVal="")}}>${h("plus",14)}</button>
            </div>
          </div>
        </details>

        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("duplicate-node",{nodeId:n.id})}>${h("duplicate",15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${()=>this._emit("delete-node",{nodeId:n.id})}>${h("trash",15)} Delete</button>
        </div>
      `}if(e){let n=e.frame;return c`
        ${i}
        <div class="group">
          <div class="group-title">
            <span>Frame</span>
            <span class="id-badge" title="Frame ID: ${n.id}">${n.id}</span>
          </div>
          <label class="field">Frame name
            <input type="text" .value=${n.name||""} @input=${o=>this._emit("patch-frame",{frameId:n.id,patch:{name:o.target.value},coalesceKey:`frame-name:${n.id}`})}>
          </label>
          <div class="row2">
            <label class="field">Width (px)
              <input type="number" min="200" .value=${String(Math.round(n.width))} @change=${o=>this._emit("patch-frame",{frameId:n.id,patch:{width:Number(o.target.value)||390}})}>
            </label>
            <label class="field">Height (px)
              <input type="number" min="200" .value=${String(Math.round(n.height))} @change=${o=>this._emit("patch-frame",{frameId:n.id,patch:{height:Number(o.target.value)||780}})}>
            </label>
          </div>
          <div class="chips">
            ${gt.map(o=>c`
              <button type="button" class="chip" aria-pressed=${Math.round(n.width)===o.width} @click=${()=>this._emit("patch-frame",{frameId:n.id,patch:{width:o.width,height:o.height}})}>${o.width}px</button>
            `)}
          </div>
        </div>

        <div class="group">
          <div class="group-title">Theme & Surface</div>
          <div class="seg">
            ${["light","dark","hc"].map(o=>c`
              <button type="button" aria-pressed=${n.theme===o} @click=${()=>this._emit("set-frame-theme",{frameId:n.id,theme:o})}>
                ${o==="hc"?"High contrast":o[0].toUpperCase()+o.slice(1)}
              </button>
            `)}
          </div>
          <div class="group-sub"><span>Gap</span></div>
          <div class="chips">
            ${Bt.map(o=>c`
              <button type="button" class="chip" aria-pressed=${n.style?.gap===o.val} @click=${()=>this._emit("patch-frame-style",{frameId:n.id,prop:"gap",value:o.val})}>${o.label}</button>
            `)}
          </div>
          <div class="group-sub"><span>Padding</span></div>
          <div class="chips">
            ${Bt.map(o=>c`
              <button type="button" class="chip" aria-pressed=${n.style?.padding===o.val} @click=${()=>this._emit("patch-frame-style",{frameId:n.id,prop:"padding",value:o.val})}>${o.label}</button>
            `)}
          </div>
        </div>

        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("duplicate-frame",{frameId:n.id})}>${h("duplicate",15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${()=>this._emit("delete-frame",{frameId:n.id})}>${h("trash",15)} Delete</button>
        </div>
      `}return c`
      <div class="empty-box">
        <p class="muted">Click any element on a frame to edit it, double-click text to type inline, or drag items from the <strong>Blocks</strong> and <strong>Components</strong> tabs on the left.</p>
        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("open-blocks-tab")}>${h("block",15)} Open Blocks</button>
          <button type="button" class="btn" @click=${()=>this._emit("open-components-tab")}>${h("component",15)} Components</button>
        </div>
      </div>
    `}_renderPrototypeTab(){let t=Ie(this.doc),e=this.selectedNodeId?E(this.doc,this.selectedNodeId):null,i=e?.node?.interaction||null;return c`
      <div class="group">
        <div class="group-title">Interactive Preview</div>
        <button type="button" class="btn btn--primary" @click=${()=>this._emit("open-preview")}>${h("play",16)} Launch Prototype Preview</button>
      </div>

      ${e?c`
        <div class="group">
          <div class="group-title">On Click · ${e.node.name}</div>
          <label class="field">Action
            <select .value=${i?.action||""} @change=${n=>{let o=n.target.value;if(!o)this._emit("set-interaction",{nodeId:e.node.id,interaction:null});else{let r=t.find(d=>d.frame.id!==e.frame.id)?.frame.id||t[0]?.frame.id||"";this._emit("set-interaction",{nodeId:e.node.id,interaction:{trigger:"click",action:o,target_frame_id:o==="back"?"":i?.target_frame_id||r,transition:i?.transition||"fade"}})}}}>
              <option value="">None</option>
              <option value="navigate">Navigate to frame</option>
              <option value="overlay">Open overlay frame</option>
              <option value="back">Navigate back</option>
            </select>
          </label>

          ${i&&i.action!=="back"?c`
            <label class="field">Destination frame
              <select .value=${i.target_frame_id||""} @change=${n=>{this._emit("set-interaction",{nodeId:e.node.id,interaction:{...i,target_frame_id:n.target.value}})}}>
                <option value="">Choose frame…</option>
                ${t.map(({page:n,frame:o})=>c`
                  <option value=${o.id} ?selected=${i.target_frame_id===o.id}>${n.name} · ${o.name}</option>
                `)}
              </select>
            </label>
            <label class="field">Transition
              <select .value=${i.transition||"fade"} @change=${n=>{this._emit("set-interaction",{nodeId:e.node.id,interaction:{...i,transition:n.target.value}})}}>
                <option value="instant">Instant</option>
                <option value="fade">Fade</option>
                <option value="slide-left">Slide left</option>
              </select>
            </label>
          `:""}
        </div>
      `:c`<p class="muted">Click any button, card, or link on the canvas to wire a click transition to another frame.</p>`}
    `}_renderCodeTab(){let t=this._exportData;return c`
      <div class="chips">
        <button type="button" class="chip" aria-pressed=${this._codeSubtab==="lit"} @click=${()=>{this._codeSubtab="lit"}}>Lit Component</button>
        <button type="button" class="chip" aria-pressed=${this._codeSubtab==="html"} @click=${()=>{this._codeSubtab="html"}}>HTML + CSS</button>
        <button type="button" class="chip" @click=${()=>this._loadExport(!0)}>${h("refresh",14)} Refresh</button>
      </div>
      ${this._exportLoading?c`<p class="muted" role="status">Generating Lit & CSS…</p>`:""}
      ${this._exportErr?c`
        <div class="error-card" role="alert">
          <span>${this._exportErr}</span>
          <button type="button" class="btn" @click=${()=>this._loadExport(!0)}>${h("refresh",14)} Retry</button>
        </div>
      `:""}
      ${!this._exportLoading&&!this._exportErr&&!t?c`<p class="muted">Select a frame or element to generate Lit and HTML/CSS code.</p>`:""}
      ${!this._exportLoading&&t?this._codeSubtab==="lit"?c`
        <div class="code-box">
          <div class="code-head">
            <span>&lt;${t.tag_name}&gt; (Lit 3)</span>
            <button type="button" class="btn" @click=${()=>this._copy("lit",t.lit)}>${this._copied==="lit"?"Copied!":"Copy Lit"}</button>
          </div>
          <pre class="code">${t.lit}</pre>
        </div>
      `:c`
        <div class="code-box">
          <div class="code-head">
            <span>HTML</span>
            <button type="button" class="btn" @click=${()=>this._copy("html",t.html)}>${this._copied==="html"?"Copied!":"Copy HTML"}</button>
          </div>
          <pre class="code">${t.html}</pre>
        </div>
        <div class="code-box">
          <div class="code-head">
            <span>CSS</span>
            <button type="button" class="btn" @click=${()=>this._copy("css",t.css)}>${this._copied==="css"?"Copied!":"Copy CSS"}</button>
          </div>
          <pre class="code">${t.css}</pre>
        </div>
      `:""}
    `}_renderCollabTab(){let t=this.doc?.comments||[],e=this.mentionHint||"@agent";return c`
      <div class="group">
        <div class="group-title">Collaborate with Agents</div>
        <label class="field">New pin note (mention ${e} to wake an agent)
          <textarea rows="2" placeholder="${e} adjust spacing and contrast on this card..." .value=${this._pinBody} @input=${i=>{this._pinBody=i.target.value}}></textarea>
        </label>
        <div class="row2">
          <select aria-label="Target chat channel" .value=${String(this._pinChannelId||0)} @change=${i=>{this._pinChannelId=Number(i.target.value)}}>
            <option value="0">Pin only (no chat)</option>
            ${(this.channels||[]).map(i=>c`<option value=${i.id}>Post to #${i.name}</option>`)}
          </select>
          <button type="button" class="btn btn--primary" @click=${()=>{this._pinBody.trim()&&(this._emit("submit-comment",{body:this._pinBody.trim(),channelId:this._pinChannelId}),this._pinBody="")}}>Post Pin</button>
        </div>
      </div>

      <div class="group">
        <div class="group-title">Canvas Pins (${t.filter(i=>!i.resolved).length} open)</div>
        ${t.length?"":c`<p class="muted">No pins yet. Select the Pin tool (P) in the toolbar or post one above.</p>`}
        ${t.map((i,n)=>c`
          <div class="pin-card" data-active=${this.selectedPinId===i.id?"true":"false"}>
            <div class="pin-meta">
              <strong>#${n+1} · ${i.author}</strong>
              <button type="button" class="chip" @click=${()=>this._emit("resolve-comment",{commentId:i.id,resolved:!i.resolved})}>
                ${i.resolved?"Reopen":"Resolve"}
              </button>
            </div>
            <div>${i.body}</div>
            ${(i.replies||[]).map(o=>c`
              <div class="reply"><strong>${o.author}:</strong> ${o.body}</div>
            `)}
            <div class="kv-row" style="grid-template-columns: 1fr auto;">
              <input
                type="text"
                aria-label="Reply to pin ${n+1}"
                placeholder="Reply…"
                .value=${this._replyDrafts[i.id]||""}
                @input=${o=>{this._replyDrafts={...this._replyDrafts,[i.id]:o.target.value}}}
                @keydown=${o=>{o.key==="Enter"&&!o.shiftKey&&(o.preventDefault(),this._submitReply(i.id))}}
              >
              <button type="button" class="btn" @click=${()=>this._submitReply(i.id)}>Reply</button>
            </div>
          </div>
        `)}
      </div>

      <div class="group">
        <div class="group-title">Design Audit</div>
        <button type="button" class="btn" ?disabled=${this._auditLoading} @click=${this._runAudit}>
          ${this._auditLoading?"Running audit\u2026":"Run Audit (Touch \xB7 A11y \xB7 Tokens)"}
        </button>
        ${this._auditErr?c`
          <div class="error-card" role="alert">
            <span>${this._auditErr}</span>
            <button type="button" class="btn" @click=${this._runAudit}>${h("refresh",14)} Retry</button>
          </div>
        `:""}
        ${this._audit?c`
          <p class="muted">${this._audit.errors} errors · ${this._audit.warnings} warnings · ${this._audit.infos} info</p>
          ${this._audit.findings.map(i=>c`
            <button type="button" class="finding" @click=${()=>this._emit("focus-target",{targetId:i.target_id})}>
              <span class="finding-head">
                <span class="sev-badge" data-sev=${i.severity}>${i.severity}</span>
                <strong>${De(i.rule)}</strong>
              </span>
              ${i.target_name?c`<span class="finding-target">${i.target_name}</span>`:""}
              <span class="muted">${i.message}</span>
            </button>
          `)}
        `:""}
      </div>
    `}render(){return c`
      <div class="tabs" role="tablist" aria-label="Inspector tabs" @keydown=${this._onTabKeydown}>
        ${Ct.map(t=>{let e=this.activeTab===t.id;return c`
            <button
              id="inspector-tab-${t.id}"
              type="button"
              role="tab"
              aria-selected=${e?"true":"false"}
              tabindex=${e?"0":"-1"}
              @click=${()=>this._emit("inspector-tab",{tab:t.id})}
            >${t.label}</button>
          `})}
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="inspector-tab-${this.activeTab}">
        ${this.activeTab==="design"?this._renderDesignTab():""}
        ${this.activeTab==="prototype"?this._renderPrototypeTab():""}
        ${this.activeTab==="code"?this._renderCodeTab():""}
        ${this.activeTab==="collab"?this._renderCollabTab():""}
      </div>
    `}};customElements.define("studio-inspector",oe);var ae=class extends L{static properties={doc:{type:Object},startFrameId:{type:String},_currentFrameId:{state:!0},_history:{state:!0},_themeOverride:{state:!0},_flash:{state:!0},_transition:{state:!0}};static styles=H`
    :host {
      --_bg: var(--panel, #ffffff);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_on-accent: var(--on-accent, #ffffff);
      --_scrim: var(--scrim, rgb(24 24 27 / 0.55));
      --_radius: var(--radius, 8px);
      position: fixed;
      inset: 0;
      z-index: 60;
      display: flex;
      flex-direction: column;
      background: var(--_scrim);
      color: var(--_ink);
    }
    button { font: inherit; color: inherit; }
    button:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      background: var(--_bg);
      color: var(--_ink);
      border-bottom: 1px solid var(--_ink);
      font-size: 0.875rem;
    }
    .bar .frame-label {
      color: var(--_muted);
      font-size: 0.8125rem;
    }
    .bar .spacer { flex: 1; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 12px;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover:not(:disabled) { background: var(--_sunken); }
    .btn:disabled {
      background: var(--_sunken);
      color: var(--_muted);
      cursor: not-allowed;
    }
    .btn[aria-pressed="true"] {
      background: var(--_ink);
      color: var(--_bg);
      border-color: var(--_ink);
    }
    .stage {
      flex: 1;
      overflow: auto;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .device {
      box-sizing: border-box;
      border-radius: 12px;
      overflow: auto;
      border: 1px solid var(--_rule-strong);
      background: var(--ui-surface-ground, #f1f0ec);
      color: var(--ui-ink, #14161a);
      font-family: var(--ui-font-sans, system-ui, sans-serif);
      transition: opacity 180ms ease, transform 200ms ease;
    }
    .device[data-theme="light"] { color-scheme: light; }
    .device[data-theme="dark"] { color-scheme: dark; }
    .device[data-theme="hc"] { color-scheme: light; }
    .device[data-anim="fade"] { opacity: 0.35; }
    .device[data-anim="slide-left"] { transform: translateX(24px); opacity: 0.35; }
    .device [data-hotspot-flash="true"] {
      outline: 3px solid var(--_accent) !important;
      outline-offset: 2px;
    }
    @media (max-width: 63.99em) {
      .btn { min-height: 44px; }
      .stage { padding: 12px; }
    }
  `;constructor(){super(),this._history=[],this._themeOverride="",this._flash=!1,this._transition="",this._previousFocus=null,this._onKeyDown=t=>{t.key==="Escape"&&(t.preventDefault(),t.stopPropagation(),this._close())}}_deepActiveElement(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}connectedCallback(){super.connectedCallback(),this._previousFocus=this._deepActiveElement(),window.addEventListener("keydown",this._onKeyDown,!0),this._currentFrameId=this.startFrameId||this.doc?.pages?.[0]?.frames?.[0]?.id||""}firstUpdated(){this.renderRoot.querySelector(".preview-close-btn")?.focus()}disconnectedCallback(){window.removeEventListener("keydown",this._onKeyDown,!0),clearTimeout(this._flashTimer);let t=this._previousFocus;this._previousFocus=null,t&&t.isConnected&&typeof t.focus=="function"&&queueMicrotask(()=>t.focus()),super.disconnectedCallback()}updated(){let e=I(this.doc,this._currentFrameId)?.frame,i=this.renderRoot.querySelector(".device");if(!(!e||!i)){i.replaceChildren(),i.style.cssText="",i.style.width=`min(100%, ${e.width}px)`,i.style.minHeight=`${e.height}px`,e.background&&(i.style.background=e.background);for(let[n,o]of Object.entries(e.style||{}))i.style.setProperty(n,o);for(let n of e.children||[])i.append($t(n,{preview:!0,flashHotspots:this._flash,onNavigate:o=>this._handleNavigate(o)}))}}_handleNavigate(t){if(t.action==="back"){this._goBack();return}!t.target_frame_id||!I(this.doc,t.target_frame_id)||(this._history=[...this._history,this._currentFrameId],t.transition&&t.transition!=="instant"&&(this._transition=t.transition,setTimeout(()=>{this._transition=""},190)),this._currentFrameId=t.target_frame_id)}_goBack(){if(!this._history.length)return;let t=this._history[this._history.length-1];this._history=this._history.slice(0,-1),this._currentFrameId=t}_restart(){this._history=[],this._currentFrameId=this.startFrameId||this.doc?.pages?.[0]?.frames?.[0]?.id||""}_flashHotspots(){this._flash=!0,clearTimeout(this._flashTimer),this._flashTimer=setTimeout(()=>{this._flash=!1},650)}_close(){this.dispatchEvent(new CustomEvent("close-preview",{bubbles:!0,composed:!0}))}render(){let t=I(this.doc,this._currentFrameId)?.frame,e=this._themeOverride||t?.theme||"light";return c`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div class="bar" role="toolbar" aria-label="Prototype preview controls">
        <strong>Prototype Preview</strong>
        <span class="frame-label">${t?`${t.name} (${Math.round(t.width)}\xD7${Math.round(t.height)})`:"No frame"}</span>
        <span class="spacer"></span>
        <button type="button" class="btn" ?disabled=${!this._history.length} @click=${this._goBack}>${h("back",16)} Back</button>
        <button type="button" class="btn" @click=${this._restart}>${h("refresh",16)} Restart</button>
        ${["","light","dark","hc"].map(i=>c`
          <button
            type="button"
            class="btn"
            aria-pressed=${this._themeOverride===i}
            @click=${()=>{this._themeOverride=i}}
          >${i===""?"Auto":i==="hc"?"HC":i[0].toUpperCase()+i.slice(1)}</button>
        `)}
        <button type="button" class="btn preview-close-btn" @click=${this._close}>${h("close",16)} Close (Esc)</button>
      </div>
      <div class="stage" @click=${i=>{i.target===i.currentTarget&&this._flashHotspots()}}>
        <div
          class="device"
          data-theme=${e}
          data-anim=${this._transition}
          @click=${i=>{i.composedPath().some(n=>n?.dataset?.interactive==="true"||["INPUT","TEXTAREA","SELECT","BUTTON","A"].includes(n?.tagName))||this._flashHotspots()}}
        ></div>
      </div>
    `}};customElements.define("studio-preview",ae);var se=class extends L{static properties={channels:{type:Array},agents:{type:Array},projectName:{type:String},_docs:{state:!0},_doc:{state:!0},_pageId:{state:!0},_selectedFrameId:{state:!0},_selectedNodeId:{state:!0},_selectedPinId:{state:!0},_mode:{state:!0},_previewOpen:{state:!0},_activeTool:{state:!0},_inspectorTab:{state:!0},_zoom:{state:!0},_panX:{state:!0},_panY:{state:!0},_status:{state:!0},_statusTitle:{state:!0},_statusTone:{state:!0},_liveBadge:{state:!0},_saveError:{state:!0},_conflict:{state:!0},_undoCount:{state:!0},_redoCount:{state:!0},_blockUndoCount:{state:!0},_blockRedoCount:{state:!0},_newDialogOpen:{state:!0},_newDocName:{state:!0},_newDocStarter:{state:!0},_renameDocModal:{state:!0},_renamePageModal:{state:!0},_pendingPin:{state:!0},_pendingPinBody:{state:!0},_pendingPinChannel:{state:!0},_editingComponentId:{state:!0},_editingBlockId:{state:!0},_blockLibrary:{state:!0},_compTheme:{state:!0},_compWidth:{state:!0},_compModal:{state:!0},_blockModal:{state:!0},_fileMenuOpen:{state:!0},_zoomMenuOpen:{state:!0},_insertMenuOpen:{state:!0},_mobilePane:{state:!0},_showLeft:{state:!0},_showRight:{state:!0},_helpOpen:{state:!0},_confirmModal:{state:!0},_undoBanner:{state:!0}};static styles=H`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_hover: var(--hover, #e8e6df);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_accent-hover: var(--accent-hover, #bf3d0a);
      --_accent-soft: var(--accent-soft, #fff1e8);
      --_accent-text: var(--accent-text, #b83a08);
      --_on-accent: var(--on-accent, #ffffff);
      --_ok: var(--ok, #157347);
      --_ok-tint: var(--ok-tint, #e6f5ec);
      --_warn: var(--warn, #9a6000);
      --_warn-tint: var(--warn-tint, #fcf0d6);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_scrim: var(--scrim, rgb(24 24 27 / 0.45));
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
      --_radius-sm: var(--radius-sm, 6px);
      --_radius-lg: var(--radius-lg, 12px);
      --_shadow-xs: var(--shadow-xs, 0 1px 2px rgb(24 24 27 / 0.05));
      --_shadow-md: var(--shadow-md, 0 6px 18px -4px rgb(24 24 27 / 0.09));
      --_shadow-lg: var(--shadow-lg, 0 24px 48px -12px rgb(24 24 27 / 0.22));
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      background: var(--_bg);
      color: var(--_ink);
      font-family: var(--_sans);
      position: relative;
    }
    button, input, select, textarea { font: inherit; color: inherit; }
    button:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: 2px;
    }

    .toolbar {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px;
      min-height: 48px;
      padding: 6px 10px;
      border-bottom: 1px solid var(--_rule);
      background: var(--_bg);
      font-size: 0.78rem;
      position: relative;
      z-index: 30;
    }
    .nav-left, .nav-center, .nav-right {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .nav-center { justify-content: center; gap: 6px; }
    .nav-right { justify-content: flex-end; flex-wrap: nowrap; }
    .nav-sep { width: 1px; height: 20px; background: var(--_rule); margin: 0 2px; flex: none; }

    .tool-strip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 2px;
      border-radius: var(--_radius);
      overflow: visible;
      flex: none;
    }
    .tool-strip > button,
    .tool-strip .tool-trigger {
      border: 0;
      background: transparent;
      min-width: 32px;
      min-height: 30px;
      padding: 0 6px;
      border-radius: var(--_radius-sm);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--_muted);
      cursor: pointer;
      flex: none;
      box-shadow: none;
      transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    .tool-strip > button:hover,
    .tool-strip .tool-trigger:hover { background: var(--_bg); color: var(--_ink); }
    .tool-strip > button[aria-pressed="true"],
    .tool-strip .tool-trigger[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_accent-text);
      box-shadow: var(--_shadow-xs);
    }
    .tool-kbd {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 600;
      padding: 1px 5px;
      border-radius: var(--_radius-sm);
      background: var(--_sunken);
      border: 1px solid var(--_rule-strong);
      color: var(--_muted);
    }
    .dropdown button[aria-checked="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      font-weight: 700;
    }

    .doc-select {
      font-weight: 600;
      font-size: 0.78rem;
      min-width: 112px;
      max-width: 196px;
      min-height: 32px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_bg);
      padding: 3px 8px;
      box-shadow: var(--_shadow-xs);
      cursor: pointer;
    }
    .doc-select:hover { border-color: var(--_muted); }

    .menu-anchor { position: relative; flex: none; }
    .dropdown {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      min-width: 240px;
      padding: 6px;
      border-radius: var(--_radius-lg);
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      box-shadow: var(--_shadow-md);
      display: flex;
      flex-direction: column;
      gap: 2px;
      z-index: 60;
    }
    .dropdown.right { left: auto; right: 0; min-width: 180px; }
    .dropdown button {
      border: 0;
      background: transparent;
      text-align: left;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: var(--_radius);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .dropdown .item-lead {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .dropdown button:hover { background: var(--_sunken); }
    .dropdown button.danger { color: var(--_bad); }
    .dropdown button.danger:hover { background: var(--_bad-tint); }
    .dropdown hr { border: 0; border-top: 1px solid var(--_rule); margin: 4px 0; }
    .dropdown .menu-label {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--_muted);
      padding: 4px 10px 2px;
    }

    .toolbar button {
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      border-radius: var(--_radius);
      min-height: 32px;
      padding: 3px 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex: none;
      box-shadow: var(--_shadow-xs);
      transition: background 140ms ease, border-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    .toolbar button.icon-btn {
      min-width: 32px;
      padding: 0;
    }
    .toolbar button:hover:not(:disabled) {
      background: var(--_hover);
      border-color: var(--_muted);
      box-shadow: 0 2px 6px rgb(24 24 27 / 0.1);
    }
    .toolbar button[aria-pressed="true"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 40%, transparent);
    }
    .toolbar button:disabled { opacity: 0.45; cursor: default; box-shadow: none; }

    .toolbar .play-btn {
      background: var(--_accent);
      color: var(--_on-accent);
      border-color: transparent;
      font-weight: 600;
      padding: 3px 10px;
    }
    .toolbar .play-btn:hover {
      background: var(--_accent-hover);
      color: var(--_on-accent);
    }

    .seg {
      display: inline-flex;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 2px;
      border-radius: var(--_radius);
      gap: 2px;
      flex: none;
    }
    .seg button {
      border: 0;
      background: transparent;
      min-height: 26px;
      padding: 2px 8px;
      border-radius: var(--_radius-sm);
      font-weight: 600;
      font-size: 0.78rem;
      color: var(--_muted);
      box-shadow: none;
    }
    .seg button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border: 0;
      box-shadow: var(--_shadow-xs);
    }

    .conflict-banner,
    .save-error-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      padding: 8px 12px;
      font-size: 0.8125rem;
      border-bottom: 1px solid var(--_rule);
      z-index: 25;
    }
    .conflict-banner {
      background: var(--_warn-tint);
      color: var(--_warn);
      border-bottom-color: color-mix(in oklch, var(--_warn) 35%, transparent);
    }
    .save-error-bar {
      display: none;
      background: var(--_bad-tint);
      color: var(--_bad);
      border-bottom-color: color-mix(in oklch, var(--_bad) 35%, transparent);
    }
    .conflict-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .conflict-banner button,
    .save-error-bar button {
      min-height: 30px;
      padding: 4px 10px;
      border-radius: var(--_radius-sm);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .conflict-banner .conflict-primary {
      background: var(--_accent);
      color: var(--_on-accent);
      border: 1px solid transparent;
    }
    .conflict-banner .conflict-primary:hover { background: var(--_accent-hover); }
    .conflict-banner .conflict-secondary,
    .save-error-bar button {
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_rule-strong);
    }
    .conflict-banner .conflict-secondary:hover,
    .save-error-bar button:hover { background: var(--_sunken); }

    .mobile-switcher {
      display: none;
      align-items: center;
      gap: 4px;
      padding: 6px 10px;
      border-bottom: 1px solid var(--_rule);
      background: var(--_sunken);
    }
    .mobile-switcher button {
      flex: 1;
      min-height: 44px;
      border: 1px solid transparent;
      border-radius: var(--_radius);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--_muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .mobile-switcher button[aria-selected="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border-color: var(--_rule-strong);
    }

    .workspace {
      --col-left: 248px;
      --col-right: 320px;
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: var(--col-left) minmax(0, 1fr) var(--col-right);
    }
    .workspace.hide-left { grid-template-columns: minmax(0, 1fr) var(--col-right); }
    .workspace.hide-right { grid-template-columns: var(--col-left) minmax(0, 1fr); }
    .workspace.hide-left.hide-right { grid-template-columns: minmax(0, 1fr); }
    .workspace.hide-left studio-layers { display: none; }
    .workspace.hide-right studio-inspector { display: none; }

    @media (max-width: 78em) {
      .workspace {
        --col-left: 248px;
        --col-right: 284px;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .nav-left { flex: 1 1 auto; order: 1; min-width: 0; }
      .nav-right { order: 2; }
      .nav-center { flex: 1 1 100%; order: 3; justify-content: space-between; }
      .doc-select { max-width: 60%; }
    }

    @media (max-width: 63.99em) {
      .toolbar button,
      .toolbar button.icon-btn,
      .tool-strip > button,
      .tool-strip .tool-trigger,
      .doc-select,
      .dropdown button,
      .seg button,
      .primary-btn,
      .secondary-btn,
      .danger-btn,
      .undo-banner button {
        min-height: 40px;
      }
      .toolbar button.icon-btn {
        min-width: 40px;
      }
    }

    @media (max-width: 47.99em) {
      .desktop-only,
      .phone-hide { display: none !important; }
      .save-error-bar { display: flex; }
      .mobile-switcher { display: flex; padding: 4px 8px; }
      .mobile-switcher button { min-height: 38px; }
      .toolbar { padding: 5px 8px; gap: 5px; }
      .toolbar button,
      .toolbar button.icon-btn,
      .tool-strip > button,
      .tool-strip .tool-trigger,
      .doc-select {
        min-height: 36px;
      }
      .toolbar button.icon-btn { min-width: 36px; }
      .workspace,
      .workspace.hide-left,
      .workspace.hide-right,
      .workspace.hide-left.hide-right {
        grid-template-columns: minmax(0, 1fr);
      }
      .workspace studio-layers,
      .workspace studio-canvas,
      .workspace studio-inspector {
        display: none;
      }
      .workspace[data-mobile-pane="layers"] studio-layers { display: flex; }
      .workspace[data-mobile-pane="canvas"] studio-canvas { display: block; }
      .workspace[data-mobile-pane="inspector"] studio-inspector { display: flex; }
      .nav-center { flex: 1 1 auto; order: 1; justify-content: flex-start; gap: 4px; }
      .nav-right { flex: 0 0 auto; order: 1; justify-content: flex-end; gap: 4px; }
      .nav-left { flex: 1 1 100%; order: 2; justify-content: space-between; gap: 4px; }
      .nav-sep { display: none; }
      .doc-select { min-width: 0; max-width: 100%; flex: 1 1 7rem; }
      .tool-strip { flex: 1 1 auto; justify-content: space-between; }
      .tool-strip > button,
      .tool-strip .tool-trigger {
        padding: 0 6px;
        font-size: 0.72rem;
        gap: 3px;
      }
    }

    .undo-banner {
      position: absolute;
      left: 50%;
      bottom: 16px;
      transform: translateX(-50%);
      z-index: 45;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px 6px 14px;
      border-radius: var(--_radius);
      background: var(--_bg);
      color: var(--_ink);
      border: 1px solid var(--_ink);
      font-size: 0.8125rem;
      font-weight: 500;
      max-width: calc(100% - 24px);
    }
    .undo-banner span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .undo-banner .undo-action {
      border: 1px solid var(--_ink);
      border-radius: var(--_radius);
      min-height: 34px;
      padding: 4px 12px;
      background: var(--_accent);
      color: var(--_on-accent);
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex: none;
    }
    .undo-banner .undo-action:hover { background: var(--_ink); color: var(--_ground); }
    .undo-banner .undo-dismiss {
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      min-width: 34px;
      min-height: 34px;
      padding: 0;
      background: transparent;
      color: var(--_muted);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
    }
    .undo-banner .undo-dismiss:hover { background: var(--_sunken); color: var(--_ink); }

    .empty-state {
      flex: 1;
      display: grid;
      place-items: center;
      padding: 32px;
      text-align: center;
      background: var(--_ground);
    }
    .empty-card {
      max-width: 480px;
      background: var(--_bg);
      border: 1px solid var(--_rule);
      border-radius: var(--_radius-lg);
      box-shadow: var(--_shadow-md);
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .empty-card h2 {
      margin: 0;
      font: 700 1.5rem/1.15 var(--_sans);
      letter-spacing: -0.025em;
      text-wrap: balance;
    }
    .empty-card p { margin: 0; color: var(--_muted); font-size: 0.9375rem; line-height: 1.55; }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      background: var(--_scrim);
      backdrop-filter: blur(4px);
      display: grid;
      place-items: center;
      padding: 16px;
    }
    .modal-card {
      width: min(440px, 100%);
      max-height: 90vh;
      overflow-y: auto;
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      border-radius: var(--radius-xl, 16px);
      box-shadow: var(--_shadow-lg);
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .modal-card h3 {
      margin: 0;
      font-size: 1rem;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .modal-card p {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.45;
      color: var(--_muted);
    }
    .modal-card input[type="text"], .modal-card textarea, .modal-card select {
      width: 100%;
      box-sizing: border-box;
      min-height: 36px;
      padding: 7px 10px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_ground);
      font-size: 0.875rem;
    }
    .modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; flex-wrap: wrap; }
    .primary-btn {
      background: var(--_accent);
      color: var(--_on-accent);
      border: 1px solid transparent;
      font-weight: 600;
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      box-shadow: var(--_shadow-xs);
    }
    .primary-btn:hover { background: var(--_accent-hover); color: var(--_on-accent); }
    .secondary-btn {
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .secondary-btn:hover { background: var(--_sunken); }
    .danger-btn {
      background: var(--_bad);
      color: #ffffff;
      border: 1px solid var(--_ink);
      font-weight: 700;
      min-height: 36px;
      padding: 7px 14px;
      border-radius: var(--_radius);
      font-size: 0.8125rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .danger-btn:hover { filter: brightness(0.92); }

    .shortcut-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .shortcut-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 0.8125rem;
      padding: 5px 0;
      border-bottom: 1px solid var(--_rule);
    }
    .shortcut-row:last-child { border-bottom: 0; }
    .shortcut-key {
      font-family: var(--_mono);
      font-size: 0.75rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      border: 1px solid var(--_rule-strong);
      color: var(--_ink);
      white-space: nowrap;
    }
  `;constructor(){super(),this.channels=[],this.agents=[],this.projectName="",this._docs=[],this._doc=null,this._pageId="",this._selectedFrameId="",this._selectedNodeId="",this._selectedPinId="",this._mode="design",this._previewOpen=!1,this._activeTool="select",this._inspectorTab="design",this._zoom=.9,this._panX=28,this._panY=24,this._status="",this._statusTitle="",this._statusTone="saved",this._liveBadge="",this._saveError=null,this._conflict=null,this._requestedDocId="",this._undo=[],this._redo=[],this._undoCount=0,this._redoCount=0,this._blockUndo=[],this._blockRedo=[],this._blockUndoCount=0,this._blockRedoCount=0,this._lastCoalesceKey="",this._lastCoalesceAt=0,this._saveTimer=null,this._saving=!1,this._newDialogOpen=!1,this._newDocName="",this._newDocStarter=!0,this._renameDocModal=null,this._renamePageModal=null,this._pendingPin=null,this._pendingPinBody="",this._pendingPinChannel=0,this._editingComponentId="",this._editingBlockId="",this._blockLibrary={version:0,blocks:[]},this._compTheme="light",this._compWidth=440,this._compModal=null,this._blockModal=null,this._fileMenuOpen=!1,this._zoomMenuOpen=!1,this._insertMenuOpen=!1,this._mobilePane="canvas",this._showLeft=!0,this._showRight=!0,this._helpOpen=!1,this._confirmModal=null,this._undoBanner=null,this._undoBannerTimer=null,this._blockSaveTimer=null,this._lastFocusBeforeModal=null,this._closeMenus=()=>{this._fileMenuOpen&&(this._fileMenuOpen=!1),this._zoomMenuOpen&&(this._zoomMenuOpen=!1),this._insertMenuOpen&&(this._insertMenuOpen=!1)},this._onKeyDown=t=>{if(!this.offsetParent)return;if(t.key==="Escape"){if(this._previewOpen)return;if(this._hasOpenModal()){t.preventDefault(),this._closeAllModals();return}if(this._fileMenuOpen||this._zoomMenuOpen||this._insertMenuOpen){t.preventDefault(),this._closeMenus();return}if(this._activeTool!=="select"){t.preventDefault(),this._activeTool="select";return}return}if(t.key==="Tab"&&this._hasOpenModal()){this._trapModalFocus(t);return}if(this._hasOpenModal()||this._previewOpen||t.composedPath().some(n=>["INPUT","TEXTAREA","SELECT"].includes(n?.tagName)||n?.isContentEditable))return;let e=t.ctrlKey||t.metaKey,i=t.key.toLowerCase();if(e&&i==="z")t.preventDefault(),t.shiftKey?this._doRedo():this._doUndo();else if(e&&i==="d")t.preventDefault(),this._selectedNodeId?this._duplicateNode(this._selectedNodeId):this._selectedFrameId&&!this._editingComponentId&&!this._editingBlockId&&this._duplicateFrame(this._selectedFrameId);else if(e&&t.key==="0")t.preventDefault(),this._fitCanvas();else if(!t.altKey&&(t.key==="="||t.key==="+"))t.preventDefault(),this._zoom=Math.min(2.5,+(this._zoom+.15).toFixed(2));else if(!t.altKey&&t.key==="-")t.preventDefault(),this._zoom=Math.max(.25,+(this._zoom-.15).toFixed(2));else if(!e&&!t.altKey&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(t.key))this._selectedNodeId&&this._nudgeSelectedNode(t.key,t.shiftKey?16:4)&&t.preventDefault();else if(t.key==="?")t.preventDefault(),this._helpOpen?this._closeModal(()=>{this._helpOpen=!1}):this._openModal(()=>{this._helpOpen=!0});else if(t.key==="Delete"||t.key==="Backspace")this._selectedNodeId?(t.preventDefault(),this._deleteNode(this._selectedNodeId)):this._selectedFrameId&&!this._editingComponentId&&!this._editingBlockId&&(t.preventDefault(),this._deleteFrame(this._selectedFrameId));else if(!e&&!t.altKey){let n=tt.find(o=>o.key.toLowerCase()===i);n&&(t.preventDefault(),this._activeTool=n.id)}}}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this._onKeyDown),window.addEventListener("pointerdown",this._closeMenus)}disconnectedCallback(){window.removeEventListener("keydown",this._onKeyDown),window.removeEventListener("pointerdown",this._closeMenus),clearTimeout(this._saveTimer),clearTimeout(this._blockSaveTimer),clearTimeout(this._undoBannerTimer),clearTimeout(this._liveTimer),super.disconnectedCallback()}_mentionHint(){let t=this.agents||[],i=t.find(n=>/design|ui|ux/i.test(`${n.meta?.id||""} ${n.meta?.role||""}`))||t[0];return i?.meta?.id?`@${i.meta.id}`:"@agent"}_emitDocsCount(){this.dispatchEvent(new CustomEvent("studio-docs-changed",{detail:{count:(this._docs||[]).length},bubbles:!0,composed:!0}))}_syncUndoCounts(){this._undoCount=this._undo.length,this._redoCount=this._redo.length,this._blockUndoCount=this._blockUndo.length,this._blockRedoCount=this._blockRedo.length}_showUndoBanner(t){this._undoBanner={message:t},clearTimeout(this._undoBannerTimer),this._undoBannerTimer=setTimeout(()=>{this._undoBanner=null},6e3)}_dismissUndoBanner(){clearTimeout(this._undoBannerTimer),this._undoBanner=null}_deepActiveElement(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}_hasOpenModal(){return!!(this._newDialogOpen||this._renameDocModal||this._renamePageModal||this._pendingPin||this._compModal||this._blockModal||this._helpOpen||this._confirmModal)}_openModal(t,{selectText:e=!1}={}){this._hasOpenModal()||(this._lastFocusBeforeModal=this._deepActiveElement()),t(),this.updateComplete.then(()=>{let i=this.renderRoot.querySelector(".modal-card");if(!i)return;let n=i.querySelector('input:not([type="checkbox"]):not([disabled]):not([readonly]), textarea:not([disabled]), select:not([disabled]), button.primary-btn:not([disabled]), button:not([disabled])');n&&typeof n.focus=="function"&&(n.focus(),e&&typeof n.select=="function"&&n.select())})}_closeModal(t){if(t(),!this._hasOpenModal()){let e=this._lastFocusBeforeModal;this._lastFocusBeforeModal=null,e&&e.isConnected&&typeof e.focus=="function"&&this.updateComplete.then(()=>e.focus())}}_closeAllModals(){this._closeModal(()=>{this._newDialogOpen=!1,this._renameDocModal=null,this._renamePageModal=null,this._pendingPin=null,this._compModal=null,this._blockModal=null,this._helpOpen=!1,this._confirmModal=null})}_trapModalFocus(t){let e=this.renderRoot.querySelector(".modal-card");if(!e)return;let i=[...e.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];if(!i.length)return;let n=i[0],o=i[i.length-1],r=this._deepActiveElement();t.shiftKey&&(r===n||!e.contains(r))?(t.preventDefault(),o.focus()):!t.shiftKey&&(r===o||!e.contains(r))&&(t.preventDefault(),n.focus())}_emitDocSelected(t){this.dispatchEvent(new CustomEvent("studio-doc-selected",{detail:{docId:t||""},bubbles:!0,composed:!0}))}async openDocById(t){let e=String(t||"").trim();return e?(this._requestedDocId=e,this._doc?.id===e?!0:await this._openDoc(e)):!1}_requestConfirm({title:t,message:e,confirmLabel:i="Delete",onConfirm:n}){this._openModal(()=>{this._confirmModal={title:t,message:e,confirmLabel:i,onConfirm:n}})}async refreshFromServer(t=!1){try{let[{documents:e},i]=await Promise.all([N.listDocs(),N.getBlocks().catch(()=>null)]);if(i?.blocks&&(!this._blockLibrary?.version||i.version>=this._blockLibrary.version)&&(this._blockLibrary=i),this._docs=e||[],this._emitDocsCount(),!this._doc&&this._docs.length){let n=this._requestedDocId&&this._docs.find(o=>o.id===this._requestedDocId);await this._openDoc(n?n.id:this._docs[0].id);return}if(this._doc){let n=this._docs.find(o=>o.id===this._doc.id);if(!n){this._doc=null,this._conflict=null,this._docs.length?await this._openDoc(this._docs[0].id):this._emitDocSelected("");return}if(this._conflict&&this._conflict.docId===this._doc.id)return;if(n.version>this._doc.version&&!this._saving){let{document:o}=await N.getDoc(this._doc.id);this._doc=o,this._ensureValidSelection(),this._status="Saved",this._statusTone="saved",this._statusTitle=`v${o.version} \xB7 ${o.updated_by||"saved"}`,t&&(this._liveBadge=`Live update \xB7 ${o.updated_by||"agent"}`,clearTimeout(this._liveTimer),this._liveTimer=setTimeout(()=>{this._liveBadge=""},4e3))}}}catch(e){this._notify(e.message,!0)}}async _openDoc(t){try{let{document:e}=await N.getDoc(t);return this._doc=e,this._requestedDocId=e.id,this._conflict=null,this._saveError=null,this._undo=[],this._redo=[],this._syncUndoCounts(),this._pageId=e.pages?.[0]?.id||"",this._selectedFrameId=e.pages?.[0]?.frames?.[0]?.id||"",this._selectedNodeId="",this._selectedPinId="",this._editingComponentId="",this._editingBlockId="",this._status="Saved",this._statusTone="saved",this._statusTitle=`v${e.version} \xB7 ${e.updated_by||"saved"}`,this._emitDocSelected(e.id),this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas())),!0}catch(e){return this._notify(e.message,!0),!1}}_fitCanvas(){this.renderRoot.querySelector("studio-canvas")?.fitToPage?.()}_ensureValidSelection(){if(this._doc&&(F(this._doc,this._pageId)||(this._pageId=this._doc.pages?.[0]?.id||""),this._selectedNodeId&&!E(this._doc,this._selectedNodeId)&&(this._selectedNodeId=""),this._selectedFrameId&&!I(this._doc,this._selectedFrameId))){let t=F(this._doc,this._pageId);this._selectedFrameId=t?.frames?.[0]?.id||""}}_syncContext(){this._doc&&N.setContext({doc_id:this._doc.id,page_id:this._pageId,frame_id:this._selectedFrameId,node_id:this._selectedNodeId,mode:this._previewOpen?"preview":this._mode,zoom:this._zoom}).catch(()=>{})}_mutate(t,e=!0,i=""){if(!this._doc)return;let n=lt(this._doc),o=lt(this._doc);if(t(o),e){let r=Date.now();i&&i===this._lastCoalesceKey&&r-this._lastCoalesceAt<800&&this._undo.length>0||(this._undo=[...this._undo.slice(-39),n]),this._lastCoalesceKey=i,this._lastCoalesceAt=r,this._redo=[],this._syncUndoCounts()}this._doc=o,this._scheduleSave()}_scheduleSave(){this._status="Saving\u2026",this._statusTone="saving",this._statusTitle="Saving changes\u2026",clearTimeout(this._saveTimer),this._saveTimer=setTimeout(()=>this._flushSave(),250)}async _flushSave(){if(!this._doc)return;this._saving=!0,this._status="Saving\u2026",this._statusTone="saving";let t=this._doc;try{let{document:e}=await N.saveDoc(t.id,t,t.version);this._doc=e,this._saveError=null,this._conflict=null,this._status="Saved",this._statusTone="saved",this._statusTitle=`v${e.version} \xB7 saved`;let{documents:i}=await N.listDocs();this._docs=i||[],this._emitDocsCount()}catch(e){e.status===409?(this._conflict={docId:t.id},this._saveError=null,this._status="Conflict",this._statusTone="conflict",this._statusTitle="Design was updated on disk \u2014 choose Reload latest or Save my copy"):(this._saveError={kind:"doc",message:e.message},this._status="Save failed",this._statusTone="error",this._statusTitle=e.message,this._notify(e.message,!0))}finally{this._saving=!1}}_scheduleBlockSave(){this._status="Saving\u2026",this._statusTone="saving",this._statusTitle="Saving shared blocks\u2026",clearTimeout(this._blockSaveTimer),this._blockSaveTimer=setTimeout(()=>this._flushBlockSave(),250)}async _flushBlockSave(){this._status="Saving\u2026",this._statusTone="saving";try{let t=await N.saveBlocks(this._blockLibrary);this._blockLibrary=t,this._saveError=null,this._status="Saved",this._statusTone="saved",this._statusTitle=`Blocks v${t.version} \xB7 saved`}catch(t){this._saveError={kind:"blocks",message:t.message},this._status="Save failed",this._statusTone="error",this._statusTitle=t.message,this._notify(t.message,!0)}}_retrySave(){this._saveError?.kind==="blocks"?this._flushBlockSave():this._flushSave()}async _resolveConflictReload(){let t=this._conflict?.docId||this._doc?.id;this._conflict=null,t&&await this._openDoc(t)}async _resolveConflictSaveMine(){if(!this._doc)return;let t=lt(this._doc);this._saving=!0,this._status="Saving\u2026",this._statusTone="saving";try{let{document:e}=await N.getDoc(t.id);t.version=e.version;let{document:i}=await N.saveDoc(t.id,t,e.version);this._doc=i,this._conflict=null,this._saveError=null,this._status="Saved",this._statusTone="saved",this._statusTitle=`v${i.version} \xB7 saved`;let{documents:n}=await N.listDocs();this._docs=n||[],this._emitDocsCount(),this._notify(`Saved your copy (v${i.version})`)}catch(e){e.status===409?(this._conflict={docId:t.id},this._status="Conflict",this._statusTone="conflict",this._notify("File changed again on disk \u2014 try Save my copy once more.",!0)):(this._saveError={kind:"doc",message:e.message},this._status="Save failed",this._statusTone="error",this._statusTitle=e.message,this._notify(e.message,!0))}finally{this._saving=!1}}_doUndo(){if(this._editingBlockId){if(!this._blockUndo.length)return;let e=this._blockUndo[this._blockUndo.length-1];this._blockUndo=this._blockUndo.slice(0,-1),this._blockRedo=[...this._blockRedo,structuredClone(this._blockLibrary)],e.version=this._blockLibrary.version,this._blockLibrary=e,this._syncUndoCounts(),this._scheduleBlockSave(),this._dismissUndoBanner();return}if(!this._undo.length||!this._doc)return;let t=this._undo[this._undo.length-1];this._undo=this._undo.slice(0,-1),this._redo=[...this._redo,lt(this._doc)],t.version=this._doc.version,this._doc=t,this._syncUndoCounts(),this._ensureValidSelection(),this._scheduleSave(),this._dismissUndoBanner()}_doRedo(){if(this._editingBlockId){if(!this._blockRedo.length)return;let e=this._blockRedo[this._blockRedo.length-1];this._blockRedo=this._blockRedo.slice(0,-1),this._blockUndo=[...this._blockUndo,structuredClone(this._blockLibrary)],e.version=this._blockLibrary.version,this._blockLibrary=e,this._syncUndoCounts(),this._scheduleBlockSave();return}if(!this._redo.length||!this._doc)return;let t=this._redo[this._redo.length-1];this._redo=this._redo.slice(0,-1),this._undo=[...this._undo,lt(this._doc)],t.version=this._doc.version,this._doc=t,this._syncUndoCounts(),this._ensureValidSelection(),this._scheduleSave()}async _createDoc(t,e){let i=(t||"").trim();if(i)try{let{document:n}=await N.createDoc("",i,e);this._closeModal(()=>{this._newDialogOpen=!1,this._newDocName=""});let{documents:o}=await N.listDocs();this._docs=o||[],this._emitDocsCount(),this._doc=n,this._requestedDocId=n.id,this._conflict=null,this._saveError=null,this._undo=[],this._redo=[],this._syncUndoCounts(),this._pageId=n.pages?.[0]?.id||"",this._selectedFrameId=n.pages?.[0]?.frames?.[0]?.id||"",this._selectedNodeId="",this._status="Saved",this._statusTone="saved",this._statusTitle=`v${n.version} \xB7 created`,this._emitDocSelected(n.id),this._syncContext()}catch(n){this._notify(n.message,!0)}}_openRenameDoc(){this._doc&&this._openModal(()=>{this._renameDocModal={name:this._doc.name||""}},{selectText:!0})}async _submitRenameDoc(){let t=(this._renameDocModal?.name||"").trim();if(this._closeModal(()=>{this._renameDocModal=null}),!this._doc||!t||t===this._doc.name)return;let e=this._doc.id;this._docs=(this._docs||[]).map(i=>i.id===e?{...i,name:t}:i),this._mutate(i=>{i.name=t}),clearTimeout(this._saveTimer),await this._flushSave()}_openRenamePage(t){let e=F(this._doc,t);e&&this._openModal(()=>{this._renamePageModal={pageId:e.id,name:e.name||""}},{selectText:!0})}_submitRenamePage(){let t=this._renamePageModal;this._closeModal(()=>{this._renamePageModal=null});let e=(t?.name||"").trim();!this._doc||!t?.pageId||!e||this._mutate(i=>{let n=F(i,t.pageId);n&&(n.name=e)})}_deletePage(t){if(this._editingComponentId||this._editingBlockId)return;let e=this._doc?.pages||[];if(e.length<=1)return;let i=e.findIndex(d=>d.id===t);if(i<0)return;let n=e[i].name||"Page";this._mutate(d=>{d.pages=d.pages.filter(p=>p.id!==t)});let o=this._doc?.pages||[],r=o[Math.min(i,o.length-1)]||o[0];this._pageId=r?.id||"",this._selectedFrameId=r?.frames?.[0]?.id||"",this._selectedNodeId="",this._showUndoBanner(`Deleted page "${n}"`),this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}_duplicateFrame(t){if(this._editingComponentId||this._editingBlockId)return;let e=w("fr");this._mutate(i=>{let n=I(i,t);if(!n)return;let o=structuredClone(n.frame);o.id=e,o.name=`${n.frame.name} copy`,o.x=(n.frame.x||0)+(n.frame.width||390)+48,o.children=(o.children||[]).map(et),n.page.frames.push(o)}),this._selectedFrameId=e,this._selectedNodeId="",this._syncContext()}_duplicateNode(t){let e="";this._mutateActiveNode(t,i=>{if(!i.list)return;let n=et(i.node);n.name=`${i.node.name} copy`,e=n.id,i.list.splice(i.index+1,0,n)}),e&&(this._selectedNodeId=e,this._syncContext())}_nudgeSelectedNode(t,e){if(!this._selectedNodeId)return!1;let i=null,n=!1;if(this._editingBlockId){let p=j(this._blockLibrary,this._editingBlockId),b=Lt(p,this._selectedNodeId);b?.node?.style?.position==="absolute"&&(i=b.node,n=!0)}else if(this._editingComponentId){let p=R(this._doc,this._editingComponentId),b=yt(p,this._selectedNodeId);b?.node?.style?.position==="absolute"&&(i=b.node,n=!0)}else{let p=E(this._doc,this._selectedNodeId);p&&(K(p.frame)||p.node.style?.position==="absolute")&&(i=p.node,n=!0)}if(!n||!i)return!1;let o=t==="ArrowRight"?e:t==="ArrowLeft"?-e:0,r=t==="ArrowDown"?e:t==="ArrowUp"?-e:0,d=Pe(i,o,r);return this._mutateActiveNode(this._selectedNodeId,p=>{p.node.style={...p.node.style||{},...d}},`nudge:${this._selectedNodeId}`),!0}_deleteCurrentDoc(){if(!this._doc)return;let t=this._doc;this._requestConfirm({title:"Delete design document?",message:`This permanently deletes "${t.name}" from the workspace.`,confirmLabel:"Delete design",onConfirm:async()=>{try{await N.deleteDoc(t.id),this._doc=null,await this.refreshFromServer(!1)}catch(e){this._notify(e.message,!0)}}})}_addPage(){let t=(this._doc?.pages?.length||0)+1,e=w("pg");this._mutate(i=>{i.pages.push({id:e,name:`Page ${t}`,frames:[]})}),this._pageId=e,this._selectedFrameId="",this._selectedNodeId="",this._syncContext()}_addFrame(t){let e=w("fr");this._mutate(i=>{let n=F(i,this._pageId);if(!n)return;let o=t.x!==void 0?{x:t.x,y:t.y}:Te(n);n.frames.push({id:e,name:`${t.label||"Screen"} \xB7 Light`,x:o.x,y:o.y,width:t.width||390,height:t.height||844,theme:"light",background:"var(--ui-surface-ground)",style:t.freeform?{display:"block",position:"relative"}:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-4)"},children:[]})}),this._selectedFrameId=e,this._selectedNodeId="",this._syncContext()}_deleteFrame(t){if(this._editingComponentId||this._editingBlockId)return;let e=I(this._doc,t);if(!e)return;let i=e.frame?.name||"Frame";this._mutate(n=>{let o=I(n,t);o&&(o.page.frames=o.page.frames.filter(r=>r.id!==t),this._selectedFrameId===t&&(this._selectedFrameId=o.page.frames[0]?.id||"",this._selectedNodeId=""))}),this._showUndoBanner(`Deleted frame "${i}"`),this._syncContext()}_findMutableNode(t,e){if(this._editingComponentId){let i=R(t,this._editingComponentId);return yt(i,e)}return E(t,e)}_mutateBlocks(t,e=!0){let i=structuredClone(this._blockLibrary||{version:0,blocks:[]}),n=structuredClone(i);t(n),e&&(this._blockUndo=[...this._blockUndo.slice(-39),i],this._blockRedo=[],this._syncUndoCounts()),this._blockLibrary=n,this._scheduleBlockSave()}_mutateActiveNode(t,e,i=""){if(this._editingBlockId){this._mutateBlocks(n=>{let o=j(n,this._editingBlockId),r=Lt(o,t);r&&e(r)});return}this._mutate(n=>{let o=this._findMutableNode(n,t);o&&e(o)},!0,i)}_enterComponentWorkbench(t){let e=R(this._doc,t);e&&(this._editingBlockId="",this._editingComponentId=e.id,this._selectedFrameId="__comp_frame__",this._selectedNodeId=e.template?.id||"",this._mode="design",this._inspectorTab="design",this._mobilePane="canvas",this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas())))}_enterBlockWorkbench(t){let e=j(this._blockLibrary,t);e&&(this._editingComponentId="",this._editingBlockId=e.id,this._selectedFrameId="__block_frame__",this._selectedNodeId=e.template?.id||"",this._mode="design",this._inspectorTab="design",this._mobilePane="canvas",this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas())))}_exitWorkbench(){this._editingComponentId="",this._editingBlockId="";let t=F(this._doc,this._pageId);this._selectedFrameId=t?.frames?.[0]?.id||"",this._selectedNodeId="",this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}_submitBlockModal(){let t=this._blockModal;if(!t||!t.name.trim())return;this._closeModal(()=>{this._blockModal=null});let e="";if(t.mode==="from-node"&&t.nodeId){let i=E(this._doc,t.nodeId);if(!i)return;let n=je(i.node,t.name,t.group,t.description);e=n.id,this._mutateBlocks(o=>{o.blocks=[...o.blocks||[],n]}),this._notify(`Saved shared block "${n.name}" in ${n.group}`)}else{let i={id:w("blk"),group:(t.group||"Custom").trim()||"Custom",name:t.name.trim(),description:(t.description||"").trim(),template:{id:w("nd"),name:t.name.trim(),kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{padding:"var(--ui-space-4)",gap:"var(--ui-space-2)"},children:[{id:w("nd"),name:"Heading",kind:"heading",tag:"h3",text:t.name.trim(),style:{margin:"0"}},{id:w("nd"),name:"Body",kind:"text",tag:"p",text:"Edit this shared block visually using the tools above.",classes:["ui-muted"],style:{margin:"0"}}]}};e=i.id,this._mutateBlocks(n=>{n.blocks=[...n.blocks||[],i]}),this._enterBlockWorkbench(e)}}_submitCompModal(){let t=this._compModal;if(!t||!t.name.trim())return;this._closeModal(()=>{this._compModal=null});let e="";if(t.mode==="from-node"&&t.nodeId)this._mutate(i=>{let n=Fe(i,t.nodeId,t.name,t.tag,t.description);n&&(e=n.id)}),e&&this._notify(`Created component <${it(t.tag||t.name)}> \u2014 open Components tab or click Edit Component.`);else{let i=t.name.trim(),n=it(t.tag||i),o=w("cmp");e=o,this._mutate(r=>{r.components=[...r.components||[],{id:o,name:i,tag:n,description:(t.description||"").trim(),props:{label:i},template:{id:w("nd"),name:i,kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{padding:"var(--ui-space-4)",gap:"var(--ui-space-2)"},children:[{id:w("nd"),name:"Heading",kind:"heading",tag:"h3",text:i,style:{margin:"0"}},{id:w("nd"),name:"Description",kind:"text",tag:"p",text:"Design this reusable Lit component visually, then drop it onto any screen.",classes:["ui-muted"],style:{margin:"0"}}]}}]}),this._enterComponentWorkbench(o)}}_insertPreset(t){let e={id:w("nd"),...t.make()};this._mutate(i=>{if(this._editingComponentId){let o=R(i,this._editingComponentId);if(!o?.template)return;let r=this._selectedNodeId?yt(o,this._selectedNodeId):null;if(r&&!r.isRoot&&r.list&&!["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"].includes(r.node.kind)){r.list.splice(r.index+1,0,e);return}let d=r&&xt(r.node)?r.node:o.template;d.children=[...d.children||[],e];return}if(this._selectedNodeId){let o=E(i,this._selectedNodeId);if(o){if(xt(o.node)&&["container","stack","row","grid","card","hero","topbar","tabbar"].includes(o.node.kind)){o.node.children=[...o.node.children||[],e];return}o.list.splice(o.index+1,0,e);return}}let n=I(i,this._selectedFrameId)||{frame:F(i,this._pageId)?.frames?.[0]};n?.frame&&(n.frame.children=[...n.frame.children||[],e])}),this._selectedNodeId=e.id,this._syncContext()}_deleteNode(t){let e="";if(this._editingBlockId){let i=j(this._blockLibrary,this._editingBlockId),n=Lt(i,t);if(!n||n.isRoot||!n.list)return;e=n.node?.name||n.node?.kind||"Element"}else if(this._editingComponentId){let i=R(this._doc,this._editingComponentId),n=yt(i,t);if(!n||n.isRoot||!n.list)return;e=n.node?.name||n.node?.kind||"Element"}else{let i=E(this._doc,t);if(!i||!i.list)return;e=i.node?.name||i.node?.kind||"Element"}this._mutateActiveNode(t,i=>{i.isRoot||!i.list||i.list.splice(i.index,1)}),this._selectedNodeId===t&&(this._selectedNodeId=""),this._showUndoBanner(`Deleted "${e}"`),this._syncContext()}_notify(t,e=!1){this.dispatchEvent(new CustomEvent("studio-toast",{detail:{message:t,error:e},bubbles:!0,composed:!0}))}async _postComment({pageId:t,frameId:e,nodeId:i,x:n,y:o,body:r,channelId:d}){if(!this._doc||!r)return;let p=t||this._pageId,b=e||this._selectedFrameId,f=i||this._selectedNodeId,_=n!==void 0&&o!==void 0?{x:n,y:o}:Ne(this._doc,p,b,f);try{let v=await N.addComment(this._doc.id,{page_id:p,frame_id:b,node_id:f,x:_.x,y:_.y,body:r,channel_id:d||0});this._doc=v.document,this._selectedPinId=v.comment?.id||"",this._inspectorTab="collab",v.woken?.length?this._notify(`Pin saved and woke ${v.woken.map(k=>"@"+k).join(", ")}`):this._notify("Pin saved")}catch(v){this._notify(v.message,!0)}}_openSidebarTab(t){this._showLeft=!0,this._mobilePane="layers",this.updateComplete.then(()=>{let e=this.renderRoot.querySelector("studio-layers");t==="blocks"?e?.openBlocksTab?.():t==="components"&&e?.openComponentsTab?.()})}_setMobilePane(t){this._mobilePane=t,t==="canvas"&&this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}render(){let t=this._editingComponentId?R(this._doc,this._editingComponentId):null,e=this._editingBlockId?j(this._blockLibrary,this._editingBlockId):null,i=t?He(this._doc,t.id,this._compTheme,this._compWidth):e?Ke(this._doc,e,this._compTheme,this._compWidth):this._doc,n=t?"__comp_page__":e?"__block_page__":this._pageId,o=t?Pt(this._doc,t):0,r=e?this._blockUndoCount>0:this._undoCount>0,d=e?this._blockRedoCount>0:this._redoCount>0,p=this._mentionHint(),b=this.projectName||"Factory",f=Zt.find(a=>a.id===this._activeTool)||null,_=this._liveBadge||this._status,v=this._liveBadge?"live":this._statusTone||"saved",k=this._liveBadge||this._statusTitle||this._status;return c`
      <div class="toolbar" @pointerdown=${a=>a.stopPropagation()}>
        <div class="nav-left">
          <div class="menu-anchor">
            <button
              type="button"
              aria-expanded=${this._fileMenuOpen}
              aria-haspopup="menu"
              title="File and Studio menu"
              @click=${()=>{this._fileMenuOpen=!this._fileMenuOpen,this._zoomMenuOpen=!1,this._insertMenuOpen=!1}}
            >${h("menu",15)}<span>Menu</span>${h("chevronDown",13)}</button>
            ${this._fileMenuOpen?c`
              <div class="dropdown" role="menu">
                <div class="menu-label">File</div>
                <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._openModal(()=>{this._newDialogOpen=!0})}}>
                  <span class="item-lead">${h("plus",15)}New Design…</span>
                </button>
                ${this._doc?c`
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._openRenameDoc()}}>
                    <span class="item-lead">${h("edit",15)}Rename Design…</span>
                  </button>
                  <hr>
                  <div class="menu-label">Frames</div>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame({width:420,height:640,label:"Blank Freeform",freeform:!0})}}>
                    <span class="item-lead">${h("frame",15)}Blank Freeform Panel</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame(gt[0])}}>
                    <span class="item-lead">${h("rect",15)}Phone 390 Frame</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame(gt[4])}}>
                    <span class="item-lead">${h("rect",15)}Desktop 1280 Frame</span>
                  </button>
                  <hr>
                  <div class="menu-label">Libraries</div>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._openModal(()=>{this._compModal={mode:"new",nodeId:"",name:"",tag:"",description:""}})}}>
                    <span class="item-lead">${h("component",15)}New Lit Component…</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._openModal(()=>{this._blockModal={mode:"new",nodeId:"",name:"",group:"Layout",description:""}})}}>
                    <span class="item-lead">${h("block",15)}New Shared Block…</span>
                  </button>
                  <hr>
                  <div class="menu-label">View & Export</div>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._exitWorkbench();let a=this._mode==="prototype"?"design":"prototype";this._mode=a,a==="prototype"&&(this._inspectorTab="prototype"),this._syncContext()}}>
                    <span class="item-lead">${h("link",15)}${this._mode==="prototype"?"Switch to Design Mode":"Switch to Prototype Mode"}</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._fitCanvas()}}>
                    <span class="item-lead">${h("frame",15)}Fit to Screen</span>
                    <kbd class="tool-kbd">Ctrl+0</kbd>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._zoom=1,this._panX=28,this._panY=24}}>
                    <span class="item-lead">${h("search",15)}Zoom to 100%</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._inspectorTab="collab",this._showRight=!0,this._mobilePane="inspector"}}>
                    <span class="item-lead">${h("check",15)}Run Design Audit</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._inspectorTab="code",this._showRight=!0,this._mobilePane="inspector"}}>
                    <span class="item-lead">${h("code",15)}Export Lit / HTML+CSS</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._openModal(()=>{this._helpOpen=!0})}}>
                    <span class="item-lead">${h("help",15)}Keyboard Shortcuts</span>
                    <kbd class="tool-kbd">?</kbd>
                  </button>
                  <hr>
                  <button type="button" role="menuitem" class="danger" @click=${()=>{this._fileMenuOpen=!1,this._deleteCurrentDoc()}}>
                    <span class="item-lead">${h("trash",15)}Delete Design</span>
                  </button>
                `:""}
              </div>
            `:""}
          </div>

          ${this._doc||e?c`
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showLeft}
              aria-label=${this._showLeft?"Hide layers sidebar":"Show layers sidebar"}
              title=${this._showLeft?"Hide layers sidebar":"Show layers sidebar"}
              @click=${()=>{this._showLeft=!this._showLeft}}
            >${h("panelLeft",15)}</button>
            <span class="nav-sep"></span>
            <div class="tool-strip" role="toolbar" aria-label="Drawing tools">
              ${Ee.filter(a=>a.id!=="pin").map(a=>c`
                <button
                  type="button"
                  aria-pressed=${this._activeTool===a.id}
                  aria-label=${`${a.label} (${a.key})`}
                  title=${a.hint}
                  @click=${()=>{this._activeTool=a.id,this._insertMenuOpen=!1}}
                >${h(a.iconName,16)}</button>
              `)}
              <div class="menu-anchor">
                <button
                  type="button"
                  class="tool-trigger"
                  aria-haspopup="menu"
                  aria-expanded=${this._insertMenuOpen}
                  aria-pressed=${!!f}
                  aria-label=${f?`Insert: ${f.label} (${f.key})`:"Insert shapes or controls"}
                  title=${f?`${f.hint} \xB7 Shapes & controls (R, O, L, B, I)`:"Insert shapes & controls (R, O, L, B, I)"}
                  @click=${()=>{this._insertMenuOpen=!this._insertMenuOpen,this._fileMenuOpen=!1,this._zoomMenuOpen=!1}}
                >${h(f?f.iconName:"rect",16)}${h("chevronDown",12)}</button>
                ${this._insertMenuOpen?c`
                  <div class="dropdown" role="menu" aria-label="Insert tools">
                    <div class="menu-label">Shapes & Controls</div>
                    ${Zt.map(a=>c`
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked=${this._activeTool===a.id}
                        @click=${()=>{this._activeTool=a.id,this._insertMenuOpen=!1}}
                      >
                        <span class="item-lead">${h(a.iconName,15)}${a.label}</span>
                        <kbd class="tool-kbd">${a.key}</kbd>
                      </button>
                    `)}
                  </div>
                `:""}
              </div>
              ${(()=>{let a=Dt("pin");return c`
                  <button
                    type="button"
                    aria-pressed=${this._activeTool==="pin"}
                    aria-label=${`${a.label} (${a.key})`}
                    title=${a.hint}
                    @click=${()=>{this._activeTool="pin",this._insertMenuOpen=!1}}
                  >${h(a.iconName,16)}</button>
                `})()}
            </div>
          `:""}
        </div>

        <div class="nav-center">
          <select class="doc-select" aria-label="Design document" .value=${this._doc?.id||""} @change=${a=>a.target.value&&this._openDoc(a.target.value)}>
            ${this._docs.length?"":c`<option value="">No designs yet</option>`}
            ${this._docs.map(a=>c`<option value=${a.id} ?selected=${this._doc?.id===a.id}>${a.name}</option>`)}
          </select>
          ${this._doc?c`
            <button
              type="button"
              class="icon-btn"
              aria-label="New design"
              title="New design"
              @click=${()=>this._openModal(()=>{this._newDialogOpen=!0})}
            >${h("plus",15)}</button>
            <div class="seg phone-hide" role="group" aria-label="Studio mode">
              <button type="button" aria-pressed=${this._mode==="design"&&!t&&!e} @click=${()=>{this._exitWorkbench(),this._mode="design",this._syncContext()}}>Design</button>
              <button type="button" aria-pressed=${this._mode==="prototype"&&!t&&!e} @click=${()=>{this._exitWorkbench(),this._mode="prototype",this._inspectorTab="prototype",this._syncContext()}}>Prototype</button>
            </div>
          `:""}
        </div>

        <div class="nav-right">
          ${this._doc||e?c`
            <button type="button" class="icon-btn" aria-label="Undo" title="Undo (Ctrl+Z)" ?disabled=${!r} @click=${this._doUndo}>${h("undo",15)}</button>
            <button type="button" class="icon-btn" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" ?disabled=${!d} @click=${this._doRedo}>${h("redo",15)}</button>

            <div class="menu-anchor phone-hide">
              <button type="button" aria-expanded=${this._zoomMenuOpen} aria-haspopup="menu" aria-label="Zoom options" @click=${()=>{this._zoomMenuOpen=!this._zoomMenuOpen,this._fileMenuOpen=!1,this._insertMenuOpen=!1}}>${Math.round(this._zoom*100)}%${h("chevronDown",13)}</button>
              ${this._zoomMenuOpen?c`
                <div class="dropdown right" role="menu">
                  <button type="button" role="menuitem" @click=${()=>{this._zoom=Math.min(2.5,+(this._zoom+.15).toFixed(2))}}>Zoom in <kbd class="tool-kbd">=</kbd></button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoom=Math.max(.25,+(this._zoom-.15).toFixed(2))}}>Zoom out <kbd class="tool-kbd">−</kbd></button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoomMenuOpen=!1,this._zoom=1,this._panX=28,this._panY=24}}>Zoom to 100%</button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoomMenuOpen=!1,this._fitCanvas()}}>Fit to screen <kbd class="tool-kbd">Ctrl+0</kbd></button>
                </div>
              `:""}
            </div>

            <button
              type="button"
              class="icon-btn phone-hide"
              aria-label="View and copy Lit, HTML, and CSS"
              title="View & copy Lit / HTML+CSS"
              aria-pressed=${this._inspectorTab==="code"}
              @click=${()=>{this._inspectorTab=this._inspectorTab==="code"?"design":"code",this._showRight=!0,this._mobilePane="inspector"}}
            >${h("code",15)}</button>
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showRight}
              aria-label=${this._showRight?"Hide inspector sidebar":"Show inspector sidebar"}
              title=${this._showRight?"Hide inspector sidebar":"Show inspector sidebar"}
              @click=${()=>{this._showRight=!this._showRight}}
            >${h("panelRight",15)}</button>
            <button
              type="button"
              class="icon-btn phone-hide"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              aria-pressed=${this._helpOpen}
              @click=${()=>this._openModal(()=>{this._helpOpen=!0})}
            >${h("help",15)}</button>
            <button type="button" class="play-btn" @click=${()=>{this._previewOpen=!0,this._syncContext()}}>${h("play",14)}<span>Present</span></button>
          `:c`
            <button type="button" class="primary-btn" @click=${()=>this._openModal(()=>{this._newDialogOpen=!0})}>${h("plus",15)}New Design</button>
          `}
        </div>
      </div>

      ${this._conflict?c`
        <div class="conflict-banner" role="alert">
          <span><strong>Design was updated on disk</strong> — your local edits are still here.</span>
          <div class="conflict-actions">
            <button type="button" class="conflict-secondary" @click=${this._resolveConflictReload}>Reload latest</button>
            <button type="button" class="conflict-primary" @click=${this._resolveConflictSaveMine}>Save my copy</button>
          </div>
        </div>
      `:this._saveError&&this._mobilePane!=="canvas"?c`
        <div class="save-error-bar" role="alert">
          <span>Save failed — ${this._saveError.message}</span>
          <button type="button" @click=${this._retrySave}>Retry</button>
        </div>
      `:""}

      ${this._doc?c`
        <div class="mobile-switcher" role="tablist" aria-label="Studio workspace panes">
          <button type="button" role="tab" aria-selected=${this._mobilePane==="canvas"} @click=${()=>this._setMobilePane("canvas")}>${h("frame",15)}Canvas</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane==="layers"} @click=${()=>this._setMobilePane("layers")}>${h("layers",15)}Layers</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane==="inspector"} @click=${()=>this._setMobilePane("inspector")}>${h("edit",15)}Inspector</button>
        </div>
      `:""}

      ${this._doc?c`
        <div
          class="workspace ${this._showLeft?"":"hide-left"} ${this._showRight?"":"hide-right"}"
          data-mobile-pane=${this._mobilePane}
          @open-blocks-tab=${()=>this._openSidebarTab("blocks")}
          @open-components-tab=${()=>this._openSidebarTab("components")}
          @select-page=${a=>{this._pageId=a.detail.pageId;let u=F(this._doc,this._pageId);this._selectedFrameId=u?.frames?.[0]?.id||"",this._selectedNodeId="",this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}}
          @canvas-drop=${a=>{let{dragNodeId:u,presetKey:l,componentId:m,blockId:x,targetFrameId:g,targetNodeId:M,position:S}=a.detail;if(!(this._editingComponentId||this._editingBlockId)){if(u)this._mutate(y=>{Oe(y,u,g,M,S)}),this._selectedFrameId=g,this._selectedNodeId=u,this._syncContext();else if(m){let y=R(this._doc,m);if(!y)return;let T=At(y);this._mutate(D=>{ct(D,T,g,M,S)}),this._selectedFrameId=g,this._selectedNodeId=T.id,this._syncContext()}else if(x){let y=j(this._blockLibrary,x);if(!y)return;let T=Qt(y);this._mutate(D=>{ct(D,T,g,M,S)}),this._selectedFrameId=g,this._selectedNodeId=T.id,this._syncContext()}else if(l){let y=Ae(l);if(!y)return;let T={id:w("nd"),...y.make()};this._mutate(D=>{ct(D,T,g,M,S)}),this._selectedFrameId=g,this._selectedNodeId=T.id,this._syncContext()}}}}
          @open-new-component=${()=>{this._openModal(()=>{this._compModal={mode:"new",nodeId:"",name:"",tag:"",description:""}})}}
          @open-make-component=${a=>{let l=E(this._doc,a.detail.nodeId)?.node?.name||"Custom Component";this._openModal(()=>{this._compModal={mode:"from-node",nodeId:a.detail.nodeId,name:l,tag:it(l),description:""}},{selectText:!0})}}
          @edit-component=${a=>this._enterComponentWorkbench(a.detail.componentId)}
          @exit-workbench=${()=>this._exitWorkbench()}
          @open-new-block=${()=>{this._openModal(()=>{this._blockModal={mode:"new",nodeId:"",name:"",group:"Layout",description:""}})}}
          @open-make-block=${a=>{let l=E(this._doc,a.detail.nodeId)?.node?.name||"Custom Block";this._openModal(()=>{this._blockModal={mode:"from-node",nodeId:a.detail.nodeId,name:l,group:"Custom",description:""}},{selectText:!0})}}
          @edit-block=${a=>this._enterBlockWorkbench(a.detail.blockId)}
          @insert-block=${a=>{let u=j(this._blockLibrary,a.detail.blockId);if(!u)return;let l=Qt(u);this._mutate(m=>{let x=this._selectedFrameId||F(m,this._pageId)?.frames?.[0]?.id;ct(m,l,x,this._selectedNodeId,"after")}),this._selectedNodeId=l.id,this._mobilePane="canvas",this._syncContext()}}
          @delete-block=${a=>{let u=j(this._blockLibrary,a.detail.blockId);u&&this._requestConfirm({title:"Delete shared block?",message:`This removes "${u.name}" from the shared workspace block library. Existing screen copies remain intact.`,confirmLabel:"Delete block",onConfirm:()=>{this._editingBlockId===u.id&&this._exitWorkbench(),this._mutateBlocks(l=>{l.blocks=(l.blocks||[]).filter(m=>m.id!==u.id)})}})}}
          @patch-block=${a=>this._mutateBlocks(u=>{let l=j(u,a.detail.blockId);l&&(a.detail.patch.name!==void 0&&(l.name=a.detail.patch.name),a.detail.patch.group!==void 0&&(l.group=a.detail.patch.group),a.detail.patch.description!==void 0&&(l.description=a.detail.patch.description))})}
          @sync-component=${a=>{let u=0;this._mutate(l=>{u=Ue(l,a.detail.componentId)}),this._notify(`Synced component design to ${u} screen instance${u===1?"":"s"}`)}}
          @insert-component=${a=>{let u=R(this._doc,a.detail.componentId);if(!u)return;let l=At(u);this._mutate(m=>{let x=this._selectedFrameId||F(m,this._pageId)?.frames?.[0]?.id;ct(m,l,x,this._selectedNodeId,"after")}),this._selectedNodeId=l.id,this._mobilePane="canvas",this._syncContext()}}
          @delete-component=${a=>{let u=R(this._doc,a.detail.componentId);u&&this._requestConfirm({title:"Delete Lit component?",message:`This removes project component "${u.name}" (<${u.tag}>) from this design.`,confirmLabel:"Delete component",onConfirm:()=>{this._editingComponentId===u.id&&this._exitWorkbench(),this._mutate(l=>{l.components=(l.components||[]).filter(m=>m.id!==u.id)})}})}}
          @patch-component=${a=>this._mutate(u=>{let l=R(u,a.detail.componentId);l&&(a.detail.patch.name!==void 0&&(l.name=a.detail.patch.name),a.detail.patch.tag!==void 0&&(l.tag=it(a.detail.patch.tag)),a.detail.patch.description!==void 0&&(l.description=a.detail.patch.description))})}
          @patch-component-prop=${a=>this._mutate(u=>{let l=R(u,a.detail.componentId);l&&(l.props={...l.props||{}},a.detail.value===null?delete l.props[a.detail.prop]:l.props[a.detail.prop]=a.detail.value)})}
          @wrap-node=${a=>{if(this._editingComponentId)return;let u="";this._mutate(l=>{u=ze(l,a.detail.nodeId,a.detail.kind)||""}),u&&(this._selectedNodeId=u,this._syncContext())}}
          @add-page=${this._addPage}
          @rename-page=${a=>this._openRenamePage(a.detail.pageId)}
          @delete-page=${a=>this._deletePage(a.detail.pageId)}
          @retry-save=${this._retrySave}
          @add-frame=${a=>this._addFrame(a.detail)}
          @select-frame=${a=>{this._selectedFrameId=a.detail.frameId,this._selectedNodeId="",this._syncContext()}}
          @select-node=${a=>{this._selectedFrameId=a.detail.frameId,this._selectedNodeId=a.detail.nodeId,this._syncContext()}}
          @insert-preset=${a=>this._insertPreset(a.detail.preset)}
          @move-frame=${a=>this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&(l.x=a.detail.x,l.y=a.detail.y)})}
          @resize-frame=${a=>{if(this._editingComponentId||this._editingBlockId){this._compWidth=a.detail.width;return}this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&(l.width=a.detail.width,l.height=a.detail.height)})}}
          @set-frame-theme=${a=>{if(this._editingComponentId||this._editingBlockId){this._compTheme=a.detail.theme;return}this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&(l.theme=a.detail.theme)})}}
          @patch-frame=${a=>this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&Object.assign(l,a.detail.patch)},!0,a.detail.coalesceKey||"")}
          @patch-frame-style=${a=>this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&(l.style={...l.style||{}},a.detail.value?l.style[a.detail.prop]=a.detail.value:delete l.style[a.detail.prop])})}
          @duplicate-frame=${a=>this._duplicateFrame(a.detail.frameId)}
          @delete-frame=${a=>this._deleteFrame(a.detail.frameId)}
          @patch-node=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{Object.assign(u.node,a.detail.patch)},a.detail.coalesceKey||"")}
          @update-node-text=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{u.node.text=a.detail.text})}
          @patch-node-style=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{u.node.style={...u.node.style||{}},a.detail.value?u.node.style[a.detail.prop]=a.detail.value:delete u.node.style[a.detail.prop]})}
          @batch-node-style=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{u.node.style={...u.node.style||{}};for(let[l,m]of Object.entries(a.detail.styles||{}))m?u.node.style[l]=m:delete u.node.style[l]})}
          @patch-node-attr=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{u.node.attrs={...u.node.attrs||{}},a.detail.value===null?delete u.node.attrs[a.detail.attr]:u.node.attrs[a.detail.attr]=a.detail.value})}
          @reorder-node=${a=>this._mutateActiveNode(a.detail.nodeId,u=>{if(!u.list)return;let l=u.index+a.detail.delta;if(l<0||l>=u.list.length)return;let[m]=u.list.splice(u.index,1);u.list.splice(l,0,m)})}
          @duplicate-node=${a=>this._duplicateNode(a.detail.nodeId)}
          @delete-node=${a=>this._deleteNode(a.detail.nodeId)}
          @set-interaction=${a=>this._mutate(u=>{let l=E(u,a.detail.nodeId)?.node;l&&(l.interaction=a.detail.interaction)})}
          @viewport-change=${a=>{this._zoom=a.detail.zoom,this._panX=a.detail.panX,this._panY=a.detail.panY}}
          @inspector-tab=${a=>{this._inspectorTab=a.detail.tab,this._showRight=!0}}
          @open-preview=${()=>{this._previewOpen=!0,this._syncContext()}}
          @set-tool=${a=>{this._activeTool=a.detail.tool}}
          @draw-frame=${a=>{if(this._editingComponentId)return;let{x:u,y:l,width:m,height:x}=a.detail;this._addFrame({x:u,y:l,width:m,height:x,label:`Panel ${m}\xD7${x}`,freeform:!0}),this._activeTool="select"}}
          @draw-node=${a=>{let{tool:u,frameId:l,rect:m}=a.detail,x="",g=l||this._selectedFrameId;if(this._editingBlockId){let M=Nt(u,m,!1);M&&this._mutateBlocks(S=>{let y=j(S,this._editingBlockId);y?.template&&(y.template.children=[...y.template.children||[],M],x=M.id)}),this._activeTool="select",x&&(this._selectedNodeId=x);return}this._mutate(M=>{if(this._editingComponentId){let D=R(M,this._editingComponentId);if(!D?.template)return;let C=Nt(u,m,!1);if(!C)return;D.template.children=[...D.template.children||[],C],x=C.id;return}let S=F(M,this._pageId);if(!S)return;let y=g?I(M,g)?.frame:null;y||(S.frames.length?y=S.frames[0]:(y={id:w("fr"),name:"Blank Panel \xB7 Light",x:40,y:40,width:420,height:640,theme:"light",background:"var(--ui-surface-ground)",style:{display:"block",position:"relative"},children:[]},S.frames.push(y)),g=y.id);let T=Nt(u,m,K(y));T&&(y.children=[...y.children||[],T],x=T.id)}),this._activeTool="select",x&&(this._selectedFrameId=g,this._selectedNodeId=x,this._syncContext(),u==="text"&&this.updateComplete.then(()=>{this.renderRoot.querySelector("studio-canvas")?.focusTextNode?.(x)}))}}
          @toggle-frame-layout=${a=>this._mutate(u=>{let l=I(u,a.detail.frameId)?.frame;l&&(l.style=a.detail.freeform?{display:"block",position:"relative"}:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-4)"})})}
          @drop-pin=${a=>{this._activeTool="select",this._openModal(()=>{this._pendingPin=a.detail,this._pendingPinBody="",this._pendingPinChannel=this.channels?.[0]?.id||0})}}
          @select-pin=${a=>{this._selectedPinId=a.detail.pinId,this._inspectorTab="collab",this._showRight=!0,this._mobilePane="inspector"}}
          @submit-comment=${a=>this._postComment({body:a.detail.body,channelId:a.detail.channelId})}
          @reply-comment=${async a=>{try{let{document:u}=await N.replyComment(this._doc.id,a.detail.commentId,a.detail.body);this._doc=u}catch(u){this._notify(u.message,!0)}}}
          @resolve-comment=${async a=>{try{let{document:u}=await N.resolveComment(this._doc.id,a.detail.commentId,a.detail.resolved);this._doc=u}catch(u){this._notify(u.message,!0)}}}
          @focus-target=${a=>{let u=a.detail.targetId,l=E(this._doc,u);if(l){this._pageId=l.page.id,this._selectedFrameId=l.frame.id,this._selectedNodeId=l.node.id,this._inspectorTab="design",this._mobilePane="canvas";return}let m=I(this._doc,u);m&&(this._pageId=m.page.id,this._selectedFrameId=m.frame.id,this._selectedNodeId="",this._inspectorTab="design",this._mobilePane="canvas")}}
        >
          <studio-layers
            .doc=${i}
            .realDoc=${this._doc}
            .blockLibrary=${this._blockLibrary}
            .pageId=${n}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .editingComponentId=${this._editingComponentId}
            .editingBlockId=${this._editingBlockId}
          ></studio-layers>

          <studio-canvas
            .doc=${i}
            .pageId=${n}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .mode=${this._mode}
            .activeTool=${this._activeTool}
            .zoom=${this._zoom}
            .panX=${this._panX}
            .panY=${this._panY}
            .editingComponent=${t}
            .editingBlock=${e}
            .componentInstanceCount=${o}
            .statusText=${_}
            .statusTitle=${k}
            .statusTone=${v}
            .canRetrySave=${!!this._saveError}
          ></studio-canvas>

          <studio-inspector
            .doc=${i}
            .realDoc=${this._doc}
            .editingComponent=${t}
            .editingBlock=${e}
            .selectedFrameId=${this._selectedFrameId}
            .selectedNodeId=${this._selectedNodeId}
            .selectedPinId=${this._selectedPinId}
            .channels=${this.channels}
            .mentionHint=${p}
            .activeTab=${this._inspectorTab}
          ></studio-inspector>
        </div>
      `:c`
        <div class="empty-state">
          <div class="empty-card">
            <h2>${b} Design Studio</h2>
            <p>Sketch responsive screens, wire interactive prototypes, export Lit 3 components or HTML/CSS, and collaborate live with agents over <code>factory design-mcp</code>.</p>
            <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
              <button type="button" class="primary-btn" @click=${()=>this._createDoc(`${b} Starter`,!0)}>Create Starter Flow</button>
              <button type="button" class="secondary-btn" @click=${()=>this._openModal(()=>{this._newDialogOpen=!0})}>New Blank Design…</button>
            </div>
          </div>
        </div>
      `}

      ${this._undoBanner?c`
        <div class="undo-banner" role="status" aria-live="polite">
          <span>${this._undoBanner.message}</span>
          <button type="button" class="undo-action" @click=${this._doUndo}>${h("undo",14)}Undo</button>
          <button type="button" class="undo-dismiss" aria-label="Dismiss" @click=${this._dismissUndoBanner}>${h("close",14)}</button>
        </div>
      `:""}

      ${this._previewOpen&&this._doc?c`
        <studio-preview
          .doc=${this._doc}
          .startFrameId=${this._selectedFrameId}
          @close-preview=${()=>{this._previewOpen=!1,this._syncContext()}}
        ></studio-preview>
      `:""}

      ${this._helpOpen?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._helpOpen=!1})}}>
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
            <h3 id="shortcuts-title">${h("help",18)}Keyboard Shortcuts</h3>
            <div class="shortcut-list">
              ${tt.map(a=>c`
                <div class="shortcut-row">
                  <span>${a.label} tool</span>
                  <kbd class="shortcut-key">${a.key}</kbd>
                </div>
              `)}
              <div class="shortcut-row"><span>Undo</span><kbd class="shortcut-key">Ctrl / ⌘ + Z</kbd></div>
              <div class="shortcut-row"><span>Redo</span><kbd class="shortcut-key">Ctrl / ⌘ + Shift + Z</kbd></div>
              <div class="shortcut-row"><span>Duplicate selected</span><kbd class="shortcut-key">Ctrl / ⌘ + D</kbd></div>
              <div class="shortcut-row"><span>Fit to screen</span><kbd class="shortcut-key">Ctrl / ⌘ + 0</kbd></div>
              <div class="shortcut-row"><span>Zoom in / out</span><kbd class="shortcut-key">= / −</kbd></div>
              <div class="shortcut-row"><span>Nudge freeform element (4px / 16px)</span><kbd class="shortcut-key">Arrows / Shift + Arrows</kbd></div>
              <div class="shortcut-row"><span>Delete selected</span><kbd class="shortcut-key">Delete / Backspace</kbd></div>
              <div class="shortcut-row"><span>Edit text inline</span><kbd class="shortcut-key">Double-click</kbd></div>
              <div class="shortcut-row"><span>Bypass snap grid</span><kbd class="shortcut-key">Alt + Drag</kbd></div>
              <div class="shortcut-row"><span>Return to Select / close dialog</span><kbd class="shortcut-key">Esc</kbd></div>
              <div class="shortcut-row"><span>Toggle this guide</span><kbd class="shortcut-key">?</kbd></div>
            </div>
            <div class="modal-foot">
              <button type="button" class="primary-btn" @click=${()=>this._closeModal(()=>{this._helpOpen=!1})}>Done</button>
            </div>
          </div>
        </div>
      `:""}

      ${this._confirmModal?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._confirmModal=null})}}>
          <div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title">${h("trash",18)}${this._confirmModal.title}</h3>
            <p>${this._confirmModal.message}</p>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._confirmModal=null})}>Cancel</button>
              <button type="button" class="danger-btn" @click=${()=>{let a=this._confirmModal?.onConfirm;this._closeModal(()=>{this._confirmModal=null}),a?.()}}>${this._confirmModal.confirmLabel}</button>
            </div>
          </div>
        </div>
      `:""}

      ${this._newDialogOpen?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._newDialogOpen=!1})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="new-doc-title" @submit=${a=>{a.preventDefault(),this._createDoc(this._newDocName,this._newDocStarter)}}>
            <h3 id="new-doc-title">${h("plus",18)}New Lit Design Document</h3>
            <input type="text" required placeholder="e.g. Onboarding Flow" .value=${this._newDocName} @input=${a=>{this._newDocName=a.target.value}}>
            <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem;">
              <input type="checkbox" .checked=${this._newDocStarter} @change=${a=>{this._newDocStarter=a.target.checked}}>
              Include 2-frame prototype starter flow
            </label>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._newDialogOpen=!1})}>Cancel</button>
              <button type="submit" class="primary-btn">Create</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._renameDocModal?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._renameDocModal=null})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rename-doc-title" @submit=${a=>{a.preventDefault(),this._submitRenameDoc()}}>
            <h3 id="rename-doc-title">${h("edit",18)}Rename Design</h3>
            <input type="text" required aria-label="Design name" placeholder="Design name" .value=${this._renameDocModal.name} @input=${a=>{this._renameDocModal={...this._renameDocModal,name:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._renameDocModal=null})}>Cancel</button>
              <button type="submit" class="primary-btn">Save Name</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._renamePageModal?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._renamePageModal=null})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rename-page-title" @submit=${a=>{a.preventDefault(),this._submitRenamePage()}}>
            <h3 id="rename-page-title">${h("edit",18)}Rename Page</h3>
            <input type="text" required aria-label="Page name" placeholder="Page name" .value=${this._renamePageModal.name} @input=${a=>{this._renamePageModal={...this._renamePageModal,name:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._renamePageModal=null})}>Cancel</button>
              <button type="submit" class="primary-btn">Save Name</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._pendingPin?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._pendingPin=null})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pin-title" @submit=${a=>{a.preventDefault();let u=this._pendingPin,l=this._pendingPinBody.trim(),m=this._pendingPinChannel;this._closeModal(()=>{this._pendingPin=null}),this._postComment({frameId:u.frameId,nodeId:u.nodeId,x:u.x,y:u.y,body:l,channelId:m})}}>
            <h3 id="pin-title">${h("pin",18)}Add Canvas Pin</h3>
            <textarea rows="3" required placeholder="${p} adjust spacing on this hero card…" .value=${this._pendingPinBody} @input=${a=>{this._pendingPinBody=a.target.value}}></textarea>
            <select aria-label="Also post to channel" .value=${String(this._pendingPinChannel)} @change=${a=>{this._pendingPinChannel=Number(a.target.value)}}>
              <option value="0">Save pin only</option>
              ${(this.channels||[]).map(a=>c`<option value=${a.id}>Also post to #${a.name}</option>`)}
            </select>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._pendingPin=null})}>Cancel</button>
              <button type="submit" class="primary-btn">Post Pin</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._compModal?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._compModal=null})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="comp-title" @submit=${a=>{a.preventDefault(),this._submitCompModal()}}>
            <h3 id="comp-title">${h("component",18)}${this._compModal.mode==="from-node"?"Create Lit Component from Selection":"New Project Lit Component"}</h3>
            <input type="text" required placeholder="Component name (e.g. Status Summary Card)" .value=${this._compModal.name} @input=${a=>{let u=a.target.value;this._compModal={...this._compModal,name:u,tag:it(u)}}}>
            <input type="text" required placeholder="Custom tag (e.g. ui-status-summary-card)" .value=${this._compModal.tag} @input=${a=>{this._compModal={...this._compModal,tag:a.target.value}}}>
            <input type="text" placeholder="Short description (optional)" .value=${this._compModal.description} @input=${a=>{this._compModal={...this._compModal,description:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._compModal=null})}>Cancel</button>
              <button type="submit" class="primary-btn">${this._compModal.mode==="from-node"?"Create Component":"Create & Design"}</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._blockModal?c`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&this._closeModal(()=>{this._blockModal=null})}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="block-title" @submit=${a=>{a.preventDefault(),this._submitBlockModal()}}>
            <h3 id="block-title">${h("block",18)}${this._blockModal.mode==="from-node"?"Save Selection as Shared Block":"New Shared Workspace Block"}</h3>
            <input type="text" required placeholder="Block name (e.g. Alert Banner)" .value=${this._blockModal.name} @input=${a=>{this._blockModal={...this._blockModal,name:a.target.value}}}>
            <input type="text" required placeholder="Category (Layout, Content, Controls, Custom…)" .value=${this._blockModal.group} @input=${a=>{this._blockModal={...this._blockModal,group:a.target.value}}}>
            <input type="text" placeholder="Short description (optional)" .value=${this._blockModal.description} @input=${a=>{this._blockModal={...this._blockModal,description:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>this._closeModal(()=>{this._blockModal=null})}>Cancel</button>
              <button type="submit" class="primary-btn">${this._blockModal.mode==="from-node"?"Save Block":"Create & Edit"}</button>
            </div>
          </form>
        </div>
      `:""}
    `}};customElements.define("factory-design-studio",se);
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
