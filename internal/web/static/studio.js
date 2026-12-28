var Ct=globalThis,It=Ct.ShadowRoot&&(Ct.ShadyCSS===void 0||Ct.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Bt=Symbol(),ae=new WeakMap,lt=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==Bt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(It&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=ae.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&ae.set(e,t))}return t}toString(){return this.cssText}},se=s=>new lt(typeof s=="string"?s:s+"",void 0,Bt),O=(s,...t)=>{let e=s.length===1?s[0]:t.reduce((i,n,o)=>i+(r=>{if(r._$cssResult$===!0)return r.cssText;if(typeof r=="number")return r;throw Error("Value passed to 'css' function must be a 'css' function result: "+r+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(n)+s[o+1],s[0]);return new lt(e,s,Bt)},re=(s,t)=>{if(It)s.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),n=Ct.litNonce;n!==void 0&&i.setAttribute("nonce",n),i.textContent=e.cssText,s.appendChild(i)}},Rt=It?s=>s:s=>s instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return se(e)})(s):s;var{is:je,defineProperty:Ke,getOwnPropertyDescriptor:We,getOwnPropertyNames:Ve,getOwnPropertySymbols:Xe,getPrototypeOf:Ye}=Object,Mt=globalThis,de=Mt.trustedTypes,qe=de?de.emptyScript:"",Ge=Mt.reactiveElementPolyfillSupport,ct=(s,t)=>s,zt={toAttribute(s,t){switch(t){case Boolean:s=s?qe:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,t){let e=s;switch(t){case Boolean:e=s!==null;break;case Number:e=s===null?null:Number(s);break;case Object:case Array:try{e=JSON.parse(s)}catch{e=null}}return e}},ce=(s,t)=>!je(s,t),le={attribute:!0,type:String,converter:zt,reflect:!1,useDefault:!1,hasChanged:ce};Symbol.metadata??=Symbol("metadata"),Mt.litPropertyMetadata??=new WeakMap;var V=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=le){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),n=this.getPropertyDescriptor(t,i,e);n!==void 0&&Ke(this.prototype,t,n)}}static getPropertyDescriptor(t,e,i){let{get:n,set:o}=We(this.prototype,t)??{get(){return this[e]},set(r){this[e]=r}};return{get:n,set(r){let l=n?.call(this);o?.call(this,r),this.requestUpdate(t,l,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??le}static _$Ei(){if(this.hasOwnProperty(ct("elementProperties")))return;let t=Ye(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(ct("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ct("properties"))){let e=this.properties,i=[...Ve(e),...Xe(e)];for(let n of i)this.createProperty(n,e[n])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,n]of e)this.elementProperties.set(i,n)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let n=this._$Eu(e,i);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let n of i)e.unshift(Rt(n))}else t!==void 0&&e.push(Rt(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return re(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),n=this.constructor._$Eu(t,i);if(n!==void 0&&i.reflect===!0){let o=(i.converter?.toAttribute!==void 0?i.converter:zt).toAttribute(e,i.type);this._$Em=t,o==null?this.removeAttribute(n):this.setAttribute(n,o),this._$Em=null}}_$AK(t,e){let i=this.constructor,n=i._$Eh.get(t);if(n!==void 0&&this._$Em!==n){let o=i.getPropertyOptions(n),r=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:zt;this._$Em=n;let l=r.fromAttribute(e,o.type);this[n]=l??this._$Ej?.get(n)??l,this._$Em=null}}requestUpdate(t,e,i,n=!1,o){if(t!==void 0){let r=this.constructor;if(n===!1&&(o=this[t]),i??=r.getPropertyOptions(t),!((i.hasChanged??ce)(o,e)||i.useDefault&&i.reflect&&o===this._$Ej?.get(t)&&!this.hasAttribute(r._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:n,wrapped:o},r){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,r??e??this[t]),o!==!0||r!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),n===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[n,o]of this._$Ep)this[n]=o;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[n,o]of i){let{wrapped:r}=o,l=this[n];r!==!0||this._$AL.has(n)||l===void 0||this.C(n,void 0,o,l)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};V.elementStyles=[],V.shadowRootOptions={mode:"open"},V[ct("elementProperties")]=new Map,V[ct("finalized")]=new Map,Ge?.({ReactiveElement:V}),(Mt.reactiveElementVersions??=[]).push("2.1.2");var Wt=globalThis,pe=s=>s,St=Wt.trustedTypes,ue=St?St.createPolicy("lit-html",{createHTML:s=>s}):void 0,ge="$lit$",Y=`lit$${Math.random().toFixed(9).slice(2)}$`,ve="?"+Y,Ze=`<${ve}>`,J=document,ut=()=>J.createComment(""),ht=s=>s===null||typeof s!="object"&&typeof s!="function",Vt=Array.isArray,Je=s=>Vt(s)||typeof s?.[Symbol.iterator]=="function",Ft=`[ 	
\f\r]`,pt=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,he=/-->/g,me=/>/g,G=RegExp(`>|${Ft}(?:([^\\s"'>=/]+)(${Ft}*=${Ft}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),be=/'/g,_e=/"/g,xe=/^(?:script|style|textarea|title)$/i,Xt=s=>(t,...e)=>({_$litType$:s,strings:t,values:e}),p=Xt(1),$=Xt(2),vi=Xt(3),Q=Symbol.for("lit-noChange"),E=Symbol.for("lit-nothing"),fe=new WeakMap,Z=J.createTreeWalker(J,129);function ye(s,t){if(!Vt(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return ue!==void 0?ue.createHTML(t):t}var Qe=(s,t)=>{let e=s.length-1,i=[],n,o=t===2?"<svg>":t===3?"<math>":"",r=pt;for(let l=0;l<e;l++){let h=s[l],b,a,d=-1,c=0;for(;c<h.length&&(r.lastIndex=c,a=r.exec(h),a!==null);)c=r.lastIndex,r===pt?a[1]==="!--"?r=he:a[1]!==void 0?r=me:a[2]!==void 0?(xe.test(a[2])&&(n=RegExp("</"+a[2],"g")),r=G):a[3]!==void 0&&(r=G):r===G?a[0]===">"?(r=n??pt,d=-1):a[1]===void 0?d=-2:(d=r.lastIndex-a[2].length,b=a[1],r=a[3]===void 0?G:a[3]==='"'?_e:be):r===_e||r===be?r=G:r===he||r===me?r=pt:(r=G,n=void 0);let _=r===G&&s[l+1].startsWith("/>")?" ":"";o+=r===pt?h+Ze:d>=0?(i.push(b),h.slice(0,d)+ge+h.slice(d)+Y+_):h+Y+(d===-2?l:_)}return[ye(s,o+(s[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},mt=class s{constructor({strings:t,_$litType$:e},i){let n;this.parts=[];let o=0,r=0,l=t.length-1,h=this.parts,[b,a]=Qe(t,e);if(this.el=s.createElement(b,i),Z.currentNode=this.el.content,e===2||e===3){let d=this.el.content.firstChild;d.replaceWith(...d.childNodes)}for(;(n=Z.nextNode())!==null&&h.length<l;){if(n.nodeType===1){if(n.hasAttributes())for(let d of n.getAttributeNames())if(d.endsWith(ge)){let c=a[r++],_=n.getAttribute(d).split(Y),v=/([.?@])?(.*)/.exec(c);h.push({type:1,index:o,name:v[2],strings:_,ctor:v[1]==="."?Ut:v[1]==="?"?Ht:v[1]==="@"?jt:rt}),n.removeAttribute(d)}else d.startsWith(Y)&&(h.push({type:6,index:o}),n.removeAttribute(d));if(xe.test(n.tagName)){let d=n.textContent.split(Y),c=d.length-1;if(c>0){n.textContent=St?St.emptyScript:"";for(let _=0;_<c;_++)n.append(d[_],ut()),Z.nextNode(),h.push({type:2,index:++o});n.append(d[c],ut())}}}else if(n.nodeType===8)if(n.data===ve)h.push({type:2,index:o});else{let d=-1;for(;(d=n.data.indexOf(Y,d+1))!==-1;)h.push({type:7,index:o}),d+=Y.length-1}o++}}static createElement(t,e){let i=J.createElement("template");return i.innerHTML=t,i}};function st(s,t,e=s,i){if(t===Q)return t;let n=i!==void 0?e._$Co?.[i]:e._$Cl,o=ht(t)?void 0:t._$litDirective$;return n?.constructor!==o&&(n?._$AO?.(!1),o===void 0?n=void 0:(n=new o(s),n._$AT(s,e,i)),i!==void 0?(e._$Co??=[])[i]=n:e._$Cl=n),n!==void 0&&(t=st(s,n._$AS(s,t.values),n,i)),t}var Ot=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,n=(t?.creationScope??J).importNode(e,!0);Z.currentNode=n;let o=Z.nextNode(),r=0,l=0,h=i[0];for(;h!==void 0;){if(r===h.index){let b;h.type===2?b=new bt(o,o.nextSibling,this,t):h.type===1?b=new h.ctor(o,h.name,h.strings,this,t):h.type===6&&(b=new Kt(o,this,t)),this._$AV.push(b),h=i[++l]}r!==h?.index&&(o=Z.nextNode(),r++)}return Z.currentNode=J,n}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},bt=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,n){this.type=2,this._$AH=E,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=n,this._$Cv=n?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=st(this,t,e),ht(t)?t===E||t==null||t===""?(this._$AH!==E&&this._$AR(),this._$AH=E):t!==this._$AH&&t!==Q&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Je(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==E&&ht(this._$AH)?this._$AA.nextSibling.data=t:this.T(J.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,n=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=mt.createElement(ye(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===n)this._$AH.p(e);else{let o=new Ot(n,this),r=o.u(this.options);o.p(e),this.T(r),this._$AH=o}}_$AC(t){let e=fe.get(t.strings);return e===void 0&&fe.set(t.strings,e=new mt(t)),e}k(t){Vt(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,n=0;for(let o of t)n===e.length?e.push(i=new s(this.O(ut()),this.O(ut()),this,this.options)):i=e[n],i._$AI(o),n++;n<e.length&&(this._$AR(i&&i._$AB.nextSibling,n),e.length=n)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=pe(t).nextSibling;pe(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},rt=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,n,o){this.type=1,this._$AH=E,this._$AN=void 0,this.element=t,this.name=e,this._$AM=n,this.options=o,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=E}_$AI(t,e=this,i,n){let o=this.strings,r=!1;if(o===void 0)t=st(this,t,e,0),r=!ht(t)||t!==this._$AH&&t!==Q,r&&(this._$AH=t);else{let l=t,h,b;for(t=o[0],h=0;h<o.length-1;h++)b=st(this,l[i+h],e,h),b===Q&&(b=this._$AH[h]),r||=!ht(b)||b!==this._$AH[h],b===E?t=E:t!==E&&(t+=(b??"")+o[h+1]),this._$AH[h]=b}r&&!n&&this.j(t)}j(t){t===E?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},Ut=class extends rt{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===E?void 0:t}},Ht=class extends rt{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==E)}},jt=class extends rt{constructor(t,e,i,n,o){super(t,e,i,n,o),this.type=5}_$AI(t,e=this){if((t=st(this,t,e,0)??E)===Q)return;let i=this._$AH,n=t===E&&i!==E||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,o=t!==E&&(i===E||n);n&&this.element.removeEventListener(this.name,this,i),o&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},Kt=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){st(this,t)}};var ti=Wt.litHtmlPolyfillSupport;ti?.(mt,bt),(Wt.litHtmlVersions??=[]).push("3.3.3");var $e=(s,t,e)=>{let i=e?.renderBefore??t,n=i._$litPart$;if(n===void 0){let o=e?.renderBefore??null;i._$litPart$=n=new bt(t.insertBefore(ut(),o),o,void 0,e??{})}return n._$AI(s),n};var Yt=globalThis,D=class extends V{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=$e(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return Q}};D._$litElement$=!0,D.finalized=!0,Yt.litElementHydrateSupport?.({LitElement:D});var ei=Yt.litElementPolyfillSupport;ei?.({LitElement:D});(Yt.litElementVersions??=[]).push("4.2.2");var _t=[{label:"Phone 390",width:390,height:844},{label:"Android 412",width:412,height:915},{label:"Tablet 768",width:768,height:1024},{label:"Small 1024",width:1024,height:768},{label:"Desktop 1280",width:1280,height:800},{label:"Wide 1440",width:1440,height:900}],ke=["ui-card","ui-card--hero","ui-card--tint","ui-card--bold","ui-btn","ui-btn--utility","ui-btn--danger","ui-btn--sm","ui-tag","ui-chip","ui-input","ui-banner","ui-stack","ui-row","ui-spread","ui-muted","ui-num"],ft={Surfaces:[{label:"Ground",token:"var(--ui-surface-ground)"},{label:"Card",token:"var(--ui-surface-card)"},{label:"Sunken",token:"var(--ui-surface-sunken)"},{label:"Hero",token:"var(--ui-surface-hero)"}],"Text & Accent":[{label:"Ink",token:"var(--ui-ink)"},{label:"Muted",token:"var(--ui-ink-muted)"},{label:"On Hero",token:"var(--ui-on-hero)"},{label:"Accent",token:"var(--ui-accent)"},{label:"Accent Soft",token:"var(--ui-accent-soft)"}],Semantic:[{label:"Info",token:"var(--ui-info-tint)"},{label:"Success",token:"var(--ui-ok-tint)"},{label:"Warning",token:"var(--ui-warn-tint)"},{label:"Danger",token:"var(--ui-bad-tint)"},{label:"Border",token:"var(--ui-border)"},{label:"Strong Rule",token:"var(--ui-border-strong)"}]},Di=Object.values(ft).flat(),ii=[{group:"Layout",items:[{label:"Hero panel",kind:"hero",make:()=>({name:"Hero panel",kind:"hero",tag:"section",classes:["ui-card","ui-card--hero","ui-stack"],children:[{id:k("nd"),name:"Title",kind:"heading",tag:"h2",text:"Key highlight",style:{margin:"0"}},{id:k("nd"),name:"Subtitle",kind:"text",tag:"p",text:"Lead the screen with one clear summary.",style:{margin:"0",opacity:"0.9"}}]})},{label:"Card",kind:"card",make:()=>({name:"Card",kind:"card",tag:"section",classes:["ui-card","ui-stack"],children:[{id:k("nd"),name:"Card title",kind:"heading",tag:"h3",text:"Section title",style:{margin:"0"}},{id:k("nd"),name:"Card body",kind:"text",tag:"p",text:"Supporting detail goes here.",classes:["ui-muted"],style:{margin:"0"}}]})},{label:"Stack",kind:"stack",make:()=>({name:"Vertical stack",kind:"stack",tag:"div",classes:["ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"},children:[]})},{label:"Row",kind:"row",make:()=>({name:"Horizontal row",kind:"row",tag:"div",classes:["ui-row"],style:{display:"flex","flex-direction":"row",gap:"var(--ui-space-3)","align-items":"center"},children:[]})},{label:"2-Col Grid",kind:"grid",make:()=>({name:"2-Column grid",kind:"grid",tag:"div",style:{display:"grid","grid-template-columns":"1fr 1fr",gap:"var(--ui-space-3)"},children:[]})},{label:"Topbar",kind:"topbar",make:()=>({name:"Top bar",kind:"topbar",tag:"header",classes:["ui-spread"],children:[{id:k("nd"),name:"Title",kind:"heading",tag:"h1",text:"Workspace",classes:["ui-wordmark"]},{id:k("nd"),name:"Action",kind:"button",tag:"button",text:"Menu",classes:["ui-btn","ui-btn--utility","ui-btn--sm"],attrs:{type:"button"},style:{"min-height":"44px"}}]})},{label:"Divider",kind:"divider",make:()=>({name:"Divider",kind:"divider",tag:"hr",style:{border:"0","border-top":"1px solid var(--ui-border)",width:"100%",margin:"0"}})}]},{group:"Content",items:[{label:"Heading",kind:"heading",make:()=>({name:"Heading",kind:"heading",tag:"h2",text:"Section heading",style:{margin:"0"}})},{label:"Body text",kind:"text",make:()=>({name:"Body text",kind:"text",tag:"p",text:"Clear, concise body copy.",style:{margin:"0"}})},{label:"Metric tile",kind:"metric",make:()=>({name:"Metric tile",kind:"metric",tag:"section",classes:["ui-card","ui-stack"],attrs:{"data-tone":"info"},children:[{id:k("nd"),name:"Label",kind:"text",tag:"span",text:"Active users",classes:["ui-metric-label"]},{id:k("nd"),name:"Value",kind:"heading",tag:"strong",text:"1,284",classes:["ui-metric-value","ui-num"]}]})},{label:"Tag / Badge",kind:"badge",make:()=>({name:"Status tag",kind:"badge",tag:"span",text:"Ready",classes:["ui-tag"],attrs:{"data-tone":"ok"}})},{label:"Banner",kind:"card",make:()=>({name:"Notice banner",kind:"card",tag:"div",text:"Status synced 2 minutes ago.",classes:["ui-banner"]})}]},{group:"Controls",items:[{label:"Primary button",kind:"button",make:()=>({name:"Primary button",kind:"button",tag:"button",text:"Continue",classes:["ui-btn"],attrs:{type:"button"},style:{"min-height":"44px"}})},{label:"Utility button",kind:"button",make:()=>({name:"Utility button",kind:"button",tag:"button",text:"Cancel",classes:["ui-btn","ui-btn--utility"],attrs:{type:"button"},style:{"min-height":"44px"}})},{label:"Text input",kind:"input",make:()=>({name:"Text input",kind:"input",tag:"input",classes:["ui-input"],attrs:{type:"text",placeholder:"Type here\u2026"},style:{"min-height":"44px"}})},{label:"Textarea",kind:"textarea",make:()=>({name:"Note field",kind:"textarea",tag:"textarea",classes:["ui-input"],attrs:{rows:"3",placeholder:"Add a note\u2026"}})},{label:"Link",kind:"link",make:()=>({name:"Link",kind:"link",tag:"a",text:"View details",classes:["ui-link"],attrs:{href:"#"},style:{"min-height":"44px",display:"inline-flex","align-items":"center"}})}]},{group:"Lit Element",items:[{label:"Custom <ui-*>",kind:"lit-component",make:()=>({name:"Custom Lit component",kind:"lit-component",tag:"ui-widget-card",text:"<ui-widget-card>",classes:["ui-card"],attrs:{"data-tone":"info",range:"24h"},style:{border:"1px dashed var(--ui-accent)",padding:"var(--ui-space-4)"},children:[]})}]}];function k(s="id"){let t=new Uint8Array(4);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(t);else for(let e=0;e<t.length;e++)t[e]=Math.floor(Math.random()*256);return`${s}_${Array.from(t,e=>e.toString(16).padStart(2,"0")).join("")}`}function gt(s){return structuredClone(s)}function H(s,t){return s?.pages?.find(e=>e.id===t)||s?.pages?.[0]||null}function we(s){let t=[];for(let e of s?.pages||[])for(let i of e.frames||[])t.push({page:e,frame:i});return t}function I(s,t){for(let e of s?.pages||[]){let i=(e.frames||[]).find(n=>n.id===t);if(i)return{page:e,frame:i}}return null}function S(s,t){for(let e of s?.pages||[])for(let i of e.frames||[]){let n=Ce(null,i.children||[],t);if(n)return{page:e,frame:i,...n}}return null}function Ce(s,t,e){for(let i=0;i<t.length;i++){let n=t[i];if(n.id===e)return{parent:s,list:t,node:n,index:i};if(n.children?.length){let o=Ce(n,n.children,e);if(o)return o}}return null}function vt(s){return!new Set(["input","hr","img","br"]).has(s.tag)}function tt(s){let t=structuredClone(s),e=i=>{i.id=k("nd"),i.children&&i.children.forEach(e)};return e(t),t}function Ie(s){let t=40;for(let e of s?.frames||[])t=Math.max(t,(e.x||0)+(e.width||390)+64);return{x:t,y:40}}var Tt=[{id:"select",label:"Select",key:"V",iconName:"select",hint:"Select, move & resize (V)"},{id:"hand",label:"Pan",key:"H",iconName:"hand",hint:"Pan canvas (H)"},{id:"frame",label:"Frame",key:"F",iconName:"frame",hint:"Drag to draw a new blank frame (F)"},{id:"rect",label:"Rect",key:"R",iconName:"rect",hint:"Drag to draw a box/panel (R)"},{id:"ellipse",label:"Circle",key:"O",iconName:"ellipse",hint:"Drag to draw an ellipse/circle (O)"},{id:"line",label:"Line",key:"L",iconName:"line",hint:"Drag to draw a divider/line (L)"},{id:"text",label:"Text",key:"T",iconName:"text",hint:"Click anywhere to type text (T)"},{id:"button",label:"Button",key:"B",iconName:"button",hint:"Click or drag to draw a button (B)"},{id:"input",label:"Input",key:"I",iconName:"input",hint:"Click or drag to draw an input (I)"},{id:"pin",label:"Pin",key:"P",iconName:"pin",hint:"Drop a comment pin for agents (P)"}];function Et(s,t,e){let i=Math.round(t.x),n=Math.round(t.y),o=Math.max(24,Math.round(t.width)),r=Math.max(s==="line"?2:24,Math.round(t.height)),l=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${o}px`,height:`${r}px`,"box-sizing":"border-box"}:{width:`${o}px`,"min-height":`${r}px`,"box-sizing":"border-box"};switch(s){case"rect":return{id:k("nd"),name:"Panel",kind:"container",tag:"div",classes:["ui-card"],style:{...l,background:"var(--ui-surface-card)",border:"1px solid var(--ui-border)","border-radius":"var(--ui-radius-md)",padding:"var(--ui-space-4)"},children:[]};case"ellipse":return{id:k("nd"),name:"Circle",kind:"ellipse",tag:"div",style:{...l,background:"var(--ui-accent-soft)",border:"1px solid var(--ui-accent)","border-radius":"999px"},children:[]};case"line":return{id:k("nd"),name:"Line",kind:"divider",tag:"hr",style:e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(40,o)}px`,height:"2px",border:"0",background:"var(--ui-border-strong)",margin:"0"}:{width:"100%",height:"2px",border:"0",background:"var(--ui-border-strong)",margin:"0"}};case"text":{let h=e?{position:"absolute",left:`${i}px`,top:`${n}px`,"min-width":`${Math.max(80,o)}px`,margin:"0","font-size":"1rem"}:{margin:"0","font-size":"1rem"};return{id:k("nd"),name:"Text",kind:"text",tag:"p",text:"Double-click to edit",style:h}}case"button":{let h=Math.max(44,r),b=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(96,o)}px`,"min-height":`${h}px`}:{"min-height":`${h}px`};return{id:k("nd"),name:"Button",kind:"button",tag:"button",text:"Button",classes:["ui-btn"],attrs:{type:"button"},style:b}}case"input":{let h=Math.max(44,r),b=e?{position:"absolute",left:`${i}px`,top:`${n}px`,width:`${Math.max(160,o)}px`,"min-height":`${h}px`}:{"min-height":`${h}px`};return{id:k("nd"),name:"Text input",kind:"input",tag:"input",classes:["ui-input"],attrs:{type:"text",placeholder:"Enter text\u2026","aria-label":"Text input"},style:b}}default:return null}}function X(s){if(!s)return!1;let t=s.style?.display;return!t||t==="block"}function Me(s){for(let t of ii){let e=t.items.find(i=>i.kind===s||i.label.toLowerCase()===String(s||"").toLowerCase());if(e)return e}return null}function Se(s,t){for(let e of s?.pages||[])for(let i of e.frames||[]){let n=Te(i.children||[],t);if(n)return{page:e,frame:i,trail:n}}return null}function Te(s,t){for(let e of s){if(e.id===t)return[e];if(e.children?.length){let i=Te(e.children,t);if(i)return[e,...i]}}return null}function Ee(s,t){if(!s?.children?.length)return!1;for(let e of s.children)if(e.id===t||Ee(e,t))return!0;return!1}function Ae(s,t,e,i,n="after"){if(!t||t===i)return!1;let o=S(s,t);if(!o||i&&Ee(o.node,i))return!1;let[r]=o.list.splice(o.index,1);if(!i){let b=I(s,e)?.frame;return b?(b.children=[...b.children||[],r],!0):(o.list.splice(o.index,0,r),!1)}let l=S(s,i);if(!l)return o.list.splice(o.index,0,r),!1;if(n==="inside"&&vt(l.node))return l.node.children=[...l.node.children||[],r],!0;let h=n==="before"?l.index:l.index+1;return l.list.splice(h,0,r),!0}function dt(s,t,e,i,n="after"){if(!i){let l=I(s,e)?.frame;return l?(l.children=[...l.children||[],t],!0):!1}let o=S(s,i);if(!o)return!1;if(n==="inside"&&vt(o.node))return o.node.children=[...o.node.children||[],t],!0;let r=n==="before"?o.index:o.index+1;return o.list.splice(r,0,t),!0}function De(s,t,e){let i=S(s,t);if(!i)return null;let n={card:{name:"Card",kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"}},row:{name:"Row",kind:"row",tag:"div",classes:["ui-row"],style:{display:"flex","flex-direction":"row",gap:"var(--ui-space-3)","align-items":"center"}},stack:{name:"Stack",kind:"stack",tag:"div",classes:["ui-stack"],style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-3)"}}},o=n[e]||n.stack,r={id:k("nd"),...o,children:[i.node]};return i.list.splice(i.index,1,r),r.id}function et(s){let t=String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");return t?t.includes("-")?t:`ui-${t}`:"ui-component"}function B(s,t){return(s?.components||[]).find(e=>e.id===t)||null}function At(s,t){if(!s||!t)return 0;let e=0,i=n=>{for(let o of n||[])(o.attrs?.["data-component-id"]===t.id||t.tag&&o.tag===t.tag)&&e++,o.children?.length&&i(o.children)};for(let n of s.pages||[])for(let o of n.frames||[])i(o.children);return e}function Dt(s,t){return s?.template?s.template.id===t?{parent:null,list:null,node:s.template,index:0,isRoot:!0}:qt(s.template,s.template.children||[],t):null}function qt(s,t,e){for(let i=0;i<t.length;i++){let n=t[i];if(n.id===e)return{parent:s,list:t,node:n,index:i,isRoot:!1};if(n.children?.length){let o=qt(n,n.children,e);if(o)return o}}return null}function Pt(s){let t=tt(s.template);return t.name=s.name,t.kind="lit-component",t.tag=s.tag,t.attrs={...t.attrs||{},...s.props||{},"data-component-id":s.id},t}function Pe(s,t,e,i,n=""){let o=S(s,t);if(!o)return null;let r=(e||o.node.name||"Custom Component").trim(),l=et(i||r),h=tt(o.node);h.name=r,h.attrs&&delete h.attrs["data-component-id"];let b={id:k("cmp"),name:r,tag:l,description:n.trim(),props:{},template:h};return s.components=[...s.components||[],b],o.node.kind="lit-component",o.node.tag=l,o.node.attrs={...o.node.attrs||{},"data-component-id":b.id},b}function Ne(s,t){let e=B(s,t);if(!e)return 0;let i=0,n=o=>{for(let r=0;r<(o||[]).length;r++){let l=o[r];if(l.attrs?.["data-component-id"]===e.id||e.tag&&l.tag===e.tag){let h=Pt(e);h.id=l.id,l.interaction&&(h.interaction=l.interaction),o[r]=h,i++}else l.children?.length&&n(l.children)}};for(let o of s.pages||[])for(let r of o.frames||[])n(r.children);return i}function Le(s,t,e="light",i=440){let n=B(s,t);return n?{...s,pages:[{id:"__comp_page__",name:n.name,frames:[{id:"__comp_frame__",name:`\u2756 ${n.name} (<${n.tag}>)`,x:40,y:40,width:i,height:360,theme:e,background:"var(--ui-surface-ground)",style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-6)"},children:[n.template]}]}],comments:[]}:null}function j(s,t){return(s?.blocks||[]).find(e=>e.id===t)||null}function Gt(s,t){return s?.template?s.template.id===t?{parent:null,list:null,node:s.template,index:0,isRoot:!0}:qt(s.template,s.template.children||[],t):null}function Zt(s){return tt(s.template)}function Be(s,t,e="Custom",i=""){let n=(t||s?.name||"Custom Block").trim(),o=tt(s);return o.name=n,o.attrs&&delete o.attrs["data-component-id"],{id:k("blk"),group:(e||"Custom").trim()||"Custom",name:n,description:(i||"").trim(),template:o}}function Re(s,t,e="light",i=440){return t?{...s||{id:"blocks",version:1},pages:[{id:"__block_page__",name:t.name,frames:[{id:"__block_frame__",name:`\u25A6 ${t.name} (${t.group})`,x:40,y:40,width:i,height:360,theme:e,background:"var(--ui-surface-ground)",style:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-6)"},children:[t.template]}]}],comments:[]}:null}var ni=new Set(["div","section","article","main","header","footer","nav","aside","h1","h2","h3","h4","h5","h6","p","span","strong","em","small","label","a","button","input","textarea","select","option","ul","ol","li","dl","dt","dd","hr","img","figure","figcaption","table","thead","tbody","tr","th","td","form","fieldset","legend","progress","time","code","pre","blockquote"]),oi=/^[a-z][a-z0-9]*-[a-z0-9-]+$/,Jt=new Set(["hr","img","input","br"]),ai=/^[a-zA-Z][a-zA-Z0-9_:-]{0,63}$/,si=new Set(["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"]),K="application/x-studio-node",xt="application/x-studio-preset",it="application/x-studio-component",nt="application/x-studio-block";function ri(s){let t=String(s.tag||"").toLowerCase().trim();return ni.has(t)||oi.test(t)?t:"div"}function di(s,t){if(!(!t||typeof t!="object"))for(let[e,i]of Object.entries(t)){if(!i||typeof i!="string")continue;let n=i.toLowerCase();/[;{}<>]/.test(i)||n.includes("url(")||n.includes("expression(")||n.includes("javascript:")||s.style.setProperty(e,i)}}function li(s,t,e){if(!(!t||typeof t!="object"))for(let[i,n]of Object.entries(t)){let o=i.toLowerCase().trim();if(!ai.test(o)||o.startsWith("on")||o==="srcdoc"||o==="style"||o==="class")continue;let r=String(n??""),l=r.trim().toLowerCase();if(!((o==="href"||o==="src"||o==="action")&&(l.startsWith("javascript:")||l.startsWith("vbscript:")||l.startsWith("data:text/html")))){if(!e&&o==="href"){s.setAttribute("data-href",r);continue}s.setAttribute(o,r)}}}function yt(s,t){let{preview:e=!1,selectedId:i="",mode:n="design",activeTool:o="select",frameId:r="",isFreeform:l=!1,onSelect:h,onInlineEdit:b,onNavigate:a,onContextMenu:d,onDropOnNode:c,onFreeformDragStart:_,flashHotspots:v=!1}=t,y=ri(s),f=document.createElement(y);if(f.dataset.nodeId=s.id,f.dataset.frameId=r,s.kind&&(f.dataset.nodeKind=s.kind),Array.isArray(s.classes)&&s.classes.length&&(f.className=s.classes.join(" ")),li(f,s.attrs,e),di(f,s.style),s.kind==="lit-component"&&(f.dataset.litTag=y),Jt.has(y))y==="input"&&s.text&&(f.value=s.text);else{s.text&&f.append(document.createTextNode(s.text));for(let m of s.children||[])f.append(yt(m,t))}if(e)s.interaction?(f.dataset.interactive="true",f.style.cursor="pointer",v&&(f.dataset.hotspotFlash="true"),f.addEventListener("click",m=>{m.preventDefault(),m.stopPropagation(),a?.(s.interaction,s)})):y==="a"&&f.addEventListener("click",m=>m.preventDefault());else if(s.id===i&&(f.dataset.studioSelected="true"),s.interaction&&(f.dataset.hasLink="true"),n==="design"||n==="prototype"){(y==="input"||y==="textarea"||y==="select")&&f.setAttribute("tabindex","-1");let m=o&&o!=="select"&&o!=="hand",x=l||s.style?.position==="absolute";f.addEventListener("click",g=>{m||(g.preventDefault(),g.stopPropagation(),h?.(s.id))}),f.addEventListener("contextmenu",g=>{g.preventDefault(),g.stopPropagation(),h?.(s.id),d?.(g,r,s)}),!Jt.has(y)&&(!s.children||s.children.length===0)&&f.addEventListener("dblclick",g=>{m||(g.preventDefault(),g.stopPropagation(),Qt(f,s,b))}),o==="select"&&x?(f.draggable=!1,f.addEventListener("pointerdown",g=>{g.button!==0||f.isContentEditable||(g.stopPropagation(),h?.(s.id),_?.(g,f,r,s))})):o==="select"&&(f.draggable=!0,f.addEventListener("dragstart",g=>{if(f.isContentEditable){g.preventDefault();return}g.stopPropagation(),f.dataset.dragging="true",g.dataTransfer.effectAllowed="move",g.dataTransfer.setData(K,s.id)}),f.addEventListener("dragend",()=>{delete f.dataset.dragging})),f.addEventListener("dragover",g=>{let C=g.dataTransfer?.types||[];if(!C.includes(K)&&!C.includes(xt)&&!C.includes(it)&&!C.includes(nt))return;g.preventDefault(),g.stopPropagation();let N=f.getBoundingClientRect(),M=(g.clientY-N.top)/Math.max(1,N.height),U=!Jt.has(y)&&si.has(s.kind),z="after";U&&M>.25&&M<.75?z="inside":M<=.5&&(z="before"),f.dataset.dropPos=z}),f.addEventListener("dragleave",g=>{(g.currentTarget===g.target||!f.contains(g.relatedTarget))&&delete f.dataset.dropPos}),f.addEventListener("drop",g=>{let C=g.dataTransfer?.getData(K),N=g.dataTransfer?.getData(xt),M=g.dataTransfer?.getData(it),U=g.dataTransfer?.getData(nt);if(!C&&!N&&!M&&!U)return;g.preventDefault(),g.stopPropagation();let z=f.dataset.dropPos||"after";delete f.dataset.dropPos,c?.({dragNodeId:C,presetKey:N,componentId:M,blockId:U,targetFrameId:r,targetNodeId:s.id,position:z})})}return f}function Qt(s,t,e){if(!e||!s)return;let i=t.text||"";s.contentEditable="true",s.draggable=!1,s.dataset.inlineEditing="true",s.focus();let n=document.createRange();n.selectNodeContents(s);let o=s.getRootNode().getSelection?.()||window.getSelection();o?.removeAllRanges(),o?.addRange(n);let r=b=>{if(s.contentEditable="false",s.draggable=!0,delete s.dataset.inlineEditing,s.removeEventListener("blur",l),s.removeEventListener("keydown",h),b){let a=s.textContent??"";a!==i&&e(t.id,a)}else s.textContent=i},l=()=>r(!0),h=b=>{b.stopPropagation(),b.key==="Escape"?(b.preventDefault(),r(!1)):b.key==="Enter"&&!b.shiftKey&&(b.preventDefault(),r(!0))};s.addEventListener("blur",l),s.addEventListener("keydown",h)}var ze={menu:$`<path d="M4 7h16M4 12h16M4 17h16"/>`,select:$`<path d="M5 4l13 7-6 1.5L9.5 19z"/>`,hand:$`<path d="M18 11V6a1.5 1.5 0 0 0-3 0v4M15 10V4.5a1.5 1.5 0 0 0-3 0V10M12 10V5.5a1.5 1.5 0 0 0-3 0V12M9 12V8.5a1.5 1.5 0 0 0-3 0V14a6 6 0 0 0 12 0v-3z"/>`,frame:$`<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>`,rect:$`<rect x="4" y="6" width="16" height="12" rx="2"/>`,ellipse:$`<ellipse cx="12" cy="12" rx="8" ry="7"/>`,line:$`<path d="M5 19L19 5"/>`,text:$`<path d="M5 6h14M12 6v13M9 19h6"/>`,button:$`<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M8 12h8"/>`,input:$`<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4"/>`,pin:$`<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>`,undo:$`<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`,redo:$`<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>`,code:$`<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>`,play:$`<path d="M7 5l12 7-12 7z"/>`,component:$`<path d="M12 3l4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM5 10l4 2-4 2-2-2zM19 10l2 2-2 2-4-2z"/>`,block:$`<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,help:$`<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.1-2.3 3.7M12 17.5v.01"/>`,panelLeft:$`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>`,panelRight:$`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>`,search:$`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,duplicate:$`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,trash:$`<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>`,up:$`<path d="M12 19V5M6 11l6-6 6 6"/>`,down:$`<path d="M12 5v14M6 13l6 6 6-6"/>`,parent:$`<path d="M9 11L4 6l5-5"/><path d="M4 6h9a5 5 0 0 1 5 5v9"/>`,edit:$`<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16zM13 7l4 4"/>`,link:$`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>`,close:$`<path d="M6 6l12 12M18 6L6 18"/>`,plus:$`<path d="M12 5v14M5 12h14"/>`,back:$`<path d="M19 12H5M11 6l-6 6 6 6"/>`,refresh:$`<path d="M20 11a8 8 0 1 0 2 5.3M20 4v7h-7"/>`,sun:$`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,moon:$`<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>`,contrast:$`<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z"/>`,layers:$`<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 4.5 9-4.5"/>`,check:$`<path d="M5 12l5 5L20 7"/>`,chevronDown:$`<path d="M6 9l6 6 6-6"/>`,arrowRight:$`<path d="M5 12h14M13 6l6 6-6 6"/>`,stack:$`<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/>`,row:$`<rect x="4" y="5" width="6" height="14" rx="1.5"/><rect x="14" y="5" width="6" height="14" rx="1.5"/>`,grid:$`<path d="M4 10h16M4 14h16M10 4v16M14 4v16"/><rect x="4" y="4" width="16" height="16" rx="2"/>`,sync:$`<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>`};function u(s,t=18){let e=ze[s]||ze.rect;return $`<svg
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
  >${e}</svg>`}var $t=[{id:"layers",label:"Layers"},{id:"components",label:"Components"},{id:"blocks",label:"Blocks"}],te=class extends D{static properties={doc:{type:Object},realDoc:{type:Object},blockLibrary:{type:Object},pageId:{type:String},selectedFrameId:{type:String},selectedNodeId:{type:String},editingComponentId:{type:String},editingBlockId:{type:String},_subtab:{state:!0},_filter:{state:!0}};static styles=O`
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
      border-color: var(--_ink);
    }
    .mini-btn--primary:hover:not(:disabled) {
      background: var(--_ink);
      color: var(--_ground);
    }
    .pages {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px 10px 8px;
      border-bottom: 1px solid var(--_rule);
    }
    .page-pill {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      border: 1px solid var(--_rule-strong);
      background: var(--_bg);
      color: var(--_ink);
      border-radius: var(--_radius);
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .page-pill:hover { background: var(--_sunken); }
    .page-pill[aria-current="page"] {
      background: var(--_accent-soft);
      color: var(--_accent-text);
      border-color: color-mix(in oklch, var(--_accent) 40%, transparent);
    }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 6px 6px 16px;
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
    .tree-item:focus-within .row-actions {
      display: flex;
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 32px;
      border: 0;
      background: transparent;
      cursor: pointer;
      border-radius: var(--_radius);
      padding: 4px;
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
      .subtabs button, .search-wrap input, .mini-btn, .page-pill, .tree-row, .icon-btn {
        min-height: 44px;
      }
      .icon-btn { min-width: 44px; }
      .row-actions { display: flex; }
    }
  `;constructor(){super(),this._subtab="layers",this._filter=""}openComponentsTab(){this._subtab="components"}openBlocksTab(){this._subtab="blocks"}openLayersTab(){this._subtab="layers"}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_currentPage(){return this.doc?.pages?.find(t=>t.id===this.pageId)||this.doc?.pages?.[0]||null}_matchesFilter(...t){let e=this._filter.trim().toLowerCase();return e?t.some(i=>String(i||"").toLowerCase().includes(e)):!0}_nodeMatches(t){return!this._filter.trim()||this._matchesFilter(t.name,t.tag,t.kind,t.text)?!0:(t.children||[]).some(e=>this._nodeMatches(e))}_onTabKeydown(t){let e=t.key==="ArrowRight"?1:t.key==="ArrowLeft"?-1:0;if(!e)return;t.preventDefault();let i=$t.findIndex(o=>o.id===this._subtab),n=$t[(i+e+$t.length)%$t.length];this._subtab=n.id,this.updateComplete.then(()=>{this.renderRoot.querySelector(`#sidebar-tab-${n.id}`)?.focus()})}_renderNode(t,e,i){if(!this._nodeMatches(t))return"";let n=this.selectedNodeId===t.id,o=t.kind==="lit-component"||!!t.attrs?.["data-component-id"];return p`
      <div class="tree-item" style="padding-left:${i*10}px">
        <button
          type="button"
          class="tree-row"
          draggable="true"
          data-selected=${n?"true":"false"}
          @click=${()=>this._emit("select-node",{frameId:e,nodeId:t.id})}
          @dragstart=${r=>{r.dataTransfer.effectAllowed="move",r.dataTransfer.setData(K,t.id)}}
          @dragover=${r=>{r.dataTransfer?.types?.includes(K)&&r.preventDefault()}}
          @drop=${r=>{let l=r.dataTransfer?.getData(K);!l||l===t.id||(r.preventDefault(),this._emit("canvas-drop",{dragNodeId:l,targetFrameId:e,targetNodeId:t.id,position:"before"}))}}
        >
          <span class="kind-badge ${o?"lit":""}" aria-hidden="true">${o?u("component",14):t.tag||t.kind}</span>
          <span class="label">${t.name||t.text||t.kind}</span>
          ${t.interaction?p`<span class="link-pill" title="Prototype link" aria-label="Prototype link">${u("arrowRight",14)}</span>`:""}
        </button>
        <div class="row-actions">
          <button type="button" class="icon-btn" title="Move up" aria-label="Move ${t.name||t.kind} up" @click=${()=>this._emit("reorder-node",{nodeId:t.id,delta:-1})}>${u("up",14)}</button>
          <button type="button" class="icon-btn" title="Move down" aria-label="Move ${t.name||t.kind} down" @click=${()=>this._emit("reorder-node",{nodeId:t.id,delta:1})}>${u("down",14)}</button>
          <button type="button" class="icon-btn" title="Duplicate" aria-label="Duplicate ${t.name||t.kind}" @click=${()=>this._emit("duplicate-node",{nodeId:t.id})}>${u("duplicate",14)}</button>
          <button type="button" class="icon-btn danger" title="Delete" aria-label="Delete ${t.name||t.kind}" @click=${()=>this._emit("delete-node",{nodeId:t.id})}>${u("close",14)}</button>
        </div>
      </div>
      ${(t.children||[]).map(r=>this._renderNode(r,e,i+1))}
    `}_renderComponentsTab(){let t=this.realDoc||this.doc,e=(t?.components||[]).filter(i=>this._matchesFilter(i.name,i.tag,i.description));return p`
      <div class="section-head">
        <span>Project Components (${e.length})</span>
        <button type="button" class="mini-btn mini-btn--primary" @click=${()=>this._emit("open-new-component")}>${u("plus",14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-components">
        ${e.length?p`
          <div class="comp-list">
            ${e.map(i=>{let n=Object.keys(i.props||{}).length,o=At(t,i);return p`
                <div
                  class="comp-card"
                  draggable="true"
                  data-editing=${this.editingComponentId===i.id?"true":"false"}
                  title="Drag onto any frame to place an instance, or click Edit Design"
                  @dragstart=${r=>{r.dataTransfer.effectAllowed="copy",r.dataTransfer.setData(it,i.id)}}
                >
                  <div class="comp-head">
                    <span class="comp-title">${u("component",16)}<span>${i.name}</span></span>
                    <button type="button" class="icon-btn danger" title="Delete component" aria-label="Delete component ${i.name}" @click=${()=>this._emit("delete-component",{componentId:i.id})}>${u("close",16)}</button>
                  </div>
                  <div class="comp-tag">&lt;${i.tag}&gt;</div>
                  ${i.description?p`<p class="comp-desc">${i.description}</p>`:""}
                  <div class="comp-meta">
                    <span>${n} props</span>
                    <span>·</span>
                    <span>${o} on screens</span>
                  </div>
                  <div class="comp-actions">
                    <button type="button" class="mini-btn mini-btn--primary" @click=${()=>this._emit("edit-component",{componentId:i.id})}>
                      ${this.editingComponentId===i.id?"Editing\u2026":"Edit Design"}
                    </button>
                    <button type="button" class="mini-btn" ?disabled=${!!this.editingComponentId} @click=${()=>this._emit("insert-component",{componentId:i.id})}>+ Use</button>
                  </div>
                </div>
              `})}
          </div>
        `:p`
          <div class="empty">
            <p><strong>${this._filter?"No matching components.":"No project components yet."}</strong></p>
            <p>${this._filter?"Try a different filter term.":"Click New above to design a reusable Lit component, or select any element and click Make Component."}</p>
          </div>
        `}
      </div>
    `}_renderBlocksTab(){let t=(this.blockLibrary?.blocks||[]).filter(n=>this._matchesFilter(n.name,n.group,n.description)),e=new Map;for(let n of t){let o=n.group||"Custom";e.has(o)||e.set(o,[]),e.get(o).push(n)}let i=!!this.editingComponentId||!!this.editingBlockId;return p`
      <div class="section-head">
        <span>Shared Blocks (${t.length})</span>
        <button type="button" class="mini-btn mini-btn--primary" @click=${()=>this._emit("open-new-block")}>${u("plus",14)} New</button>
      </div>
      <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-blocks">
        ${t.length?[...e.entries()].map(([n,o])=>p`
          <div class="palette-group">
            <div class="section-head"><span>${n}</span></div>
            <div class="comp-list">
              ${o.map(r=>p`
                <div
                  class="comp-card"
                  draggable="true"
                  data-editing=${this.editingBlockId===r.id?"true":"false"}
                  title="Drag onto any frame to use, or click Edit Design to customize this shared block"
                  @dragstart=${l=>{l.dataTransfer.effectAllowed="copy",l.dataTransfer.setData(nt,r.id)}}
                >
                  <div class="comp-head">
                    <span class="comp-title">${u("block",16)}<span>${r.name}</span></span>
                    <button type="button" class="icon-btn danger" title="Delete block" aria-label="Delete block ${r.name}" @click=${()=>this._emit("delete-block",{blockId:r.id})}>${u("close",16)}</button>
                  </div>
                  ${r.description?p`<p class="comp-desc">${r.description}</p>`:""}
                  <div class="comp-actions">
                    <button type="button" class="mini-btn mini-btn--primary" @click=${()=>this._emit("edit-block",{blockId:r.id})}>
                      ${this.editingBlockId===r.id?"Editing\u2026":"Edit Design"}
                    </button>
                    <button type="button" class="mini-btn" ?disabled=${i} @click=${()=>this._emit("insert-block",{blockId:r.id})}>+ Use</button>
                  </div>
                </div>
              `)}
            </div>
          </div>
        `):p`
          <div class="empty">${this._filter?"No matching blocks. Try a different filter.":"No blocks yet. Click New to design a reusable workspace block."}</div>
        `}
      </div>
    `}render(){let t=this._currentPage(),e=(this.realDoc||this.doc)?.components?.length||0,i=this.blockLibrary?.blocks?.length||0,n=!!this.editingComponentId||!!this.editingBlockId,o=(t?.frames||[]).filter(r=>!this._filter.trim()||this._matchesFilter(r.name,r.theme)||(r.children||[]).some(l=>this._nodeMatches(l)));return p`
      <div class="subtabs" role="tablist" aria-label="Studio sidebar" @keydown=${this._onTabKeydown}>
        ${$t.map(r=>{let l=r.id==="components"?e:r.id==="blocks"?i:0,h=this._subtab===r.id;return p`
            <button
              id="sidebar-tab-${r.id}"
              type="button"
              role="tab"
              aria-selected=${h?"true":"false"}
              tabindex=${h?"0":"-1"}
              @click=${()=>{this._subtab=r.id}}
            >${r.label}${l?` (${l})`:""}</button>
          `})}
      </div>

      <div class="search-wrap">
        ${u("search",16)}
        <input
          type="search"
          aria-label="Filter ${this._subtab}"
          placeholder="Filter ${this._subtab}…"
          .value=${this._filter}
          @input=${r=>{this._filter=r.target.value}}
        >
        ${this._filter?p`
          <button type="button" class="icon-btn" aria-label="Clear filter" @click=${()=>{this._filter=""}}>${u("close",14)}</button>
        `:""}
      </div>

      ${this._subtab==="components"?this._renderComponentsTab():""}
      ${this._subtab==="blocks"?this._renderBlocksTab():""}

      ${this._subtab==="layers"?p`
        ${n?p`
          <div class="section-head">
            <span>${this.editingBlockId?"Block Layers":"Component Tree"}</span>
            <button type="button" class="mini-btn" @click=${()=>this._emit("exit-workbench")}>${u("back",14)} Pages</button>
          </div>
        `:p`
          <div class="section-head">
            <span>Pages</span>
            <button type="button" class="mini-btn" @click=${()=>this._emit("add-page")}>${u("plus",14)} Page</button>
          </div>
          <div class="pages">
            ${(this.doc?.pages||[]).map(r=>p`
              <button
                type="button"
                class="page-pill"
                aria-current=${t?.id===r.id?"page":"false"}
                @click=${()=>this._emit("select-page",{pageId:r.id})}
              >${r.name}</button>
            `)}
          </div>
        `}
        <div class="section-head">
          <span>${n?"Template Layers":"Frames & Layers"}</span>
          ${n?"":p`<button type="button" class="mini-btn" @click=${()=>this._emit("add-frame",{width:390,height:844,label:"Phone"})}>${u("plus",14)} Frame</button>`}
        </div>
        <div class="scroll" role="tabpanel" aria-labelledby="sidebar-tab-layers">
          ${o.length?"":p`<p class="empty">${this._filter?"No matching frames or layers.":"No frames on this page yet. Press F or click Frame."}</p>`}
          ${o.map(r=>p`
            <div class="tree-item">
              <button
                type="button"
                class="tree-row"
                data-selected=${this.selectedFrameId===r.id&&!this.selectedNodeId?"true":"false"}
                @click=${()=>this._emit("select-frame",{frameId:r.id})}
              >
                <span class="kind-badge">${Math.round(r.width)}</span>
                <span class="label">${r.name}</span>
                <span class="kind-badge">${r.theme}</span>
              </button>
              ${n?"":p`
                <div class="row-actions">
                  <button type="button" class="icon-btn" title="Duplicate frame" aria-label="Duplicate frame ${r.name}" @click=${()=>this._emit("duplicate-frame",{frameId:r.id})}>${u("duplicate",14)}</button>
                  <button type="button" class="icon-btn danger" title="Delete frame" aria-label="Delete frame ${r.name}" @click=${()=>this._emit("delete-frame",{frameId:r.id})}>${u("close",14)}</button>
                </div>
              `}
            </div>
            ${(r.children||[]).map(l=>this._renderNode(l,r.id,1))}
          `)}
        </div>
      `:""}
    `}};customElements.define("studio-layers",te);var Fe=new Set(["frame","rect","ellipse","line","text","button","input"]),P=(s,t)=>t?Math.round(s):Math.round(s/4)*4,ee=class extends D{static properties={doc:{type:Object},pageId:{type:String},selectedFrameId:{type:String},selectedNodeId:{type:String},mode:{type:String},activeTool:{type:String},zoom:{type:Number},panX:{type:Number},panY:{type:Number},editingComponent:{type:Object},editingBlock:{type:Object},componentInstanceCount:{type:Number},_arrows:{state:!0},_hud:{state:!0},_selBox:{state:!0},_drawBox:{state:!0},_ctxMenu:{state:!0}};static styles=O`
    :host {
      --_bg: var(--panel, #ffffff);
      --_ground: var(--ground, #f5f4f0);
      --_sunken: var(--sunken, #eeede7);
      --_ink: var(--ink, #18181b);
      --_muted: var(--muted, #5c5c66);
      --_rule: var(--rule, #e4e2db);
      --_rule-strong: var(--rule-strong, #cfccc2);
      --_accent: var(--accent, #d9480f);
      --_on-accent: var(--on-accent, #ffffff);
      --_ok: var(--ok, #157347);
      --_ok-tint: var(--ok-tint, #e6f5ec);
      --_info: var(--info, #2255c4);
      --_info-tint: var(--info-tint, #e8effd);
      --_bad: var(--bad, #c92a2a);
      --_bad-tint: var(--bad-tint, #fdeaea);
      --_mono: var(--mono, ui-monospace, "SF Mono", Menlo, monospace);
      --_sans: var(--sans, "Figtree", system-ui, sans-serif);
      --_radius: var(--radius, 8px);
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
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border-radius: var(--_radius);
      background: var(--_bg);
      border: 1px solid var(--_rule-strong);
      cursor: move;
      font-size: 0.75rem;
      color: var(--_ink);
    }
    .artboard-wrap[data-selected="true"] .artboard-head {
      border-color: var(--_accent);
    }
    .artboard-title {
      font-weight: 700;
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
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
    .artboard-surface [data-has-link="true"]::after {
      content: "→";
      position: absolute;
      top: -10px;
      right: -10px;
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
      padding: 2px 12px;
      background: var(--_bg);
      border-top: 1px solid var(--_rule);
      font-size: 0.75rem;
      color: var(--_muted);
      overflow: hidden;
      white-space: nowrap;
    }
    .breadcrumbs > span:not(.tip) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    @media (max-width: 74em) {
      .breadcrumbs .tip { display: none; }
    }
    .breadcrumbs button {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      border: 0;
      background: transparent;
      padding: 2px 8px;
      border-radius: var(--_radius);
      cursor: pointer;
      white-space: nowrap;
      color: var(--_muted);
      flex: none;
    }
    .breadcrumbs button:hover { background: var(--_sunken); color: var(--_ink); }
    .breadcrumbs button[aria-current="location"] { font-weight: 700; color: var(--_ink); }
    .breadcrumbs .tip { margin-left: auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-family: var(--_mono); font-size: 0.6875rem; white-space: nowrap; }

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
    .comp-banner {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 26;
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
      max-width: calc(100% - 24px);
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
      .mode-pill, .theme-pills button, .frame-act, .selection-hud button, .breadcrumbs button, .ctx-menu button, .pin, .comp-banner button {
        min-height: 44px;
      }
      .frame-act, .selection-hud button, .pin { min-width: 44px; }
      .breadcrumbs .tip { display: none; }
    }
  `;constructor(){super(),this.zoom=1,this.panX=24,this.panY=24,this.mode="design",this.activeTool="select",this._arrows=[],this._hud=null,this._selBox=null,this._drawBox=null,this._ctxMenu=null,this._panning=!1,this._closeCtx=()=>{this._ctxMenu&&(this._ctxMenu=null)}}connectedCallback(){super.connectedCallback(),window.addEventListener("pointerdown",this._closeCtx)}disconnectedCallback(){window.removeEventListener("pointerdown",this._closeCtx),super.disconnectedCallback()}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_currentPage(){return this.doc?.pages?.find(t=>t.id===this.pageId)||this.doc?.pages?.[0]||null}fitToPage(){let t=this._currentPage(),e=this.renderRoot.querySelector(".viewport");if(!t?.frames?.length||!e)return;let i=e.getBoundingClientRect();if(i.width<100||i.height<100)return;let n=t.frames[0],o=56,r=128,l=Math.max(240,i.width-o*2),h=Math.max(240,i.height-r),b=Math.min(1,Math.max(.32,+Math.min(l/(n.width||390),h/((n.height||780)+40)).toFixed(2))),a=Math.round(Math.max(24,(i.width-(n.width||390)*b)/2)-(n.x||0)*b),d=Math.round(52-(n.y||0)*b);this._emit("viewport-change",{zoom:b,panX:a,panY:d})}focusTextNode(t){requestAnimationFrame(()=>this._triggerInlineEdit(t))}updated(t){this._syncArtboardDOM(),requestAnimationFrame(()=>{this._updateSelectionOverlays(),(this.mode==="prototype"||t.has("doc")||t.has("mode")||t.has("pageId"))&&this._computeArrows()})}_syncArtboardDOM(){let t=this._currentPage();if(t)for(let e of t.frames||[]){let i=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(e.id)}"]`);if(!i)continue;i.replaceChildren(),i.style.cssText="",i.style.width=`${e.width}px`,i.style.minHeight=`${e.height}px`,e.background&&(i.style.background=e.background);for(let[o,r]of Object.entries(e.style||{}))i.style.setProperty(o,r);let n=X(e);for(let o of e.children||[])i.append(yt(o,{preview:!1,mode:this.mode,activeTool:this.activeTool,frameId:e.id,isFreeform:n,selectedId:this.selectedNodeId,onSelect:r=>{this.activeTool==="select"&&(this._ctxMenu=null,this._emit("select-node",{frameId:e.id,nodeId:r}))},onInlineEdit:(r,l)=>{this._emit("update-node-text",{nodeId:r,text:l})},onContextMenu:(r,l,h)=>{this._ctxMenu={kind:"node",x:r.clientX,y:r.clientY,frameId:l,node:h}},onDropOnNode:r=>{this._emit("canvas-drop",r)},onFreeformDragStart:(r,l,h,b)=>{this._startMoveFreeformNode(r,l,h,b)}}))}}_updateSelectionOverlays(){if(!this.selectedNodeId||this.activeTool==="pin"){this._hud&&(this._hud=null),this._selBox&&(this._selBox=null);return}let t=this.renderRoot.querySelector(".viewport"),e=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(this.selectedNodeId)}"]`),i=S(this.doc,this.selectedNodeId);if(!t||!e||!i){this._hud&&(this._hud=null),this._selBox&&(this._selBox=null);return}let n=t.getBoundingClientRect(),o=e.getBoundingClientRect(),r=this.zoom||1,l=Math.round(o.left-n.left),h=Math.round(o.top-n.top),b=Math.round(o.width),a=Math.round(o.height),d=Math.round(o.width/r),c=Math.round(o.height/r),_={left:l,top:h,width:b,height:a,realW:d,realH:c,node:i.node,frame:i.frame};(!this._selBox||this._selBox.left!==l||this._selBox.top!==h||this._selBox.width!==b||this._selBox.height!==a||this._selBox.node.id!==i.node.id)&&(this._selBox=_);let v=Math.max(8,Math.min(n.width-280,l)),y=Math.max(40,h),f={left:Math.round(v),top:Math.round(y),node:i.node,parentId:i.parent?.id||"",frameId:i.frame.id,canInlineEdit:!i.node.children?.length&&!["input","hr","img","br"].includes(i.node.tag)};(!this._hud||this._hud.left!==f.left||this._hud.top!==f.top||this._hud.node.id!==f.node.id||this._hud.node.name!==f.node.name)&&(this._hud=f)}_startMoveFreeformNode(t,e,i,n){let o=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(i)}"]`);if(!o)return;let r=this.zoom||1,l=t.clientX,h=t.clientY,b=o.getBoundingClientRect(),a=e.getBoundingClientRect(),d=Number.parseFloat(n.style?.left)||Math.round((a.left-b.left)/r),c=Number.parseFloat(n.style?.top)||Math.round((a.top-b.top)/r),_=!1,v=d,y=c,f=x=>{let g=(x.clientX-l)/r,C=(x.clientY-h)/r;!_&&Math.hypot(g,C)<3||(_=!0,v=P(d+g,x.altKey),y=P(c+C,x.altKey),e.style.position="absolute",e.style.left=`${v}px`,e.style.top=`${y}px`,this._updateSelectionOverlays())},m=()=>{window.removeEventListener("pointermove",f),window.removeEventListener("pointerup",m),_&&this._emit("batch-node-style",{nodeId:n.id,styles:{position:"absolute",left:`${v}px`,top:`${y}px`}})};window.addEventListener("pointermove",f),window.addEventListener("pointerup",m)}_startResizeNode(t,e){t.preventDefault(),t.stopPropagation();let i=this._selBox;if(!i)return;let n=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(i.node.id)}"]`),o=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(i.frame.id)}"]`);if(!n||!o)return;let r=this.zoom||1,l=X(i.frame)||i.node.style?.position==="absolute",h=o.getBoundingClientRect(),b=n.getBoundingClientRect(),a=t.clientX,d=t.clientY,c=Math.round(b.width/r),_=Math.round(b.height/r),v=Number.parseFloat(i.node.style?.left)||Math.round((b.left-h.left)/r),y=Number.parseFloat(i.node.style?.top)||Math.round((b.top-h.top)/r),f=c,m=_,x=v,g=y,C=M=>{let U=(M.clientX-a)/r,z=(M.clientY-d)/r,w=c,T=_,R=v,F=y;if(e.includes("e")&&(w=Math.max(16,P(c+U,M.altKey))),e.includes("s")&&(T=Math.max(16,P(_+z,M.altKey))),e.includes("w")&&(w=Math.max(16,P(c-U,M.altKey)),R=P(v+(c-w),M.altKey)),e.includes("n")&&(T=Math.max(16,P(_-z,M.altKey)),F=P(y+(_-T),M.altKey)),M.shiftKey){let W=Math.max(w,T);w=W,T=W}f=w,m=T,x=R,g=F,n.style.width=`${w}px`,n.style.height=`${T}px`,l&&(n.style.position="absolute",n.style.left=`${R}px`,n.style.top=`${F}px`),this._updateSelectionOverlays()},N=()=>{window.removeEventListener("pointermove",C),window.removeEventListener("pointerup",N);let M={width:`${f}px`,height:`${m}px`,"box-sizing":"border-box"};l&&(M.position="absolute",M.left=`${x}px`,M.top=`${g}px`),this._emit("batch-node-style",{nodeId:i.node.id,styles:M})};window.addEventListener("pointermove",C),window.addEventListener("pointerup",N)}_triggerInlineEdit(t){let e=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(t)}"]`),i=S(this.doc,t);e&&i&&Qt(e,i.node,(n,o)=>this._emit("update-node-text",{nodeId:n,text:o}))}_computeArrows(){if(this.mode!=="prototype"){this._arrows.length&&(this._arrows=[]);return}let t=this._currentPage(),e=this.renderRoot.querySelector(".stage");if(!t||!e)return;let i=e.getBoundingClientRect(),n=this.zoom||1,o=[],r=(l,h)=>{for(let b of h||[]){if(b.interaction?.target_frame_id){let a=this.renderRoot.querySelector(`[data-node-id="${CSS.escape(b.id)}"]`),d=this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(b.interaction.target_frame_id)}"]`);if(a&&d){let c=a.getBoundingClientRect(),_=d.getBoundingClientRect(),v=(c.right-i.left)/n,y=(c.top+c.height/2-i.top)/n,f=(_.left-i.left)/n,m=(_.top+80-i.top)/n,x=Math.max(60,Math.abs(f-v)*.45);o.push({id:`${b.id}->${b.interaction.target_frame_id}`,d:`M ${v} ${y} C ${v+x} ${y}, ${f-x} ${m}, ${f} ${m}`})}}b.children?.length&&r(l,b.children)}};for(let l of t.frames||[])r(l,l.children);this._arrows=o}_onWheel(t){if(t.ctrlKey||t.metaKey){t.preventDefault();let e=t.deltaY<0?1.1:.9,i=Math.min(2.5,Math.max(.25,+(this.zoom*e).toFixed(2)));this._emit("viewport-change",{zoom:i,panX:this.panX,panY:this.panY})}else t.composedPath().some(e=>e?.classList?.contains?.("artboard-surface"))||(t.preventDefault(),this._emit("viewport-change",{zoom:this.zoom,panX:this.panX-t.deltaX,panY:this.panY-t.deltaY}))}_onViewportPointerDown(t){if(t.button!==0&&t.button!==1)return;let e=this.renderRoot.querySelector(".viewport"),i=this.renderRoot.querySelector(".stage");if(!e||!i)return;if(this.activeTool==="pin"){let d=i.getBoundingClientRect(),c=Math.round((t.clientX-d.left)/(this.zoom||1)),_=Math.round((t.clientY-d.top)/(this.zoom||1)),v=t.composedPath().find(f=>f?.dataset?.frameWrap),y=t.composedPath().find(f=>f?.dataset?.nodeId);this._emit("drop-pin",{x:c,y:_,frameId:v?.dataset?.frameWrap||"",nodeId:y?.dataset?.nodeId||""});return}if(Fe.has(this.activeTool)&&t.button===0){t.preventDefault(),t.stopPropagation();let d=this.activeTool,c=e.getBoundingClientRect(),_=i.getBoundingClientRect(),v=this.zoom||1,y=t.composedPath().find(w=>w?.dataset?.frameSurface),f=y?.dataset?.frameSurface||"",m=y?.getBoundingClientRect()||null,x=t.clientX,g=t.clientY,C=x,N=g,M=w=>{let T=x,R=g,F=C,W=N,ot=Math.abs(F-T),q=Math.abs(W-R);if(w){let at=Math.max(ot,q);F=T+Math.sign(F-T||1)*at,W=R+Math.sign(W-R||1)*at,ot=at,q=at}let wt=Math.min(T,F)-c.left,Lt=Math.min(R,W)-c.top;this._drawBox={left:Math.round(wt),top:Math.round(Lt),width:Math.round(ot),height:Math.round(q),realW:Math.round(ot/v),realH:Math.round(q/v),shape:d}},U=w=>{C=w.clientX,N=w.clientY,M(w.shiftKey)},z=w=>{window.removeEventListener("pointermove",U),window.removeEventListener("pointerup",z),this._suppressNextClick=!0,setTimeout(()=>{this._suppressNextClick=!1},0);let T=this._drawBox;this._drawBox=null;let R=T&&(T.realW>8||T.realH>8);if(d==="frame"){let Lt=P((Math.min(x,w.clientX)-_.left)/v,w.altKey),at=P((Math.min(g,w.clientY)-_.top)/v,w.altKey),Ue=R?Math.max(200,P(T.realW,w.altKey)):390,He=R?Math.max(160,P(T.realH,w.altKey)):780;this._emit("draw-frame",{x:Lt,y:at,width:Ue,height:He});return}let F={rect:{w:220,h:120},ellipse:{w:72,h:72},line:{w:220,h:2},text:{w:180,h:28},button:{w:140,h:44},input:{w:240,h:44}}[d]||{w:160,h:80},W=R?Math.max(16,P(T.realW,w.altKey)):F.w,ot=R?Math.max(d==="line"?2:16,P(T.realH,w.altKey)):F.h,q=24,wt=24;m&&(q=Math.max(0,P((Math.min(x,w.clientX)-m.left)/v,w.altKey)),wt=Math.max(0,P((Math.min(g,w.clientY)-m.top)/v,w.altKey))),this._emit("draw-node",{tool:d,frameId:f,rect:{x:q,y:wt,width:W,height:ot}})};window.addEventListener("pointermove",U),window.addEventListener("pointerup",z);return}if(!(this.activeTool==="hand"||t.target.classList?.contains("viewport")||t.target.classList?.contains("stage")||t.button===1))return;t.preventDefault(),this._panning=!0;let o=t.clientX,r=t.clientY,l=this.panX,h=this.panY,b=d=>{this._emit("viewport-change",{zoom:this.zoom,panX:l+(d.clientX-o),panY:h+(d.clientY-r)})},a=()=>{this._panning=!1,window.removeEventListener("pointermove",b),window.removeEventListener("pointerup",a)};window.addEventListener("pointermove",b),window.addEventListener("pointerup",a)}_startMoveFrame(t,e){if(t.target.closest("button")||this.activeTool==="hand")return;t.preventDefault(),t.stopPropagation(),this._emit("select-frame",{frameId:e.id});let i=t.clientX,n=t.clientY,o=e.x||0,r=e.y||0,l=this.zoom||1,h=o,b=r,a=c=>{h=Math.round(o+(c.clientX-i)/l),b=Math.round(r+(c.clientY-n)/l);let _=this.renderRoot.querySelector(`[data-frame-wrap="${CSS.escape(e.id)}"]`);_&&(_.style.transform=`translate(${h}px, ${b}px)`)},d=()=>{window.removeEventListener("pointermove",a),window.removeEventListener("pointerup",d),(h!==o||b!==r)&&this._emit("move-frame",{frameId:e.id,x:h,y:b})};window.addEventListener("pointermove",a),window.addEventListener("pointerup",d)}_startResizeFrame(t,e){t.preventDefault(),t.stopPropagation();let i=t.clientX,n=t.clientY,o=e.width||390,r=e.height||780,l=this.zoom||1,h=o,b=r,a=c=>{h=Math.max(200,Math.round(o+(c.clientX-i)/l)),b=Math.max(160,Math.round(r+(c.clientY-n)/l));let _=this.renderRoot.querySelector(`[data-frame-surface="${CSS.escape(e.id)}"]`);_&&(_.style.width=`${h}px`,_.style.minHeight=`${b}px`)},d=()=>{window.removeEventListener("pointermove",a),window.removeEventListener("pointerup",d),(h!==o||b!==r)&&this._emit("resize-frame",{frameId:e.id,width:h,height:b})};window.addEventListener("pointermove",a),window.addEventListener("pointerup",d)}_renderBreadcrumbs(){if(this.selectedNodeId){let e=Se(this.doc,this.selectedNodeId);if(e)return p`
          <button type="button" @click=${()=>this._emit("select-frame",{frameId:e.frame.id})}>${e.frame.name}</button>
          ${e.trail.map((i,n)=>p`
            <span>›</span>
            <button
              type="button"
              aria-current=${n===e.trail.length-1?"location":"false"}
              @click=${()=>this._emit("select-node",{frameId:e.frame.id,nodeId:i.id})}
            >${i.name}</button>
          `)}
          <span class="tip">Drag corners to resize · R Rect · O Circle · T Text · B Button · F Frame</span>
        `}let t=this.selectedFrameId?I(this.doc,this.selectedFrameId):null;return p`
      <span>${t?t.frame.name:"Canvas"}</span>
      <span class="tip">Pick a tool in the top bar (F Frame · R Rect · O Circle · T Text · B Button) to draw</span>
    `}render(){let t=this._currentPage(),e=(this.doc?.comments||[]).filter(o=>!o.page_id||o.page_id===t?.id),i=Fe.has(this.activeTool),n=!!this.editingComponent||!!this.editingBlock;return p`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div
        class="viewport ${this._panning?"panning":""}"
        data-tool=${this.activeTool}
        data-drawing=${i?"true":"false"}
        @wheel=${this._onWheel}
        @pointerdown=${this._onViewportPointerDown}
      >
        <div class="stage" style="transform: translate(${this.panX}px, ${this.panY}px) scale(${this.zoom});">
          ${(t?.frames||[]).map(o=>{let r=X(o);return p`
              <div
                class="artboard-wrap"
                data-frame-wrap=${o.id}
                data-selected=${this.selectedFrameId===o.id&&!this.selectedNodeId?"true":"false"}
                style="transform: translate(${o.x||0}px, ${o.y||0}px);"
              >
                <div
                  class="artboard-head"
                  @pointerdown=${l=>this._startMoveFrame(l,o)}
                  @contextmenu=${l=>{n||(l.preventDefault(),l.stopPropagation(),this._emit("select-frame",{frameId:o.id}),this._ctxMenu={kind:"frame",x:l.clientX,y:l.clientY,frameId:o.id,frame:o})}}
                >
                  <span class="artboard-title">${o.name}</span>
                  <span class="artboard-dim">${Math.round(o.width)}×${Math.round(o.height)}</span>
                  ${n?"":p`
                    <button
                      type="button"
                      class="mode-pill"
                      data-free=${r?"true":"false"}
                      title="Toggle between Freeform (X/Y drawing) and Auto-Layout (Flex Stack)"
                      @click=${l=>{l.stopPropagation(),this._emit("toggle-frame-layout",{frameId:o.id,freeform:!r})}}
                    >${r?"Freeform":"Auto-Layout"}</button>
                  `}
                  <div class="theme-pills" role="group" aria-label="Frame theme">
                    ${["light","dark","hc"].map(l=>p`
                      <button
                        type="button"
                        aria-pressed=${o.theme===l}
                        @click=${h=>{h.stopPropagation(),this._emit("set-frame-theme",{frameId:o.id,theme:l})}}
                      >${l==="hc"?"HC":l[0].toUpperCase()+l.slice(1)}</button>
                    `)}
                  </div>
                  ${n?"":p`
                    <button type="button" class="frame-act" title="Duplicate frame" aria-label="Duplicate frame ${o.name}" @click=${l=>{l.stopPropagation(),this._emit("duplicate-frame",{frameId:o.id})}}>${u("duplicate",15)}</button>
                    <button type="button" class="frame-act danger" title="Delete frame" aria-label="Delete frame ${o.name}" @click=${l=>{l.stopPropagation(),this._emit("delete-frame",{frameId:o.id})}}>${u("close",15)}</button>
                  `}
                </div>
                <div
                  class="artboard-surface"
                  data-frame-surface=${o.id}
                  data-theme=${o.theme||"light"}
                  @contextmenu=${l=>{n||l.target!==l.currentTarget||(l.preventDefault(),l.stopPropagation(),this._emit("select-frame",{frameId:o.id}),this._ctxMenu={kind:"frame",x:l.clientX,y:l.clientY,frameId:o.id,frame:o})}}
                  @dragover=${l=>{let h=l.dataTransfer?.types||[];!h.includes(K)&&!h.includes(xt)&&!h.includes(it)&&!h.includes(nt)||(l.preventDefault(),l.currentTarget.dataset.dropFrame="true")}}
                  @dragleave=${l=>{l.currentTarget===l.target&&delete l.currentTarget.dataset.dropFrame}}
                  @drop=${l=>{delete l.currentTarget.dataset.dropFrame;let h=l.dataTransfer?.getData(K),b=l.dataTransfer?.getData(xt),a=l.dataTransfer?.getData(it),d=l.dataTransfer?.getData(nt);!h&&!b&&!a&&!d||(l.preventDefault(),this._emit("canvas-drop",{dragNodeId:h,presetKey:b,componentId:a,blockId:d,targetFrameId:o.id,targetNodeId:"",position:"inside"}))}}
                  @click=${l=>{this._suppressNextClick||this.activeTool!=="select"||l.target===l.currentTarget&&this._emit("select-frame",{frameId:o.id})}}
                ></div>
                <div
                  class="resize-handle"
                  title="Drag to resize frame"
                  @pointerdown=${l=>this._startResizeFrame(l,o)}
                ></div>
              </div>
            `})}

          ${this.mode==="prototype"?p`
            <svg class="proto-svg" aria-hidden="true">
              <defs>
                <marker id="studio-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_accent)"></path>
                </marker>
              </defs>
              ${this._arrows.map(o=>p`
                <path d=${o.d} fill="none" stroke="var(--_accent)" stroke-width="2.5" marker-end="url(#studio-arrow)"></path>
              `)}
            </svg>
          `:""}

          ${e.map((o,r)=>p`
            <button
              type="button"
              class="pin"
              data-resolved=${o.resolved?"true":"false"}
              style="left:${o.x}px; top:${o.y}px;"
              title="${o.author}: ${o.body}"
              @click=${l=>{l.stopPropagation(),this._emit("select-pin",{pinId:o.id})}}
            >${r+1}</button>
          `)}
        </div>

        ${this.editingComponent?p`
          <div class="comp-banner" @pointerdown=${o=>o.stopPropagation()}>
            <span class="comp-banner-title">${u("component",16)} Component: <strong>${this.editingComponent.name}</strong> <code>&lt;${this.editingComponent.tag}&gt;</code></span>
            <button type="button" @click=${()=>this._emit("sync-component",{componentId:this.editingComponent.id})}>
              ${u("sync",14)} Sync to ${this.componentInstanceCount||0} instances
            </button>
            <button type="button" @click=${()=>this._emit("exit-workbench")}>${u("back",14)} Back to Pages</button>
          </div>
        `:this.editingBlock?p`
          <div class="comp-banner" @pointerdown=${o=>o.stopPropagation()}>
            <span class="comp-banner-title">${u("block",16)} Shared Block: <strong>${this.editingBlock.name}</strong> <code>${this.editingBlock.group}</code></span>
            <button type="button" @click=${()=>this._emit("exit-workbench")}>${u("back",14)} Done Editing</button>
          </div>
        `:""}

        ${this._selBox&&this.activeTool==="select"?p`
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

        ${this._drawBox?p`
          <div
            class="draw-box"
            data-shape=${this._drawBox.shape}
            style="left:${this._drawBox.left}px; top:${this._drawBox.top}px; width:${this._drawBox.width}px; height:${this._drawBox.height}px;"
          >
            <span class="sel-dim">${this._drawBox.realW} × ${this._drawBox.realH}</span>
          </div>
        `:""}

        ${this._hud&&this.activeTool==="select"?p`
          <div class="selection-hud" style="left:${this._hud.left}px; top:${this._hud.top}px;" @pointerdown=${o=>o.stopPropagation()}>
            <span class="hud-name">${this._hud.node.name}</span>
            <span class="hud-tag">&lt;${this._hud.node.tag}&gt;</span>
            ${this._hud.parentId?p`
              <button type="button" title="Select parent container" aria-label="Select parent container" @click=${()=>this._emit("select-node",{frameId:this._hud.frameId,nodeId:this._hud.parentId})}>${u("parent",15)}</button>
            `:p`
              <button type="button" title="Select frame" aria-label="Select frame" @click=${()=>this._emit("select-frame",{frameId:this._hud.frameId})}>${u("parent",15)}</button>
            `}
            ${this._hud.canInlineEdit?p`
              <button type="button" title="Edit text inline" aria-label="Edit text inline" @click=${()=>this._triggerInlineEdit(this._hud.node.id)}>${u("edit",15)}</button>
            `:""}
            ${n?"":p`
              <button type="button" title="Make reusable Lit Component" aria-label="Make reusable Lit Component" @click=${()=>this._emit("open-make-component",{nodeId:this._hud.node.id})}>${u("component",15)}</button>
            `}
            <button type="button" title="Move up" aria-label="Move up" @click=${()=>this._emit("reorder-node",{nodeId:this._hud.node.id,delta:-1})}>${u("up",15)}</button>
            <button type="button" title="Move down" aria-label="Move down" @click=${()=>this._emit("reorder-node",{nodeId:this._hud.node.id,delta:1})}>${u("down",15)}</button>
            <button type="button" title="Duplicate" aria-label="Duplicate" @click=${()=>this._emit("duplicate-node",{nodeId:this._hud.node.id})}>${u("duplicate",15)}</button>
            <button type="button" title="Link prototype action" aria-label="Link prototype action" @click=${()=>this._emit("inspector-tab",{tab:"prototype"})}>${u("link",15)}</button>
            <button type="button" class="danger" title="Delete (Del)" aria-label="Delete" @click=${()=>this._emit("delete-node",{nodeId:this._hud.node.id})}>${u("trash",15)}</button>
          </div>
        `:""}

        <div class="breadcrumbs" aria-label="Selection path" @pointerdown=${o=>o.stopPropagation()}>
          ${this._renderBreadcrumbs()}
        </div>

        ${t?.frames?.length?"":p`<div class="empty-canvas"><p>Press <strong>F</strong> (Frame) and drag to draw a blank artboard, or open Menu to add a preset.</p></div>`}
      </div>

      ${this._ctxMenu?.kind==="frame"?p`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth-220,this._ctxMenu.x)}px; top:${Math.min(window.innerHeight-360,this._ctxMenu.y)}px;" @pointerdown=${o=>o.stopPropagation()}>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("open-preview")}}>${u("play",16)} Preview from this frame</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("duplicate-frame",{frameId:o})}}>${u("duplicate",16)} Duplicate frame</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frame;this._ctxMenu=null,this._emit("toggle-frame-layout",{frameId:o.id,freeform:!X(o)})}}>${X(this._ctxMenu.frame)?u("stack",16):u("frame",16)} ${X(this._ctxMenu.frame)?"Switch to Auto-Layout":"Switch to Freeform X/Y"}</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"light"})}}>${u("sun",16)} Light theme</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"dark"})}}>${u("moon",16)} Dark theme</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("set-frame-theme",{frameId:o,theme:"hc"})}}>${u("contrast",16)} High contrast theme</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"code"})}}>${u("code",16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${()=>{let o=this._ctxMenu.frameId;this._ctxMenu=null,this._emit("delete-frame",{frameId:o})}}>${u("trash",16)} Delete frame</button>
        </div>
      `:this._ctxMenu?p`
        <div class="ctx-menu" role="menu" style="left:${Math.min(window.innerWidth-220,this._ctxMenu.x)}px; top:${Math.min(window.innerHeight-400,this._ctxMenu.y)}px;" @pointerdown=${o=>o.stopPropagation()}>
          ${this._ctxMenu.node.children?.length?"":p`
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._triggerInlineEdit(o)}}>${u("edit",16)} Edit text inline</button>
          `}
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("duplicate-node",{nodeId:o})}}>${u("duplicate",16)} Duplicate</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("reorder-node",{nodeId:o,delta:-1})}}>${u("up",16)} Move up</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("reorder-node",{nodeId:o,delta:1})}}>${u("down",16)} Move down</button>
          <hr>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"card"})}}>${u("rect",16)} Wrap in Card</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"row"})}}>${u("row",16)} Wrap in Row</button>
          <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("wrap-node",{nodeId:o,kind:"stack"})}}>${u("stack",16)} Wrap in Stack</button>
          ${n?"":p`
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("open-make-component",{nodeId:o})}}>${u("component",16)} Make Lit Component…</button>
            <button type="button" role="menuitem" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("open-make-block",{nodeId:o})}}>${u("block",16)} Save as Shared Block…</button>
          `}
          <hr>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"prototype"})}}>${u("link",16)} Wire prototype link</button>
          <button type="button" role="menuitem" @click=${()=>{this._ctxMenu=null,this._emit("inspector-tab",{tab:"code"})}}>${u("code",16)} Copy Lit / HTML+CSS</button>
          <hr>
          <button type="button" role="menuitem" class="danger" @click=${()=>{let o=this._ctxMenu.node.id;this._ctxMenu=null,this._emit("delete-node",{nodeId:o})}}>${u("trash",16)} Delete</button>
        </div>
      `:""}
    `}};customElements.define("studio-canvas",ee);function ci(){return document.querySelector('meta[name="factory-token"]')?.content||""}async function L(s,t,e){let i={"X-Factory-Token":ci()};e!==void 0&&(i["Content-Type"]="application/json");let n=await fetch(t,{method:s,headers:i,body:e===void 0?void 0:JSON.stringify(e)}).catch(()=>{throw new Error("Can\u2019t reach the factory. Is it still running?")}),o=await n.json().catch(()=>({}));if(!n.ok){let r=new Error(o.error||`The factory couldn\u2019t do that (${n.status} ${n.statusText}).`);throw r.status=n.status,r}return o}var A={listDocs:()=>L("GET","/api/studio/docs"),createDoc:(s,t,e)=>L("POST","/api/studio/docs",{id:s,name:t,starter:e}),getDoc:s=>L("GET",`/api/studio/docs/${encodeURIComponent(s)}`),saveDoc:(s,t,e)=>L("PUT",`/api/studio/docs/${encodeURIComponent(s)}`,{document:t,expected_version:e}),deleteDoc:s=>L("DELETE",`/api/studio/docs/${encodeURIComponent(s)}`),exportCode:(s,t)=>L("GET",`/api/studio/docs/${encodeURIComponent(s)}/export${t?`?target=${encodeURIComponent(t)}`:""}`),auditDoc:(s,t)=>L("GET",`/api/studio/docs/${encodeURIComponent(s)}/audit${t?`?frame=${encodeURIComponent(t)}`:""}`),addComment:(s,t)=>L("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments`,t),replyComment:(s,t,e)=>L("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments/${encodeURIComponent(t)}/reply`,{body:e}),resolveComment:(s,t,e)=>L("POST",`/api/studio/docs/${encodeURIComponent(s)}/comments/${encodeURIComponent(t)}/resolve`,{resolved:e}),tokens:()=>L("GET","/api/studio/tokens"),getBlocks:()=>L("GET","/api/studio/blocks"),saveBlocks:s=>L("PUT","/api/studio/blocks",s),setContext:s=>L("PUT","/api/studio/context",s),listChannels:()=>L("GET","/api/channels")};var Nt=[{label:"0",val:"0"},{label:"4",val:"var(--ui-space-1)"},{label:"8",val:"var(--ui-space-2)"},{label:"12",val:"var(--ui-space-3)"},{label:"16",val:"var(--ui-space-4)"},{label:"24",val:"var(--ui-space-6)"}],pi=[{label:"0",val:"0"},{label:"Sm",val:"var(--ui-radius-sm)"},{label:"Md",val:"var(--ui-radius-md)"},{label:"Lg",val:"var(--ui-radius-lg)"},{label:"Pill",val:"999px"}],ui=[{label:"XS",val:"0.75rem"},{label:"SM",val:"0.875rem"},{label:"Base",val:"1rem"},{label:"LG",val:"1.125rem"},{label:"XL",val:"1.375rem"},{label:"2XL",val:"1.75rem"}],hi=[{id:"",label:"Neutral",dot:"var(--rule-strong, #8f8e88)"},{id:"accent",label:"Accent",dot:"var(--accent, #f0500f)"},{id:"info",label:"Info",dot:"var(--info, #2456c9)"},{id:"ok",label:"Success",dot:"var(--ok, #17693f)"},{id:"warn",label:"Warning",dot:"var(--warn, #8a5a00)"},{id:"bad",label:"Danger",dot:"var(--bad, #b3261e)"}],kt=[{id:"design",label:"Design"},{id:"prototype",label:"Prototype"},{id:"code",label:"Lit / CSS"},{id:"collab",label:"Collab"}],mi=new Set(["heading","text","badge","button","link","input","textarea","metric"]),Oe=Object.keys(ft),ie=class extends D{static properties={doc:{type:Object},realDoc:{type:Object},editingComponent:{type:Object},editingBlock:{type:Object},selectedFrameId:{type:String},selectedNodeId:{type:String},selectedPinId:{type:String},channels:{type:Array},mentionHint:{type:String},activeTab:{type:String},_codeSubtab:{state:!0},_colorChannel:{state:!0},_swatchGroup:{state:!0},_exportData:{state:!0},_exportErr:{state:!0},_exportLoading:{state:!0},_copied:{state:!0},_audit:{state:!0},_auditLoading:{state:!0},_auditErr:{state:!0},_newCssKey:{state:!0},_newCssVal:{state:!0},_newAttrKey:{state:!0},_newAttrVal:{state:!0},_newPropKey:{state:!0},_newPropVal:{state:!0},_pinBody:{state:!0},_pinChannelId:{state:!0},_replyDrafts:{state:!0}};static styles=O`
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
  `;constructor(){super(),this.activeTab="design",this.mentionHint="@agent",this._codeSubtab="lit",this._colorChannel="background",this._swatchGroup=Oe[0],this._exportData=null,this._exportErr="",this._exportLoading=!1,this._copied="",this._audit=null,this._auditLoading=!1,this._auditErr="",this._newCssKey="",this._newCssVal="",this._newAttrKey="",this._newAttrVal="",this._newPropKey="",this._newPropVal="",this._pinBody="",this._pinChannelId=0,this._replyDrafts={},this._lastExportKey=""}_emit(t,e={}){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}_onTabKeydown(t){let e=t.key==="ArrowRight"?1:t.key==="ArrowLeft"?-1:0;if(!e)return;t.preventDefault();let i=kt.findIndex(o=>o.id===this.activeTab),n=kt[(i+e+kt.length)%kt.length];this._emit("inspector-tab",{tab:n.id}),this.updateComplete.then(()=>{this.renderRoot.querySelector(`#inspector-tab-${n.id}`)?.focus()})}updated(t){this.activeTab==="code"&&(t.has("activeTab")||t.has("doc")||t.has("editingComponent")||t.has("selectedFrameId")||t.has("selectedNodeId"))&&this._loadExport(),t.has("channels")&&!this._pinChannelId&&this.channels?.length&&(this._pinChannelId=this.channels[0].id)}async _loadExport(t=!1){if(!this.doc?.id)return;let e=this.editingComponent?this.editingComponent.id:this.selectedNodeId||this.selectedFrameId||"",i=`${this.doc.id}:${this.doc.version}:${e}`;if(!(!t&&i===this._lastExportKey&&this._exportData)){this._lastExportKey=i,this._exportLoading=!0,this._exportErr="";try{this._exportData=await A.exportCode(this.doc.id,e)}catch(n){this._exportErr=`Could not generate code: ${n.message}. Verify the server is running and try again.`,this._exportData=null}finally{this._exportLoading=!1}}}async _runAudit(){if(this.doc?.id){this._auditLoading=!0,this._auditErr="";try{this._audit=await A.auditDoc(this.doc.id,"")}catch(t){this._auditErr=`Audit failed: ${t.message}. Check your connection and retry.`}finally{this._auditLoading=!1}}}async _copy(t,e){try{await navigator.clipboard.writeText(e||""),this._copied=t,setTimeout(()=>{this._copied===t&&(this._copied="")},1600)}catch{this._emit("studio-toast",{message:"Could not copy to clipboard. Check browser clipboard permissions.",error:!0})}}_applyStyles(t,e){for(let[i,n]of Object.entries(e))this._emit("patch-node-style",{nodeId:t,prop:i,value:n})}_setVariant(t,e,i){let n=new Set(t.classes||[]);if(e==="button"){for(let o of["ui-btn","ui-btn--utility","ui-btn--danger","ui-btn--sm"])n.delete(o);n.add("ui-btn"),i==="utility"&&n.add("ui-btn--utility"),i==="danger"&&n.add("ui-btn--danger"),i==="small"&&n.add("ui-btn--sm")}else if(e==="surface"){for(let o of["ui-card","ui-card--hero","ui-card--tint","ui-banner"])n.delete(o);i==="card"&&n.add("ui-card"),i==="hero"&&(n.add("ui-card"),n.add("ui-card--hero")),i==="tint"&&(n.add("ui-card"),n.add("ui-card--tint")),i==="banner"&&n.add("ui-banner")}this._emit("patch-node",{nodeId:t.id,patch:{classes:[...n]}})}_renderComponentBlueprintSection(){let t=this.editingComponent;if(!t)return"";let e=Object.entries(t.props||{});return p`
      <div class="group blueprint">
        <div class="group-title">
          <span>${u("component",15)} Lit Component Blueprint</span>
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
        ${e.map(([i,n])=>p`
          <div class="kv-row">
            <input type="text" aria-label="Property name" .value=${i} readonly>
            <input type="text" aria-label="Default value for ${i}" .value=${n} @change=${o=>this._emit("patch-component-prop",{componentId:t.id,prop:i,value:o.target.value})}>
            <button type="button" class="btn" aria-label="Remove prop ${i}" @click=${()=>this._emit("patch-component-prop",{componentId:t.id,prop:i,value:null})}>${u("close",14)}</button>
          </div>
        `)}
        <div class="kv-row">
          <input type="text" aria-label="New property name" placeholder="propName" .value=${this._newPropKey} @input=${i=>{this._newPropKey=i.target.value}}>
          <input type="text" aria-label="New property default" placeholder="default" .value=${this._newPropVal} @input=${i=>{this._newPropVal=i.target.value}}>
          <button type="button" class="btn" aria-label="Add property" @click=${()=>{this._newPropKey.trim()&&(this._emit("patch-component-prop",{componentId:t.id,prop:this._newPropKey.trim(),value:this._newPropVal}),this._newPropKey="",this._newPropVal="")}}>${u("plus",14)}</button>
        </div>
      </div>
    `}_renderBlockBlueprintSection(){let t=this.editingBlock;return t?p`
      <div class="group blueprint">
        <div class="group-title">
          <span>${u("block",15)} Shared Workspace Block</span>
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
    `:""}_renderDesignTab(){let t=this.selectedNodeId?S(this.doc,this.selectedNodeId):null,e=this.selectedFrameId?I(this.doc,this.selectedFrameId):null,i=this.editingComponent?this._renderComponentBlueprintSection():this._renderBlockBlueprintSection();if(t){let n=t.node,o=n.style||{},r=new Set(n.classes||[]),l=Object.entries(o),h=Object.entries(n.attrs||{}),b=n.attrs?.["data-tone"]||"",a=(this.realDoc||this.doc)?.components?.find(m=>m.id===n.attrs?.["data-component-id"]||n.kind==="lit-component"&&m.tag===n.tag),d=n.tag==="button"||n.kind==="button",c=["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"].includes(n.kind)||n.children?.length>0,_=mi.has(n.kind)||!n.children?.length&&!["divider","ellipse"].includes(n.kind),v=o.display==="grid"?"grid":o.display==="flex"&&o["flex-direction"]==="row"?"row":o.display==="flex"?"stack":"auto",y=o[this._colorChannel]||"",f=ft[this._swatchGroup]||ft.Surfaces;return p`
        ${i}
        <div class="group">
          <div class="group-title">
            <span>${n.name}</span>
            ${!this.editingComponent&&!this.editingBlock?a?p`
              <button type="button" class="chip" @click=${()=>this._emit("edit-component",{componentId:a.id})}>${u("component",14)} Edit Component</button>
            `:p`
              <button type="button" class="chip" @click=${()=>this._emit("open-make-component",{nodeId:n.id})}>${u("component",14)} Make Component</button>
            `:""}
          </div>
          <label class="field">Name
            <input type="text" .value=${n.name||""} @change=${m=>this._emit("patch-node",{nodeId:n.id,patch:{name:m.target.value}})}>
          </label>
          ${!n.children?.length&&!["divider","ellipse","input"].includes(n.kind)?p`
            <label class="field">Text
              <textarea rows="2" placeholder="Double-click on canvas or edit here…" .value=${n.text||""} @input=${m=>this._emit("patch-node",{nodeId:n.id,patch:{text:m.target.value}})}></textarea>
            </label>
          `:""}
        </div>

        ${d?p`
          <div class="group">
            <div class="group-title">Button Style</div>
            <div class="seg">
              <button type="button" aria-pressed=${r.has("ui-btn")&&!r.has("ui-btn--utility")&&!r.has("ui-btn--danger")} @click=${()=>this._setVariant(n,"button","primary")}>Primary</button>
              <button type="button" aria-pressed=${r.has("ui-btn--utility")} @click=${()=>this._setVariant(n,"button","utility")}>Utility</button>
              <button type="button" aria-pressed=${r.has("ui-btn--danger")} @click=${()=>this._setVariant(n,"button","danger")}>Danger</button>
            </div>
          </div>
        `:c?p`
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
            ${hi.map(m=>p`
              <button
                type="button"
                class="chip"
                aria-pressed=${b===m.id}
                @click=${()=>this._emit("patch-node-attr",{nodeId:n.id,attr:"data-tone",value:m.id||null})}
              ><i class="dot" style="background:${m.dot}"></i>${m.label}</button>
            `)}
          </div>
        </div>

        ${c?p`
          <div class="group">
            <div class="group-title">Layout & Spacing</div>
            <div class="seg" aria-label="Layout direction">
              <button type="button" aria-pressed=${v==="stack"} @click=${()=>this._applyStyles(n.id,{display:"flex","flex-direction":"column","grid-template-columns":""})}>${u("stack",14)} Stack</button>
              <button type="button" aria-pressed=${v==="row"} @click=${()=>this._applyStyles(n.id,{display:"flex","flex-direction":"row","align-items":"center","grid-template-columns":""})}>${u("row",14)} Row</button>
              <button type="button" aria-pressed=${v==="grid"} @click=${()=>this._applyStyles(n.id,{display:"grid","grid-template-columns":"1fr 1fr","flex-direction":""})}>${u("grid",14)} Grid</button>
            </div>
            <div class="seg" aria-label="Alignment">
              <button type="button" aria-pressed=${o["justify-content"]==="flex-start"} @click=${()=>this._applyStyles(n.id,{"justify-content":"flex-start"})}>Start</button>
              <button type="button" aria-pressed=${o["justify-content"]==="center"} @click=${()=>this._applyStyles(n.id,{"justify-content":"center"})}>Center</button>
              <button type="button" aria-pressed=${o["justify-content"]==="flex-end"} @click=${()=>this._applyStyles(n.id,{"justify-content":"flex-end"})}>End</button>
              <button type="button" aria-pressed=${o["justify-content"]==="space-between"} @click=${()=>this._applyStyles(n.id,{"justify-content":"space-between"})}>Space</button>
            </div>
            <div class="group-sub"><span>Gap</span><span>${o.gap||"auto"}</span></div>
            <div class="chips">
              ${Nt.map(m=>p`
                <button type="button" class="chip" aria-pressed=${o.gap===m.val} @click=${()=>this._applyStyles(n.id,{gap:m.val})}>${m.label}</button>
              `)}
            </div>
            <div class="group-sub"><span>Padding</span><span>${o.padding||"auto"}</span></div>
            <div class="chips">
              ${Nt.map(m=>p`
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
            ${pi.map(m=>p`
              <button type="button" class="chip" aria-pressed=${o["border-radius"]===m.val} @click=${()=>this._applyStyles(n.id,{"border-radius":m.val})}>Corner: ${m.label}</button>
            `)}
          </div>
        </div>

        ${_?p`
          <div class="group">
            <div class="group-title">Typography</div>
            <div class="chips">
              ${ui.map(m=>p`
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
            ${y?p`<button type="button" class="chip" @click=${()=>this._applyStyles(n.id,{[this._colorChannel]:""})}>Reset</button>`:""}
          </div>
          <div class="seg" aria-label="Color property">
            <button type="button" aria-pressed=${this._colorChannel==="background"} @click=${()=>{this._colorChannel="background"}}>Fill</button>
            <button type="button" aria-pressed=${this._colorChannel==="color"} @click=${()=>{this._colorChannel="color"}}>Text</button>
            <button type="button" aria-pressed=${this._colorChannel==="border-color"} @click=${()=>{this._colorChannel="border-color"}}>Border</button>
          </div>
          <div class="seg" aria-label="Token group">
            ${Oe.map(m=>p`
              <button type="button" aria-pressed=${this._swatchGroup===m} @click=${()=>{this._swatchGroup=m}}>${m}</button>
            `)}
          </div>
          <div class="swatches">
            ${f.map(m=>p`
              <button
                type="button"
                class="swatch"
                aria-pressed=${y===m.token}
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
              <input type="color" aria-label="Custom color picker" .value=${y.startsWith("#")?y:"#2456c9"} @change=${m=>{let x={[this._colorChannel]:m.target.value};this._colorChannel==="border-color"&&!o.border&&(x.border=`1px solid ${m.target.value}`),this._applyStyles(n.id,x)}}>
              <input type="text" aria-label="Raw color token or hex" placeholder="var(--ui-...)" .value=${y} @change=${m=>this._applyStyles(n.id,{[this._colorChannel]:m.target.value.trim()})}>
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
              ${ke.map(m=>p`
                <button
                  type="button"
                  class="chip"
                  aria-pressed=${r.has(m)}
                  @click=${()=>{let x=new Set(r);x.has(m)?x.delete(m):x.add(m),this._emit("patch-node",{nodeId:n.id,patch:{classes:[...x]}})}}
                >.${m}</button>
              `)}
            </div>
            <div class="group-sub">Raw CSS</div>
            ${l.map(([m,x])=>p`
              <div class="kv-row">
                <input type="text" aria-label="CSS property" .value=${m} readonly>
                <input type="text" aria-label="Value for ${m}" .value=${x} @change=${g=>this._emit("patch-node-style",{nodeId:n.id,prop:m,value:g.target.value})}>
                <button type="button" class="btn" aria-label="Remove ${m}" @click=${()=>this._emit("patch-node-style",{nodeId:n.id,prop:m,value:""})}>${u("close",14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New CSS property" placeholder="property" .value=${this._newCssKey} @input=${m=>{this._newCssKey=m.target.value}}>
              <input type="text" aria-label="New CSS value" placeholder="value" .value=${this._newCssVal} @input=${m=>{this._newCssVal=m.target.value}}>
              <button type="button" class="btn" aria-label="Add CSS property" @click=${()=>{this._newCssKey.trim()&&(this._emit("patch-node-style",{nodeId:n.id,prop:this._newCssKey.trim(),value:this._newCssVal.trim()}),this._newCssKey="",this._newCssVal="")}}>${u("plus",14)}</button>
            </div>
            <div class="group-sub">Attributes & Lit Props</div>
            ${h.map(([m,x])=>p`
              <div class="kv-row">
                <input type="text" aria-label="Attribute name" .value=${m} readonly>
                <input type="text" aria-label="Value for ${m}" .value=${x} @change=${g=>this._emit("patch-node-attr",{nodeId:n.id,attr:m,value:g.target.value})}>
                <button type="button" class="btn" aria-label="Remove ${m}" @click=${()=>this._emit("patch-node-attr",{nodeId:n.id,attr:m,value:null})}>${u("close",14)}</button>
              </div>
            `)}
            <div class="kv-row">
              <input type="text" aria-label="New attribute name" placeholder="attr" .value=${this._newAttrKey} @input=${m=>{this._newAttrKey=m.target.value}}>
              <input type="text" aria-label="New attribute value" placeholder="value" .value=${this._newAttrVal} @input=${m=>{this._newAttrVal=m.target.value}}>
              <button type="button" class="btn" aria-label="Add attribute" @click=${()=>{this._newAttrKey.trim()&&(this._emit("patch-node-attr",{nodeId:n.id,attr:this._newAttrKey.trim(),value:this._newAttrVal}),this._newAttrKey="",this._newAttrVal="")}}>${u("plus",14)}</button>
            </div>
          </div>
        </details>

        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("duplicate-node",{nodeId:n.id})}>${u("duplicate",15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${()=>this._emit("delete-node",{nodeId:n.id})}>${u("trash",15)} Delete</button>
        </div>
      `}if(e){let n=e.frame;return p`
        ${i}
        <div class="group">
          <div class="group-title">Frame · ${n.id}</div>
          <label class="field">Frame name
            <input type="text" .value=${n.name||""} @change=${o=>this._emit("patch-frame",{frameId:n.id,patch:{name:o.target.value}})}>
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
            ${_t.map(o=>p`
              <button type="button" class="chip" aria-pressed=${Math.round(n.width)===o.width} @click=${()=>this._emit("patch-frame",{frameId:n.id,patch:{width:o.width,height:o.height}})}>${o.width}px</button>
            `)}
          </div>
        </div>

        <div class="group">
          <div class="group-title">Theme & Surface</div>
          <div class="seg">
            ${["light","dark","hc"].map(o=>p`
              <button type="button" aria-pressed=${n.theme===o} @click=${()=>this._emit("set-frame-theme",{frameId:n.id,theme:o})}>
                ${o==="hc"?"High contrast":o[0].toUpperCase()+o.slice(1)}
              </button>
            `)}
          </div>
          <div class="group-sub"><span>Gap</span></div>
          <div class="chips">
            ${Nt.map(o=>p`
              <button type="button" class="chip" aria-pressed=${n.style?.gap===o.val} @click=${()=>this._emit("patch-frame-style",{frameId:n.id,prop:"gap",value:o.val})}>${o.label}</button>
            `)}
          </div>
          <div class="group-sub"><span>Padding</span></div>
          <div class="chips">
            ${Nt.map(o=>p`
              <button type="button" class="chip" aria-pressed=${n.style?.padding===o.val} @click=${()=>this._emit("patch-frame-style",{frameId:n.id,prop:"padding",value:o.val})}>${o.label}</button>
            `)}
          </div>
        </div>

        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("duplicate-frame",{frameId:n.id})}>${u("duplicate",15)} Duplicate</button>
          <button type="button" class="btn btn--danger" @click=${()=>this._emit("delete-frame",{frameId:n.id})}>${u("trash",15)} Delete</button>
        </div>
      `}return p`
      <div class="empty-box">
        <p class="muted">Click any element on a frame to edit it, double-click text to type inline, or drag items from the <strong>Blocks</strong> and <strong>Components</strong> tabs on the left.</p>
        <div class="row2">
          <button type="button" class="btn" @click=${()=>this._emit("open-blocks-tab")}>${u("block",15)} Open Blocks</button>
          <button type="button" class="btn" @click=${()=>this._emit("open-components-tab")}>${u("component",15)} Components</button>
        </div>
      </div>
    `}_renderPrototypeTab(){let t=we(this.doc),e=this.selectedNodeId?S(this.doc,this.selectedNodeId):null,i=e?.node?.interaction||null;return p`
      <div class="group">
        <div class="group-title">Interactive Preview</div>
        <button type="button" class="btn btn--primary" @click=${()=>this._emit("open-preview")}>${u("play",16)} Launch Prototype Preview</button>
      </div>

      ${e?p`
        <div class="group">
          <div class="group-title">On Click · ${e.node.name}</div>
          <label class="field">Action
            <select .value=${i?.action||""} @change=${n=>{let o=n.target.value;if(!o)this._emit("set-interaction",{nodeId:e.node.id,interaction:null});else{let r=t.find(l=>l.frame.id!==e.frame.id)?.frame.id||t[0]?.frame.id||"";this._emit("set-interaction",{nodeId:e.node.id,interaction:{trigger:"click",action:o,target_frame_id:o==="back"?"":i?.target_frame_id||r,transition:i?.transition||"fade"}})}}}>
              <option value="">None</option>
              <option value="navigate">Navigate to frame</option>
              <option value="overlay">Open overlay frame</option>
              <option value="back">Navigate back</option>
            </select>
          </label>

          ${i&&i.action!=="back"?p`
            <label class="field">Destination frame
              <select .value=${i.target_frame_id||""} @change=${n=>{this._emit("set-interaction",{nodeId:e.node.id,interaction:{...i,target_frame_id:n.target.value}})}}>
                <option value="">Choose frame…</option>
                ${t.map(({page:n,frame:o})=>p`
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
      `:p`<p class="muted">Click any button, card, or link on the canvas to wire a click transition to another frame.</p>`}
    `}_renderCodeTab(){let t=this._exportData;return p`
      <div class="chips">
        <button type="button" class="chip" aria-pressed=${this._codeSubtab==="lit"} @click=${()=>{this._codeSubtab="lit"}}>Lit Component</button>
        <button type="button" class="chip" aria-pressed=${this._codeSubtab==="html"} @click=${()=>{this._codeSubtab="html"}}>HTML + CSS</button>
        <button type="button" class="chip" @click=${()=>this._loadExport(!0)}>${u("refresh",14)} Refresh</button>
      </div>
      ${this._exportLoading?p`<p class="muted" role="status">Generating Lit & CSS…</p>`:""}
      ${this._exportErr?p`
        <div class="error-card" role="alert">
          <span>${this._exportErr}</span>
          <button type="button" class="btn" @click=${()=>this._loadExport(!0)}>${u("refresh",14)} Retry</button>
        </div>
      `:""}
      ${!this._exportLoading&&!this._exportErr&&!t?p`<p class="muted">Select a frame or element to generate Lit and HTML/CSS code.</p>`:""}
      ${!this._exportLoading&&t?this._codeSubtab==="lit"?p`
        <div class="code-box">
          <div class="code-head">
            <span>&lt;${t.tag_name}&gt; (Lit 3)</span>
            <button type="button" class="btn" @click=${()=>this._copy("lit",t.lit)}>${this._copied==="lit"?"Copied!":"Copy Lit"}</button>
          </div>
          <pre class="code">${t.lit}</pre>
        </div>
      `:p`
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
    `}_renderCollabTab(){let t=this.doc?.comments||[],e=this.mentionHint||"@agent";return p`
      <div class="group">
        <div class="group-title">Collaborate with Agents</div>
        <label class="field">New pin note (mention ${e} to wake an agent)
          <textarea rows="2" placeholder="${e} adjust spacing and contrast on this card..." .value=${this._pinBody} @input=${i=>{this._pinBody=i.target.value}}></textarea>
        </label>
        <div class="row2">
          <select aria-label="Target chat channel" .value=${String(this._pinChannelId||0)} @change=${i=>{this._pinChannelId=Number(i.target.value)}}>
            <option value="0">Pin only (no chat)</option>
            ${(this.channels||[]).map(i=>p`<option value=${i.id}>Post to #${i.name}</option>`)}
          </select>
          <button type="button" class="btn btn--primary" @click=${()=>{this._pinBody.trim()&&(this._emit("submit-comment",{body:this._pinBody.trim(),channelId:this._pinChannelId}),this._pinBody="")}}>Post Pin</button>
        </div>
      </div>

      <div class="group">
        <div class="group-title">Canvas Pins (${t.filter(i=>!i.resolved).length} open)</div>
        ${t.length?"":p`<p class="muted">No pins yet. Select the Pin tool (P) in the toolbar or post one above.</p>`}
        ${t.map((i,n)=>p`
          <div class="pin-card" data-active=${this.selectedPinId===i.id?"true":"false"}>
            <div class="pin-meta">
              <strong>#${n+1} · ${i.author}</strong>
              <button type="button" class="chip" @click=${()=>this._emit("resolve-comment",{commentId:i.id,resolved:!i.resolved})}>
                ${i.resolved?"Reopen":"Resolve"}
              </button>
            </div>
            <div>${i.body}</div>
            ${(i.replies||[]).map(o=>p`
              <div class="reply"><strong>${o.author}:</strong> ${o.body}</div>
            `)}
            <div class="kv-row" style="grid-template-columns: 1fr auto;">
              <input
                type="text"
                aria-label="Reply to pin ${n+1}"
                placeholder="Reply…"
                .value=${this._replyDrafts[i.id]||""}
                @input=${o=>{this._replyDrafts={...this._replyDrafts,[i.id]:o.target.value}}}
              >
              <button type="button" class="btn" @click=${()=>{let o=(this._replyDrafts[i.id]||"").trim();o&&(this._emit("reply-comment",{commentId:i.id,body:o}),this._replyDrafts={...this._replyDrafts,[i.id]:""})}}>Reply</button>
            </div>
          </div>
        `)}
      </div>

      <div class="group">
        <div class="group-title">Design Audit</div>
        <button type="button" class="btn" ?disabled=${this._auditLoading} @click=${this._runAudit}>
          ${this._auditLoading?"Running audit\u2026":"Run Audit (Touch \xB7 A11y \xB7 Tokens)"}
        </button>
        ${this._auditErr?p`
          <div class="error-card" role="alert">
            <span>${this._auditErr}</span>
            <button type="button" class="btn" @click=${this._runAudit}>${u("refresh",14)} Retry</button>
          </div>
        `:""}
        ${this._audit?p`
          <p class="muted">${this._audit.errors} errors · ${this._audit.warnings} warnings · ${this._audit.infos} info</p>
          ${this._audit.findings.map(i=>p`
            <button type="button" class="finding" @click=${()=>this._emit("focus-target",{targetId:i.target_id})}>
              <span class="finding-head">
                <span class="sev-badge" data-sev=${i.severity}>${i.severity}</span>
                <strong>${i.target_name}</strong>
              </span>
              <span class="muted">[${i.rule}] ${i.message}</span>
            </button>
          `)}
        `:""}
      </div>
    `}render(){return p`
      <div class="tabs" role="tablist" aria-label="Inspector tabs" @keydown=${this._onTabKeydown}>
        ${kt.map(t=>{let e=this.activeTab===t.id;return p`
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
    `}};customElements.define("studio-inspector",ie);var ne=class extends D{static properties={doc:{type:Object},startFrameId:{type:String},_currentFrameId:{state:!0},_history:{state:!0},_themeOverride:{state:!0},_flash:{state:!0},_transition:{state:!0}};static styles=O`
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
  `;constructor(){super(),this._history=[],this._themeOverride="",this._flash=!1,this._transition="",this._onKeyDown=t=>{t.key==="Escape"&&this._close()}}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this._onKeyDown),this._currentFrameId=this.startFrameId||this.doc?.pages?.[0]?.frames?.[0]?.id||""}disconnectedCallback(){window.removeEventListener("keydown",this._onKeyDown),clearTimeout(this._flashTimer),super.disconnectedCallback()}updated(){let e=I(this.doc,this._currentFrameId)?.frame,i=this.renderRoot.querySelector(".device");if(!(!e||!i)){i.replaceChildren(),i.style.cssText="",i.style.width=`min(100%, ${e.width}px)`,i.style.minHeight=`${e.height}px`,e.background&&(i.style.background=e.background);for(let[n,o]of Object.entries(e.style||{}))i.style.setProperty(n,o);for(let n of e.children||[])i.append(yt(n,{preview:!0,flashHotspots:this._flash,onNavigate:o=>this._handleNavigate(o)}))}}_handleNavigate(t){if(t.action==="back"){this._goBack();return}!t.target_frame_id||!I(this.doc,t.target_frame_id)||(this._history=[...this._history,this._currentFrameId],t.transition&&t.transition!=="instant"&&(this._transition=t.transition,setTimeout(()=>{this._transition=""},190)),this._currentFrameId=t.target_frame_id)}_goBack(){if(!this._history.length)return;let t=this._history[this._history.length-1];this._history=this._history.slice(0,-1),this._currentFrameId=t}_restart(){this._history=[],this._currentFrameId=this.startFrameId||this.doc?.pages?.[0]?.frames?.[0]?.id||""}_flashHotspots(){this._flash=!0,clearTimeout(this._flashTimer),this._flashTimer=setTimeout(()=>{this._flash=!1},650)}_close(){this.dispatchEvent(new CustomEvent("close-preview",{bubbles:!0,composed:!0}))}render(){let t=I(this.doc,this._currentFrameId)?.frame,e=this._themeOverride||t?.theme||"light";return p`
      <link rel="stylesheet" href="/static/studio-kit.css">

      <div class="bar" role="toolbar" aria-label="Prototype preview controls">
        <strong>Prototype Preview</strong>
        <span class="frame-label">${t?`${t.name} (${Math.round(t.width)}\xD7${Math.round(t.height)})`:"No frame"}</span>
        <span class="spacer"></span>
        <button type="button" class="btn" ?disabled=${!this._history.length} @click=${this._goBack}>${u("back",16)} Back</button>
        <button type="button" class="btn" @click=${this._restart}>${u("refresh",16)} Restart</button>
        ${["","light","dark","hc"].map(i=>p`
          <button
            type="button"
            class="btn"
            aria-pressed=${this._themeOverride===i}
            @click=${()=>{this._themeOverride=i}}
          >${i===""?"Auto":i==="hc"?"HC":i[0].toUpperCase()+i.slice(1)}</button>
        `)}
        <button type="button" class="btn" @click=${this._close}>${u("close",16)} Close (Esc)</button>
      </div>
      <div class="stage" @click=${i=>{i.target===i.currentTarget&&this._flashHotspots()}}>
        <div
          class="device"
          data-theme=${e}
          data-anim=${this._transition}
          @click=${i=>{i.composedPath().some(n=>n?.dataset?.interactive==="true"||["INPUT","TEXTAREA","SELECT","BUTTON","A"].includes(n?.tagName))||this._flashHotspots()}}
        ></div>
      </div>
    `}};customElements.define("studio-preview",ne);var oe=class extends D{static properties={channels:{type:Array},agents:{type:Array},projectName:{type:String},_docs:{state:!0},_doc:{state:!0},_pageId:{state:!0},_selectedFrameId:{state:!0},_selectedNodeId:{state:!0},_selectedPinId:{state:!0},_mode:{state:!0},_previewOpen:{state:!0},_activeTool:{state:!0},_inspectorTab:{state:!0},_zoom:{state:!0},_panX:{state:!0},_panY:{state:!0},_status:{state:!0},_liveBadge:{state:!0},_undoCount:{state:!0},_redoCount:{state:!0},_blockUndoCount:{state:!0},_blockRedoCount:{state:!0},_newDialogOpen:{state:!0},_newDocName:{state:!0},_newDocStarter:{state:!0},_pendingPin:{state:!0},_pendingPinBody:{state:!0},_pendingPinChannel:{state:!0},_editingComponentId:{state:!0},_editingBlockId:{state:!0},_blockLibrary:{state:!0},_compTheme:{state:!0},_compWidth:{state:!0},_compModal:{state:!0},_blockModal:{state:!0},_fileMenuOpen:{state:!0},_zoomMenuOpen:{state:!0},_mobilePane:{state:!0},_showLeft:{state:!0},_showRight:{state:!0},_helpOpen:{state:!0},_confirmModal:{state:!0},_undoBanner:{state:!0}};static styles=O`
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
      gap: 8px;
      min-height: 52px;
      padding: 8px 12px;
      border-bottom: 1px solid var(--_rule);
      background: var(--_bg);
      font-size: 0.8125rem;
      position: relative;
      z-index: 30;
    }
    .nav-left, .nav-center, .nav-right {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .nav-center { justify-content: center; gap: 8px; }
    .nav-right { justify-content: flex-end; flex-wrap: nowrap; }
    .nav-sep { width: 1px; height: 22px; background: var(--_rule); margin: 0 2px; flex: none; }

    .tool-strip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 3px;
      border-radius: var(--_radius);
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tool-strip::-webkit-scrollbar { display: none; }
    .tool-strip button {
      border: 0;
      background: transparent;
      min-width: 30px;
      min-height: 30px;
      padding: 0 5px;
      border-radius: var(--_radius-sm);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--_muted);
      cursor: pointer;
      flex: none;
      transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    .tool-strip button:hover { background: var(--_bg); color: var(--_ink); }
    .tool-strip button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_accent-text);
      box-shadow: var(--_shadow-xs);
    }

    .doc-select {
      font-weight: 600;
      font-size: 0.8125rem;
      min-width: 132px;
      max-width: 240px;
      min-height: 34px;
      border: 1px solid var(--_rule-strong);
      border-radius: var(--_radius);
      background: var(--_bg);
      padding: 4px 10px;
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
      min-height: 34px;
      padding: 4px 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex: none;
      box-shadow: var(--_shadow-xs);
      transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .toolbar button.icon-btn {
      min-width: 34px;
      padding: 0;
    }
    .toolbar button:hover:not(:disabled) { background: var(--_hover); }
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
      padding: 4px 12px;
    }
    .toolbar .play-btn:hover {
      background: var(--_accent-hover);
      color: var(--_on-accent);
    }

    .seg {
      display: inline-flex;
      background: var(--_sunken);
      border: 1px solid var(--_rule);
      padding: 3px;
      border-radius: var(--_radius);
      gap: 2px;
      flex: none;
    }
    .seg button {
      border: 0;
      background: transparent;
      min-height: 28px;
      padding: 2px 10px;
      border-radius: var(--_radius-sm);
      font-weight: 600;
      font-size: 0.8125rem;
      color: var(--_muted);
      box-shadow: none;
    }
    .seg button[aria-pressed="true"] {
      background: var(--_bg);
      color: var(--_ink);
      border: 0;
      box-shadow: var(--_shadow-xs);
    }

    .status-pill {
      font-family: var(--_mono);
      font-size: 0.6875rem;
      color: var(--_muted);
      padding: 4px 9px;
      border-radius: var(--_radius);
      background: var(--_sunken);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 170px;
    }
    .status-pill.live {
      background: var(--_ok-tint);
      color: var(--_ok);
      font-weight: 600;
    }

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
    .workspace.hide-left { --col-left: 0px; }
    .workspace.hide-right { --col-right: 0px; }
    .workspace.hide-left studio-layers { display: none; }
    .workspace.hide-right studio-inspector { display: none; }

    @media (max-width: 96em) {
      .status-pill { display: none; }
    }

    @media (max-width: 74em) {
      .workspace {
        --col-left: 252px;
        --col-right: 280px;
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
      .tool-strip button,
      .doc-select,
      .dropdown button,
      .seg button,
      .primary-btn,
      .secondary-btn,
      .danger-btn,
      .undo-banner button {
        min-height: 44px;
      }
      .toolbar button.icon-btn,
      .tool-strip button {
        min-width: 44px;
      }
    }

    @media (max-width: 47.99em) {
      .desktop-only { display: none !important; }
      .mobile-switcher { display: flex; padding: 4px 8px; }
      .mobile-switcher button { min-height: 40px; }
      .toolbar { padding: 6px 8px; gap: 6px; }
      .workspace {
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
      .nav-left { flex: 1 1 100%; order: 2; }
      .nav-center { flex: 1 1 auto; order: 1; justify-content: flex-start; gap: 6px; }
      .nav-right { flex: 0 1 auto; order: 1; justify-content: flex-end; flex-wrap: nowrap; overflow-x: auto; gap: 4px; }
      .doc-select { min-width: 0; max-width: 100%; flex: 1 1 8rem; }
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
  `;constructor(){super(),this.channels=[],this.agents=[],this.projectName="",this._docs=[],this._doc=null,this._pageId="",this._selectedFrameId="",this._selectedNodeId="",this._selectedPinId="",this._mode="design",this._previewOpen=!1,this._activeTool="select",this._inspectorTab="design",this._zoom=.9,this._panX=28,this._panY=24,this._status="",this._liveBadge="",this._undo=[],this._redo=[],this._undoCount=0,this._redoCount=0,this._blockUndo=[],this._blockRedo=[],this._blockUndoCount=0,this._blockRedoCount=0,this._saveTimer=null,this._saving=!1,this._newDialogOpen=!1,this._newDocName="",this._newDocStarter=!0,this._pendingPin=null,this._pendingPinBody="",this._pendingPinChannel=0,this._editingComponentId="",this._editingBlockId="",this._blockLibrary={version:0,blocks:[]},this._compTheme="light",this._compWidth=440,this._compModal=null,this._blockModal=null,this._fileMenuOpen=!1,this._zoomMenuOpen=!1,this._mobilePane="canvas",this._showLeft=!0,this._showRight=!0,this._helpOpen=!1,this._confirmModal=null,this._undoBanner=null,this._undoBannerTimer=null,this._blockSaveTimer=null,this._closeMenus=()=>{this._fileMenuOpen&&(this._fileMenuOpen=!1),this._zoomMenuOpen&&(this._zoomMenuOpen=!1)},this._onKeyDown=t=>{if(this.offsetParent&&!t.composedPath().some(e=>["INPUT","TEXTAREA","SELECT"].includes(e?.tagName)||e?.isContentEditable)){if((t.ctrlKey||t.metaKey)&&t.key.toLowerCase()==="z")t.preventDefault(),t.shiftKey?this._doRedo():this._doUndo();else if(t.key==="?")t.preventDefault(),this._helpOpen=!this._helpOpen;else if(t.key==="Delete"||t.key==="Backspace")this._selectedNodeId?(t.preventDefault(),this._deleteNode(this._selectedNodeId)):this._selectedFrameId&&!this._editingComponentId&&!this._editingBlockId&&(t.preventDefault(),this._deleteFrame(this._selectedFrameId));else if(t.key==="Escape")this._activeTool="select",this._pendingPin=null,this._newDialogOpen=!1,this._compModal=null,this._blockModal=null,this._helpOpen=!1,this._confirmModal=null,this._fileMenuOpen=!1,this._zoomMenuOpen=!1;else if(!t.ctrlKey&&!t.metaKey&&!t.altKey){let e=Tt.find(i=>i.key.toLowerCase()===t.key.toLowerCase());e&&(t.preventDefault(),this._activeTool=e.id)}}}}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this._onKeyDown),window.addEventListener("pointerdown",this._closeMenus)}disconnectedCallback(){window.removeEventListener("keydown",this._onKeyDown),window.removeEventListener("pointerdown",this._closeMenus),clearTimeout(this._saveTimer),clearTimeout(this._blockSaveTimer),clearTimeout(this._undoBannerTimer),clearTimeout(this._liveTimer),super.disconnectedCallback()}_mentionHint(){let t=this.agents||[],i=t.find(n=>/design|ui|ux/i.test(`${n.meta?.id||""} ${n.meta?.role||""}`))||t[0];return i?.meta?.id?`@${i.meta.id}`:"@agent"}_emitDocsCount(){this.dispatchEvent(new CustomEvent("studio-docs-changed",{detail:{count:(this._docs||[]).length},bubbles:!0,composed:!0}))}_syncUndoCounts(){this._undoCount=this._undo.length,this._redoCount=this._redo.length,this._blockUndoCount=this._blockUndo.length,this._blockRedoCount=this._blockRedo.length}_showUndoBanner(t){this._undoBanner={message:t},clearTimeout(this._undoBannerTimer),this._undoBannerTimer=setTimeout(()=>{this._undoBanner=null},6e3)}_dismissUndoBanner(){clearTimeout(this._undoBannerTimer),this._undoBanner=null}_requestConfirm({title:t,message:e,confirmLabel:i="Delete",onConfirm:n}){this._confirmModal={title:t,message:e,confirmLabel:i,onConfirm:n}}async refreshFromServer(t=!1){try{let[{documents:e},i]=await Promise.all([A.listDocs(),A.getBlocks().catch(()=>null)]);if(i?.blocks&&(!this._blockLibrary?.version||i.version>=this._blockLibrary.version)&&(this._blockLibrary=i),this._docs=e||[],this._emitDocsCount(),!this._doc&&this._docs.length){await this._openDoc(this._docs[0].id);return}if(this._doc){let n=this._docs.find(o=>o.id===this._doc.id);if(!n){this._doc=null,this._docs.length&&await this._openDoc(this._docs[0].id);return}if(n.version>this._doc.version&&!this._saving){let{document:o}=await A.getDoc(this._doc.id);this._doc=o,this._ensureValidSelection(),t&&(this._liveBadge=`Live update \xB7 ${o.updated_by||"agent"} (v${o.version})`,clearTimeout(this._liveTimer),this._liveTimer=setTimeout(()=>{this._liveBadge=""},4e3))}}}catch(e){this._notify(e.message,!0)}}async _openDoc(t){try{let{document:e}=await A.getDoc(t);this._doc=e,this._undo=[],this._redo=[],this._syncUndoCounts(),this._pageId=e.pages?.[0]?.id||"",this._selectedFrameId=e.pages?.[0]?.frames?.[0]?.id||"",this._selectedNodeId="",this._selectedPinId="",this._editingComponentId="",this._editingBlockId="",this._status=`v${e.version} \xB7 ${e.updated_by||"saved"}`,this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}catch(e){this._notify(e.message,!0)}}_fitCanvas(){this.renderRoot.querySelector("studio-canvas")?.fitToPage?.()}_ensureValidSelection(){if(this._doc&&(H(this._doc,this._pageId)||(this._pageId=this._doc.pages?.[0]?.id||""),this._selectedNodeId&&!S(this._doc,this._selectedNodeId)&&(this._selectedNodeId=""),this._selectedFrameId&&!I(this._doc,this._selectedFrameId))){let t=H(this._doc,this._pageId);this._selectedFrameId=t?.frames?.[0]?.id||""}}_syncContext(){this._doc&&A.setContext({doc_id:this._doc.id,page_id:this._pageId,frame_id:this._selectedFrameId,node_id:this._selectedNodeId,mode:this._previewOpen?"preview":this._mode,zoom:this._zoom}).catch(()=>{})}_mutate(t,e=!0){if(!this._doc)return;let i=gt(this._doc),n=gt(this._doc);t(n),e&&(this._undo=[...this._undo.slice(-39),i],this._redo=[],this._syncUndoCounts()),this._doc=n,this._scheduleSave()}_scheduleSave(){this._status="Saving\u2026",clearTimeout(this._saveTimer),this._saveTimer=setTimeout(()=>this._flushSave(),250)}async _flushSave(){if(!this._doc)return;this._saving=!0;let t=this._doc;try{let{document:e}=await A.saveDoc(t.id,t,t.version);this._doc=e,this._status=`v${e.version} \xB7 saved`;let{documents:i}=await A.listDocs();this._docs=i||[],this._emitDocsCount()}catch(e){e.status===409?(this._notify("File changed on disk \u2014 reloading latest version.",!1),await this._openDoc(t.id)):(this._status="Save failed",this._notify(e.message,!0))}finally{this._saving=!1}}_scheduleBlockSave(){this._status="Saving blocks\u2026",clearTimeout(this._blockSaveTimer),this._blockSaveTimer=setTimeout(async()=>{try{let t=await A.saveBlocks(this._blockLibrary);this._blockLibrary=t,this._status=`Blocks v${t.version} \xB7 saved`}catch(t){this._status="Block save failed",this._notify(t.message,!0)}},250)}_doUndo(){if(this._editingBlockId){if(!this._blockUndo.length)return;let e=this._blockUndo[this._blockUndo.length-1];this._blockUndo=this._blockUndo.slice(0,-1),this._blockRedo=[...this._blockRedo,structuredClone(this._blockLibrary)],e.version=this._blockLibrary.version,this._blockLibrary=e,this._syncUndoCounts(),this._scheduleBlockSave(),this._dismissUndoBanner();return}if(!this._undo.length||!this._doc)return;let t=this._undo[this._undo.length-1];this._undo=this._undo.slice(0,-1),this._redo=[...this._redo,gt(this._doc)],t.version=this._doc.version,this._doc=t,this._syncUndoCounts(),this._ensureValidSelection(),this._scheduleSave(),this._dismissUndoBanner()}_doRedo(){if(this._editingBlockId){if(!this._blockRedo.length)return;let e=this._blockRedo[this._blockRedo.length-1];this._blockRedo=this._blockRedo.slice(0,-1),this._blockUndo=[...this._blockUndo,structuredClone(this._blockLibrary)],e.version=this._blockLibrary.version,this._blockLibrary=e,this._syncUndoCounts(),this._scheduleBlockSave();return}if(!this._redo.length||!this._doc)return;let t=this._redo[this._redo.length-1];this._redo=this._redo.slice(0,-1),this._undo=[...this._undo,gt(this._doc)],t.version=this._doc.version,this._doc=t,this._syncUndoCounts(),this._ensureValidSelection(),this._scheduleSave()}async _createDoc(t,e){let i=(t||"").trim();if(i)try{let{document:n}=await A.createDoc("",i,e);this._newDialogOpen=!1,this._newDocName="";let{documents:o}=await A.listDocs();this._docs=o||[],this._emitDocsCount(),this._doc=n,this._undo=[],this._redo=[],this._syncUndoCounts(),this._pageId=n.pages?.[0]?.id||"",this._selectedFrameId=n.pages?.[0]?.frames?.[0]?.id||"",this._selectedNodeId="",this._status=`v${n.version} \xB7 created`,this._syncContext()}catch(n){this._notify(n.message,!0)}}_deleteCurrentDoc(){if(!this._doc)return;let t=this._doc;this._requestConfirm({title:"Delete design document?",message:`This permanently deletes "${t.name}" from the workspace.`,confirmLabel:"Delete design",onConfirm:async()=>{try{await A.deleteDoc(t.id),this._doc=null,await this.refreshFromServer(!1)}catch(e){this._notify(e.message,!0)}}})}_addPage(){let t=(this._doc?.pages?.length||0)+1,e=k("pg");this._mutate(i=>{i.pages.push({id:e,name:`Page ${t}`,frames:[]})}),this._pageId=e,this._selectedFrameId="",this._selectedNodeId="",this._syncContext()}_addFrame(t){let e=k("fr");this._mutate(i=>{let n=H(i,this._pageId);if(!n)return;let o=t.x!==void 0?{x:t.x,y:t.y}:Ie(n);n.frames.push({id:e,name:`${t.label||"Screen"} \xB7 Light`,x:o.x,y:o.y,width:t.width||390,height:t.height||844,theme:"light",background:"var(--ui-surface-ground)",style:t.freeform?{display:"block",position:"relative"}:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-4)"},children:[]})}),this._selectedFrameId=e,this._selectedNodeId="",this._syncContext()}_deleteFrame(t){if(this._editingComponentId||this._editingBlockId)return;let e=I(this._doc,t);if(!e)return;let i=e.frame?.name||"Frame";this._mutate(n=>{let o=I(n,t);o&&(o.page.frames=o.page.frames.filter(r=>r.id!==t),this._selectedFrameId===t&&(this._selectedFrameId=o.page.frames[0]?.id||"",this._selectedNodeId=""))}),this._showUndoBanner(`Deleted frame "${i}"`),this._syncContext()}_findMutableNode(t,e){if(this._editingComponentId){let i=B(t,this._editingComponentId);return Dt(i,e)}return S(t,e)}_mutateBlocks(t,e=!0){let i=structuredClone(this._blockLibrary||{version:0,blocks:[]}),n=structuredClone(i);t(n),e&&(this._blockUndo=[...this._blockUndo.slice(-39),i],this._blockRedo=[],this._syncUndoCounts()),this._blockLibrary=n,this._scheduleBlockSave()}_mutateActiveNode(t,e){if(this._editingBlockId){this._mutateBlocks(i=>{let n=j(i,this._editingBlockId),o=Gt(n,t);o&&e(o)});return}this._mutate(i=>{let n=this._findMutableNode(i,t);n&&e(n)})}_enterComponentWorkbench(t){let e=B(this._doc,t);e&&(this._editingBlockId="",this._editingComponentId=e.id,this._selectedFrameId="__comp_frame__",this._selectedNodeId=e.template?.id||"",this._mode="design",this._inspectorTab="design",this._mobilePane="canvas",this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas())))}_enterBlockWorkbench(t){let e=j(this._blockLibrary,t);e&&(this._editingComponentId="",this._editingBlockId=e.id,this._selectedFrameId="__block_frame__",this._selectedNodeId=e.template?.id||"",this._mode="design",this._inspectorTab="design",this._mobilePane="canvas",this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas())))}_exitWorkbench(){this._editingComponentId="",this._editingBlockId="";let t=H(this._doc,this._pageId);this._selectedFrameId=t?.frames?.[0]?.id||"",this._selectedNodeId="",this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}_submitBlockModal(){let t=this._blockModal;if(!t||!t.name.trim())return;this._blockModal=null;let e="";if(t.mode==="from-node"&&t.nodeId){let i=S(this._doc,t.nodeId);if(!i)return;let n=Be(i.node,t.name,t.group,t.description);e=n.id,this._mutateBlocks(o=>{o.blocks=[...o.blocks||[],n]}),this._notify(`Saved shared block "${n.name}" in ${n.group}`)}else{let i={id:k("blk"),group:(t.group||"Custom").trim()||"Custom",name:t.name.trim(),description:(t.description||"").trim(),template:{id:k("nd"),name:t.name.trim(),kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{padding:"var(--ui-space-4)",gap:"var(--ui-space-2)"},children:[{id:k("nd"),name:"Heading",kind:"heading",tag:"h3",text:t.name.trim(),style:{margin:"0"}},{id:k("nd"),name:"Body",kind:"text",tag:"p",text:"Edit this shared block visually using the tools above.",classes:["ui-muted"],style:{margin:"0"}}]}};e=i.id,this._mutateBlocks(n=>{n.blocks=[...n.blocks||[],i]}),this._enterBlockWorkbench(e)}}_submitCompModal(){let t=this._compModal;if(!t||!t.name.trim())return;this._compModal=null;let e="";if(t.mode==="from-node"&&t.nodeId)this._mutate(i=>{let n=Pe(i,t.nodeId,t.name,t.tag,t.description);n&&(e=n.id)}),e&&this._notify(`Created component <${et(t.tag||t.name)}> \u2014 open Components tab or click Edit Component.`);else{let i=t.name.trim(),n=et(t.tag||i),o=k("cmp");e=o,this._mutate(r=>{r.components=[...r.components||[],{id:o,name:i,tag:n,description:(t.description||"").trim(),props:{label:i},template:{id:k("nd"),name:i,kind:"card",tag:"section",classes:["ui-card","ui-stack"],style:{padding:"var(--ui-space-4)",gap:"var(--ui-space-2)"},children:[{id:k("nd"),name:"Heading",kind:"heading",tag:"h3",text:i,style:{margin:"0"}},{id:k("nd"),name:"Description",kind:"text",tag:"p",text:"Design this reusable Lit component visually, then drop it onto any screen.",classes:["ui-muted"],style:{margin:"0"}}]}}]}),this._enterComponentWorkbench(o)}}_insertPreset(t){let e={id:k("nd"),...t.make()};this._mutate(i=>{if(this._editingComponentId){let o=B(i,this._editingComponentId);if(!o?.template)return;let r=this._selectedNodeId?Dt(o,this._selectedNodeId):null;if(r&&!r.isRoot&&r.list&&!["container","stack","row","grid","card","hero","topbar","tabbar","metric","lit-component"].includes(r.node.kind)){r.list.splice(r.index+1,0,e);return}let l=r&&vt(r.node)?r.node:o.template;l.children=[...l.children||[],e];return}if(this._selectedNodeId){let o=S(i,this._selectedNodeId);if(o){if(vt(o.node)&&["container","stack","row","grid","card","hero","topbar","tabbar"].includes(o.node.kind)){o.node.children=[...o.node.children||[],e];return}o.list.splice(o.index+1,0,e);return}}let n=I(i,this._selectedFrameId)||{frame:H(i,this._pageId)?.frames?.[0]};n?.frame&&(n.frame.children=[...n.frame.children||[],e])}),this._selectedNodeId=e.id,this._syncContext()}_deleteNode(t){let e="";if(this._editingBlockId){let i=j(this._blockLibrary,this._editingBlockId),n=Gt(i,t);if(!n||n.isRoot||!n.list)return;e=n.node?.name||n.node?.kind||"Element"}else if(this._editingComponentId){let i=B(this._doc,this._editingComponentId),n=Dt(i,t);if(!n||n.isRoot||!n.list)return;e=n.node?.name||n.node?.kind||"Element"}else{let i=S(this._doc,t);if(!i||!i.list)return;e=i.node?.name||i.node?.kind||"Element"}this._mutateActiveNode(t,i=>{i.isRoot||!i.list||i.list.splice(i.index,1)}),this._selectedNodeId===t&&(this._selectedNodeId=""),this._showUndoBanner(`Deleted "${e}"`),this._syncContext()}_notify(t,e=!1){this.dispatchEvent(new CustomEvent("studio-toast",{detail:{message:t,error:e},bubbles:!0,composed:!0}))}async _postComment({pageId:t,frameId:e,nodeId:i,x:n,y:o,body:r,channelId:l}){if(!(!this._doc||!r))try{let h=await A.addComment(this._doc.id,{page_id:t||this._pageId,frame_id:e||this._selectedFrameId,node_id:i||this._selectedNodeId,x:n??60,y:o??60,body:r,channel_id:l||0});this._doc=h.document,this._selectedPinId=h.comment?.id||"",this._inspectorTab="collab",h.woken?.length?this._notify(`Pin saved and woke ${h.woken.map(b=>"@"+b).join(", ")}`):this._notify("Pin saved")}catch(h){this._notify(h.message,!0)}}_openSidebarTab(t){this._showLeft=!0,this._mobilePane="layers",this.updateComplete.then(()=>{let e=this.renderRoot.querySelector("studio-layers");t==="blocks"?e?.openBlocksTab?.():t==="components"&&e?.openComponentsTab?.()})}_setMobilePane(t){this._mobilePane=t,t==="canvas"&&this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}render(){let t=this._editingComponentId?B(this._doc,this._editingComponentId):null,e=this._editingBlockId?j(this._blockLibrary,this._editingBlockId):null,i=t?Le(this._doc,t.id,this._compTheme,this._compWidth):e?Re(this._doc,e,this._compTheme,this._compWidth):this._doc,n=t?"__comp_page__":e?"__block_page__":this._pageId,o=t?At(this._doc,t):0,r=e?this._blockUndoCount>0:this._undoCount>0,l=e?this._blockRedoCount>0:this._redoCount>0,h=this._mentionHint(),b=this.projectName||"Factory";return p`
      <div class="toolbar" @pointerdown=${a=>a.stopPropagation()}>
        <div class="nav-left">
          <div class="menu-anchor">
            <button
              type="button"
              aria-expanded=${this._fileMenuOpen}
              aria-haspopup="menu"
              title="File and Studio menu"
              @click=${()=>{this._fileMenuOpen=!this._fileMenuOpen,this._zoomMenuOpen=!1}}
            >${u("menu",16)}<span>Menu</span>${u("chevronDown",14)}</button>
            ${this._fileMenuOpen?p`
              <div class="dropdown" role="menu">
                <div class="menu-label">File</div>
                <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._newDialogOpen=!0}}>
                  <span class="item-lead">${u("plus",15)}New Design…</span>
                </button>
                ${this._doc?p`
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame({width:420,height:640,label:"Blank Freeform",freeform:!0})}}>
                    <span class="item-lead">${u("frame",15)}Blank Freeform Panel</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame(_t[0])}}>
                    <span class="item-lead">${u("rect",15)}Phone 390 Frame</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._addFrame(_t[4])}}>
                    <span class="item-lead">${u("rect",15)}Desktop 1280 Frame</span>
                  </button>
                  <hr>
                  <div class="menu-label">Libraries</div>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._compModal={mode:"new",nodeId:"",name:"",tag:"",description:""}}}>
                    <span class="item-lead">${u("component",15)}New Lit Component…</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._blockModal={mode:"new",nodeId:"",name:"",group:"Layout",description:""}}}>
                    <span class="item-lead">${u("block",15)}New Shared Block…</span>
                  </button>
                  <hr>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._inspectorTab="collab",this._showRight=!0,this._mobilePane="inspector"}}>
                    <span class="item-lead">${u("check",15)}Run Design Audit</span>
                  </button>
                  <button type="button" role="menuitem" @click=${()=>{this._fileMenuOpen=!1,this._inspectorTab="code",this._showRight=!0,this._mobilePane="inspector"}}>
                    <span class="item-lead">${u("code",15)}Export Lit / HTML+CSS</span>
                  </button>
                  <hr>
                  <button type="button" role="menuitem" class="danger" @click=${()=>{this._fileMenuOpen=!1,this._deleteCurrentDoc()}}>
                    <span class="item-lead">${u("trash",15)}Delete Design</span>
                  </button>
                `:""}
              </div>
            `:""}
          </div>

          ${this._doc||e?p`
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showLeft}
              aria-label=${this._showLeft?"Hide layers sidebar":"Show layers sidebar"}
              title=${this._showLeft?"Hide layers sidebar":"Show layers sidebar"}
              @click=${()=>{this._showLeft=!this._showLeft}}
            >${u("panelLeft",16)}</button>
            <span class="nav-sep"></span>
            <div class="tool-strip" role="toolbar" aria-label="Drawing tools">
              ${Tt.map(a=>p`
                <button
                  type="button"
                  aria-pressed=${this._activeTool===a.id}
                  aria-label=${a.hint}
                  title=${a.hint}
                  @click=${()=>{this._activeTool=a.id}}
                >${u(a.iconName,16)}</button>
              `)}
            </div>
          `:""}
        </div>

        <div class="nav-center">
          <select class="doc-select" aria-label="Design document" .value=${this._doc?.id||""} @change=${a=>a.target.value&&this._openDoc(a.target.value)}>
            ${this._docs.length?"":p`<option value="">No designs yet</option>`}
            ${this._docs.map(a=>p`<option value=${a.id} ?selected=${this._doc?.id===a.id}>${a.name}</option>`)}
          </select>
          ${this._doc?p`
            <div class="seg" role="group" aria-label="Studio mode">
              <button type="button" aria-pressed=${this._mode==="design"&&!t&&!e} @click=${()=>{this._exitWorkbench(),this._mode="design",this._syncContext()}}>Design</button>
              <button type="button" aria-pressed=${this._mode==="prototype"&&!t&&!e} @click=${()=>{this._exitWorkbench(),this._mode="prototype",this._inspectorTab="prototype",this._syncContext()}}>Prototype</button>
            </div>
          `:""}
        </div>

        <div class="nav-right">
          ${this._doc||e?p`
            ${this._liveBadge?p`<span class="status-pill live" aria-live="polite">${this._liveBadge}</span>`:p`<span class="status-pill" aria-live="polite">${this._status}</span>`}
            <button type="button" class="icon-btn" aria-label="Undo" title="Undo (Ctrl+Z)" ?disabled=${!r} @click=${this._doUndo}>${u("undo",16)}</button>
            <button type="button" class="icon-btn" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" ?disabled=${!l} @click=${this._doRedo}>${u("redo",16)}</button>

            <div class="menu-anchor">
              <button type="button" aria-expanded=${this._zoomMenuOpen} aria-haspopup="menu" aria-label="Zoom options" @click=${()=>{this._zoomMenuOpen=!this._zoomMenuOpen,this._fileMenuOpen=!1}}>${Math.round(this._zoom*100)}%${u("chevronDown",14)}</button>
              ${this._zoomMenuOpen?p`
                <div class="dropdown right" role="menu">
                  <button type="button" role="menuitem" @click=${()=>{this._zoom=Math.min(2.5,+(this._zoom+.15).toFixed(2))}}>Zoom in <span>+</span></button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoom=Math.max(.25,+(this._zoom-.15).toFixed(2))}}>Zoom out <span>−</span></button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoomMenuOpen=!1,this._zoom=1,this._panX=28,this._panY=24}}>Zoom to 100%</button>
                  <button type="button" role="menuitem" @click=${()=>{this._zoomMenuOpen=!1,this._fitCanvas()}}>Fit to screen</button>
                </div>
              `:""}
            </div>

            <button
              type="button"
              class="icon-btn"
              aria-label="View and copy Lit, HTML, and CSS"
              title="View & copy Lit / HTML+CSS"
              aria-pressed=${this._inspectorTab==="code"}
              @click=${()=>{this._inspectorTab=this._inspectorTab==="code"?"design":"code",this._showRight=!0,this._mobilePane="inspector"}}
            >${u("code",16)}</button>
            <button
              type="button"
              class="icon-btn desktop-only"
              aria-pressed=${this._showRight}
              aria-label=${this._showRight?"Hide inspector sidebar":"Show inspector sidebar"}
              title=${this._showRight?"Hide inspector sidebar":"Show inspector sidebar"}
              @click=${()=>{this._showRight=!this._showRight}}
            >${u("panelRight",16)}</button>
            <button
              type="button"
              class="icon-btn"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              aria-pressed=${this._helpOpen}
              @click=${()=>{this._helpOpen=!0}}
            >${u("help",16)}</button>
            <button type="button" class="play-btn" @click=${()=>{this._previewOpen=!0,this._syncContext()}}>${u("play",15)}<span>Present</span></button>
          `:p`
            <button type="button" class="primary-btn" @click=${()=>{this._newDialogOpen=!0}}>${u("plus",15)}New Design</button>
          `}
        </div>
      </div>

      ${this._doc?p`
        <div class="mobile-switcher" role="tablist" aria-label="Studio workspace panes">
          <button type="button" role="tab" aria-selected=${this._mobilePane==="canvas"} @click=${()=>this._setMobilePane("canvas")}>${u("frame",15)}Canvas</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane==="layers"} @click=${()=>this._setMobilePane("layers")}>${u("layers",15)}Layers</button>
          <button type="button" role="tab" aria-selected=${this._mobilePane==="inspector"} @click=${()=>this._setMobilePane("inspector")}>${u("edit",15)}Inspector</button>
        </div>
      `:""}

      ${this._doc?p`
        <div
          class="workspace ${this._showLeft?"":"hide-left"} ${this._showRight?"":"hide-right"}"
          data-mobile-pane=${this._mobilePane}
          @open-blocks-tab=${()=>this._openSidebarTab("blocks")}
          @open-components-tab=${()=>this._openSidebarTab("components")}
          @select-page=${a=>{this._pageId=a.detail.pageId;let d=H(this._doc,this._pageId);this._selectedFrameId=d?.frames?.[0]?.id||"",this._selectedNodeId="",this._syncContext(),this.updateComplete.then(()=>requestAnimationFrame(()=>this._fitCanvas()))}}
          @canvas-drop=${a=>{let{dragNodeId:d,presetKey:c,componentId:_,blockId:v,targetFrameId:y,targetNodeId:f,position:m}=a.detail;if(!(this._editingComponentId||this._editingBlockId)){if(d)this._mutate(x=>{Ae(x,d,y,f,m)}),this._selectedFrameId=y,this._selectedNodeId=d,this._syncContext();else if(_){let x=B(this._doc,_);if(!x)return;let g=Pt(x);this._mutate(C=>{dt(C,g,y,f,m)}),this._selectedFrameId=y,this._selectedNodeId=g.id,this._syncContext()}else if(v){let x=j(this._blockLibrary,v);if(!x)return;let g=Zt(x);this._mutate(C=>{dt(C,g,y,f,m)}),this._selectedFrameId=y,this._selectedNodeId=g.id,this._syncContext()}else if(c){let x=Me(c);if(!x)return;let g={id:k("nd"),...x.make()};this._mutate(C=>{dt(C,g,y,f,m)}),this._selectedFrameId=y,this._selectedNodeId=g.id,this._syncContext()}}}}
          @open-new-component=${()=>{this._compModal={mode:"new",nodeId:"",name:"",tag:"",description:""}}}
          @open-make-component=${a=>{let c=S(this._doc,a.detail.nodeId)?.node?.name||"Custom Component";this._compModal={mode:"from-node",nodeId:a.detail.nodeId,name:c,tag:et(c),description:""}}}
          @edit-component=${a=>this._enterComponentWorkbench(a.detail.componentId)}
          @exit-workbench=${()=>this._exitWorkbench()}
          @open-new-block=${()=>{this._blockModal={mode:"new",nodeId:"",name:"",group:"Layout",description:""}}}
          @open-make-block=${a=>{let c=S(this._doc,a.detail.nodeId)?.node?.name||"Custom Block";this._blockModal={mode:"from-node",nodeId:a.detail.nodeId,name:c,group:"Custom",description:""}}}
          @edit-block=${a=>this._enterBlockWorkbench(a.detail.blockId)}
          @insert-block=${a=>{let d=j(this._blockLibrary,a.detail.blockId);if(!d)return;let c=Zt(d);this._mutate(_=>{let v=this._selectedFrameId||H(_,this._pageId)?.frames?.[0]?.id;dt(_,c,v,this._selectedNodeId,"after")}),this._selectedNodeId=c.id,this._mobilePane="canvas",this._syncContext()}}
          @delete-block=${a=>{let d=j(this._blockLibrary,a.detail.blockId);d&&this._requestConfirm({title:"Delete shared block?",message:`This removes "${d.name}" from the shared workspace block library. Existing screen copies remain intact.`,confirmLabel:"Delete block",onConfirm:()=>{this._editingBlockId===d.id&&this._exitWorkbench(),this._mutateBlocks(c=>{c.blocks=(c.blocks||[]).filter(_=>_.id!==d.id)})}})}}
          @patch-block=${a=>this._mutateBlocks(d=>{let c=j(d,a.detail.blockId);c&&(a.detail.patch.name!==void 0&&(c.name=a.detail.patch.name),a.detail.patch.group!==void 0&&(c.group=a.detail.patch.group),a.detail.patch.description!==void 0&&(c.description=a.detail.patch.description))})}
          @sync-component=${a=>{let d=0;this._mutate(c=>{d=Ne(c,a.detail.componentId)}),this._notify(`Synced component design to ${d} screen instance${d===1?"":"s"}`)}}
          @insert-component=${a=>{let d=B(this._doc,a.detail.componentId);if(!d)return;let c=Pt(d);this._mutate(_=>{let v=this._selectedFrameId||H(_,this._pageId)?.frames?.[0]?.id;dt(_,c,v,this._selectedNodeId,"after")}),this._selectedNodeId=c.id,this._mobilePane="canvas",this._syncContext()}}
          @delete-component=${a=>{let d=B(this._doc,a.detail.componentId);d&&this._requestConfirm({title:"Delete Lit component?",message:`This removes project component "${d.name}" (<${d.tag}>) from this design.`,confirmLabel:"Delete component",onConfirm:()=>{this._editingComponentId===d.id&&this._exitWorkbench(),this._mutate(c=>{c.components=(c.components||[]).filter(_=>_.id!==d.id)})}})}}
          @patch-component=${a=>this._mutate(d=>{let c=B(d,a.detail.componentId);c&&(a.detail.patch.name!==void 0&&(c.name=a.detail.patch.name),a.detail.patch.tag!==void 0&&(c.tag=et(a.detail.patch.tag)),a.detail.patch.description!==void 0&&(c.description=a.detail.patch.description))})}
          @patch-component-prop=${a=>this._mutate(d=>{let c=B(d,a.detail.componentId);c&&(c.props={...c.props||{}},a.detail.value===null?delete c.props[a.detail.prop]:c.props[a.detail.prop]=a.detail.value)})}
          @wrap-node=${a=>{if(this._editingComponentId)return;let d="";this._mutate(c=>{d=De(c,a.detail.nodeId,a.detail.kind)||""}),d&&(this._selectedNodeId=d,this._syncContext())}}
          @add-page=${this._addPage}
          @add-frame=${a=>this._addFrame(a.detail)}
          @select-frame=${a=>{this._selectedFrameId=a.detail.frameId,this._selectedNodeId="",this._syncContext()}}
          @select-node=${a=>{this._selectedFrameId=a.detail.frameId,this._selectedNodeId=a.detail.nodeId,this._syncContext()}}
          @insert-preset=${a=>this._insertPreset(a.detail.preset)}
          @move-frame=${a=>this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&(c.x=a.detail.x,c.y=a.detail.y)})}
          @resize-frame=${a=>{if(this._editingComponentId||this._editingBlockId){this._compWidth=a.detail.width;return}this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&(c.width=a.detail.width,c.height=a.detail.height)})}}
          @set-frame-theme=${a=>{if(this._editingComponentId||this._editingBlockId){this._compTheme=a.detail.theme;return}this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&(c.theme=a.detail.theme)})}}
          @patch-frame=${a=>this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&Object.assign(c,a.detail.patch)})}
          @patch-frame-style=${a=>this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&(c.style={...c.style||{}},a.detail.value?c.style[a.detail.prop]=a.detail.value:delete c.style[a.detail.prop])})}
          @duplicate-frame=${a=>{let d=k("fr");this._mutate(c=>{let _=I(c,a.detail.frameId);if(!_)return;let v=structuredClone(_.frame);v.id=d,v.name=`${_.frame.name} copy`,v.x=(_.frame.x||0)+(_.frame.width||390)+48,v.children=(v.children||[]).map(tt),_.page.frames.push(v)}),this._selectedFrameId=d,this._selectedNodeId=""}}
          @delete-frame=${a=>this._deleteFrame(a.detail.frameId)}
          @patch-node=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{Object.assign(d.node,a.detail.patch)})}
          @update-node-text=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{d.node.text=a.detail.text})}
          @patch-node-style=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{d.node.style={...d.node.style||{}},a.detail.value?d.node.style[a.detail.prop]=a.detail.value:delete d.node.style[a.detail.prop]})}
          @batch-node-style=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{d.node.style={...d.node.style||{}};for(let[c,_]of Object.entries(a.detail.styles||{}))_?d.node.style[c]=_:delete d.node.style[c]})}
          @patch-node-attr=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{d.node.attrs={...d.node.attrs||{}},a.detail.value===null?delete d.node.attrs[a.detail.attr]:d.node.attrs[a.detail.attr]=a.detail.value})}
          @reorder-node=${a=>this._mutateActiveNode(a.detail.nodeId,d=>{if(!d.list)return;let c=d.index+a.detail.delta;if(c<0||c>=d.list.length)return;let[_]=d.list.splice(d.index,1);d.list.splice(c,0,_)})}
          @duplicate-node=${a=>{let d="";this._mutateActiveNode(a.detail.nodeId,c=>{if(!c.list)return;let _=tt(c.node);_.name=`${c.node.name} copy`,d=_.id,c.list.splice(c.index+1,0,_)}),d&&(this._selectedNodeId=d)}}
          @delete-node=${a=>this._deleteNode(a.detail.nodeId)}
          @set-interaction=${a=>this._mutate(d=>{let c=S(d,a.detail.nodeId)?.node;c&&(c.interaction=a.detail.interaction)})}
          @viewport-change=${a=>{this._zoom=a.detail.zoom,this._panX=a.detail.panX,this._panY=a.detail.panY}}
          @inspector-tab=${a=>{this._inspectorTab=a.detail.tab,this._showRight=!0}}
          @open-preview=${()=>{this._previewOpen=!0,this._syncContext()}}
          @set-tool=${a=>{this._activeTool=a.detail.tool}}
          @draw-frame=${a=>{if(this._editingComponentId)return;let{x:d,y:c,width:_,height:v}=a.detail;this._addFrame({x:d,y:c,width:_,height:v,label:`Panel ${_}\xD7${v}`,freeform:!0}),this._activeTool="select"}}
          @draw-node=${a=>{let{tool:d,frameId:c,rect:_}=a.detail,v="",y=c||this._selectedFrameId;if(this._editingBlockId){let f=Et(d,_,!1);f&&this._mutateBlocks(m=>{let x=j(m,this._editingBlockId);x?.template&&(x.template.children=[...x.template.children||[],f],v=f.id)}),this._activeTool="select",v&&(this._selectedNodeId=v);return}this._mutate(f=>{if(this._editingComponentId){let C=B(f,this._editingComponentId);if(!C?.template)return;let N=Et(d,_,!1);if(!N)return;C.template.children=[...C.template.children||[],N],v=N.id;return}let m=H(f,this._pageId);if(!m)return;let x=y?I(f,y)?.frame:null;x||(m.frames.length?x=m.frames[0]:(x={id:k("fr"),name:"Blank Panel \xB7 Light",x:40,y:40,width:420,height:640,theme:"light",background:"var(--ui-surface-ground)",style:{display:"block",position:"relative"},children:[]},m.frames.push(x)),y=x.id);let g=Et(d,_,X(x));g&&(x.children=[...x.children||[],g],v=g.id)}),this._activeTool="select",v&&(this._selectedFrameId=y,this._selectedNodeId=v,this._syncContext(),d==="text"&&this.updateComplete.then(()=>{this.renderRoot.querySelector("studio-canvas")?.focusTextNode?.(v)}))}}
          @toggle-frame-layout=${a=>this._mutate(d=>{let c=I(d,a.detail.frameId)?.frame;c&&(c.style=a.detail.freeform?{display:"block",position:"relative"}:{display:"flex","flex-direction":"column",gap:"var(--ui-space-4)",padding:"var(--ui-space-4)"})})}
          @drop-pin=${a=>{this._activeTool="select",this._pendingPin=a.detail,this._pendingPinBody="",this._pendingPinChannel=this.channels?.[0]?.id||0}}
          @select-pin=${a=>{this._selectedPinId=a.detail.pinId,this._inspectorTab="collab",this._showRight=!0,this._mobilePane="inspector"}}
          @submit-comment=${a=>this._postComment({body:a.detail.body,channelId:a.detail.channelId})}
          @reply-comment=${async a=>{try{let{document:d}=await A.replyComment(this._doc.id,a.detail.commentId,a.detail.body);this._doc=d}catch(d){this._notify(d.message,!0)}}}
          @resolve-comment=${async a=>{try{let{document:d}=await A.resolveComment(this._doc.id,a.detail.commentId,a.detail.resolved);this._doc=d}catch(d){this._notify(d.message,!0)}}}
          @focus-target=${a=>{let d=a.detail.targetId,c=S(this._doc,d);if(c){this._pageId=c.page.id,this._selectedFrameId=c.frame.id,this._selectedNodeId=c.node.id,this._inspectorTab="design",this._mobilePane="canvas";return}let _=I(this._doc,d);_&&(this._pageId=_.page.id,this._selectedFrameId=_.frame.id,this._selectedNodeId="",this._inspectorTab="design",this._mobilePane="canvas")}}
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
            .mentionHint=${h}
            .activeTab=${this._inspectorTab}
          ></studio-inspector>
        </div>
      `:p`
        <div class="empty-state">
          <div class="empty-card">
            <h2>${b} Design Studio</h2>
            <p>Sketch responsive screens, wire interactive prototypes, export Lit 3 components or HTML/CSS, and collaborate live with agents over <code>factory design-mcp</code>.</p>
            <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
              <button type="button" class="primary-btn" @click=${()=>this._createDoc(`${b} Starter`,!0)}>Create Starter Flow</button>
              <button type="button" class="secondary-btn" @click=${()=>{this._newDialogOpen=!0}}>New Blank Design…</button>
            </div>
          </div>
        </div>
      `}

      ${this._undoBanner?p`
        <div class="undo-banner" role="status" aria-live="polite">
          <span>${this._undoBanner.message}</span>
          <button type="button" class="undo-action" @click=${this._doUndo}>${u("undo",14)}Undo</button>
          <button type="button" class="undo-dismiss" aria-label="Dismiss" @click=${this._dismissUndoBanner}>${u("close",14)}</button>
        </div>
      `:""}

      ${this._previewOpen&&this._doc?p`
        <studio-preview
          .doc=${this._doc}
          .startFrameId=${this._selectedFrameId}
          @close-preview=${()=>{this._previewOpen=!1,this._syncContext()}}
        ></studio-preview>
      `:""}

      ${this._helpOpen?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._helpOpen=!1)}}>
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
            <h3 id="shortcuts-title">${u("help",18)}Keyboard Shortcuts</h3>
            <div class="shortcut-list">
              ${Tt.map(a=>p`
                <div class="shortcut-row">
                  <span>${a.label} tool</span>
                  <kbd class="shortcut-key">${a.key}</kbd>
                </div>
              `)}
              <div class="shortcut-row"><span>Undo</span><kbd class="shortcut-key">Ctrl / ⌘ + Z</kbd></div>
              <div class="shortcut-row"><span>Redo</span><kbd class="shortcut-key">Ctrl / ⌘ + Shift + Z</kbd></div>
              <div class="shortcut-row"><span>Delete selected</span><kbd class="shortcut-key">Delete / Backspace</kbd></div>
              <div class="shortcut-row"><span>Edit text inline</span><kbd class="shortcut-key">Double-click</kbd></div>
              <div class="shortcut-row"><span>Bypass snap grid</span><kbd class="shortcut-key">Alt + Drag</kbd></div>
              <div class="shortcut-row"><span>Return to Select / close dialog</span><kbd class="shortcut-key">Esc</kbd></div>
              <div class="shortcut-row"><span>Toggle this guide</span><kbd class="shortcut-key">?</kbd></div>
            </div>
            <div class="modal-foot">
              <button type="button" class="primary-btn" @click=${()=>{this._helpOpen=!1}}>Done</button>
            </div>
          </div>
        </div>
      `:""}

      ${this._confirmModal?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._confirmModal=null)}}>
          <div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title">${u("trash",18)}${this._confirmModal.title}</h3>
            <p>${this._confirmModal.message}</p>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>{this._confirmModal=null}}>Cancel</button>
              <button type="button" class="danger-btn" @click=${()=>{let a=this._confirmModal?.onConfirm;this._confirmModal=null,a?.()}}>${this._confirmModal.confirmLabel}</button>
            </div>
          </div>
        </div>
      `:""}

      ${this._newDialogOpen?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._newDialogOpen=!1)}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="new-doc-title" @submit=${a=>{a.preventDefault(),this._createDoc(this._newDocName,this._newDocStarter)}}>
            <h3 id="new-doc-title">${u("plus",18)}New Lit Design Document</h3>
            <input type="text" required placeholder="e.g. Onboarding Flow" .value=${this._newDocName} @input=${a=>{this._newDocName=a.target.value}}>
            <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem;">
              <input type="checkbox" .checked=${this._newDocStarter} @change=${a=>{this._newDocStarter=a.target.checked}}>
              Include 2-frame prototype starter flow
            </label>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>{this._newDialogOpen=!1}}>Cancel</button>
              <button type="submit" class="primary-btn">Create</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._pendingPin?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._pendingPin=null)}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pin-title" @submit=${a=>{a.preventDefault();let d=this._pendingPin,c=this._pendingPinBody.trim(),_=this._pendingPinChannel;this._pendingPin=null,this._postComment({frameId:d.frameId,nodeId:d.nodeId,x:d.x,y:d.y,body:c,channelId:_})}}>
            <h3 id="pin-title">${u("pin",18)}Add Canvas Pin</h3>
            <textarea rows="3" required placeholder="${h} adjust spacing on this hero card…" .value=${this._pendingPinBody} @input=${a=>{this._pendingPinBody=a.target.value}}></textarea>
            <select aria-label="Also post to channel" .value=${String(this._pendingPinChannel)} @change=${a=>{this._pendingPinChannel=Number(a.target.value)}}>
              <option value="0">Save pin only</option>
              ${(this.channels||[]).map(a=>p`<option value=${a.id}>Also post to #${a.name}</option>`)}
            </select>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>{this._pendingPin=null}}>Cancel</button>
              <button type="submit" class="primary-btn">Post Pin</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._compModal?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._compModal=null)}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="comp-title" @submit=${a=>{a.preventDefault(),this._submitCompModal()}}>
            <h3 id="comp-title">${u("component",18)}${this._compModal.mode==="from-node"?"Create Lit Component from Selection":"New Project Lit Component"}</h3>
            <input type="text" required placeholder="Component name (e.g. Status Summary Card)" .value=${this._compModal.name} @input=${a=>{let d=a.target.value;this._compModal={...this._compModal,name:d,tag:et(d)}}}>
            <input type="text" required placeholder="Custom tag (e.g. ui-status-summary-card)" .value=${this._compModal.tag} @input=${a=>{this._compModal={...this._compModal,tag:a.target.value}}}>
            <input type="text" placeholder="Short description (optional)" .value=${this._compModal.description} @input=${a=>{this._compModal={...this._compModal,description:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>{this._compModal=null}}>Cancel</button>
              <button type="submit" class="primary-btn">${this._compModal.mode==="from-node"?"Create Component":"Create & Design"}</button>
            </div>
          </form>
        </div>
      `:""}

      ${this._blockModal?p`
        <div class="modal-backdrop" @click=${a=>{a.target===a.currentTarget&&(this._blockModal=null)}}>
          <form class="modal-card" role="dialog" aria-modal="true" aria-labelledby="block-title" @submit=${a=>{a.preventDefault(),this._submitBlockModal()}}>
            <h3 id="block-title">${u("block",18)}${this._blockModal.mode==="from-node"?"Save Selection as Shared Block":"New Shared Workspace Block"}</h3>
            <input type="text" required placeholder="Block name (e.g. Alert Banner)" .value=${this._blockModal.name} @input=${a=>{this._blockModal={...this._blockModal,name:a.target.value}}}>
            <input type="text" required placeholder="Category (Layout, Content, Controls, Custom…)" .value=${this._blockModal.group} @input=${a=>{this._blockModal={...this._blockModal,group:a.target.value}}}>
            <input type="text" placeholder="Short description (optional)" .value=${this._blockModal.description} @input=${a=>{this._blockModal={...this._blockModal,description:a.target.value}}}>
            <div class="modal-foot">
              <button type="button" class="secondary-btn" @click=${()=>{this._blockModal=null}}>Cancel</button>
              <button type="submit" class="primary-btn">${this._blockModal.mode==="from-node"?"Save Block":"Create & Edit"}</button>
            </div>
          </form>
        </div>
      `:""}
    `}};customElements.define("factory-design-studio",oe);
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
