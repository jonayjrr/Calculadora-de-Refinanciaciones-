// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: sf:wand.and.stars;
// Calculadora de Refinanciaciones · Versión 9.3 (base funcional LAB213; nueva nomenclatura 2.213)
// Controlador ligero: la interfaz y el motor PDF viven en archivos auxiliares locales.
const PROJECT_VERSION = "9.3";

function cleanErrorText(e) {
  return String(e == null ? "" : e).replace(/[.]+\s*$/, "");
}

// 5.44: la recuperación de emergencia debe persistir en almacenamiento LOCAL
// de Scriptable y no depende de la disponibilidad de iCloud Drive.
// F04: verify the staged bytes and retain a verified previous copy before replacing.
function verifiedRead(fm,path,validate){var raw=fm.readString(path);validate(JSON.parse(raw));return raw}
function preserveUnreadableLocal(fm,p){var q=p+'.invalid-'+Date.now(),i=0;while(fm.fileExists(q))q=p+'.invalid-'+Date.now()+'-'+(++i);fm.move(p,q);if(!fm.fileExists(q))throw Error('No se pudo preservar el archivo ilegible');return q}
function verifiedWrite(fm,path,raw,validate,localRedundancy){
 var tmp=path+'.tmp',bak=path+'.bak';validate(JSON.parse(raw));
 function put(p,v){fm.writeString(p,v);if(verifiedRead(fm,p,validate)!==v)throw Error('No se pudo verificar el guardado')}
 function existing(p){if(!fm.fileExists(p))return null;try{return verifiedRead(fm,p,validate)}catch(e){if(!localRedundancy)throw e;preserveUnreadableLocal(fm,p);return null}}
 put(tmp,raw);
 var prior=null,mainValid=false;
 if(localRedundancy){prior=existing(path);mainValid=prior!==null;if(!mainValid)prior=existing(bak)}
 else if(fm.fileExists(path)){try{prior=verifiedRead(fm,path,validate);mainValid=true}catch(e){if(fm.fileExists(bak))prior=verifiedRead(fm,bak,validate);else throw e}}else if(fm.fileExists(bak))prior=verifiedRead(fm,bak,validate);
 if(mainValid){var same=false;try{same=fm.fileExists(bak)&&verifiedRead(fm,bak,validate)===prior}catch(_){}if(!same)put(bak,prior)}
 try{put(path,raw)}catch(e){if(prior!==null){try{put(path,prior)}catch(_){}}throw e}
 if(localRedundancy){try{put(bak,raw)}catch(e){if(prior!==null)try{put(bak,prior)}catch(_){};recordCloseRecoveryError('backup-write',e)}}
 try{fm.remove(tmp)}catch(_){}
}
// 8.74 RHI.ID.KO.03: reproducir la identidad efectiva de rxStore sin mutar filas.
function rhiRXIdentities(rows,seq,used,path){
 rows.forEach(function(row,i){
  var raw=String(row.id==null?'':row.id).trim(),m=/^R(?:X)?(\d+)$/.exec(raw),id;
  if(m){id='R'+Number(m[1]);seq=Math.max(seq,Number(m[1]))}else id='R'+(++seq);
  if(used.has(id))throw Error('Identidad RX duplicada: '+path+'['+i+']');
  used.add(id);
 });
 return seq;
}
function rhiGXUndoFields(){return {g_type:'type',g_valuation:'valuation',g_condition:'condition',g_occupancy:'occupancy',g_rank:'rank',g_charge_mode:'chargeMode'}}
function rhiGXUndoCurrent(row,k){var field=rhiGXUndoFields()[k],v=row&&row[field];return k==='g_charge_mode'&&(v===undefined||v===null||v==='')?'legacy':v}
function rhiGXUndoProof(gd,row,catalog){var p=gd&&gd.historicalUndo,plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),keys=rhiGXUndoFields();
 if(!plain(p)||!row||gd.reuse||!gd.id||p.version!==1||p.id!==gd.id||typeof p.uid!=='string'||!p.uid||p.uid!==row.uid||!plain(p.fields)||Object.keys(p).some(k=>!['version','id','uid','fields'].includes(k)))return false;
 var entries=Object.entries(p.fields);if(!entries.length||entries.length>Object.keys(keys).length||!plain(gd.draft)||!plain(gd.draft.fields))return false;
 return entries.every(([k,e])=>has(keys,k)&&Array.isArray(catalog[k])&&plain(e)&&Object.keys(e).length===2&&has(e,'before')&&has(e,'after')&&typeof e.before==='string'&&e.before!==''&&!catalog[k].includes(e.before)&&typeof e.after==='string'&&catalog[k].includes(e.after)&&rhiGXUndoCurrent(row,k)===e.after&&has(gd.draft.fields,k)&&gd.draft.fields[k]===e.before);
}
// 9.3 N20/N21: schema identical in native launcher and WebView. Optional for historical files.
function n20Types(){return ['Llamada','Correo','Solicitar documentación','Enviar planteamiento','Otra']}
function n20CivilValid(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;var p=v.split('-').map(Number),y=p[0],m=p[1],d=p[2];if(y<1||m<1||m>12||d<1)return false;var days=[31,y%4===0&&(y%100!==0||y%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];return d<=days[m-1]}
function n20DecimalValid(v){return typeof v==='string'&&/^-?(?:0|[1-9]\d{0,12})(?:\.\d{0,12})?$/.test(v)&&v.length<=27&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=9999999999999}
function n20ValidateComplements(c){
 var object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),keys=(x,k)=>object(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.prototype.hasOwnProperty.call(x,a)),id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{8,100}$/.test(x),stamp=x=>Number.isSafeInteger(x)&&x>=0&&Number.isFinite(new Date(x).getTime()),txt=(x,n)=>typeof x==='string'&&x.length<=n,op=x=>['+','−','×','÷'].includes(x),time=x=>typeof x==='string'&&(x===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(x)),type=x=>n20Types().includes(x),dec=n20DecimalValid;
 function bad(p){throw Error('Estructura de complementos no válida: '+p)}
 if(!keys(c,['version','expedientId','calculator','calendar'])||c.version!==1||!id(c.expedientId))bad('expediente');
 var a=c.calculator;
 if(!keys(a,['entry','left','op','phase','operandLabel','error','history'])||!dec(a.entry)||!(a.left===null||dec(a.left))||!(a.op===null||op(a.op))||(a.op===null)!==(a.left===null)||!['typing','waiting','result','error'].includes(a.phase)||!txt(a.operandLabel,40)||!['','No se puede dividir entre cero','Resultado fuera de precisión'].includes(a.error)||!Array.isArray(a.history))bad('calculadora');
 if(a.phase==='waiting'&&a.op===null||a.phase==='result'&&a.op!==null||a.phase==='error'&&!a.error||a.phase!=='error'&&a.error!=='')bad('operación pendiente');
 if(a.operandLabel&&(!a.op||a.phase!=='typing'&&a.phase!=='error'))bad('porcentaje pendiente');
 a.history.forEach((v,i)=>{if(!keys(v,['expression','result','at'])||!txt(v.expression,120)||!v.expression||!dec(v.result)||!stamp(v.at))bad('historial['+i+']')});
 var b=c.calendar;if(!keys(b,['items','draft'])||!Array.isArray(b.items))bad('calendario');
 var seen=new Set();b.items.forEach((v,i)=>{if(!keys(v,['id','date','time','type','note','done','createdAt','updatedAt','completedAt'])||!id(v.id)||seen.has(v.id)||!n20CivilValid(v.date)||!time(v.time)||!type(v.type)||!txt(v.note,500)||typeof v.done!=='boolean'||!stamp(v.createdAt)||!stamp(v.updatedAt)||!(v.completedAt===null||stamp(v.completedAt))||v.done!==(v.completedAt!==null))bad('gestión['+i+']');seen.add(v.id)});
 var d=b.draft;if(d!==null&&(!keys(d,['editId','date','time','type','note'])||!(d.editId===null||id(d.editId)&&seen.has(d.editId))||!n20CivilValid(d.date)||!time(d.time)||!(d.type===''||type(d.type))||!txt(d.note,500)))bad('borrador de gestión')
 return true
}

function rhiValidateDraft(v){
 function obj(x){return x!==null&&typeof x==='object'&&!Array.isArray(x)}
 function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
 function fail(path){throw Error('Estructura de expediente no válida: '+path)}
 function record(o,k,path){if(own(o,k)&&!obj(o[k]))fail(path);return own(o,k)?o[k]:{}}
 function list(o,k,path,rows){if(!own(o,k))return [];var a=o[k];if(!Array.isArray(a)||rows&&a.some(x=>!obj(x)))fail(path);return a}
 if(!obj(v)||v.format!=='SimuladorRefinanciacionMULTI'||!obj(v.state)||Number(v.state.schemaVersion||1)!==1)throw Error('Expediente no válido o versión no compatible');
 var s=v.state;
 if(Object.prototype.hasOwnProperty.call(s,'complements'))n20ValidateComplements(s.complements);
 // 8.80 RHI.FECHA.MOT.KO.01: preservar fechas y motivos sin coerciones ni descartes.
 function effectInt(x){return (typeof x==='number'&&Number.isSafeInteger(x))||(typeof x==='string'&&/^\d+$/.test(x.trim())&&Number.isSafeInteger(Number(x)))}
 function validEffect(y,m,d){return y>=1900&&y<=2200&&m>=1&&m<=12&&d>=1&&d<=new Date(Date.UTC(y,m,0)).getUTCDate()}
 if(own(s,'schemaVersion')&&(!effectInt(s.schemaVersion)||Number(s.schemaVersion)!==1))fail('schemaVersion');
 if(own(s,'calendarVersion')&&(!effectInt(s.calendarVersion)||![0,1,2].includes(Number(s.calendarVersion))))fail('calendarVersion');
 var calendar=Number(s.calendarVersion||0);
 if(own(s,'effect')){var ef=s.effect;
  if(!obj(ef)||!['y','m','d'].every(k=>own(ef,k)&&effectInt(ef[k]))||!validEffect(Number(ef.y),Number(ef.m),Number(ef.d)))fail('effect');
 }else if(calendar>=2)fail('effect (fecha ausente)');
 // El calendario antiguo conserva su migración por fecha de guardado, si existe.
 if(calendar<2&&own(v,'savedAt')&&v.savedAt!=null&&v.savedAt!==''){
  if(!effectInt(v.savedAt))fail('savedAt');
  if(Number(v.savedAt)!==0){var dt=new Date(Number(v.savedAt));if(!validEffect(dt.getFullYear(),dt.getMonth()+1,dt.getDate()))fail('savedAt')}
 }

 // 8.81 RHI.TRAZA.KO.01: metadatos de trazabilidad sin coerciones.
 function traceStamp(x){return effectInt(x)&&Number(x)>=0&&Number.isFinite(new Date(Number(x)).getTime())}
 if(own(v,'savedAt')&&v.savedAt!=null&&v.savedAt!==''&&!traceStamp(v.savedAt))fail('savedAt');
 var trace=record(s,'primarySimulation','primarySimulation').trace;
 if(trace!=null){
  if(!obj(trace))fail('primarySimulation.trace');
  ['simulationId','signature','filename'].forEach(function(k){if(own(trace,k)&&trace[k]!=null&&typeof trace[k]!=='string')fail('primarySimulation.trace.'+k)});
  ['generatedMs','validUntilMs'].forEach(function(k){if(own(trace,k)&&trace[k]!=null&&trace[k]!==''&&!traceStamp(trace[k]))fail('primarySimulation.trace.'+k)});
  var tg=Number(trace.generatedMs||0),tv=Number(trace.validUntilMs||0);
  // Sin sellos: regeneración legítima. Un sello aislado mezclaría fechas antiguas y nuevas.
  if((tg>0)!==(tv>0)||tg>0&&tv<tg)fail('primarySimulation.trace (fechas incoherentes)');
 }

 record(s,'primarySimulation','primarySimulation');record(s,'primaryCurrent','primaryCurrent');
 // 8.72 RHI.ID: comprobar las identidades efectivas antes de restaurar, sin renumerar.
 var ids=new Set(['S1','V1']);
 function identities(rows,prefix,path){
  var seq=1,indices=new Set([1]);
  rows.forEach(function(row,i){
   var generated=++seq,id=String(row.id||prefix+generated),idx=Number(row.index)||generated;
   if(prefix==='S'&&/^R\d+$/.test(id))id='S'+id.slice(1);
   // 8.73: concordancia de las dos identidades explícitas; preservar omisiones históricas.
   if(row.id&&Number(row.index)&&id!==prefix+idx)throw Error('Identidad de operación discordante: '+path+'['+i+']');
   if(ids.has(id)||indices.has(idx))throw Error('Identidad de operación duplicada: '+path+'['+i+']');
   ids.add(id);indices.add(idx);seq=Math.max(seq,idx);
  });
 }
 identities(list(s,'simExtras','simExtras',true),'S','simExtras');
 identities(list(s,'currentExtras','currentExtras',true),'V','currentExtras');
 record(s,'links','links');list(s,'retainedV','retainedV',false);record(s,'titularFunds','titularFunds');
 // 8.78 RHI.GX.TIPO.KO.01: comprobar tipos antes de normalizar garantías.
 var gxAddressKeys=['cadastral','street_type','street_name','street_number','floor','door','address_extra','address','legacyAddress','postal_code','locality_name','municipality_name','province_name'];
 function gxPendingTypes(p,path){
  if(p==null)return;
  // raw y los elementos de additional preservan referencias históricas incluso incorrectas.
  if(!obj(p)||!own(p,'raw')||typeof p.invalid!=='boolean')fail(path);
  if(own(p,'additional')&&!Array.isArray(p.additional))fail(path+'.additional');
  if(own(p,'unavailable')&&(!Array.isArray(p.unavailable)||p.unavailable.some(x=>typeof x!=='string')))fail(path+'.unavailable');
 }
 function gxRecordTypes(row,path){
  gxAddressKeys.forEach(function(k){if(own(row,k)&&row[k]!=null&&typeof row[k]!=='string')fail(path+'.'+k)});
  ['addressStructured','chargeReview'].forEach(function(k){if(own(row,k)&&row[k]!=null&&typeof row[k]!=='boolean')fail(path+'.'+k)});
  gxPendingTypes(row.afLinksPending,path+'.afLinksPending');
 }
 // 8.79 RHI.SVT.TIPO.KO.01: impedir coerciones de estructuras al restaurar campos S/V/T.
 function svtTypes(row,path,text,numeric){
  text.forEach(function(k){if(own(row,k)&&row[k]!=null&&typeof row[k]!=='string')fail(path+'.'+k)});
  numeric.forEach(function(k){if(own(row,k)&&row[k]!=null&&typeof row[k]!=='string'&&!(typeof row[k]==='number'&&Number.isFinite(row[k])))fail(path+'.'+k)});
 }
 function svtS(row,path){svtTypes(row,path,['type','mode','maturity'],['years','months'])}
 function svtV(row,path){svtTypes(row,path,['dateMode','termEntryMode','formalizationDateDraft','start','end'],['quota'])}
 function svtT(row,path){svtTypes(row,path,['relation','initials','maritalStatus','sex','birthDate','birth','workerType','company','employmentMode','activityMode','clientSinceMode','employmentDate','activityDate','clientSinceDate','clientSince','otherIncomeType','housingType','triad','radar'],['cno','cnae','employmentYears','employmentMonths','activityYears','activityMonths','clientSinceYears','clientSinceMonths','legacyCirbe','cirbe'])}
 svtS(s.primarySimulation||{},'primarySimulation');svtV(s.primaryCurrent||{},'primaryCurrent');
 (s.simExtras||[]).forEach(function(row,i){svtS(row,'simExtras['+i+']')});
 (s.currentExtras||[]).forEach(function(row,i){svtV(row,'currentExtras['+i+']')});
 // Capital, ingresos, domiciliación y vínculos pendientes conservan sus protecciones existentes.
 var g=record(s,'guarantees','guarantees');record(g,'vTypes','guarantees.vTypes');var gxIds=new Set();list(g,'records','guarantees.records',true).forEach(function(row,i){
  gxRecordTypes(row,'guarantees.records['+i+']');
  if(typeof row.uid==='string'&&row.uid){if(gxIds.has(row.uid))throw Error('Identidad de garantía duplicada: guarantees.records['+i+']');gxIds.add(row.uid)}
 });
 var e=record(s,'effort','effort');list(e,'rx','effort.rx',true);list(e,'vLinks','effort.vLinks',false);
 // 8.73: identidad efectiva T según restoreEffortState/effortNewHolderPanel.
 var tIndices=new Set([1]),rxIds=new Set(),rxByHolder=new Map(),rxSeq=0;
 var holders=list(e,'holders','effort.holders',true);
 if(!holders.length)svtT(e,'effort');
 holders.forEach(function(h,i){svtT(h,'effort.holders['+i+']')});
 holders.forEach(function(h,i){
  var requested=Number(h.index),idx=1;
  if(i){idx=requested||2;if(!requested){while(tIndices.has(idx))idx++}
   if(idx<2||tIndices.has(idx))throw Error('Identidad de titular duplicada o discordante: effort.holders['+i+']');
  }else if(requested&&requested!==1)throw Error('Identidad de titular principal discordante');
  if(h.id&&String(h.id)!=='T'+idx)throw Error('Identidad de titular discordante: effort.holders['+i+']');
  tIndices.add(idx);
  var path='effort.holders['+i+'].rx',rows=list(h,'rx',path,true),local=new Set();
  rxSeq=rhiRXIdentities(rows,rxSeq,local,path);
  local.forEach(function(id){if(rxIds.has(id))throw Error('Identidad RX duplicada: '+path);rxIds.add(id)});
  rxByHolder.set('T'+idx,local);
  list(h,'vLinks','effort.holders['+i+'].vLinks',false)
 });
 if(!holders.length){rxSeq=rhiRXIdentities(list(e,'rx','effort.rx',true),rxSeq,rxIds,'effort.rx');rxByHolder.set('T1',new Set(rxIds))}
 // 8.77 RHI.RX.TIPO.KO.01: preservar tipos de campos RX textuales antes de normalizar.
 function rxTextTypes(row,path){
  ['linkedHolders','gx','role','security','riskKind','period','gxMode','gxAlloc'].forEach(function(k){
   if(own(row,k)&&row[k]!=null&&typeof row[k]!=='string')fail(path+'.'+k);
  });
 }
 function rxTextRows(rows,path){rows.forEach(function(row,i){rxTextTypes(row,path+'['+i+']')})}
 // El espejo effort.rx no es fuente cuando existen titulares.
 if(!holders.length)rxTextRows(e.rx||[],'effort.rx');
 holders.forEach(function(h,i){rxTextRows(h.rx||[],'effort.holders['+i+'].rx')});
 // 8.75 RHI.VINC.KO.01: comprobar referencias antes de restaurar, sin mutar el archivo.
 var vRows=new Map([['V1',s.primaryCurrent||{}]]),vSeq=1;
 (s.currentExtras||[]).forEach(function(row){var generated=++vSeq;vRows.set(String(row.id||'V'+generated),row);vSeq=Math.max(vSeq,Number(row.index)||generated)});
 var sTargets=new Set(['S1']),sSeq=1;
 (s.simExtras||[]).forEach(function(row){var generated=++sSeq,id=String(row.id||'S'+generated);if(/^R\d+$/.test(id))id='S'+id.slice(1);sTargets.add(id);sSeq=Math.max(sSeq,Number(row.index)||generated)});
 var links=s.links||{},retained=s.retainedV||[];
 function vReference(id,path){if(typeof id!=='string'||!/^V\d+$/.test(id)||!vRows.has(id))throw Error('Vinculación V no válida: '+path)}
 Object.keys(links).forEach(function(id){vReference(id,'links.'+id)});
 Object.keys(g.vTypes||{}).forEach(function(id){vReference(id,'guarantees.vTypes.'+id);var value=g.vTypes[id];if(value!=null&&typeof value!=='string')fail('guarantees.vTypes.'+id)});
 retained.forEach(function(id,i){
  vReference(id,'retainedV['+i+']');
  var row=vRows.get(id),hasMap=own(links,id),hasRow=own(row,'link');
  function normal(x){return typeof x==='string'?(/^R\d+$/.test(x)?'S'+x.slice(1):x):x==null?'':null}
  var a=hasMap?normal(links[id]):'',b=hasRow?normal(row.link):'';
  // Conservar los conflictos mapa/fila y destinos inválidos que afLinkPending ya protege.
  function bad(x){return x===null||(x!==''&&!sTargets.has(x))}
  if((hasMap&&bad(a))||(hasRow&&bad(b))||(hasMap&&hasRow&&a!==b))return;
  if(hasRow?b:a)throw Error('Decisión de mantenimiento y refinanciación contradictoria: '+id);
 });
 // effort.vLinks es espejo histórico con titulares; sin ellos rige la migración de titular único.
 holders.forEach(function(h,i){(h.vLinks||[]).forEach(function(id,j){vReference(id,'effort.holders['+i+'].vLinks['+j+']')})});
 // 8.76 RHI.TIT.KO.01: comprobar la configuración antes de aplicar condiciones económicas.
 var sRows=new Map([['S1',s.primarySimulation||{}]]),titSeq=1;
 (s.simExtras||[]).forEach(function(row){var generated=++titSeq,id=String(row.id||'S'+generated);if(/^R\d+$/.test(id))id='S'+id.slice(1);sRows.set(id,row);titSeq=Math.max(titSeq,Number(row.index)||generated)});
 function titConsumo(row){return !!row&&(row.type==null||row.type===''||row.type==='consumo')}
 function titFundValid(f){return f===''||((typeof f==='string'||typeof f==='number')&&/^(?:[4-9]|10|11)$/.test(String(f)))}
 var funds=s.titularFunds||{},titLinks=new Map();
 vRows.forEach(function(row,id){
  var hasMap=own(links,id),hasRow=own(row,'link');
  function norm(x){return typeof x==='string'?(/^R\d+$/.test(x)?'S'+x.slice(1):x):x==null?'':null}
  var a=hasMap?norm(links[id]):'',b=hasRow?norm(row.link):'';
  function bad(x){return x===null||(x!==''&&!sTargets.has(x))}
  if((hasMap&&bad(a))||(hasRow&&bad(b))||(hasMap&&hasRow&&a!==b))return;
  var target=hasRow?b:a;if(target)titLinks.set(id,target);
 });
 Object.keys(funds).forEach(function(id){var c=funds[id];
  if(!/^S[1-9]\d*$/.test(id)||!sRows.has(id)||!obj(c)||!own(c,'enabled')||typeof c.enabled!=='boolean'||!own(c,'fund')||!titFundValid(c.fund))fail('titularFunds.'+id);
  if(c.enabled){if(!titConsumo(sRows.get(id)))fail('titularFunds.'+id+' (solo consumo)');
   titLinks.forEach(function(target,vid){if(target===id){var t=(g.vTypes||{})[vid];if(t!=null&&t!==''&&t!=='consumo')fail('titularFunds.'+id+' (vigente incompatible)')}})
  }
 });
 rxSeq=Math.max(rxSeq,Number(e.rxSequence)||0);
 var f=record(s,'refinancing','refinancing');var reasons=list(f,'reasons','refinancing.reasons',false);
 // Mismo catálogo que REFI_REASON_OPTIONS. Los desconocidos se rechazan, no se remapean.
 var allowedReasons=['income','essential','debt','rates','liquidity','consolidation','dispute','conditions','reduced_hours','work','family','holders','health','dependency','death','unexpected'];
 if(reasons.length>5||new Set(reasons).size!==reasons.length||reasons.some(x=>typeof x!=='string'||!allowedReasons.includes(x)))fail('refinancing.reasons');
 if(own(f,'otherText')&&f.otherText!=null&&(typeof f.otherText!=='string'||f.otherText.length>500))fail('refinancing.otherText');
 if(v.recoveryVersion==='5.47'){
  // 8.82 RHI.REC.META.KO.01: metadatos de recuperación, no de Documentos ordinarios.
  ['name','fileName'].forEach(function(k){if(own(v,k)&&v[k]!=null&&typeof v[k]!=='string')fail('recuperación.'+k)});
  if(own(v,'savedSignature')&&v.savedSignature!=null&&v.savedSignature!==''){
   if(typeof v.savedSignature!=='string')fail('recuperación.savedSignature');
   var savedRef;try{savedRef=JSON.parse(v.savedSignature)}catch(_){fail('recuperación.savedSignature')}
   if(!obj(savedRef))fail('recuperación.savedSignature');
  }
  // autoCopiedAt inválida: conservar dato de origen; el aviso muestra No disponible.
  var drafts=['riskDraft86','guaranteeDraft861','titularDraft865'].filter(k=>own(s,k)&&s[k]!=null);if(drafts.length>1)fail('borradores de recuperación');
  drafts.forEach(k=>{if(!obj(s[k]))fail(k)});
  if(s.riskDraft86){var x=s.riskDraft86;list(x,'rows','riskDraft86.rows',true);list(x,'original','riskDraft86.original',true);list(x,'undo','riskDraft86.undo',true);list(x,'fieldUndo','riskDraft86.fieldUndo',true);/* 8.90: la ausencia de tabla nunca representa un vaciado; proteger el estado principal. */if(!Array.isArray(x.rows))fail('riskDraft86.rows');if(typeof x.holder!=='string'||!Number.isInteger(x.index)||x.index< -1||x.index>=x.rows.length||typeof x.editing!=='boolean'||(x.editing?!obj(x.draft):x.index!==-1||x.draft!=null))fail('riskDraft86 (estado de edición)');if(own(x,'sort')&&(!obj(x.sort)||!['id','entity','type','drawn','payment','maturity'].includes(x.sort.key)||typeof x.sort.asc!=='boolean'))fail('riskDraft86.sort');
   // 8.86 RHI.REC.RX.KO.01: comprobar el titular efectivo antes de restaurar; no reasignar ni normalizar.
   if(!rxByHolder.has(x.holder))fail('riskDraft86.holder');
   // Cada versión del borrador sustituye las filas del titular editado, no se suma a ellas.
   var otherIds=new Set();rxByHolder.forEach(function(set,id){if(id!==x.holder)set.forEach(v=>otherIds.add(v))});
   var recoverySeq=Math.max(rxSeq,Number(x.seq)||0);
   function checkRows(o,k,path){var rows=list(o,k,path,true);rxTextRows(rows,path);rhiRXIdentities(rows,recoverySeq,new Set(otherIds),path)}
   checkRows(x,'rows','riskDraft86.rows');checkRows(x,'original','riskDraft86.original');
   // Revisar también los estados alternativos accesibles mediante Deshacer, sin confundirlos con filas simultáneas.
   var history=[{o:x,path:'riskDraft86'}];while(history.length){var item=history.pop();if(item.o.draft!=null){if(!obj(item.o.draft))fail(item.path+'.draft');rxTextTypes(item.o.draft,item.path+'.draft')}['undo','fieldUndo'].forEach(function(k){list(item.o,k,item.path+'.'+k,true).forEach(function(point,i){var path=item.path+'.'+k+'['+i+']';checkRows(point,'rows',path+'.rows');/* 8.89: cada punto usa su propia tabla, también en historiales anidados. */if(!Array.isArray(point.rows)||!Number.isInteger(point.index)||point.index< -1||point.index>=point.rows.length||typeof point.editing!=='boolean'||(point.editing?!obj(point.draft):point.draft!=null))fail(path+' (metadatos de edición)');history.push({o:point,path:path})})})}
  }
  if(s.titularDraft865){var d=s.titularDraft865,p=d.previous,fs=d.fields;
   if(d.version!==1||!['simulation','compare'].includes(d.view)||typeof d.sid!=='string'||!/^S[1-9]\d*$/.test(d.sid)||typeof d.vid!=='string'||!/^V[1-9]\d*$/.test(d.vid)||!obj(p)||typeof p.enabled!=='boolean'||typeof p.existed!=='boolean'||typeof p.fund!=='string'||!titFundValid(p.fund)||typeof d.postReset!=='boolean'||typeof d.manualEnd!=='boolean'||!['actual','formalization'].includes(d.dateMode)||!['date','quota'].includes(d.termMode)||!['date','quota'].includes(d.newMode)||!obj(fs)||!['fund','principal','rate','start','end','quota','newEnd','newQuota'].every(k=>typeof fs[k]==='string')||!titFundValid(fs.fund)||typeof d.baseline!=='string')fail('titularDraft865');
   if(own(d,'baselineUntrusted')&&typeof d.baselineUntrusted!=='boolean')fail('titularDraft865.baselineUntrusted');
   var baseline;try{baseline=JSON.parse(d.baseline)}catch(_){fail('titularDraft865.baseline')}
   if(!Array.isArray(baseline)||baseline.length!==9||!baseline.every(x=>typeof x==='string'||typeof x==='number'))fail('titularDraft865.baseline');
   var conf=own(funds,d.sid)?funds[d.sid]:{enabled:false,fund:''},linked=[];titLinks.forEach(function(target,vid){if(target===d.sid)linked.push(vid)});
   if(!titConsumo(sRows.get(d.sid))||linked.length>1||(linked[0]||'V'+Number(d.sid.slice(1)))!==d.vid||conf.enabled!==p.enabled||String(conf.fund||'')!==p.fund||own(funds,d.sid)!==p.existed)fail('titularDraft865 (estado previo incompatible)');
  }
  // 8.83 RHI.REC.GX.KO.01: comprobar el borrador antes de abrir o reconstruir el editor.
  if(s.guaranteeDraft861){var gd=s.guaranteeDraft861,q=record(gd,'draft','guaranteeDraft861.draft'),gp='guaranteeDraft861';
   if(!obj(q.fields)||!Array.isArray(q.links))fail(gp+'.draft');
   Object.keys(q.fields).forEach(function(k){if(typeof q.fields[k]!=='string')fail(gp+'.draft.fields.'+k)});
   // 8.93 RHI.REC.GX.KO.02: metadatos auxiliares presentes deben tener su tipo real.
   // Admitir omisiones históricas; nunca convertir un tipo de inmueble desconocido en vacío.
   ['postalMessage','photoStatus','postalInput','key'].forEach(function(k){if(own(q,k)&&typeof q[k]!=='string')fail(gp+'.draft.'+k)});
   if(own(q,'userTouched')&&typeof q.userTouched!=='boolean')fail(gp+'.draft.userTouched');
   if(own(q,'manualFields')){
    if(!obj(q.manualFields))fail(gp+'.draft.manualFields');
    Object.keys(q.manualFields).forEach(function(k){if(typeof q.manualFields[k]!=='boolean')fail(gp+'.draft.manualFields.'+k)});
   }
   function mortgageRef(id){return typeof id==='string'&&(sRows.has(id)&&sRows.get(id).type==='hipoteca'||vRows.has(id)&&(g.vTypes||{})[id]==='hipoteca')}
   if(q.links.some(x=>!mortgageRef(x))||new Set(q.links).size!==q.links.length)fail(gp+'.draft.links');
   gxPendingTypes(q.afLinksPending,gp+'.draft.afLinksPending');
   // La identidad G visible se deriva del orden de guarantees.records (guaranteeNormalizeState).
   // No recuperar una edición sobre una garantía diferente por renumeración.
   if(typeof gd.id!=='string'||typeof gd.origin!=='string'||typeof gd.reuse!=='boolean')fail(gp+' (identidad de edición)');
   var gxRow=null;
   if(gd.id!==''){
    if(!/^G[1-9]\d*$/.test(gd.id))fail(gp+'.id');
    gxRow=(g.records||[])[Number(gd.id.slice(1))-1];
    if(!gxRow||gxRow.id!=null&&gxRow.id!==''&&gxRow.id!==gd.id)fail(gp+'.id');
   }
   if(gd.origin!==''&&!mortgageRef(gd.origin)||!gxRow&&gd.origin==='')fail(gp+'.origin');
   // 8.94 RHI.REC.GX.KO.03: catálogo del selector y opción histórica literal de la garantía identificada.
   // Un literal no reconocido que solo aparece en el borrador no tiene opción restaurable.
   // Las omisiones históricas se conservan; el vacío explícito solo es opción cuando existe en el selector.
   var gxDraftSelects={"g_type":["","Vivienda habitual","Segunda residencia","Local comercial","Oficina","Nave industrial","Garaje","Trastero","Terreno urbano","Terreno rústico","Otra vivienda","Otro inmueble"],"g_valuation":["","Tasación oficial","Actualización de tasación","Valor de mercado","Declaración verbal"],"g_condition":["","Muy bueno","Bueno","Regular","Deficiente","En construcción","Requiere reforma"],"g_occupancy":["","Ocupado por titular","Arrendado","Desocupado","Ocupado por terceros","Otra situación"],"g_rank":["","Primer rango","Segundo rango","Tercer rango o posterior","Igual rango"],"g_charge_mode":["legacy","residual"],"g_other_status":["none","amount","unknown"],"g_charge_review":["pending","confirmed","unknown"]};
   var gxHistoricSelects=rhiGXUndoFields();
   // 8.95: una corrección ya guardada puede dejar en Deshacer el literal histórico anterior.
   // Vincular al mismo G/uid y al valor corregido vigente; no valida un literal nuevo aislado.
   var gxUndoProof=own(gd,'historicalUndo')&&rhiGXUndoProof(gd,gxRow,gxDraftSelects);
   if(own(gd,'historicalUndo')&&!gxUndoProof)fail(gp+'.historicalUndo');
   for(const k of Object.keys(gxDraftSelects)){
    if(!own(q.fields,k)||gxDraftSelects[k].includes(q.fields[k]))continue;
    var historicKey=gxHistoricSelects[k];
    if(gxUndoProof&&own(gd.historicalUndo.fields,k))continue;
    if(!historicKey||!gxRow||!own(gxRow,historicKey)||typeof gxRow[historicKey]!=='string'||gxRow[historicKey]===''||gxRow[historicKey]!==q.fields[k])fail(gp+'.draft.fields.'+k);
   }
   if(gd.reuse&&(!gxRow||!gd.origin||(Array.isArray(gxRow.links)&&gxRow.links.includes(gd.origin))))fail(gp+'.reuse');
  }
 }
 return true
}
function validDraft(v){rhiValidateDraft(v)}
function validRecovery(v){validDraft(v);if(v.recoveryVersion!=='5.47')throw Error('Copia de recuperación no compatible')}
function readWithBackup(fm,path,validate){var err=null;for(var p of [path,path+'.bak']){if(fm.fileExists(p)){try{return verifiedRead(fm,p,validate)}catch(e){err=e}}}if(err)throw err;return null}

// ALM.A01.01: biblioteca persistente; la autoridad nunca vuelve al legado.
function closeRecoveryStore(){
 var fm=FileManager.local(),dir=fm.joinPath(fm.libraryDirectory(),'Calculadora_Recuperacion_Sesion_v1');
 return {fm:fm,dir:dir,path:fm.joinPath(dir,'Calculadora_Recuperacion_Close.json'),logPath:fm.joinPath(dir,'Calculadora_Recuperacion_Close_Errores.txt'),marker:fm.joinPath(dir,'Autoridad.json'),markerBackup:fm.joinPath(dir,'Autoridad.respaldo.json'),journal:fm.joinPath(dir,'Operacion.json')};
}
function deferredRecoveryDir(st){return st.fm.joinPath(st.dir,'Calculadora_Recuperaciones_Aplazadas')}
function closeStorageError(){return Error('Almacenamiento de recuperación no disponible')}
function closeEnsureDir(fm,p){if(!fm.fileExists(p))fm.createDirectory(p,true);if(!fm.isDirectory(p))throw closeStorageError()}
function closeBytes(fm,p){if(!fm.fileExists(p))return null;if(fm.isDirectory(p))throw closeStorageError();return fm.read(p).toBase64String()}
function closeText(fm,p){if(!fm.fileExists(p))return null;if(fm.isDirectory(p))throw closeStorageError();return fm.readString(p)}
function closeWriteExact(fm,p,raw){fm.writeString(p,raw);if(closeText(fm,p)!==raw)throw closeStorageError()}
var closeAuthorityRaw=JSON.stringify({format:'CalculadoraRecuperacionSesion',version:1,authority:'library'});
function closeVerifyAuthority(st){if(closeText(st.fm,st.marker)!==closeAuthorityRaw||closeText(st.fm,st.markerBackup)!==closeAuthorityRaw)throw closeStorageError()}
function closeCompleteAuthority(st){var f=st.fm;for(var p of [st.marker,st.markerBackup]){var current=closeText(f,p),stage=closeText(f,p+'.tmp');if(current!==null&&current!==closeAuthorityRaw||stage!==null&&stage!==closeAuthorityRaw)throw closeStorageError()}
 for(var p of [st.marker,st.markerBackup])if(!f.fileExists(p)){if(!f.fileExists(p+'.tmp'))closeWriteExact(f,p+'.tmp',closeAuthorityRaw);f.move(p+'.tmp',p);if(closeText(f,p)!==closeAuthorityRaw)throw closeStorageError()}
 closeVerifyAuthority(st);
}
function closeSafeDeferredName(n){return typeof n==='string'&&/^[^/\\\x00-\x1f]+\.json(?:\.(?:bak|tmp))?$/i.test(n)&&n!=='.'&&n!=='..'}
function closeLegacyEntries(st){
 var f=st.fm,old=f.documentsDirectory(),active=f.joinPath(old,'Calculadora_Recuperacion_Close.json'),dd=f.joinPath(old,'Calculadora_Recuperaciones_Aplazadas'),entries=[];
 for(var s of ['', '.bak','.tmp']){var b=closeBytes(f,active+s);if(b!==null)entries.push({rel:'Calculadora_Recuperacion_Close.json'+s,bytes:b})}
 if(f.fileExists(dd)){if(!f.isDirectory(dd))throw closeStorageError();for(var n of f.listContents(dd).sort())if(closeSafeDeferredName(n)){var p=f.joinPath(dd,n);if(f.isDirectory(p))throw closeStorageError();entries.push({rel:'Calculadora_Recuperaciones_Aplazadas/'+n,bytes:closeBytes(f,p)})}}
 return entries;
}
function initializeCloseRecovery(){
 var st=closeRecoveryStore(),f=st.fm;closeEnsureDir(f,st.dir);closeEnsureDir(f,deferredRecoveryDir(st));
 if(f.fileExists(st.marker)||f.fileExists(st.markerBackup)||f.fileExists(st.markerBackup+'.tmp')){closeCompleteAuthority(st);resumeCloseOperation(st);return st}
 // No se importa nada tras el marcador, aunque otra versión vuelva a escribir el legado.
 // Antes del marcador solo se permiten archivos de una importación verificable.
 var stage=st.marker+'.tmp',prior=closeText(f,stage);if(prior!==null&&prior!==closeAuthorityRaw)throw closeStorageError();
 var entries=closeLegacyEntries(st),expected=new Map(entries.map(x=>[x.rel,x.bytes]));
 for(var n of f.listContents(st.dir)){if(n==='Calculadora_Recuperaciones_Aplazadas'||n==='Autoridad.json.tmp'||n==='Calculadora_Recuperacion_Close_Errores.txt')continue;if(!expected.has(n)||closeBytes(f,f.joinPath(st.dir,n))!==expected.get(n))throw closeStorageError()}
 for(var n of f.listContents(deferredRecoveryDir(st))){var rel='Calculadora_Recuperaciones_Aplazadas/'+n;if(!expected.has(rel)||closeBytes(f,f.joinPath(st.dir,rel))!==expected.get(rel))throw closeStorageError()}
 for(var x of entries){var p=f.joinPath(st.dir,x.rel),existing=closeBytes(f,p);if(existing!==null&&existing!==x.bytes)throw closeStorageError();if(existing===null){f.write(p,Data.fromBase64String(x.bytes));if(closeBytes(f,p)!==x.bytes)throw closeStorageError()}}
 if(JSON.stringify(closeLegacyEntries(st))!==JSON.stringify(entries))throw closeStorageError();
 if(prior===null)closeWriteExact(f,stage,closeAuthorityRaw);
 f.move(stage,st.marker);closeCompleteAuthority(st);resumeCloseOperation(st);return st;
}
function recordCloseRecoveryError(stage,e){
 try{var st=closeRecoveryStore();if(!st.fm.fileExists(st.dir))return;var prior=closeText(st.fm,st.logPath)||'';var tag=/^[a-z-]{1,40}$/.test(stage)?stage:'storage';var msg=new Date().toISOString()+' ['+tag+'] Error de recuperación\n';st.fm.writeString(st.logPath,(prior+msg).slice(-14000))}catch(_){}
}
// ALM.REC.01: nunca atribuir la hora del guardado a la copia automática.
function recoveryLabel(v){return typeof v==='string'?v.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,240):''}
function recoveryDate(v){if(typeof v!=='number'&&!(typeof v==='string'&&/^\d+$/.test(v)))return '';var n=Number(v),d=new Date(n);if(!Number.isSafeInteger(n)||n<=0||!Number.isFinite(d.getTime())||d.getFullYear()>9999)return '';var pad=x=>String(x).padStart(2,'0');return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()+' · '+pad(d.getHours())+':'+pad(d.getMinutes())}
function recoveryPromptDetails(v){
 var file=recoveryLabel(v.fileName),name=recoveryLabel(v.name).replace(/\.json$/i,''),parts=file.split('/').filter(Boolean),base=parts.pop()||'',saved=recoveryDate(v.savedAt),copy=recoveryDate(v.autoCopiedAt);
 var fresh=v.name===''&&v.fileName===''&&(v.savedAt===0||v.savedAt==='0');
 var title=name||base.replace(/\.json$/i,'')||(fresh?'Nueva simulación':'Expediente no identificado');
 return {name:title,folder:parts.join('/'),saved:saved||(fresh?'Expediente no guardado previamente':'No disponible'),copy:copy||'No disponible'};
}
async function waitStartupRecoveryChoice(web,isDismissed){
 while(!isDismissed()){
  await sleep(120);if(isDismissed())return null;
  var result=await web.evaluateJavaScript('window.startupRecoveryPoll ? window.startupRecoveryPoll() : "unavailable";');
  if(isDismissed())return null;
  if(result==='recover')return 0;if(result==='discard')return 1;if(result==='later')return 2;
  if(result!=='pending')throw Error('Aviso de recuperación no disponible');
 }
 return null;
}
function recoveryProbeSignature(p){return JSON.stringify([p.state,p.name||'',p.fileName||'',p.savedAt||0,p.savedSignature||p.baseline||''])}
function recoveryProbeBundle(p,at){return {format:'SimuladorRefinanciacionMULTI',schemaVersion:1,recoveryVersion:'5.47',state:p.state,name:p.name||'',fileName:p.fileName||'',savedAt:p.savedAt||0,savedSignature:p.savedSignature||p.baseline||'',autoCopiedAt:at}}

// Registro de operación: cada transición contiene los bytes de texto anteriores y siguientes.
// Se escribe y verifica antes de actuar. Una discrepancia externa bloquea, nunca se sobrescribe.
function closeOpPath(st,rel){if(typeof rel!=='string'||!(/^(?:Calculadora_Recuperacion_Close\.json(?:\.(?:bak|tmp))?|Calculadora_Recuperacion_Close\.json(?:\.bak|\.tmp)?\.invalid-[0-9]+(?:-[0-9]+)?)$/.test(rel)||rel.startsWith('Calculadora_Recuperaciones_Aplazadas/')&&closeSafeDeferredName(rel.slice('Calculadora_Recuperaciones_Aplazadas/'.length))))throw closeStorageError();return st.fm.joinPath(st.dir,rel)}
function closeValidateOp(st,raw){var o=JSON.parse(raw);if(!o||o.version!==1||!Array.isArray(o.steps)||o.steps.length>10000)throw closeStorageError();var seen=new Set();for(var s of o.steps){if(!s||seen.has(s.rel)||!(s.before===null||typeof s.before==='string')||!(s.after===null||typeof s.after==='string'))throw closeStorageError();closeOpPath(st,s.rel);seen.add(s.rel)}return o}
function resumeCloseOperation(st){
 closeVerifyAuthority(st);var f=st.fm,j=st.journal,stage=j+'.tmp',a=closeText(f,j),b=closeText(f,stage);
 if(a===null&&b===null)return;
 if(a!==null&&b!==null&&a!==b)throw closeStorageError();
 var raw=a===null?b:a,o=closeValidateOp(st,raw);
 if(a===null){f.move(stage,j);if(closeText(f,j)!==raw)throw closeStorageError()}
 // Preflight de todos los archivos: no aplicar parcialmente una operación con conflicto conocido.
 for(var s of o.steps){var p=closeOpPath(st,s.rel),current=closeText(f,p);if(current!==s.before&&current!==s.after)throw closeStorageError()}
 for(var s of o.steps){var p=closeOpPath(st,s.rel),current=closeText(f,p);if(current===s.after)continue;if(current!==s.before)throw closeStorageError();if(s.after===null){f.remove(p);if(f.fileExists(p))throw closeStorageError()}else closeWriteExact(f,p,s.after)}
 for(var s of o.steps)if(closeText(f,closeOpPath(st,s.rel))!==s.after)throw closeStorageError();
 if(f.fileExists(stage))f.remove(stage);f.remove(j);if(f.fileExists(j))throw closeStorageError();
}
function commitCloseOperation(st,steps){
 resumeCloseOperation(st);if(!steps.length)return;var raw=JSON.stringify({version:1,steps:steps});closeValidateOp(st,raw);var f=st.fm;
 for(var s of steps)if(closeText(f,closeOpPath(st,s.rel))!==s.before)throw closeStorageError();
 if(f.fileExists(st.journal)||f.fileExists(st.journal+'.tmp'))throw closeStorageError();closeWriteExact(f,st.journal+'.tmp',raw);resumeCloseOperation(st);
}
function closeStep(st,steps,rel,after){var before=closeText(st.fm,closeOpPath(st,rel));if(before!==after)steps.push({rel:rel,before:before,after:after})}
var closeActiveRel='Calculadora_Recuperacion_Close.json',closeDeferredRel='Calculadora_Recuperaciones_Aplazadas/';
function closeCandidate(st,rel){var error=null,exists=false;for(var s of ['', '.bak']){var p=closeOpPath(st,rel+s);if(st.fm.fileExists(p)){exists=true;try{return {rel:rel,path:closeOpPath(st,rel),raw:verifiedRead(st.fm,p,validRecovery)}}catch(e){error=e}}}if(exists)throw closeStorageError();return null}
function closeDeferredCandidates(st){var names=new Set();for(var n of st.fm.listContents(deferredRecoveryDir(st)))if(closeSafeDeferredName(n)&&!/\.tmp$/i.test(n))names.add(n.replace(/\.(bak|tmp)$/i,''));return [...names].sort().reverse().map(n=>closeDeferredRel+n)}
function closeReadActive(st){resumeCloseOperation(st);return closeCandidate(st,closeActiveRel)}
function findDeferredCloseRecovery(st){resumeCloseOperation(st);for(var rel of closeDeferredCandidates(st)){try{var c=closeCandidate(st,rel);if(c)return c}catch(e){recordCloseRecoveryError('deferred-read',e)}}return null}
function closeArchiveInvalid(st,steps,rel){var raw=closeText(st.fm,closeOpPath(st,rel));if(raw===null)return;try{validRecovery(JSON.parse(raw));return}catch(_){}var n=rel+'.invalid-'+Date.now(),i=0;while(st.fm.fileExists(closeOpPath(st,n))||steps.some(s=>s.rel===n))n=rel+'.invalid-'+Date.now()+'-'+(++i);closeStep(st,steps,n,raw)}
function closeRemoveGroup(st,steps,rel,explicit){for(var s of ['', '.bak','.tmp']){if(!explicit&&rel===closeActiveRel)closeArchiveInvalid(st,steps,rel+s);closeStep(st,steps,rel+s,null)}}
function closeEqualDeferred(st,raw){var out=[];for(var rel of closeDeferredCandidates(st)){try{var c=closeCandidate(st,rel);if(c&&c.raw===raw)out.push(rel)}catch(_){}}return out}
function writeActiveCloseRecovery(st,raw){validRecovery(JSON.parse(raw));resumeCloseOperation(st);var steps=[];for(var s of ['', '.bak','.tmp'])closeArchiveInvalid(st,steps,closeActiveRel+s);closeStep(st,steps,closeActiveRel,raw);closeStep(st,steps,closeActiveRel+'.bak',raw);closeStep(st,steps,closeActiveRel+'.tmp',null);commitCloseOperation(st,steps)}
var closeRecoveryMustDefer=false,closeCleanupRetry=null;
function clearActiveCloseRecovery(explicit){var st=closeRecoveryStore();resumeCloseOperation(st);var candidate=closeCandidate(st,closeActiveRel),steps=[];if(candidate)for(var rel of closeEqualDeferred(st,candidate.raw))closeRemoveGroup(st,steps,rel,explicit);closeRemoveGroup(st,steps,closeActiveRel,explicit);commitCloseOperation(st,steps)}
function deferActiveCloseRecovery(){var st=closeRecoveryStore();resumeCloseOperation(st);var c=closeCandidate(st,closeActiveRel),steps=[];if(c){var same=closeEqualDeferred(st,c.raw);if(!same.length){var rel=closeDeferredRel+Date.now()+'.json',i=0;while(['','.bak','.tmp'].some(s=>st.fm.fileExists(closeOpPath(st,rel+s))))rel=closeDeferredRel+Date.now()+'-'+(++i)+'.json';closeStep(st,steps,rel,c.raw)}closeRemoveGroup(st,steps,closeActiveRel,false);commitCloseOperation(st,steps)}closeRecoveryMustDefer=false}
function promoteDeferredCloseRecovery(st,c){resumeCloseOperation(st);if(closeCandidate(st,closeActiveRel))throw closeStorageError();var steps=[];closeStep(st,steps,closeActiveRel,c.raw);closeStep(st,steps,closeActiveRel+'.bak',c.raw);for(var rel of closeEqualDeferred(st,c.raw))closeRemoveGroup(st,steps,rel,true);commitCloseOperation(st,steps)}
function discardDeferredCloseRecovery(st,c){resumeCloseOperation(st);var steps=[];for(var rel of closeEqualDeferred(st,c.raw))closeRemoveGroup(st,steps,rel,true);commitCloseOperation(st,steps)}
function adoptActiveCloseRecovery(st,c){resumeCloseOperation(st);var steps=[];for(var rel of closeEqualDeferred(st,c.raw))closeRemoveGroup(st,steps,rel,true);commitCloseOperation(st,steps)}
function discardCloseRecovery(explicit){try{if(closeRecoveryMustDefer)deferActiveCloseRecovery();else clearActiveCloseRecovery(explicit===true);closeCleanupRetry=null;return true}catch(e){closeCleanupRetry=explicit===true;recordCloseRecoveryError('cleanup',e);return false}}

// 8.85 · Diagnóstico local separado de expedientes y recuperación. Fallos de diagnóstico no bloquean la app.
var rhi85DiagEvents=[],rhi85DiagSession=Date.now(),rhi85LastFlush=0;
// 8.91: lista cerrada de contadores/estados, nunca datos ni referencias de cliente.
function rhi91DiagExtra(row,sample){if(!sample||typeof sample!=='object')return;for(var k of ['scrollHit','searchOpen','actionTarget'])if(typeof sample[k]==='boolean')row[k]=sample[k];if(Array.isArray(sample.layers))row.layers=[...new Set(sample.layers.filter(k=>['documentsActionOverlay','documentsPromptOverlay','documentsFolderPickerOverlay','projectDialogOverlay'].includes(k)))];if(sample.touch){row.touch={};for(var k of ['move','end','cancel'])if(Number.isSafeInteger(sample.touch[k])&&sample.touch[k]>=0)row.touch[k]=sample.touch[k]}
 if(Array.isArray(sample.rxEvents))row.rxEvents=sample.rxEvents.filter(e=>e&&['recover-start','recover-ready','resume','cancel','undo-before','undo-after','undo-error','close','touch-icon','touch-text'].includes(e.event)&&Number.isSafeInteger(e.at)).slice(-24).map(e=>{var a={event:e.event,at:e.at};for(var k of ['active','recovered','editing','enabled','hit','alternateHit','dialog','suppliedEditing'])if(typeof e[k]==='boolean')a[k]=e[k];for(var k of ['table','field','suppliedTable','suppliedField'])if(Number.isSafeInteger(e[k])&&e[k]>=0)a[k]=e[k];return a});}
function rhi85Diag(stage,sample,force){
 try{if(!['start','poll-start','poll-ok','poll-error','list-start','list-end','list-error','search-start','search-end','search-error','recovery-start','recovery-end','resume-gap','end'].includes(stage))return;
 var now=Date.now(),row={session:rhi85DiagSession,at:now,stage:stage};
 if(sample&&typeof sample==='object'){for(var k of ['visible','hidden','busy','overlay'])if(typeof sample[k]==='boolean')row[k]=sample[k];for(var k of ['scrollHeight','clientHeight','scrollTop','queue','gap'])if(typeof sample[k]==='number'&&Number.isFinite(sample[k]))row[k]=Math.round(sample[k]);if(sample.counters){row.counters={};for(var k of ['scroll','touch','click','input'])if(Number.isSafeInteger(sample.counters[k]))row.counters[k]=sample.counters[k]}if(Array.isArray(sample.events))row.events=sample.events.filter(e=>e&&['hidden','visible','pagehide','pageshow','blur','focus','doc-open','doc-close','doc-folder','action-resume-close','action-orphan-close','action-refresh-close'].includes(e.event)&&Number.isSafeInteger(e.at)).slice(-24).map(e=>({event:e.event,at:e.at}));}
 rhi91DiagExtra(row,sample);rhi85DiagEvents.push(row);if(rhi85DiagEvents.length>160)rhi85DiagEvents.shift();
 if(force||now-rhi85LastFlush>=3000){var fm=FileManager.local(),path=fm.joinPath(fm.documentsDirectory(),'RHI_885_DIAGNOSTICO.json');fm.writeString(path,JSON.stringify({version:'9.3',events:rhi85DiagEvents},null,2));rhi85LastFlush=now;}
 }catch(_){}
}
function rhi85DiagStart(){try{var fm=FileManager.local(),path=fm.joinPath(fm.documentsDirectory(),'RHI_885_DIAGNOSTICO.json');if(fm.fileExists(path)){var prior=JSON.parse(fm.readString(path));if(prior&&['8.85','8.86','8.87','8.88','8.89','8.90','8.91','8.92','8.93','8.94','8.95','8.96','8.97','8.98','8.99','9.0','9.1','9.2','9.3'].includes(prior.version)&&Array.isArray(prior.events))rhi85DiagEvents=prior.events.slice(-80).filter(e=>e&&Number.isSafeInteger(e.session)&&Number.isSafeInteger(e.at)&&['start','poll-start','poll-ok','poll-error','list-start','list-end','list-error','search-start','search-end','search-error','recovery-start','recovery-end','resume-gap','end'].includes(e.stage)).map(e=>{var clean={session:e.session,at:e.at,stage:e.stage};for(var k of ['visible','hidden','busy','overlay'])if(typeof e[k]==='boolean')clean[k]=e[k];for(var k of ['scrollHeight','clientHeight','scrollTop','queue','gap'])if(Number.isFinite(e[k]))clean[k]=e[k];if(e.counters){clean.counters={};for(var k of ['scroll','touch','click','input'])if(Number.isSafeInteger(e.counters[k]))clean.counters[k]=e.counters[k]}if(Array.isArray(e.events))clean.events=e.events.filter(x=>x&&Number.isSafeInteger(x.at)&&['hidden','visible','pagehide','pageshow','blur','focus','doc-open','doc-close','doc-folder','action-resume-close','action-orphan-close','action-refresh-close'].includes(x.event)).slice(-24).map(x=>({event:x.event,at:x.at}));rhi91DiagExtra(clean,e);return clean})}}catch(_){}rhi85Diag('start',null,true)}
async function sleep(ms) {
  await new Promise(function(resolve) {
    Timer.schedule(ms, false, resolve);
  });
}

async function ensureICloudFile(fm, path) {
  if (!fm.fileExists(path)) {
    throw new Error("Falta el archivo auxiliar: " + fm.fileName(path, true));
  }
  await fm.downloadFileFromiCloud(path);
}

async function setPdfButton(web, label, busy) {
  var js = "window.setPdfStatus(" + JSON.stringify(label) + "," + (busy ? "true" : "false") + ");'ok';";
  try { await web.evaluateJavaScript(js); } catch (_) {}
}

var OFFICIAL_CLASSIFICATIONS_CACHE = "Catalogos_Oficiales_CNO11_CNAE2025.json";
var OFFICIAL_CNO_URL = "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2010-19389";
var OFFICIAL_CNAE_URL = "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-587";

function decodeOfficialHtml(value) {
  return String(value == null ? "" : value)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, function(_, n){ return String.fromCharCode(Number(n)); })
    .replace(/&#x([0-9a-f]+);/gi, function(_, n){ return String.fromCharCode(parseInt(n, 16)); })
    .replace(/\s+/g, " ")
    .trim();
}

function parseOfficialClassificationHtml(html, kind) {
  var out = [], seen = {};
  var rows = String(html || "").match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
  rows.forEach(function(row) {
    var cells = [], m, re = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
    while ((m = re.exec(row))) cells.push(decodeOfficialHtml(m[1]));
    if (!cells.length) return;
    if (kind === "cno") {
      for (var i = 0; i < cells.length - 1; i++) {
        var code = String(cells[i] || "").trim();
        if (!/^\d{4}$/.test(code)) continue;
        var name = String(cells[i + 1] || "").trim().replace(/[.]+\s*$/, "");
        if (name && !seen[code]) { seen[code] = true; out.push({code:code, name:name}); }
        break;
      }
    } else {
      for (var j = 0; j < cells.length - 1; j++) {
        var code2 = String(cells[j] || "").trim();
        if (!/^\d{2}\.\d{2}$/.test(code2)) continue;
        var name2 = String(cells[j + 1] || "").trim().replace(/[.]+\s*$/, "");
        if (name2 && !seen[code2]) { seen[code2] = true; out.push({code:code2, name:name2}); }
        break;
      }
    }
  });
  out.sort(function(a,b){ return a.code.localeCompare(b.code, "es", {numeric:true}); });
  return out;
}

function officialCatalogsValid(data) {
  function rows(list,re,min){if(!Array.isArray(list)||list.length<min)return false;var seen=new Set();for(var row of list){if(!row||typeof row.code!=='string'||!re.test(row.code)||typeof row.name!=='string'||!row.name.trim()||/[<>\x00-\x1f]/.test(row.name)||seen.has(row.code))return false;seen.add(row.code)}return true}
  return !!data&&rows(data.cno,/^\d{4}$/,490)&&rows(data.cnae,/^\d{2}\.\d{2}$/,660)&&!!data.source&&data.source.cno==='INE CNO-11 / Real Decreto 1591/2010 (BOE-A-2010-19389)'&&data.source.cnae==='INE CNAE-2025 / Real Decreto 10/2025 (BOE-A-2025-587)'&&Number.isSafeInteger(data.updatedAt)&&data.updatedAt>0&&data.updatedAt<=Date.now();
}
var officialCatalogStore=null,officialCatalogStatus='';
function classificationStore(){if(!officialCatalogStore)officialCatalogStore=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Catalogos_Storage').createStore(FileManager.local(),'Clasificaciones',raw=>{var x=JSON.parse(raw);return officialCatalogsValid(x)?x:null},x=>[x.updatedAt],'json');return officialCatalogStore}
function legacyOfficialCatalogPaths(fm){var root=fm.documentsDirectory(),paths=[fm.joinPath(fm.joinPath(root,'Simulador_Datos_Oficiales'),OFFICIAL_CLASSIFICATIONS_CACHE)];try{for(var name of fm.listContents(root).sort())if(/^Calculadora_de_Refinanciaciones_\d+(?:\.\d+)+$/.test(name)){var folder=fm.joinPath(root,name);if(fm.isDirectory(folder))paths.push(fm.joinPath(fm.joinPath(folder,'Simulador_Datos_Oficiales'),OFFICIAL_CLASSIFICATIONS_CACHE))}}catch(_){}return paths}
async function readOfficialCatalogCache(fm) {
 var store=classificationStore(),local=store.current();if(local.conflict){officialCatalogStatus='conflicto';return null}if(local.count===2){officialCatalogStatus='';return local.value}
 var candidates=[];for(var path of legacyOfficialCatalogPaths(fm)){try{if(!fm.fileExists(path))continue;var raw;try{raw=fm.readString(path)}catch(_){await fm.downloadFileFromiCloud(path);raw=fm.readString(path)}candidates.push(store.candidate(raw,path))}catch(_){}}
 var result=store.adopt(candidates);officialCatalogStatus=store.status();return result;
}

async function fetchOfficialClassification(url, kind) {
  var req = new Request(url);
  req.timeoutInterval = 12;
  var html = await req.loadString();
  if(!req.response||req.response.statusCode!==200)throw Error("Fuente de clasificación no disponible");
  var rows = parseOfficialClassificationHtml(html, kind);
  if (kind === "cno" && rows.length < 490) throw new Error("El catálogo oficial CNO-11 recibido está incompleto");
  if (kind === "cnae" && rows.length < 660) throw new Error("El catálogo oficial CNAE-2025 recibido está incompleto");
  return rows;
}

async function loadOfficialClassificationCatalogs(fm) {
  var cached = null;try{cached=await readOfficialCatalogCache(fm)}catch(_){officialCatalogStatus="no persistido"}
  if (cached) return cached;
  if(officialCatalogStatus==="conflicto")return {cno:[],cnae:[],source:{cno:"CNO-11",cnae:"CNAE-2025"},updatedAt:0};
  try {
    var pair = await Promise.all([fetchOfficialClassification(OFFICIAL_CNO_URL, "cno"),fetchOfficialClassification(OFFICIAL_CNAE_URL, "cnae")]);
    var cno=pair[0],cnae=pair[1];
    var data = {
      cno: cno,
      cnae: cnae,
      source: {
        cno: "INE CNO-11 / Real Decreto 1591/2010 (BOE-A-2010-19389)",
        cnae: "INE CNAE-2025 / Real Decreto 10/2025 (BOE-A-2025-587)"
      },
      updatedAt: Date.now()
    };
    if (officialCatalogsValid(data)) {
      try { var store=classificationStore(),selected=store.save(JSON.stringify(data));officialCatalogStatus=store.status();return selected||(officialCatalogStatus==="conflicto"?{cno:[],cnae:[],source:{cno:"CNO-11",cnae:"CNAE-2025"},updatedAt:0}:data); } catch (_) {officialCatalogStatus="no persistido";return data;}
    }
  } catch (_) {}
  return {cno:[], cnae:[], source:{cno:"CNO-11", cnae:"CNAE-2025"}, updatedAt:0};
}

var OFFICIAL_SMI_URL = "https://www.mites.gob.es/fogasa/faqs.html";
var OFFICIAL_SMI_FALLBACK = {year:2026, monthly:1221, daily:40.70, previousYear:2025, previousMonthly:1184, source:"BOE-A-2026-3815", live:false};
var RENTAL_MARKET_URL = "https://www.idealista.com/sala-de-prensa/informes-precio-vivienda/alquiler/canarias/santa-cruz-de-tenerife-provincia/santa-cruz-de-tenerife/";
var RENTAL_FALLBACK = {available:true,areaM2:90,city:"Santa Cruz de Tenerife",year:2026,month:9,priceM2:14.0,monthly:1260,monthlyVariation:-0.7,quarterlyVariation:4.0,annualVariation:5.8,source:"idealista · sep 2026",live:false,history:[{year:2025,month:10,value:13.2},{year:2025,month:11,value:13.2},{year:2025,month:12,value:13.2},{year:2026,month:1,value:13.1},{year:2026,month:2,value:13.2},{year:2026,month:3,value:13.2},{year:2026,month:4,value:13.2},{year:2026,month:5,value:13.4},{year:2026,month:6,value:13.5},{year:2026,month:7,value:13.7},{year:2026,month:8,value:14.1},{year:2026,month:9,value:14.0}]};

function parseSpanishOfficialNumber(value) {
  var s=String(value==null?"":value).trim().replace(/\s/g,"").replace(/\./g,"").replace(",", ".");
  var n=Number(s); return Number.isFinite(n)?n:NaN;
}
function monthNumberEs(name){var a=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];var n=a.indexOf(String(name||'').toLowerCase());return n>=0?n+1:0}
async function loadRentalMarketReference(){var fallback=JSON.parse(JSON.stringify(RENTAL_FALLBACK));try{var req=new Request(RENTAL_MARKET_URL);req.timeoutInterval=8;var html=await req.loadString(),plain=decodeOfficialHtml(html);var latest=plain.match(/(Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)\s+(20\d{2})[\s\S]{0,160}?(\d{1,2}(?:,\d+)?)\s*€\/m2/i);if(!latest)return fallback;var month=monthNumberEs(latest[1]),year=Number(latest[2]),price=Number(String(latest[3]).replace(',','.'));if(!month||!Number.isFinite(price))return fallback;var vars=plain.match(/Precio del m2 en Santa Cruz de Tenerife[^%]{0,260}?([+\-]\s*\d+(?:,\d+)?)\s*%[^%]{0,180}?([+\-]\s*\d+(?:,\d+)?)\s*%[^%]{0,180}?([+\-]\s*\d+(?:,\d+)?)\s*%/i),num=function(s){return Number(String(s||'').replace(/\s/g,'').replace(',','.'))},history=[],re=/(Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)\s+(20\d{2})\s+(\d{1,2}(?:,\d+)?)\s*€\/m2/gi,mm;while((mm=re.exec(plain))){var hm=monthNumberEs(mm[1]),hy=Number(mm[2]),hv=num(mm[3]);if(hm&&Number.isFinite(hv)&&!history.some(function(x){return x.year===hy&&x.month===hm}))history.push({year:hy,month:hm,value:hv})}history.sort(function(a,b){return(a.year*12+a.month)-(b.year*12+b.month)});if(!history.length)history=fallback.history;return{available:true,areaM2:90,city:'Santa Cruz de Tenerife',year:year,month:month,priceM2:price,monthly:price*90,monthlyVariation:vars?num(vars[1]):fallback.monthlyVariation,quarterlyVariation:vars?num(vars[2]):fallback.quarterlyVariation,annualVariation:vars?num(vars[3]):fallback.annualVariation,source:'idealista · '+String(latest[1]).toLowerCase()+' '+year,live:true,history:history.slice(-18)};}catch(_){return fallback}}

async function loadOfficialEconomicReferences() {
  var rentalJob=loadRentalMarketReference();
  var smi={year:OFFICIAL_SMI_FALLBACK.year,monthly:OFFICIAL_SMI_FALLBACK.monthly,daily:OFFICIAL_SMI_FALLBACK.daily,previousYear:OFFICIAL_SMI_FALLBACK.previousYear,previousMonthly:OFFICIAL_SMI_FALLBACK.previousMonthly,source:OFFICIAL_SMI_FALLBACK.source,live:false};
  try {
    var req=new Request(OFFICIAL_SMI_URL); req.timeoutInterval=8;
    var html=decodeOfficialHtml(await req.loadString());
    var yearMatch=html.match(/SMI\s+para\s+(20\d{2})/i);
    var monthMatch=html.match(/SMI\s+para\s+20\d{2}[^.]{0,180}?([\d\.]+(?:,\d+)?)\s*euros?\/mes/i) || html.match(/([\d\.]+(?:,\d+)?)\s*euros?\/mes/i);
    var dayMatch=html.match(/([\d\.]+(?:,\d+)?)\s*(?:€|euros?)\/d[ií]a/i);
    var monthly=monthMatch?parseSpanishOfficialNumber(monthMatch[1]):NaN;
    var daily=dayMatch?parseSpanishOfficialNumber(dayMatch[1]):NaN;
    var year=yearMatch?Number(yearMatch[1]):NaN;
    if(Number.isFinite(monthly)&&monthly>500&&monthly<4000&&Number.isFinite(year)&&year>=2026){
      smi={year:year,monthly:monthly,daily:Number.isFinite(daily)?daily:null,previousYear:2025,previousMonthly:1184,source:"Ministerio de Trabajo y Economía Social · FOGASA",live:true};
    }
  } catch (_) {}
  var rental=await rentalJob;
  return {smi:smi,rental:rental,updatedAt:Date.now()};
}

async function loadOfficialEuribor() {
  // Serie mensual oficial BdE: D_1NBAF472 = Euribor a un año.
  // Fallback: últimos datos oficiales disponibles al consolidar esta versión.
  var fallback = {
    latest: { year: 2026, month: 8, value: 2.954 },
    history: [
      { year: 2026, month: 5, value: 2.804 },
      { year: 2026, month: 6, value: 2.798 },
      { year: 2026, month: 7, value: 2.855 },
      { year: 2026, month: 8, value: 2.954 }
    ],
    live: false
  };
  try {
    var url = "https://app.bde.es/bierest/resources/srdatosapp/listaSeries?idioma=es&series=D_1NBAF472&rango=30M";
    var req = new Request(url);
    req.timeoutInterval = 7;
    var json = await req.loadJSON();
    var serie = Array.isArray(json) ? json[0] : json;
    if (!serie || !Array.isArray(serie.fechas) || !Array.isArray(serie.valores)) return fallback;

    var pairs = [];
    var count = Math.min(serie.fechas.length, serie.valores.length);
    for (var i = 0; i < count; i++) {
      var ds = String(serie.fechas[i] || "");
      var m = ds.match(/^(\d{4})-(\d{2})-/);
      var value = Number(String(serie.valores[i]).replace(",", "."));
      if (!m || !Number.isFinite(value)) continue;
      pairs.push({ year: Number(m[1]), month: Number(m[2]), value: value });
    }
    pairs.sort(function(a,b){ return (a.year*12+a.month)-(b.year*12+b.month); });
    if (pairs.length < 1) return fallback;
    var recent = pairs.slice(-30);
    return { latest: recent[recent.length-1], history: recent, live: true };
  } catch (_) {
    return fallback;
  }
}

var EURIBOR_NOTIFICATIONS_KEY = "SimuladorRefinanciacion_EuriborNotifications_v1";
var ECONOMIC_NOTIFICATIONS_KEY = "SimuladorRefinanciacion_EconomicNotifications_v2";

function euriborPeriodId(item) {if (!item || !Number(item.year) || !Number(item.month)) return "";return "eur:"+String(item.year) + "-" + String(item.month).padStart(2, "0");}
function readLegacyEuriborNotifications(){try{if(!Keychain.contains(EURIBOR_NOTIFICATIONS_KEY))return[];var p=JSON.parse(Keychain.get(EURIBOR_NOTIFICATIONS_KEY)||'[]');return Array.isArray(p)?p:[]}catch(_){return[]}}
function readEconomicNotifications(){try{if(Keychain.contains(ECONOMIC_NOTIFICATIONS_KEY)){var p=JSON.parse(Keychain.get(ECONOMIC_NOTIFICATIONS_KEY)||'[]');return Array.isArray(p)?p:[]}var old=readLegacyEuriborNotifications().map(function(n){var x=Object.assign({},n);x.type='euribor';x.id=String(n.id||'').indexOf('eur:')===0?String(n.id):'eur:'+String(n.id||'');return x});if(old.length)Keychain.set(ECONOMIC_NOTIFICATIONS_KEY,JSON.stringify(old));return old}catch(_){return[]}}
function writeEconomicNotifications(items){try{Keychain.set(ECONOMIC_NOTIFICATIONS_KEY,JSON.stringify(items||[]))}catch(_){}}
function notificationSortKey(n){if(n&&n.type==='smi')return Number(n.year)*12+12;return Number(n&&n.year)*12+Number(n&&n.month||0)}
function syncEconomicNotifications(euribor,economic){var items=readEconomicNotifications(),known={};items.forEach(function(n){if(n&&n.id)known[String(n.id)]=n});
 function upsert(snapshot){if(!snapshot||!snapshot.id)return;var old=known[snapshot.id];snapshot.read=old?!!old.read:false;snapshot.createdAt=old&&Number(old.createdAt)?Number(old.createdAt):Date.now();items=items.filter(function(n){return n&&n.id!==snapshot.id});items.push(snapshot);known[snapshot.id]=snapshot}
 if(euribor&&euribor.latest){var history=Array.isArray(euribor.history)?euribor.history.slice():[euribor.latest];history.sort(function(a,b){return(Number(a.year)*12+Number(a.month))-(Number(b.year)*12+Number(b.month))});var point=euribor.latest,idx=history.findIndex(function(x){return Number(x.year)===Number(point.year)&&Number(x.month)===Number(point.month)}),id=euriborPeriodId(point);upsert({type:'euribor',id:id,year:Number(point.year),month:Number(point.month),value:Number(point.value),history:(idx>=0?history.slice(Math.max(0,idx-12),idx+1):history.slice(-13)),live:!!euribor.live})}
 var smi=economic&&economic.smi;if(smi&&Number.isFinite(Number(smi.monthly))){upsert({type:'smi',id:'smi:'+String(smi.year),year:Number(smi.year),month:0,value:Number(smi.monthly),previousYear:Number(smi.previousYear||smi.year-1),previousValue:Number(smi.previousMonthly||0),live:!!smi.live})}
 var RENTAL_NOTIFICATIONS_ENABLED=false;var rent=economic&&economic.rental;if(RENTAL_NOTIFICATIONS_ENABLED&&rent&&rent.available&&Number.isFinite(Number(rent.priceM2))){upsert({type:'rental',id:'rent:'+String(rent.year)+'-'+String(rent.month).padStart(2,'0'),year:Number(rent.year),month:Number(rent.month),value:Number(rent.priceM2),areaM2:Number(rent.areaM2||90),monthlyVariation:Number(rent.monthlyVariation),quarterlyVariation:Number(rent.quarterlyVariation),annualVariation:Number(rent.annualVariation),history:Array.isArray(rent.history)?rent.history.slice(-18):[],live:!!rent.live})}
 items.sort(function(a,b){var ca=Number(a.createdAt)||0,cb=Number(b.createdAt)||0;if(cb!==ca)return cb-ca;return notificationSortKey(b)-notificationSortKey(a)});items=RENTAL_NOTIFICATIONS_ENABLED?items.slice(0,36):items.filter(n=>n&&n.type!=='rental').slice(0,36).concat(items.filter(n=>n&&n.type==='rental'));writeEconomicNotifications(items);return items}
function setEconomicNotificationsRead(ids,read){var wanted={};(Array.isArray(ids)?ids:[]).forEach(function(id){wanted[String(id)]=true});var items=readEconomicNotifications();items.forEach(function(n){if(n&&wanted[String(n.id)])n.read=!!read});writeEconomicNotifications(items);return items}

async function requestCleanExit() {
  // Relanzar este mismo script con una bandera cierra la WebView activa antes
  // de entregar el control al atajo de iOS. Así no queda la simulación viva.
  var url = URLScheme.forRunningScript();
  url += (url.indexOf("?") >= 0 ? "&" : "?") + "closeSimulator=1";
  Safari.open(url);
}

function runExitShortcut() {
  var shortcutName = "Salir";
  var url = "shortcuts://run-shortcut?name=" + encodeURIComponent(shortcutName);
  Safari.open(url);
}



async function setDetailedPdfStatus(web, label, busy) {
  var js = "window.setDetailedPdfStatus && window.setDetailedPdfStatus(" + JSON.stringify(label || "Generar informe (PDF)") + "," + (busy?"true":"false") + ");'ok';";
  try { await web.evaluateJavaScript(js); } catch (_) {}
}



function draftDefaultName() {
  var d = new Date();
  function p(n){ return String(n).padStart(2, "0"); }
  return "Expediente MULTI " + p(d.getDate()) + p(d.getMonth()+1) + d.getFullYear() + " " + p(d.getHours()) + p(d.getMinutes());
}

function cleanDraftDisplayName(name) {
  var s = String(name == null ? "" : name).trim();
  return s || draftDefaultName();
}

function draftFileNameFromDisplay(name) {
  var s = cleanDraftDisplayName(name)
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) s = draftDefaultName();
  return s + ".json";
}

function nativeDateTime(ms) {
  var d = new Date(Number(ms) || Date.now());
  function p(n){ return String(n).padStart(2, "0"); }
  return p(d.getDate()) + "/" + p(d.getMonth()+1) + "/" + d.getFullYear() + " · " + p(d.getHours()) + ":" + p(d.getMinutes());
}

function multiDraftsDirectory(fm) {
  var dir = fm.joinPath(fm.documentsDirectory(), "Simulador_Documentos");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  return dir;
}

function cleanDraftFolderName(name) {
  var s = String(name || "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^\.+|\.+$/g, "")
    .trim();
  return s;
}

function normalizeDraftRelativeDir(value) {
  var raw = String(value || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!raw) return "";
  var parts = raw.split("/");
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    if (!p || p === "." || p === ".." || /[\\:*?"<>|]/.test(p)) throw new Error("Ruta de carpeta no válida");
  }
  return parts.join("/");
}

function draftRelativeDirPath(fm, relativeDir, createIfMissing) {
  var base = multiDraftsDirectory(fm);
  var rel = normalizeDraftRelativeDir(relativeDir);
  if (!rel) return base;
  var parts = rel.split("/");
  var path = base;
  for (var i = 0; i < parts.length; i++) {
    path = fm.joinPath(path, parts[i]);
    if (!fm.fileExists(path)) {
      if (createIfMissing) fm.createDirectory(path, true);
      else throw new Error("La carpeta seleccionada ya no existe");
    }
    if (!fm.isDirectory(path)) throw new Error("La ruta seleccionada no es una carpeta");
  }
  return path;
}

function draftRelativeFileInfo(relativeFile) {
  var raw = String(relativeFile || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!raw) throw new Error("Nombre de simulación no válido");
  var parts = raw.split("/");
  var fileName = parts.pop();
  if (!fileName || !/\.json$/i.test(fileName)) throw new Error("Nombre de simulación no válido");
  for (var i = 0; i < parts.length; i++) {
    if (!parts[i] || parts[i] === "." || parts[i] === ".." || /[\\:*?"<>|]/.test(parts[i])) throw new Error("Ruta de simulación no válida");
  }
  return { relativeDir: parts.join("/"), fileName: fileName, relativeFile: (parts.length ? parts.join("/") + "/" : "") + fileName };
}

function resolveDraftPathFromRelativeFile(fm, relativeFile) {
  var info = draftRelativeFileInfo(relativeFile);
  var dir = draftRelativeDirPath(fm, info.relativeDir, false);
  var existing = fm.listContents(dir);
  if (existing.indexOf(info.fileName) < 0) throw new Error("La simulación seleccionada ya no existe");
  var path = fm.joinPath(dir, info.fileName);
  if (fm.isDirectory(path)) throw new Error("El elemento seleccionado no es una simulación");
  return { path: path, info: info };
}

function draftJoinRelative(dir, name) {
  var d = normalizeDraftRelativeDir(dir);
  return d ? d + "/" + name : name;
}


async function projectInfo(web, title, message) {
  try {
    await web.evaluateJavaScript(
      "window.showProjectInfo && window.showProjectInfo(" +
      JSON.stringify(String(title || "Información")) + "," +
      JSON.stringify(String(message || "")) + ");'ok';"
    );
  } catch (_) {}
}
// 9.1 N18: los errores técnicos pueden contener rutas o nombres. Se muestran causas conocidas sin datos variables.
function n18SafeNativeError(e,fallback){
 var text=String(e&&e.message?e.message:e).trim().replace(/[.]$/,'');
 var safe=['Ruta de carpeta no válida','La carpeta seleccionada ya no existe','La ruta seleccionada no es una carpeta','Nombre de simulación no válido','Ruta de simulación no válida','La simulación seleccionada ya no existe','El elemento seleccionado no es una simulación','No se pudo preparar el estado del expediente','El expediente ha cambiado mientras se guardaba. Vuelve a intentar el guardado','Confirmación de guardado no recibida','Formato de simulación no compatible','Solicitud de apertura no válida','Hay una operación de Documentos pendiente. Revisa Recuperar eliminados antes de continuar','El elemento ya no existe','No es una simulación','Origen no válido','Destino no válido','Origen y destino se solapan','Conflicto en el destino','Copia local no válida','No se pudo verificar la copia de destino','Operación no disponible','No existe una operación verificable','Carpeta modificada durante la operación','Archivo modificado durante la operación','No se pudo retirar el origen','La recuperación ya no está disponible','Copia local no disponible','Ya existe un elemento con el nombre original','La carpeta ya contiene documentos','Alguna simulación seleccionada ya no existe. Actualiza Documentos','Introduce un nombre válido','Ya existe una simulación con ese nombre en esta carpeta','Introduce un nombre válido para la carpeta','Ya existe una carpeta o simulación con ese nombre','La carpeta Inicio no se puede renombrar','La carpeta Inicio no se puede eliminar','La carpeta Inicio no se puede mover','No puedes mover una carpeta dentro de sí misma ni de sus subcarpetas','Ya existe una carpeta o simulación con ese nombre en la carpeta de destino','Hay simulaciones con el mismo nombre','Enlace no autorizado','No se pudo preparar la vista ampliada del gráfico','No se pudo preparar la imagen del gráfico','No se pudo crear la imagen del gráfico','Fotografía no disponible','No se pudo crear la imagen del código QR'];
 if(safe.includes(text))return text;
 if(text.startsWith('Ya existe un elemento o respaldo con ese nombre:')||text.startsWith('Ya existe “'))return 'Ya existe un elemento o respaldo con ese nombre';
 if(/^(?:Registro local incompleto|Marcadores locales contradictorios|Índice local no verificable|Falta el elemento verificado|Contenido cambiado o en conflicto|Contenido incompleto|Auxiliar no verificable|Copia auxiliar de identidad no verificable|Auxiliar nuevo no incluido)/.test(text))return 'No se pudo verificar el registro o sus archivos. Revisa Recuperar eliminados antes de continuar';
 return fallback;
}
async function projectCritical(web,title,message){
 try{await web.evaluateJavaScript("window.showProjectCritical && window.showProjectCritical("+JSON.stringify(String(title||'Aviso'))+","+JSON.stringify(String(message||''))+");'ok';")}catch(_){}
}
async function projectToast(web, message) {
  try {
    await web.evaluateJavaScript(
      "window.showProjectToast && window.showProjectToast(" + JSON.stringify(String(message || "")) + ");'ok';"
    );
  } catch (_) {}
}
async function projectConfirm(web, title, message, confirmText, cancelText) {
  var token = "";
  try {
    token = await web.evaluateJavaScript(
      "window.projectDialogAsk ? window.projectDialogAsk(" +
      JSON.stringify(String(title || "Confirmar")) + "," +
      JSON.stringify(String(message || "")) + "," +
      JSON.stringify(String(confirmText || "Aceptar")) + "," +
      JSON.stringify(String(cancelText || "Cancelar")) + ") : '';"
    );
  } catch (_) { return false; }
  if (!token) return false;
  for (;;) {
    await sleep(120);
    var result = null;
    try { result = await web.evaluateJavaScript("window.projectDialogPoll ? window.projectDialogPoll(" + JSON.stringify(token) + ") : null;"); }
    catch (_) { return false; }
    if (result === true) return true;
    if (result === false) return false;
  }
}

async function projectChoose(web, title, message, choices) {
  var token = "";
  try {
    token = await web.evaluateJavaScript(
      "window.projectDialogChoose ? window.projectDialogChoose(" +
      JSON.stringify(String(title || "Elegir")) + "," +
      JSON.stringify(String(message || "")) + "," +
      JSON.stringify(Array.isArray(choices) ? choices : []) + ") : '';"
    );
  } catch (_) { return ""; }
  if (!token) return "";
  for (;;) {
    await sleep(120);
    var result = null;
    try { result = await web.evaluateJavaScript("window.projectDialogChoicePoll ? window.projectDialogChoicePoll(" + JSON.stringify(token) + ") : null;"); }
    catch (_) { return ""; }
    if (typeof result === "string") return result;
  }
}

async function saveMultiDraft(web, msg) {
  docsGuard();
  var req = {};
  try { req = JSON.parse(msg.payload || "{}"); } catch (_) {}
  var state = req && req.state ? req.state : null;
  if (!state || typeof state !== "object") throw new Error("No se pudo preparar el estado del expediente");

  var suggested = cleanDraftDisplayName(req.suggestedName || "");
  var provided = cleanDraftDisplayName(req.confirmedName || "");
  var displayName = provided;

  if (!displayName) {
    await web.evaluateJavaScript("window.onMultiDraftSaveFailed && window.onMultiDraftSaveFailed();");
    await projectInfo(web, "Nombre pendiente", "Escribe un nombre para guardar la simulación");
    return;
  }
  var sourceFile = String(req.sourceFile || "");
  var sourceInfo = null;
  try { if (sourceFile) sourceInfo = draftRelativeFileInfo(sourceFile); } catch (_) { sourceInfo = null; }
  var sourceBase = sourceInfo ? sourceInfo.fileName.replace(/\.json$/i, "") : "";
  var saveMode=String(req.overwriteMode||'');
  var sameLoadedFile=!!sourceInfo&&saveMode!=='saveAsNew'&&(saveMode==='force'||displayName===sourceBase||draftFileNameFromDisplay(displayName)===sourceInfo.fileName);
  var targetDirRel = sourceInfo ? sourceInfo.relativeDir : "";
  var baseFileName = sameLoadedFile ? sourceInfo.fileName : draftFileNameFromDisplay(displayName);
  var relativeFile = draftJoinRelative(targetDirRel, baseFileName);
  var fm = FileManager.iCloud();
  var dir = draftRelativeDirPath(fm, targetDirRel, true);
  var path = fm.joinPath(dir, baseFileName);

  if (fm.fileExists(path) && !sameLoadedFile) {
    var existingChoice = await projectChoose(web, "Ya existe una simulación", "Ya existe “" + displayName + "”. ¿Quieres sustituirla?", [
      {label:"Sustituir",value:"replace",role:"primary"},
      {label:"Guardar con otro nombre",value:"rename",role:"secondary"},
      {label:"Cancelar",value:"cancel",role:"cancel"}
    ]);
    if (existingChoice === "rename") {
      try { await web.evaluateJavaScript("window.resumeDraftRename && window.resumeDraftRename();'ok';"); } catch (_) {}
      return;
    }
    if (existingChoice !== "replace") {
      try { await web.evaluateJavaScript("window.onMultiDraftSaveFailed && window.onMultiDraftSaveFailed();'ok';"); } catch (_) {}
      return;
    }
  }

  var savedAt = Date.now();
  var bundle = {
    format: "SimuladorRefinanciacionMULTI",
    schemaVersion: 1,
    labVersion: "LAB187",
    projectVersion: PROJECT_VERSION,
    originGolden: "v55",
    name: displayName,
    fileName: relativeFile,
    savedAt: savedAt,
    state: state
  };
  if(fm.fileExists(path))await ensureICloudFile(fm,path);
  if(fm.fileExists(path+'.bak'))await ensureICloudFile(fm,path+'.bak');
  // 8.99: UI must still authorize this exact snapshot; incomplete business data may be saved.
  var writeAuthorized = await web.evaluateJavaScript("window.af99AuthorizeDraftWrite ? window.af99AuthorizeDraftWrite("+JSON.stringify(JSON.stringify(state))+") : false;");
  if(writeAuthorized!==true)throw new Error('El expediente ha cambiado mientras se guardaba. Vuelve a intentar el guardado');
  var complementCopyId='';
  if(state.complements&&sourceInfo&&!sameLoadedFile){
    n20ValidateComplements(state.complements);
    complementCopyId='e-'+String(UUID.string()).toLowerCase();
    if(complementCopyId===state.complements.expedientId)throw Error('No se pudo identificar la copia');
    bundle.state=Object.assign({},state,{complements:Object.assign({},state.complements,{expedientId:complementCopyId})});
  }
  verifiedWrite(fm,path,JSON.stringify(bundle,null,2),validDraft);
  // El archivo previo solo se necesita durante la transacción; en caso de fallo se conserva.
  try { if(fm.fileExists(path+'.bak'))fm.remove(path+'.bak'); } catch (_) {}
  var exitAfterSave = false, cleanAcknowledged = false;
  try {
    var ack=JSON.parse(await web.evaluateJavaScript(
      "JSON.stringify(window.onMultiDraftSaved && window.onMultiDraftSaved(" + JSON.stringify(Object.assign({name:displayName,fileName:relativeFile,savedAt:savedAt},complementCopyId?{complementCopyId:complementCopyId}:{})) + "));"
    ));
    if(!ack||typeof ack.clean!=='boolean')throw Error('Confirmación de guardado no recibida');
    exitAfterSave=!!ack.exit;
    cleanAcknowledged=ack.clean===true;
    if(ack&&ack.clean===true){discardCloseRecovery();try{var emergency=fm.joinPath(fm.documentsDirectory(),"Calculadora_de_Refinanciaciones_9.3/Recuperacion_Close_5.31.json");if(fm.fileExists(emergency))fm.remove(emergency)}catch(_){}}
  } catch (_) {
    try { await web.evaluateJavaScript("window.onMultiDraftSaveFailed && window.onMultiDraftSaveFailed();'ok';"); } catch (_) {}
  }
  if (!cleanAcknowledged) {
    await projectCritical(web,'Guardado no confirmado','El archivo se ha escrito, pero no se ha confirmado el estado de la interfaz. Comprueba los cambios antes de salir');
    return;
  }

  if (!exitAfterSave) await projectToast(web,"Simulación guardada");
}

function draftItemDate(fm, path) {
  var savedAt = 0;
  try { var md = fm.modificationDate(path); if (md) savedAt = md.getTime(); } catch (_) {}
  if (!savedAt) { try { var cd = fm.creationDate(path); if (cd) savedAt = cd.getTime(); } catch (_) {} }
  return savedAt;
}

function listMultiDraftBrowserItems(relativeDir) {
  var fm = FileManager.iCloud();
  var rel = normalizeDraftRelativeDir(relativeDir);
  var dir = draftRelativeDirPath(fm, rel, false);
  var names = fm.listContents(dir);
  var out = [];
  names.forEach(function(name) {
    var path = fm.joinPath(dir, name);
    var isDir = false;
    try { isDir = fm.isDirectory(path); } catch (_) {}
    if (isDir) {
      out.push({ kind:"folder", name:name, relativePath:draftJoinRelative(rel,name), savedAt:0 });
    } else if (/\.json$/i.test(name)) {
      out.push({ kind:"file", fileName:draftJoinRelative(rel,name), name:cleanDraftDisplayName(name.replace(/\.json$/i,"")), savedAt:draftItemDate(fm,path) });
    }
  });
  return { relativeDir: rel, items: out };
}

function searchMultiDraftBrowserItems(query) {
  var fm = FileManager.iCloud();
  var base = multiDraftsDirectory(fm);
  var q = String(query || "").trim().toLocaleLowerCase("es-ES");
  if (!q) return { query:"", items:[] };
  var out = [];
  function matches(text) { return String(text || "").toLocaleLowerCase("es-ES").indexOf(q) >= 0; }
  function walk(path, rel) {
    var names = [];
    try { names = fm.listContents(path); } catch (_) { return; }
    names.forEach(function(name) {
      var p = fm.joinPath(path, name), isDir = false;
      try { isDir = fm.isDirectory(p); } catch (_) {}
      if (isDir) {
        var childRel = draftJoinRelative(rel, name);
        if (matches(name)) {
          out.push({ kind:"folder", name:name, relativePath:childRel, savedAt:draftItemDate(fm,p) });
        }
        walk(p, childRel);
      } else if (/\.json$/i.test(name)) {
        var relativeFile = draftJoinRelative(rel, name);
        var displayName = cleanDraftDisplayName(name.replace(/\.json$/i, ""));
        if (matches(displayName)) {
          out.push({ kind:"file", fileName:relativeFile, name:displayName, savedAt:draftItemDate(fm,p) });
        }
      }
    });
  }
  walk(base, "");
  return { query:String(query || ""), items:out };
}

function listDraftFoldersRecursively() {
  var fm = FileManager.iCloud();
  var base = multiDraftsDirectory(fm);
  var out = [{name:"Simulador_Documentos", relativeDir:"", depth:0}];
  function walk(path, rel, depth) {
    var names = [];
    try { names = fm.listContents(path); } catch (_) { return; }
    names.sort(function(a,b){return String(a).localeCompare(String(b),"es",{sensitivity:"base",numeric:true});});
    names.forEach(function(name) {
      var p = fm.joinPath(path,name), isDir=false;
      try { isDir=fm.isDirectory(p); } catch (_) {}
      if (!isDir) return;
      var childRel = draftJoinRelative(rel,name);
      out.push({name:name, relativeDir:childRel, depth:depth});
      walk(p,childRel,depth+1);
    });
  }
  walk(base,"",1);
  return out;
}

async function openMultiDraftFromBrowser(web, msg) {
  var req = {};
  try { req = JSON.parse(msg.payload || "{}"); } catch (_) {}
  var fileName = String(req.fileName || "");
  var fm = FileManager.iCloud();
  var resolved = resolveDraftPathFromRelativeFile(fm, fileName);
  await ensureICloudFile(fm, resolved.path);
  var bundle,usedBackup=false;try{bundle=JSON.parse(verifiedRead(fm,resolved.path,validDraft))}catch(e){if(!fm.fileExists(resolved.path+'.bak'))throw e;await ensureICloudFile(fm,resolved.path+'.bak');bundle=JSON.parse(verifiedRead(fm,resolved.path+'.bak',validDraft));usedBackup=true}
  if (!bundle || bundle.format !== "SimuladorRefinanciacionMULTI" || !bundle.state) throw new Error("Formato de simulación no compatible");
  bundle.name = cleanDraftDisplayName(resolved.info.fileName.replace(/\.json$/i, ""));
  bundle.fileName = resolved.info.relativeFile;
  var restored=false;
  if(!Number.isSafeInteger(req.requestId)||req.requestId<=0)throw Error('Solicitud de apertura no válida');
  try {restored=await web.evaluateJavaScript("window.rhiRestoreDocumentOpen ? window.rhiRestoreDocumentOpen("+JSON.stringify(req.requestId)+","+JSON.stringify(bundle)+") : false;");}
  catch(e){ // La restauración pudo ejecutarse aunque se perdiera su respuesta.
    try{restored=await web.evaluateJavaScript("window.rhiDocumentOpenResult("+JSON.stringify(req.requestId)+");");}catch(_){return false}
  }
  if (restored !== true) return false;
  if(usedBackup)await projectToast(web,'Se ha abierto la última copia válida del expediente');
  if(req.discardPrevious===true)discardCloseRecovery(true);
  return true;
}

// 8.71: confirmar la presentación del aviso tras el retorno. Si falla el puente,
// avisar de forma nativa sin afirmar que los datos se han conservado.
async function finishDraftBrowserOpen(web,opened,id){
  // Reintento idempotente. Si se pierde toda confirmación, el siguiente ciclo libre reconcilia.
  if(!Number.isSafeInteger(id)||id<=0)return;
  var received=false;
  for(var i=0;i<2;i++)try{var ack=await web.evaluateJavaScript('window.onMultiDraftOpenFinished && window.onMultiDraftOpenFinished('+JSON.stringify(opened)+',true,'+JSON.stringify(id)+');');received=true;if(ack===true)return}catch(_){}
  // Mantener el aviso nativo de respaldo de 8.71 si el puente no responde en absoluto.
  // No afirmar rechazo ni conservación cuando el resultado puede ser desconocido.
  if(!opened&&!received)try{var a=new Alert();a.title='No se pudo confirmar la apertura';a.message='No se ha podido confirmar el resultado de la apertura. No se ha iniciado otra apertura';a.addAction('Aceptar');await a.presentAlert();try{await web.evaluateJavaScript('window.onMultiDraftOpenFinished && window.onMultiDraftOpenFinished(false,false,'+JSON.stringify(id)+');')}catch(_){}}catch(_){}
}

// ALM.D01-D02: registros locales nuevos. No se toca el almacén histórico de iCloud.
var documentsUndoStack=[],documentsBefore=null,documentsUndoSeq=0;
function docsStore(create){var f=FileManager.local(),p=f.joinPath(f.libraryDirectory(),'Calculadora_Recuperacion_Documentos_v1');if(create&&!f.fileExists(p))f.createDirectory(p,true);return {fm:f,path:p}}
function docsPath(fm,rel){if(!rel||normalizeDraftRelativeDir(rel)!==rel)throw Error('Ruta de documento no válida');return fm.joinPath(multiDraftsDirectory(fm),rel)}
function docsParent(rel){return rel.split('/').slice(0,-1).join('/')}
function docsDigest(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return s.length+':'+(h>>>0).toString(16)}
function docsPutText(fm,p,s){if(fm.fileExists(p))throw Error('Registro de recuperación ya existente');fm.writeString(p,s);if(fm.readString(p)!==s)throw Error('No se pudo verificar el registro local')}
function docsBytes(fm,p){var d=fm.read(p);if(!d)throw Error('No se pudo leer el archivo');return d.toBase64String()}
async function docsCloudBytes(fm,p){await ensureICloudFile(fm,p);return docsBytes(fm,p)}
function docsSlot(st,id){if(!/^[0-9]+-[0-9]+-[0-9]+$/.test(String(id)))throw Error('Identificador de recuperación no válido');return st.fm.joinPath(st.path,id)}
function docsReadReady(st,id){var f=st.fm,dir=docsSlot(st,id),markers=[],seen=false;for(var n of ['ready','ready.bak']){var p=f.joinPath(dir,n);if(!f.fileExists(p))continue;seen=true;try{var v=JSON.parse(f.readString(p));if(v.digest&&v.summaryDigest)markers.push(v)}catch(_){}}if(!seen)return null;if(!markers.length)throw Error('Registro local incompleto: '+id);if(markers.length===2&&JSON.stringify(markers[0])!==JSON.stringify(markers[1]))throw Error('Marcadores locales contradictorios: '+id);return markers[0]}
function docsSummary(st,id,marker){var f=st.fm,p=f.joinPath(docsSlot(st,id),'summary.json'),raw=f.readString(p);if(!marker||docsDigest(raw)!==marker.summaryDigest)throw Error('Índice local no verificable: '+id);var v=JSON.parse(raw);if(v.id!==id||!Array.isArray(v.roots))throw Error('Índice local no válido');return v}
function docsReadJournal(st,id){var f=st.fm,dir=docsSlot(st,id),ready=docsReadReady(st,id);if(!ready)return null;var raw=f.readString(f.joinPath(dir,'record.json'));if(ready.digest!==docsDigest(raw))throw Error('Registro local incompleto o alterado: '+id);docsSummary(st,id,ready);var j=JSON.parse(raw);if(j.id!==id||j.schema!==1||!['move','delete','restore'].includes(j.kind)||!Array.isArray(j.roots)||!j.roots.length)throw Error('Registro local no válido');return j}
function docsDone(st,id){var f=st.fm,p=f.joinPath(docsSlot(st,id),'done.json');if(!f.fileExists(p))return null;try{var v=JSON.parse(f.readString(p));if(v.id!==id||!['move','delete','restore'].includes(v.kind)||!v.digest||!v.summaryDigest)throw Error('Resultado local incompleto');return v}catch(e){if(docsReadReady(st,id)&&f.fileExists(f.joinPath(docsSlot(st,id),'record.json')))return null;throw e}}
function docsEntries(){var st=docsStore(false),out=[];if(!st.fm.fileExists(st.path))return out;for(var id of st.fm.listContents(st.path).sort()){if(!/^[0-9]+-[0-9]+-[0-9]+$/.test(id))continue;try{var done=docsDone(st,id),ready=docsReadReady(st,id);if(done&&ready&&done.digest!==ready.digest)throw Error('Resultado no coincide con registro');if(done||ready)out.push({id:id,done:done,j:docsSummary(st,id,done||ready)})}catch(e){out.push({id:id,error:cleanErrorText(e)})}}return out}
function docsPending(){return docsEntries().filter(x=>x.error||!x.done)}
function docsGuard(){if(docsPending().length)throw Error('Hay una operación de Documentos pendiente. Revisa Recuperar eliminados antes de continuar')}
function docsNameConflict(fm,rel){var p=docsPath(fm,rel);return fm.fileExists(p)||fm.fileExists(p+'.bak')||fm.fileExists(p+'.tmp')}
function docsMakeParent(fm,rel,allow){var parent=docsParent(rel);return draftRelativeDirPath(fm,parent,!!allow)}
async function docsSnapshot(fm,rel){var nodes=[];async function walk(p,sub){if(!fm.fileExists(p))throw Error('El elemento ya no existe');if(fm.isDirectory(p)){nodes.push({rel:sub,dir:true,modifiedAt:draftItemDate(fm,p)});for(var n of fm.listContents(p).sort()){if(!n||n==='.'||n==='..'||/[\\/:*?"<>|]/.test(n))throw Error('Nombre de archivo auxiliar no compatible');await walk(fm.joinPath(p,n),sub?sub+'/'+n:n)}}else nodes.push({rel:sub,dir:false,modifiedAt:draftItemDate(fm,p),data:await docsCloudBytes(fm,p)})}await walk(docsPath(fm,rel),'');return nodes}
function docsNodePath(fm,root,node){return docsPath(fm,root+(node.rel?'/'+node.rel:''))}
async function docsCheckSubset(fm,root,nodes,complete){var p=docsPath(fm,root);if(!fm.fileExists(p)){if(complete)throw Error('Falta el elemento verificado: '+root);return}var current=await docsSnapshot(fm,root),expected=new Map(nodes.map(n=>[n.rel,n]));for(var n of current){var e=expected.get(n.rel);if(!e||e.dir!==n.dir||(!n.dir&&n.data!==e.data))throw Error('Contenido cambiado o en conflicto: '+root)}if(complete&&current.length!==nodes.length)throw Error('Contenido incompleto: '+root)}
function docsBundle(raw){try{var d=JSON.parse(raw);validDraft(d);return d}catch(_){return null}}
function docsTraceId(d){return String(d&&d.state&&d.state.primarySimulation&&d.state.primarySimulation.trace&&d.state.primarySimulation.trace.simulationId||'')}
// La coincidencia del nombre no acredita identidad. Copias no verificables permanecen intactas.
async function docsFileGroup(fm,from,to){var main=await docsSnapshot(fm,from);if(main[0].dir)throw Error('No es una simulación');var group=[{from:from,to:to,nodes:main}],p=docsPath(fm,from),a=docsBundle(fm.readString(p));for(var suffix of ['.bak','.tmp']){if(!fm.fileExists(p+suffix))continue;var nodes=await docsSnapshot(fm,from+suffix);if(nodes[0].dir)throw Error('Auxiliar no verificable: '+from+suffix);var same=nodes[0].data===main[0].data,b=docsBundle(fm.readString(p+suffix)),id=docsTraceId(a);if(!same&&!(a&&b&&id&&id===docsTraceId(b)&&a.fileName&&a.fileName===b.fileName&&a.name===b.name))throw Error('Copia auxiliar de identidad no verificable: '+from+suffix+'. Se conserva sin modificar');group.push({from:from+suffix,to:to===null?null:to+suffix,nodes:nodes,aux:suffix})}return group}
function docsValidatePlan(j){var src=new Set(),dst=new Set();for(var r of j.roots){if(r.from!==null){if(!r.from||normalizeDraftRelativeDir(r.from)!==r.from||src.has(r.from))throw Error('Origen no válido');src.add(r.from)}if(r.to!==null){if(!r.to||normalizeDraftRelativeDir(r.to)!==r.to||dst.has(r.to))throw Error('Destino no válido');dst.add(r.to)}if(!Array.isArray(r.nodes)||!r.nodes.length||r.nodes[0].rel!=='')throw Error('Contenido no válido');var seen=new Set();for(var n of r.nodes){if(typeof n.rel!=='string'||(n.rel&&normalizeDraftRelativeDir(n.rel)!==n.rel)||seen.has(n.rel)||typeof n.dir!=='boolean'||(!n.dir&&typeof n.data!=='string'))throw Error('Contenido no válido');seen.add(n.rel)}}for(var a of src)for(var b of dst)if(a===b||a.startsWith(b+'/')||b.startsWith(a+'/'))throw Error('Origen y destino se solapan')}
async function docsStart(kind,roots,archiveId){docsGuard();if(!roots.length)return null;var fm=FileManager.iCloud(),st=docsStore(true),id;do{id=Date.now()+'-'+(++documentsUndoSeq)+'-'+Math.floor(Math.random()*1e9)}while(st.fm.fileExists(docsSlot(st,id)));var j={schema:1,id:id,kind:kind,date:Date.now(),archiveId:archiveId||null,roots:roots};docsValidatePlan(j);for(var r of roots){if(r.from!==null)await docsCheckSubset(fm,r.from,r.nodes,true);if(r.to!==null&&docsNameConflict(fm,r.to))throw Error('Ya existe un elemento o respaldo con ese nombre: '+r.to)}var dir=docsSlot(st,id);st.fm.createDirectory(dir,true);var raw=JSON.stringify(j),summary=JSON.stringify({id:id,kind:kind,date:j.date,archiveId:j.archiveId,roots:roots.map(r=>({from:r.from,to:r.to,aux:r.aux||null,nodes:[{dir:r.nodes[0].dir,modifiedAt:r.nodes[0].modifiedAt}]}))});docsPutText(st.fm,st.fm.joinPath(dir,'record.json'),raw);docsPutText(st.fm,st.fm.joinPath(dir,'summary.json'),summary);var ready=JSON.stringify({digest:docsDigest(raw),summaryDigest:docsDigest(summary)});docsPutText(st.fm,st.fm.joinPath(dir,'ready'),ready);docsPutText(st.fm,st.fm.joinPath(dir,'ready.bak'),ready);return docsApply(id)}
async function docsCopyRoot(fm,root,nodes,allowParent){docsMakeParent(fm,root,allowParent);for(var n of nodes){var p=docsNodePath(fm,root,n);if(fm.fileExists(p)){if(n.dir!==fm.isDirectory(p)||(!n.dir&&await docsCloudBytes(fm,p)!==n.data))throw Error('Conflicto en el destino');continue}if(n.dir)fm.createDirectory(p,true);else{var data=Data.fromBase64String(n.data);if(!data)throw Error('Copia local no válida');fm.write(p,data);if(await docsCloudBytes(fm,p)!==n.data)throw Error('No se pudo verificar la copia de destino')}}await docsCheckSubset(fm,root,nodes,true)}
function docsFinish(st,j,rescued){var f=st.fm,dir=docsSlot(st,j.id),ready=docsReadReady(st,j.id),p=f.joinPath(dir,'done.json'),marker={id:j.id,kind:j.kind,archiveId:j.archiveId,digest:ready.digest,summaryDigest:ready.summaryDigest,date:Date.now(),rescued:!!rescued};if(f.fileExists(p)){if(docsDone(st,j.id))return;var raw=docsBytes(f,p),q=f.joinPath(dir,'done.invalid-'+Date.now());while(f.fileExists(q))q+='-1';f.write(q,Data.fromBase64String(raw));if(docsBytes(f,q)!==raw)throw Error('Resultado anterior no verificable');f.remove(p)}docsPutText(f,p,JSON.stringify(marker));
 // No se purgan eliminaciones ni rescates. Sólo se retira la copia temporal de un traslado/restauración ya comprobado.
 if(j.kind!=='delete'&&!rescued){try{for(var n of ['ready','ready.bak','record.json']){var q=f.joinPath(dir,n);if(f.fileExists(q))f.remove(q)}}catch(_){}}
}
function docsRescuePlan(st,j){var p=st.fm.joinPath(docsSlot(st,j.id),'rescue.json');if(!st.fm.fileExists(p))return null;var raw=st.fm.readString(p),plan=JSON.parse(raw);if(plan.id!==j.id||plan.digest!==docsReadReady(st,j.id).digest||typeof plan.folder!=='string'||normalizeDraftRelativeDir(plan.folder)!==plan.folder||plan.folder.includes('/')||!plan.folder.startsWith('Recuperación '))throw Error('Plan de rescate no verificable');return plan}
async function docsSalvage(id){var st=docsStore(false),j=docsReadJournal(st,id),fm=FileManager.iCloud();if(!j||docsDone(st,id))throw Error('Operación no disponible');docsValidatePlan(j);var plan=docsRescuePlan(st,j);if(!plan){var folder='Recuperación '+id,seq=0;while(docsNameConflict(fm,folder))folder='Recuperación '+id+'-'+(++seq);plan={id:id,digest:docsReadReady(st,id).digest,folder:folder};docsPutText(st.fm,st.fm.joinPath(docsSlot(st,id),'rescue.json'),JSON.stringify(plan))}
 // Mantener los originales y destinos parciales. Recuperar la copia en una carpeta nueva conservando rutas y auxiliares.
 var roots=j.roots.map(r=>({to:plan.folder+'/'+(r.from||r.to),nodes:r.nodes}));for(var r of roots){await docsCheckSubset(fm,r.to,r.nodes,false);if(!r.nodes[0].dir&&!/\.(?:bak|tmp)$/.test(r.to))for(var suffix of ['.bak','.tmp'])if(fm.fileExists(docsPath(fm,r.to+suffix))&&!roots.some(x=>x.to===r.to+suffix))throw Error('Auxiliar nuevo en el destino de rescate')}for(var r of roots)await docsCopyRoot(fm,r.to,r.nodes,true);docsFinish(st,j,true);return plan.folder}
async function docsApply(id){var st=docsStore(false),j=docsReadJournal(st,id),fm=FileManager.iCloud();if(!j)throw Error('No existe una operación verificable');docsValidatePlan(j);if(docsDone(st,id))return j;if(docsRescuePlan(st,j)){await docsSalvage(id);return j}
 // Comprobar todos los orígenes y destinos antes de cualquier retirada. Los subconjuntos exactos permiten reanudar una interrupción.
 for(var r of j.roots){if(r.from!==null)await docsCheckSubset(fm,r.from,r.nodes,false);if(r.to!==null)await docsCheckSubset(fm,r.to,r.nodes,false);if(!r.aux&&!r.nodes[0].dir){for(var suffix of ['.bak','.tmp']){for(var side of ['from','to']){var base=r[side];if(base&&fm.fileExists(docsPath(fm,base+suffix))&&!j.roots.some(x=>x[side]===base+suffix))throw Error('Auxiliar nuevo no incluido en la operación: '+base+suffix)}}}}
 for(var r of j.roots){if(r.to===null)continue;var source=r.from===null?null:docsPath(fm,r.from),dest=docsPath(fm,r.to);if(j.kind==='move'&&source&&fm.fileExists(source)&&!fm.fileExists(dest)){var pristine=false;try{await docsCheckSubset(fm,r.from,r.nodes,true);pristine=true}catch(_){}if(pristine){docsMakeParent(fm,r.to,false);docsReadJournal(st,id);if(fm.fileExists(dest))throw Error('Conflicto en el destino');fm.move(source,dest);await docsCheckSubset(fm,r.to,r.nodes,true);continue}}await docsCopyRoot(fm,r.to,r.nodes,j.kind==='restore')}
 // Volver a verificar la copia local antes de retirar un origen; nunca borrar árboles de forma recursiva.
 docsReadJournal(st,id);for(var r of j.roots){if(r.from===null)continue;await docsCheckSubset(fm,r.from,r.nodes,false);for(var n of r.nodes.slice().reverse()){var p=docsNodePath(fm,r.from,n);if(!fm.fileExists(p))continue;if(n.dir){if(!fm.isDirectory(p)||fm.listContents(p).length)throw Error('Carpeta modificada durante la operación')}else if(fm.isDirectory(p)||await docsCloudBytes(fm,p)!==n.data)throw Error('Archivo modificado durante la operación');fm.remove(p);if(fm.fileExists(p))throw Error('No se pudo retirar el origen')}}
 for(var r of j.roots)if(r.to!==null)await docsCheckSubset(fm,r.to,r.nodes,true);docsFinish(st,j,false);return j
}
function docsRecoverable(){var entries=docsEntries(),restored=new Set(entries.filter(x=>x.done&&x.done.kind==='restore').map(x=>x.done.archiveId));return entries.filter(x=>x.error||!x.done||(x.j&&x.j.kind==='delete'&&!x.done.rescued&&!restored.has(x.id))).sort((a,b)=>b.id.localeCompare(a.id))}
async function docsRestore(id,rename){var item=docsRecoverable().find(x=>x.id===id);if(!item||item.error||!item.done||!item.j||item.j.kind!=='delete')throw Error('La recuperación ya no está disponible');var fm=FileManager.iCloud(),roots=[],names=new Map(),used=new Set(),full=docsReadJournal(docsStore(false),id);if(!full)throw Error('Copia local no disponible');for(var r of full.roots){var dest=r.from;if(r.aux){var original=r.from.slice(0,-r.aux.length);if(!names.has(original))throw Error('Relación de respaldo no válida');dest=names.get(original)+r.aux}else{var base=dest,ext=r.nodes[0].dir?'':'.json',stem=ext?base.slice(0,-ext.length):base,seq=0;if(docsNameConflict(fm,dest)||used.has(dest)){if(!rename)throw Error('Ya existe un elemento con el nombre original');do{dest=stem+' (recuperado '+(++seq)+')'+ext}while(docsNameConflict(fm,dest)||used.has(dest))}names.set(r.from,dest)}used.add(dest);roots.push({from:null,to:dest,nodes:r.nodes,aux:r.aux||null})}return docsStart('restore',roots,id)}
async function docsRecordAction(web,j,entries){if(!j&&!entries.length)return;documentsUndoStack.push({id:j&&j.id,kind:j&&j.kind,entries:entries,before:documentsBefore,after:null});await web.evaluateJavaScript("window.setDocumentsUndoAvailable(true);'ok';")}
async function documentsRecordUndo(web,entries){return docsRecordAction(web,null,entries)}
async function documentsMutation(web,msg,fn){docsGuard();var len=documentsUndoStack.length;try{documentsBefore=JSON.parse(await web.evaluateJavaScript('JSON.stringify(window.documentsUndoContext())'))}catch(_){documentsBefore=null}try{await fn(web,msg)}finally{if(documentsUndoStack.length>len){try{documentsUndoStack[documentsUndoStack.length-1].after=JSON.parse(await web.evaluateJavaScript('JSON.stringify(window.documentsUndoContext())'))}catch(_){}}documentsBefore=null}}
async function undoDocumentsAction(web){docsGuard();var action=documentsUndoStack[documentsUndoStack.length-1];if(!action)return;var fm=FileManager.iCloud();if(action.kind==='delete')await docsRestore(action.id,false);else{var roots=[];for(var e of action.entries){if(!e.to){if(fm.listContents(docsPath(fm,e.from)).length)throw Error('La carpeta ya contiene documentos');roots.push({from:e.from,to:null,nodes:await docsSnapshot(fm,e.from)})}else if(e.folder)roots.push({from:e.from,to:e.to,nodes:await docsSnapshot(fm,e.from)});else roots.push(...await docsFileGroup(fm,e.from,e.to))}await docsStart(action.kind?'move':'delete',roots)}documentsUndoStack.pop();await web.evaluateJavaScript("window.setDocumentsUndoAvailable("+!!documentsUndoStack.length+");window.onDocumentsUndoCompleted("+JSON.stringify({before:action.before,after:action.after})+");'ok';")}
async function docsRecoveryBrowser(web){var entries=docsRecoverable(),legacy=FileManager.iCloud(),legacyPath=legacy.joinPath(legacy.documentsDirectory(),'Calculadora_Deshacer_Documentos'),legacyCount=null;try{if(legacy.fileExists(legacyPath))legacyCount=legacy.listContents(legacyPath).length}catch(_){}var offset=0;while(true){var choices=entries.slice(offset,offset+5).map(x=>({label:x.error?'Registro pendiente de revisión '+x.id:(x.done?'Recuperar: ':'Continuar: ')+x.j.roots.filter(r=>!r.aux).map(r=>r.from||r.to).join(', ').slice(0,100)+' · '+nativeDateTime(x.j.date),value:x.id,role:'secondary'}));if(offset>0)choices.push({label:'Anterior',value:'prev',role:'secondary'});if(offset+5<entries.length)choices.push({label:'Siguiente',value:'next',role:'secondary'});choices.push({label:'Cerrar',value:'cancel',role:'cancel'});var note=(entries.length?'Selecciona una operación. Los expedientes nuevos se conservan en este dispositivo.':'No hay recuperaciones nuevas')+(legacyCount===null?'':'\n\nAlmacén histórico sin modificar: '+legacyCount+' elementos directos. Pendiente de revisión separada.');var pick=await projectChoose(web,'Recuperar eliminados',note,choices);if(!pick||pick==='cancel')return;if(pick==='prev'){offset-=5;continue}if(pick==='next'){offset+=5;continue}var item=entries.find(x=>x.id===pick),changes=[];if(!item)return;if(item.error)throw Error(item.error+'. Se conserva el registro sin modificar');if(!item.done){var action=await projectChoose(web,'Operación interrumpida','Puedes continuar si no hay conflictos o conservar una copia en una nueva carpeta de Documentos sin retirar los archivos actuales',[{label:'Continuar operación',value:'resume',role:'primary'},{label:'Rescatar copia sin sobrescribir',value:'rescue',role:'secondary'},{label:'Cancelar',value:'cancel',role:'cancel'}]);if(action==='resume'){await docsApply(item.id);var done=docsDone(docsStore(false),item.id);if(done&&!done.rescued&&item.j.kind!=='restore')changes=item.j.roots.filter(r=>!r.aux).map(r=>({from:r.from,to:r.to,folder:r.nodes[0].dir}))}else if(action==='rescue'){if(!await projectConfirm(web,'Rescatar copia','Se creará una carpeta nueva. Los archivos actuales no se eliminarán ni sustituirán','Rescatar','Cancelar'))return;await docsSalvage(item.id)}else return}else{var fm=FileManager.iCloud(),conflict=item.j.roots.some(r=>docsNameConflict(fm,r.from));if(!await projectConfirm(web,'Recuperar expediente',conflict?'Existe un elemento con el nombre original. Se recuperará con un nombre distinto, sin sustituir el existente':'Se recuperará en la ubicación original, recreando la carpeta si es necesario','Recuperar','Cancelar'))return;await docsRestore(item.id,conflict)}if(item.done)documentsUndoStack=documentsUndoStack.filter(a=>a.id!==item.id);else documentsUndoStack=[];await web.evaluateJavaScript("window.setDocumentsUndoAvailable("+!!documentsUndoStack.length+");window.onDocumentsRecoveryCompleted && window.onDocumentsRecoveryCompleted("+JSON.stringify(changes)+");'ok';");return}}

async function deleteMultiDraftsFromBrowser(web, msg) {
  var req = {};
  try { req = JSON.parse(msg.payload || "{}"); } catch (_) {}
  var requested = Array.isArray(req.fileNames) ? req.fileNames.map(String) : [];
  var unique = [];
  requested.forEach(function(n){ if (unique.indexOf(n) < 0) unique.push(n); });
  if (!unique.length) return;

  var fm = FileManager.iCloud();
  var valid = [];
  unique.forEach(function(relativeFile) {
    try {
      var r = resolveDraftPathFromRelativeFile(fm, relativeFile);
      valid.push({ fileName:r.info.relativeFile, path:r.path, name:cleanDraftDisplayName(r.info.fileName.replace(/\.json$/i,"")) });
    } catch (_) {}
  });
  if (!valid.length || valid.length!==unique.length) throw new Error("Alguna simulación seleccionada ya no existe. Actualiza Documentos");

  var deleteTitle = valid.length === 1 ? "Eliminar simulación" : "Eliminar simulaciones";
  var deleteMessage = valid.length === 1 ? "¿Eliminar “" + valid[0].name + "”?" : "¿Eliminar las " + valid.length + " simulaciones seleccionadas?\n\nPodrás deshacer esta acción.";
  var deleteButton = valid.length === 1 ? "Eliminar" : "Eliminar " + valid.length;
  if (!(await projectConfirm(web, deleteTitle, deleteMessage, deleteButton, "Cancelar"))) return;

  var removed = [],roots=[];
  for(var item of valid){roots.push(...await docsFileGroup(fm,item.fileName,null));removed.push(item.fileName)}
  var j=await docsStart("delete",roots);await docsRecordAction(web,j,[]);
  await web.evaluateJavaScript("window.onDocumentsDeleted && window.onDocumentsDeleted(" + JSON.stringify(removed) + ");'ok';");
}

async function renameMultiDraftFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var relativeFile=String(req.fileName||""), newName=cleanDraftDisplayName(req.newName||"");
  if (!newName) throw new Error("Introduce un nombre válido");
  var fm=FileManager.iCloud(), r=resolveDraftPathFromRelativeFile(fm,relativeFile);
  var newBase=draftFileNameFromDisplay(newName), newRelative=draftJoinRelative(r.info.relativeDir,newBase);
  if (newRelative===r.info.relativeFile) return;
  var dir=draftRelativeDirPath(fm,r.info.relativeDir,false), dest=fm.joinPath(dir,newBase);
  if (fm.fileExists(dest)) throw new Error("Ya existe una simulación con ese nombre en esta carpeta");
  var j=await docsStart("move",await docsFileGroup(fm,r.info.relativeFile,newRelative));
  await docsRecordAction(web,j,[{from:newRelative,to:r.info.relativeFile}]);
  await web.evaluateJavaScript("window.onDocumentRenamed && window.onDocumentRenamed("+JSON.stringify({oldFileName:r.info.relativeFile,newFileName:newRelative,newName:newName})+");'ok';");
}

async function createDraftFolderFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var parent=normalizeDraftRelativeDir(req.relativeDir||""), name=cleanDraftFolderName(req.name||"");
  if (!name) throw new Error("Introduce un nombre válido para la carpeta");
  var fm=FileManager.iCloud(), dir=draftRelativeDirPath(fm,parent,false), path=fm.joinPath(dir,name);
  if (fm.fileExists(path)) throw new Error("Ya existe una carpeta o simulación con ese nombre");
  fm.createDirectory(path,true);
  await documentsRecordUndo(web,[{from:draftJoinRelative(parent,name),folder:true}]);
  await web.evaluateJavaScript("window.onDocumentFolderCreated && window.onDocumentFolderCreated("+JSON.stringify({name:name,relativeDir:draftJoinRelative(parent,name)})+");'ok';");
}

function draftFolderContentsCount(fm, path) {
  var counts={files:0,folders:0};
  function walk(dir) {
    var names=[];
    try { names=fm.listContents(dir); } catch (_) { return; }
    names.forEach(function(name){
      var p=fm.joinPath(dir,name), isDir=false;
      try { isDir=fm.isDirectory(p); } catch (_) {}
      if (isDir) { counts.folders++; walk(p); }
      else if (/\.json$/i.test(name)) counts.files++;
    });
  }
  walk(path);
  return counts;
}

async function renameDraftFolderFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var oldRel=normalizeDraftRelativeDir(req.relativeDir||""), newName=cleanDraftFolderName(req.newName||"");
  if (!oldRel) throw new Error("La carpeta Inicio no se puede renombrar");
  if (!newName) throw new Error("Introduce un nombre válido para la carpeta");
  var parts=oldRel.split("/"), oldName=parts.pop(), parent=parts.join("/");
  if (newName===oldName) return;
  var fm=FileManager.iCloud(), source=draftRelativeDirPath(fm,oldRel,false), parentPath=draftRelativeDirPath(fm,parent,false), dest=fm.joinPath(parentPath,newName);
  if (fm.fileExists(dest)) throw new Error("Ya existe una carpeta o simulación con ese nombre");
  var newRel=draftJoinRelative(parent,newName);
  var j=await docsStart("move",[{from:oldRel,to:newRel,nodes:await docsSnapshot(fm,oldRel)}]);
  await docsRecordAction(web,j,[{from:newRel,to:oldRel,folder:true}]);
  await web.evaluateJavaScript("window.onDocumentFolderRenamed && window.onDocumentFolderRenamed("+JSON.stringify({oldRelativeDir:oldRel,newRelativeDir:newRel,newName:newName})+");'ok';");
}

async function deleteDraftFolderFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var rel=normalizeDraftRelativeDir(req.relativeDir||"");
  if (!rel) throw new Error("La carpeta Inicio no se puede eliminar");
  var fm=FileManager.iCloud(), path=draftRelativeDirPath(fm,rel,false), name=rel.split("/").pop(), counts=draftFolderContentsCount(fm,path);
  var folderMessage;
  if (counts.files||counts.folders) {
    var details=[];
    if (counts.files) details.push(counts.files+" "+(counts.files===1?"simulación":"simulaciones"));
    if (counts.folders) details.push(counts.folders+" "+(counts.folders===1?"subcarpeta":"subcarpetas"));
    folderMessage="¿Eliminar “"+name+"” y todo su contenido?\n\nContiene "+details.join(" y ")+". Podrás deshacer esta acción.";
  } else {
    folderMessage="¿Eliminar la carpeta “"+name+"”?\n\nPodrás deshacer esta acción.";
  }
  if (!(await projectConfirm(web,"Eliminar carpeta",folderMessage,"Eliminar carpeta","Cancelar"))) return;
  if (fm.fileExists(path)) {var j=await docsStart("delete",[{from:rel,to:null,nodes:await docsSnapshot(fm,rel)}]);await docsRecordAction(web,j,[])}
  await web.evaluateJavaScript("window.onDocumentFolderDeleted && window.onDocumentFolderDeleted("+JSON.stringify(rel)+");'ok';");
}

async function moveDraftFolderFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var sourceRel=normalizeDraftRelativeDir(req.relativeDir||""), destination=normalizeDraftRelativeDir(req.destinationDir||"");
  if (!sourceRel) throw new Error("La carpeta Inicio no se puede mover");
  if (destination===sourceRel || destination.indexOf(sourceRel+"/")===0) throw new Error("No puedes mover una carpeta dentro de sí misma ni de sus subcarpetas");
  var sourceParent=normalizeDraftRelativeDir(sourceRel.split("/").slice(0,-1).join("/"));
  if (destination===sourceParent) return;
  var name=sourceRel.split("/").pop(), fm=FileManager.iCloud();
  var source=draftRelativeDirPath(fm,sourceRel,false), destDir=draftRelativeDirPath(fm,destination,false), dest=fm.joinPath(destDir,name);
  if (fm.fileExists(dest)) throw new Error("Ya existe una carpeta o simulación con ese nombre en la carpeta de destino");
  var newRel=draftJoinRelative(destination,name);
  var j=await docsStart("move",[{from:sourceRel,to:newRel,nodes:await docsSnapshot(fm,sourceRel)}]);
  await docsRecordAction(web,j,[{from:newRel,to:sourceRel,folder:true}]);
  await web.evaluateJavaScript("window.onDocumentFolderMoved && window.onDocumentFolderMoved("+JSON.stringify({oldRelativeDir:sourceRel,newRelativeDir:newRel})+");'ok';");
}

async function moveMultiDraftsFromBrowser(web, msg) {
  var req={}; try{req=JSON.parse(msg.payload||"{}");}catch(_){}
  var requested=Array.isArray(req.fileNames)?req.fileNames.map(String):[], destination=normalizeDraftRelativeDir(req.destinationDir||"");
  var unique=[]; requested.forEach(function(n){if(unique.indexOf(n)<0)unique.push(n);});
  if (!unique.length) return;
  var fm=FileManager.iCloud(), destDir=draftRelativeDirPath(fm,destination,false), moves=[];
  unique.forEach(function(relativeFile){
    var r=resolveDraftPathFromRelativeFile(fm,relativeFile), newRelative=draftJoinRelative(destination,r.info.fileName), destPath=fm.joinPath(destDir,r.info.fileName);
    if (newRelative===r.info.relativeFile) return;
    if (fm.fileExists(destPath)) throw new Error("Ya existe “"+r.info.fileName.replace(/\.json$/i,"")+"” en la carpeta de destino");
    moves.push({oldFileName:r.info.relativeFile,newFileName:newRelative,source:r.path,dest:destPath});
  });
  var roots=[],inverse=[];var dests=new Set();
  for(var m of moves){if(dests.has(m.dest))throw Error('Hay simulaciones con el mismo nombre');dests.add(m.dest);roots.push(...await docsFileGroup(fm,m.oldFileName,m.newFileName));inverse.push({from:m.newFileName,to:m.oldFileName})}
  var j=await docsStart('move',roots);await docsRecordAction(web,j,inverse);
  await web.evaluateJavaScript("window.onDocumentsMoved && window.onDocumentsMoved("+JSON.stringify(moves.map(function(m){return {oldFileName:m.oldFileName,newFileName:m.newFileName};}))+ ");'ok';");
}

async function openMultiDraft(web) {
  await web.evaluateJavaScript("window.openDocumentsBrowser && window.openDocumentsBrowser();'ok';");
}

function downloadsBookmarkTarget() {
  var fm = FileManager.local();
  if (!fm.bookmarkExists("Descargas")) {
    throw new Error("Para guardar automáticamente en Archivos > Descargas, crea una sola vez en los ajustes de Scriptable un marcador de archivos llamado “Descargas” apuntando a esa carpeta");
  }
  var dir = fm.bookmarkedPath("Descargas");
  if (!dir || !fm.fileExists(dir) || !fm.isDirectory(dir)) {
    throw new Error("El marcador “Descargas” no apunta a una carpeta disponible");
  }
  return { fm: fm, dir: dir };
}

function safePagePdfFilename(name) {
  var s = String(name || "Documento.pdf")
    .replace(/[\\/:*?\"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (!/\.pdf$/i.test(s)) s += ".pdf";
  return s || "Documento.pdf";
}

function professionalConfigStore(){var f=FileManager.local();return {fm:f,path:f.joinPath(f.documentsDirectory(),'Calculadora_de_Refinanciaciones_Configuracion.json')}}
function cleanProfessionalConfig(c){c=c||{};var p={name:String(c.name||'').trim(),email:String(c.email||'').trim(),phone:String(c.phone||'').trim(),province:String(c.province||''),team:String(c.team||''),vcard:String(c.vcard||'')};if(Object.prototype.hasOwnProperty.call(c,'surname'))p.surname=String(c.surname||'').trim();if(p.name.length>160||(p.surname||'').length>160||p.email.length>254||p.phone.length>40||p.vcard.length>2500)throw Error('Datos demasiado largos');if(p.province&&!/^(0[1-9]|[1-4][0-9]|5[0-2])$/.test(p.province))throw Error('Provincia no válida');if(p.team&&!['rr1','rr2','rr3','rr4','rr5','madrid-centro-canarias','madrid-resto-la-mancha','rr8','rr0'].includes(p.team))throw Error('Equipo de trabajo no válido');if(p.vcard&&(!/^BEGIN:VCARD\r?\n/i.test(p.vcard)||!/\r?\nEND:VCARD\s*$/i.test(p.vcard)))throw Error('VCard no válida');return p}
function validConfig(v){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Configuración no válida');cleanProfessionalConfig(v)}
// ALM.C01: claves estables, independientes de la versión. No se toca el JSON histórico.
var professionalKeys={main:'Calculadora_Refinanciaciones_Perfil_v1',backup:'Calculadora_Refinanciaciones_Perfil_Respaldo_v1',marker:'Calculadora_Refinanciaciones_Perfil_Activado_v1'};
var professionalConfigNotice='',professionalAccessChecked=false;
function professionalStorageError(){return Error('No se pudo verificar el almacenamiento seguro de Configuración. Tus archivos originales se conservan. Cierra y vuelve a abrir la calculadora antes de modificar el perfil')}
function verifyProfessionalKeychain(){
 if(professionalAccessChecked)return;
 var key='Calculadora_Refinanciaciones_Prueba_v1_'+Date.now(),i=0;
 while(Keychain.contains(key))key='Calculadora_Refinanciaciones_Prueba_v1_'+Date.now()+'_'+(++i);
 var value=JSON.stringify({name:'PRUEBA',surname:'FICTICIA',email:'prueba@example.invalid',phone:'+34 600 000 000',province:'38',team:'madrid-centro-canarias',vcard:'BEGIN:VCARD\nVERSION:3.0\nFN:PRUEBA FICTICIA\nEND:VCARD'});professionalConfigSchema(JSON.parse(value),true);
 Keychain.set(key,value);if(!Keychain.contains(key)||Keychain.get(key)!==value)throw professionalStorageError();
 Keychain.remove(key);if(Keychain.contains(key))throw professionalStorageError();
 professionalAccessChecked=true;
}
function professionalConfigSchema(v,canonical){
 validConfig(v);var keys=['name','surname','email','phone','province','team','vcard'];
 if(!keys.some(k=>Object.prototype.hasOwnProperty.call(v,k)))throw Error('Configuración sin campos');
 for(var k of keys){if(Object.prototype.hasOwnProperty.call(v,k)&&typeof v[k]!=='string')throw Error('Campo de configuración no válido');if(canonical&&k!=='surname'&&!Object.prototype.hasOwnProperty.call(v,k))throw Error('Configuración incompleta')}
 return cleanProfessionalConfig(v);
}
function professionalKeyRead(key){
 if(!Keychain.contains(key))return {exists:false,raw:null,config:null};
 var raw=Keychain.get(key); // error de acceso no equivale a dato inexistente o corrupto
 try{if(typeof raw!=='string')throw Error('Perfil no válido');return {exists:true,raw:raw,config:professionalConfigSchema(JSON.parse(raw),true)}}catch(_){return {exists:true,raw:raw,config:null}}
}
function professionalKeyWrite(key,raw){professionalConfigSchema(JSON.parse(raw),true);Keychain.set(key,raw);var r=professionalKeyRead(key);if(!r.config||r.raw!==raw)throw professionalStorageError()}
function professionalMarker(){if(!Keychain.contains(professionalKeys.marker))return false;if(Keychain.get(professionalKeys.marker)!=='1')throw professionalStorageError();return true}
function professionalMark(){Keychain.set(professionalKeys.marker,'1');if(!professionalMarker())throw professionalStorageError()}
function professionalPreserveInvalid(r){if(!r.exists)return;if(typeof r.raw!=='string')throw professionalStorageError();var k=professionalKeys.main+'_invalid_'+Date.now(),i=0;while(Keychain.contains(k))k=professionalKeys.main+'_invalid_'+Date.now()+'_'+(++i);Keychain.set(k,r.raw);if(!Keychain.contains(k)||Keychain.get(k)!==r.raw)throw professionalStorageError()}
function professionalLegacy(){var st=professionalConfigStore(),err=false;for(var p of [st.path,st.path+'.bak']){if(st.fm.fileExists(p)){try{return {config:professionalConfigSchema(JSON.parse(st.fm.readString(p)),false),backup:p!==st.path}}catch(_){err=true}}}if(err||st.fm.fileExists(st.path+'.tmp')||st.fm.listContents(st.fm.documentsDirectory()).some(n=>n.indexOf('Calculadora_de_Refinanciaciones_Configuracion.json.invalid-')===0||n.indexOf('Calculadora_de_Refinanciaciones_Configuracion.json.bak.invalid-')===0))throw professionalStorageError();return null}
function loadProfessionalConfig(){
 professionalConfigNotice='';
 try{
  verifyProfessionalKeychain();var marked=professionalMarker(),main=professionalKeyRead(professionalKeys.main),backup=professionalKeyRead(professionalKeys.backup);
  if(main.config){if(!backup.config){professionalPreserveInvalid(backup);professionalKeyWrite(professionalKeys.backup,main.raw);if(backup.exists)professionalConfigNotice='Se ha reconstruido el respaldo cifrado desde el perfil verificado.'}if(!marked)professionalMark();return main.config}
  if(backup.config){professionalPreserveInvalid(main);professionalKeyWrite(professionalKeys.main,backup.raw);if(!marked)professionalMark();professionalConfigNotice='Se ha recuperado el respaldo cifrado de Configuración. Comprueba los datos antes de continuar.';return backup.config}
  if(marked||main.exists||backup.exists)throw professionalStorageError();
  var legacy=professionalLegacy();if(!legacy)return cleanProfessionalConfig({});
  var raw=JSON.stringify(legacy.config);professionalKeyWrite(professionalKeys.backup,raw);professionalMark();professionalKeyWrite(professionalKeys.main,raw);
  professionalConfigNotice=legacy.backup?'Se ha recuperado la Configuración desde el respaldo histórico y se ha trasladado a Keychain. Comprueba los datos antes de continuar.':'Configuración trasladada a Keychain y verificada. Se conservan tus archivos originales.';
  return legacy.config;
 }catch(_){professionalAccessChecked=false;throw professionalStorageError()}
}
function saveProfessionalConfig(c){
 var p=professionalConfigSchema(c,true),raw=JSON.stringify(p);
 try{
  loadProfessionalConfig();if(professionalConfigNotice)throw professionalStorageError();var main=professionalKeyRead(professionalKeys.main);
  if(!main.config){professionalKeyWrite(professionalKeys.backup,raw);professionalMark();professionalKeyWrite(professionalKeys.main,raw);return p}
  if(main.raw===raw)return p;
  // El respaldo conserva la última versión verificada ANTES de sustituir la principal.
  professionalKeyWrite(professionalKeys.backup,main.raw);
  try{professionalKeyWrite(professionalKeys.main,raw)}catch(e){try{professionalKeyWrite(professionalKeys.main,main.raw)}catch(_){}throw e}
  return p;
 }catch(_){professionalAccessChecked=false;throw professionalStorageError()}
}

// 8.67: borrador profesional cifrado, clave estable y segregada.
var professionalDraftKey='Calculadora_Refinanciaciones_Perfil_Borrador_v1';
function professionalDraftError(){return Error('No se pudo verificar el borrador seguro de Configuración. Se conservan las copias existentes')}
function professionalDraftPayload(p){
 var limits={name:160,surname:160,email:254,phone:40,team:80,province:2,vcard:2500};
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==7||!Object.keys(limits).every(k=>typeof p[k]==='string'&&p[k].length<=limits[k]))throw professionalDraftError();
 // No se valida aquí la corrección del correo o teléfono: aún son borradores.
 // AF.C09-N: team remains an unconfirmed draft string, bounded above. Confirmed schema stays strict.
 if(p.province&&!/^(0[1-9]|[1-4][0-9]|5[0-2])$/.test(p.province))throw professionalDraftError();
 if(p.vcard&&(!/^BEGIN:VCARD\r?\n/i.test(p.vcard)||!/\r?\nEND:VCARD\s*$/i.test(p.vcard)))throw professionalDraftError();
 return p;
}
function professionalTeamKnown(team){return typeof team==='string'&&['rr1','rr2','rr3','rr4','rr5','madrid-centro-canarias','madrid-resto-la-mancha','rr8','rr0'].includes(team)}
function professionalDraftRaw(){try{if(!Keychain.contains(professionalDraftKey))return null;var r=Keychain.get(professionalDraftKey);if(typeof r!=='string')throw professionalDraftError();return r}catch(_){throw professionalDraftError()}}
function professionalDraftParse(raw,allowHistoricalBase){try{var o=JSON.parse(raw);if(!o||o.version!==1||Object.keys(o).length!==3||!(o.base===null||typeof o.base==='string'))return null;if(o.base!==null&&!(allowHistoricalBase&&professionalHistoricalTeam(o.base,false)))professionalConfigSchema(JSON.parse(o.base),true);professionalDraftPayload(o.draft);return o}catch(_){return null}}
function professionalDraftProfile(){try{var p=professionalKeyRead(professionalKeys.main);if(p.exists&&!p.config)throw professionalDraftError();return p.raw}catch(_){throw professionalDraftError()}}
function professionalDraftSession(base,expected,policy){
 var historicalTeam=false;function detect(raw){var record=raw===null?null:professionalDraftParse(raw,!!policy);return !!(record&&record.draft.team&&!professionalTeamKnown(record.draft.team))}historicalTeam=detect(expected);
 function guard(){if((policy?policy.profile():professionalDraftProfile())!==base||professionalDraftRaw()!==expected)throw professionalDraftError()}
 function clearOwned(){guard();if(expected===null)return;try{Keychain.remove(professionalDraftKey)}catch(_){throw professionalDraftError()}if(professionalDraftRaw()!==null)throw professionalDraftError();expected=null;historicalTeam=false}
 return {guard:guard,clear:clearOwned,step:function(probe){if(!probe||probe.open!==true||probe.busy!==false)return;if(probe.dirty===true){var draft=professionalDraftPayload(probe.draft),raw=JSON.stringify({version:1,base:base,draft:draft});guard();if(draft.team&&!professionalTeamKnown(draft.team))historicalTeam=true;if((historicalTeam||policy&&policy.active())&&!draft.team)throw professionalDraftError();if(raw===expected)return;try{Keychain.set(professionalDraftKey,raw)}catch(_){throw professionalDraftError()}if(professionalDraftRaw()!==raw)throw professionalDraftError();expected=raw}else if(probe.dirty===false){clearOwned()}},save:function(payload){guard();if(historicalTeam&&!professionalTeamKnown(payload&&payload.team))throw professionalDraftError();var config=policy?policy.save(payload):saveProfessionalConfig(payload);var warning=null;try{var now=policy?policy.profile():professionalDraftProfile();if(professionalDraftRaw()!==expected)throw professionalDraftError();if(expected!==null){Keychain.remove(professionalDraftKey);if(professionalDraftRaw()!==null)throw professionalDraftError()}expected=null;base=now;historicalTeam=false}catch(_){warning='Configuración guardada. No se pudo retirar el borrador anterior; se conservará hasta resolverlo'}return {config:config,warning:warning}}};
}
// AF.C09-N: a profile rejected solely because of an unknown team may be presented as an unconfirmed draft.
function professionalHistoricalTeam(raw,canonical=true){
 try{var v=JSON.parse(raw);if(!v||typeof v.team!=='string'||!v.team||v.team.length>80||professionalTeamKnown(v.team))return null;var p=professionalConfigSchema(Object.assign({},v,{team:''}),canonical);if(!Object.prototype.hasOwnProperty.call(p,'surname')){var parts=p.name.split(' ');p.name=parts.shift()||'';p.surname=parts.join(' ')}p.team=v.team;return professionalDraftPayload(p)}catch(_){return null}
}
// AF.C09-M: inspect legacy JSON without modifying it. Read errors fail closed.
function professionalHistoricalLegacySnapshot(){
 var st=professionalConfigStore();function read(p){if(!st.fm.fileExists(p))return {exists:false,raw:null,config:null};var raw=st.fm.readString(p);if(typeof raw!=='string')throw professionalStorageError();var config=null;try{config=professionalConfigSchema(JSON.parse(raw),false)}catch(_){}return {exists:true,raw:raw,config:config}}
 return {main:read(st.path),backup:read(st.path+'.bak')};
}
function professionalHistoricalPolicy(main,backup,migration){
 var active=true,marked=!migration,source=migration&&migration.legacy?migration.legacy:{main:main,backup:backup};
 function same(a,b){return a.exists===b.exists&&a.raw===b.raw}
 function profile(){if(!active)return professionalDraftProfile();if(professionalMarker()!==marked)throw professionalDraftError();var m=professionalKeyRead(professionalKeys.main),b=professionalKeyRead(professionalKeys.backup);if(!same(m,main)||!same(b,backup))throw professionalDraftError();if(migration&&migration.legacy){var l=professionalHistoricalLegacySnapshot();if(!same(l.main,source.main)||!same(l.backup,source.backup))throw professionalDraftError()}return source.main.exists?source.main.raw:source.backup.raw}
 function restore(k,r){if(r.exists){Keychain.set(k,r.raw);if(!Keychain.contains(k)||Keychain.get(k)!==r.raw)throw professionalStorageError()}else{if(Keychain.contains(k))Keychain.remove(k);if(Keychain.contains(k))throw professionalStorageError()}}
 function save(payload){if(!active)return saveProfessionalConfig(payload);if(!professionalTeamKnown(payload&&payload.team))throw professionalDraftError();var config=professionalConfigSchema(payload,true),raw=JSON.stringify(config);profile();professionalPreserveInvalid(main);if(backup.exists&&!backup.config)professionalPreserveInvalid(backup);try{if(!backup.config)professionalKeyWrite(professionalKeys.backup,source.backup.config?JSON.stringify(source.backup.config):raw);professionalKeyWrite(professionalKeys.main,raw);if(migration)professionalMark();active=false;return config}catch(e){if(migration)try{restore(professionalKeys.marker,{exists:false})}catch(_){}try{restore(professionalKeys.main,main)}catch(_){}try{restore(professionalKeys.backup,backup)}catch(_){}throw e}}
 return {profile:profile,save:save,active:()=>active,confirmed:backup.config||source.backup.config||cleanProfessionalConfig({})};
}
async function professionalHistoricalStartup(){
 verifyProfessionalKeychain();var marked=professionalMarker(),main=professionalKeyRead(professionalKeys.main),backup=professionalKeyRead(professionalKeys.backup),migration=marked?null:{legacy:null},source={main:main,backup:backup},canonical=true;
 // A verified Keychain profile keeps precedence. Only inspect JSON when no secure main exists and the backup is absent or verified.
 if(!marked&&!main.exists&&(!backup.exists||backup.config)){try{source=professionalHistoricalLegacySnapshot()}catch(_){return null}migration.legacy=source;canonical=false}
 var historical=source.main.exists&&!source.main.config?professionalHistoricalTeam(source.main.raw,canonical):!source.main.exists&&source.backup.exists&&!source.backup.config?professionalHistoricalTeam(source.backup.raw,canonical):null;
 if(!historical||source.backup.exists&&!source.backup.config&&!professionalHistoricalTeam(source.backup.raw,canonical))return null;
 var policy=professionalHistoricalPolicy(main,backup,migration),base=policy.profile(),raw=professionalDraftRaw(),record=raw===null?null:professionalDraftParse(raw,true),match=raw===null||!!record&&record.base===base;
 var a=new Alert();a.title='Equipo histórico de Configuración';a.message=match?('El perfil contiene un equipo no reconocido. Puedes recuperarlo como borrador y seleccionar un equipo válido. '+(migration&&migration.legacy?'Los archivos originales se conservan.':'El original cifrado se conserva.')):'Existe además un borrador que no coincide con el perfil histórico. Se conservarán ambos sin sobrescribirlos.';if(match)a.addAction('Recuperar borrador');a.addCancelAction('Más tarde');var decision=await a.presentAlert();
 if(match&&decision===0){var session=professionalDraftSession(base,raw,policy);session.guard();return {policy:policy,config:policy.confirmed,session:session,draft:record?record.draft:historical}}
 return {policy:policy,config:policy.confirmed,session:null,draft:null};
}
async function professionalDraftStartup(){
 var base=professionalDraftProfile(),raw=professionalDraftRaw(),record=raw===null?null:professionalDraftParse(raw),session=professionalDraftSession(base,raw);
 if(raw===null)return {session:session,draft:null};
 var match=!!record&&record.base===base;
 var a=new Alert();a.title=match?'Recuperar Configuración':'Borrador de Configuración en revisión';a.message=match?'Hay cambios sin guardar en Configuración. Puedes recuperar el borrador sin confirmar los datos.':'El borrador no coincide con el perfil confirmado o no se puede validar. No se sobrescribirá ni recuperará automáticamente.';
 if(match)a.addAction('Recuperar borrador');a.addDestructiveAction('Descartar borrador');a.addCancelAction('Más tarde');var decision=await a.presentAlert();
 if(match&&decision===0){session.guard();return {session:session,draft:record.draft}}
 if(decision===(match?1:0)){session.clear();return {session:session,draft:null}}
 return {session:null,draft:null};
}
// ALM.A01.04c.02: exclusive temporary per operation. Never clean historic files.
async function presentOwnedVCard(card){
 var f=FileManager.local(),root=f.temporaryDirectory(),dir=null,p=null;
 var content=card.replace(/\r?\n/g,'\r\n')+'\r\n';
 for(var i=0;i<8;i++){var id=UUID.string();if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw Error('No se pudo preparar la VCard');var candidate=f.joinPath(root,'Calculadora_VCard_v1_'+id);if(!f.fileExists(candidate)){dir=candidate;break}}
 if(!dir||f.fileExists(dir))throw Error('No se pudo preparar la VCard');
 f.createDirectory(dir,false);p=f.joinPath(dir,'Mi_VCard.vcf');if(!f.isDirectory(dir)||f.listContents(dir).length!==0||f.fileExists(p))throw Error('No se pudo preparar la VCard');
 f.writeString(p,content);if(f.readString(p)!==content)throw Error('No se pudo verificar la VCard');
 // A rejected or interrupted preview never triggers cleanup. QuickLook resolves on dismissal.
 await QuickLook.present(p,true);
 try{if(f.fileExists(p)&&!f.isDirectory(p)&&f.readString(p)===content){f.remove(p);if(!f.fileExists(p)&&f.isDirectory(dir)&&f.listContents(dir).length===0)f.remove(dir)}}catch(_){} // uncertain cleanup: preserve, never retry globally
}

async function runSimulator() {
  var fm = FileManager.iCloud();
  var root = fm.documentsDirectory();
  var assetsDir = fm.joinPath(root, "Calculadora_de_Refinanciaciones_9.3");
  var htmlPath = fm.joinPath(assetsDir, "Simulador_UI.html");
  var qrPath = fm.joinPath(assetsDir, "Simulador_QR_Local.js");
  var pdfEnginePath = fm.joinPath(assetsDir, "Simulador_PDF_Engine.js");
  var reportPdfEnginePath = fm.joinPath(assetsDir, "Simulador_Report_PDF_Engine.js");
  var historicalPdfEnginePath = fm.joinPath(assetsDir, "Simulador_Historical_PDF_Engine.js");
  var sharedChartPdfPath = fm.joinPath(assetsDir, "Simulador_Chart_PDF_Shared.js");
  var pagePdfEnginePath = fm.joinPath(assetsDir, "Simulador_Page_PDF_Engine.js");
  var homeTitleFontPath = fm.joinPath(assetsDir, "Simulador_Fonts/OpenSans-Bold.ttf");
  var homeBackgroundPath = fm.joinPath(assetsDir, "Simulador_Home_Background.png");

  try {
    await ensureICloudFile(fm, htmlPath);
    await ensureICloudFile(fm, qrPath);
    await ensureICloudFile(fm, fm.joinPath(assetsDir,"Simulador_Registro_Local.js"));
    await ensureICloudFile(fm, fm.joinPath(assetsDir,"Simulador_Postal_Local.js"));
    await ensureICloudFile(fm, pdfEnginePath);
    await ensureICloudFile(fm, reportPdfEnginePath);
    await ensureICloudFile(fm, historicalPdfEnginePath);
    await ensureICloudFile(fm, sharedChartPdfPath);
    await ensureICloudFile(fm, pagePdfEnginePath);
    await ensureICloudFile(fm, homeTitleFontPath);
    await ensureICloudFile(fm, homeBackgroundPath);
  } catch (e) {
    var missing = new Alert();
    missing.title = "Faltan archivos de la calculadora";
    missing.message = cleanErrorText(e) + "\n\nCopia también la carpeta «Calculadora_de_Refinanciaciones_9.3» en iCloud Drive > Scriptable";
    missing.addAction("Aceptar");
    await missing.presentAlert();
    return;
  }

  var web = new WebView();
  await web.loadFile(htmlPath);
  var professionalConfigLoaded=false,historicalStart=null;
  try { historicalStart=await professionalHistoricalStartup();await web.evaluateJavaScript("window.setProfessionalConfig("+JSON.stringify(historicalStart?historicalStart.config:loadProfessionalConfig())+");true;"); professionalConfigLoaded=true; if(professionalConfigNotice){var cfgNotice=new Alert();cfgNotice.title="Configuración segura";cfgNotice.message=professionalConfigNotice;cfgNotice.addAction("Aceptar");await cfgNotice.presentAlert();} } catch(e) { professionalConfigLoaded=false; await web.evaluateJavaScript("window.setProfessionalConfigUnavailable && window.setProfessionalConfigUnavailable();true;"); await projectInfo(web,"No se pudo cargar la configuración",professionalStorageError().message); }

  var configDraftSession=null,configDraftAtStartup=null,configDraftFailed=false;
  if(professionalConfigLoaded){try{var cfgStart=historicalStart||await professionalDraftStartup();configDraftSession=cfgStart.session;configDraftAtStartup=cfgStart.draft}catch(_){var cfgError=new Alert();cfgError.title='Recuperación de Configuración';cfgError.message=professionalDraftError().message;cfgError.addAction('Aceptar');await cfgError.presentAlert();}}
  // F05: independent source requests, with publication in the original order.
  function settleStartup(job) { return Promise.resolve().then(job).then(function(value){return {ok:true,value:value}},function(){return {ok:false}}); }
  var catalogsJob=settleStartup(function(){return loadOfficialClassificationCatalogs(fm)});
  var economicJob=settleStartup(loadOfficialEconomicReferences);
  var euriborJob=settleStartup(loadOfficialEuribor);
  try {
    var catalogsResult=await catalogsJob;if(!catalogsResult.ok)throw new Error("Catálogos no disponibles");
    var officialCatalogs = catalogsResult.value;
    await web.evaluateJavaScript(
      "window.setOfficialClassificationCatalogs && window.setOfficialClassificationCatalogs(" + JSON.stringify(officialCatalogs) + ");'ok';"
    );
  } catch (_) {}

  var officialEconomicReferences = null;
  try {
    var economicResult=await economicJob;if(!economicResult.ok)throw new Error("Referencias no disponibles");
    officialEconomicReferences = economicResult.value;
    await web.evaluateJavaScript(
      "window.setOfficialEconomicReferences && window.setOfficialEconomicReferences(" + JSON.stringify(officialEconomicReferences) + ");'ok';"
    );
  } catch (_) {}

  try {
    var euriborResult=await euriborJob;if(!euriborResult.ok)throw new Error("Euríbor no disponible");
    var euriborData = euriborResult.value;
    var economicNotifications = syncEconomicNotifications(euriborData, officialEconomicReferences || await loadOfficialEconomicReferences());
    await web.evaluateJavaScript(
      "window.setEuriborData && window.setEuriborData(" + JSON.stringify(euriborData) + ");" +
      "window.setHomeNotifications && window.setHomeNotifications(" + JSON.stringify(economicNotifications) + ");'ok';"
    );
  } catch (_) {}

  // 5.47: eliminar al iniciar las copias de versiones previas que generaban
  // falsos positivos. Nunca se ofrecerán como modificaciones nuevas.
  var closeStore=null;
  var recoveryRaw=null,deferredCandidate=null,previousRecovery=null,recoveryChoice=null;
  var lastRecoverySignature=null,lastRecoveryCheckMs=0,recoveryWriteFailed=false;
  var dismissed=false,exitRequestedByApp=false,presentation=null;
  function presentMain(){presentation=web.present(true);presentation.then(function(){dismissed=true;}).catch(function(){dismissed=true;});}
  try{closeStore=initializeCloseRecovery();var activeCandidate=closeReadActive(closeStore);recoveryRaw=activeCandidate?activeCandidate.raw:null;
    if(recoveryRaw===null){deferredCandidate=findDeferredCloseRecovery(closeStore);if(deferredCandidate)recoveryRaw=deferredCandidate.raw}
    if(recoveryRaw!==null){
      previousRecovery=JSON.parse(recoveryRaw);
      var promptReady=await web.evaluateJavaScript('window.startupRecoveryShow && window.startupRecoveryShow('+JSON.stringify(recoveryPromptDetails(previousRecovery))+');');
      if(promptReady!==true)throw Error('Aviso de recuperación no disponible');
      presentMain();
      recoveryChoice=await waitStartupRecoveryChoice(web,function(){return dismissed});
      if(dismissed||recoveryChoice===null){try{await presentation}catch(_){}return;}
      if(recoveryChoice===0){
        var recovered=await web.evaluateJavaScript('window.restoreMultiDraft && window.restoreMultiDraft('+JSON.stringify(previousRecovery)+');');
        if(dismissed){try{await presentation}catch(_){}return;}
        if(recovered!==true)throw Error('No se pudo recuperar el expediente');
        if(deferredCandidate)promoteDeferredCloseRecovery(closeStore,deferredCandidate);else adoptActiveCloseRecovery(closeStore,activeCandidate);
      }else if(recoveryChoice===1){if(deferredCandidate)discardDeferredCloseRecovery(closeStore,deferredCandidate);else clearActiveCloseRecovery(true)}
      else if(!deferredCandidate){deferActiveCloseRecovery()}
    }
  }catch(e){
    recordCloseRecoveryError('read-or-restore',e);
    // Sin selección válida o ante fallo de restauración, no iniciar el supervisor.
    {
      if(presentation){if(!dismissed)try{await web.evaluateJavaScript('window.startupRecoveryFail && window.startupRecoveryFail();')}catch(_){}try{await presentation}catch(_){} }
      else{var recoveryError=new Alert();recoveryError.title='Recuperación no disponible';recoveryError.message='No se ha podido mostrar el aviso. La copia se ha conservado. Vuelve a abrir la aplicación';recoveryError.addAction('Aceptar');await recoveryError.presentAlert();}
      return;
    }
  }
  if(professionalConfigLoaded&&!configDraftAtStartup){try{await web.evaluateJavaScript("window.showConfigWelcomeAtStartup();true;")}catch(e){recordCloseRecoveryError('welcome',e)}}
  if(presentation){
    if(dismissed){try{await presentation}catch(_){}return;}
    try{if(await web.evaluateJavaScript('window.startupRecoveryFinish && window.startupRecoveryFinish();')!==true)throw Error('No se pudo cerrar el aviso')}
    catch(e){recordCloseRecoveryError('recovery-ui-finish',e);if(!dismissed)try{await web.evaluateJavaScript('window.startupRecoveryFail && window.startupRecoveryFail();')}catch(_){}try{await presentation}catch(_){}return;}
  }
  if(professionalConfigLoaded){try{await web.evaluateJavaScript('window.configRecoveryInitialize('+JSON.stringify({enabled:!!configDraftSession,blocked:!configDraftSession,draft:configDraftAtStartup,historical:!!(historicalStart&&historicalStart.policy.active()),open:!!configDraftAtStartup&&recoveryChoice!==0})+');true;')}catch(_){configDraftSession=null}}
  if(!presentation)presentMain();

  var pdfEngine = null;
  var reportPdfEngine = null;
  var historicalPdfEngine = null;
  var pagePdfEngine = null;

  var guaranteeResults=[];
  var catalogNotices=new Set();
  function catalogNotice(label,status){if(!status||catalogNotices.has(label+status))return;catalogNotices.add(label+status);guaranteeResults.push({fn:"showProjectToast",data:status==="conflicto"?label+": existen copias incompatibles; no se han sobrescrito":status==="no persistido"?label+": no se ha podido verificar el almacenamiento local":label+": catálogo no disponible"})}
  if(officialCatalogStatus)catalogNotice("CNO/CNAE",officialCatalogStatus);
  var gLastCatWeb={rc:'',at:0};
  var gRegistryModule=null;try{gRegistryModule=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Registro_Local')}catch(_){}
  var gPostalIndexModule=null;try{gPostalIndexModule=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Postal_Local')}catch(_){}
var gIneRegions={'04':'Andalucía','11':'Andalucía','14':'Andalucía','18':'Andalucía','21':'Andalucía','23':'Andalucía','29':'Andalucía','41':'Andalucía','22':'Aragón','44':'Aragón','50':'Aragón','33':'Asturias','07':'Balears','35':'Canarias','38':'Canarias','39':'Cantabria','05':'Castilla y León','09':'Castilla y León','24':'Castilla y León','34':'Castilla y León','37':'Castilla y León','40':'Castilla y León','42':'Castilla y León','47':'Castilla y León','49':'Castilla y León','02':'Castilla-La Mancha','13':'Castilla-La Mancha','16':'Castilla-La Mancha','19':'Castilla-La Mancha','45':'Castilla-La Mancha','08':'Cataluña','17':'Cataluña','25':'Cataluña','43':'Cataluña','03':'Valenciana','12':'Valenciana','46':'Valenciana','06':'Extremadura','10':'Extremadura','15':'Galicia','27':'Galicia','32':'Galicia','36':'Galicia','28':'Madrid','30':'Murcia','31':'Navarra','01':'País Vasco','20':'País Vasco','48':'País Vasco','26':'Rioja','51':'Ceuta','52':'Melilla'},gIneCache=null,gInePending=null,gIneTime=0;
function gIneParse(data,region,period){
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const out=new Map();let latest=0;
 for(const a of Array.isArray(data)?data:[]){if(!a||typeof a.Nombre!=='string'||!Array.isArray(a.Data))continue;
 const name=norm(a.Nombre),parts=name.split(/[.;]/).map(s=>s.trim());if(!parts.some(s=>(' '+s+' ').includes(' '+norm(region)+' ')||s.split(',').map(x=>x.trim()).includes(norm(region))))continue;
 const kind=/segunda mano|usada/.test(name)?'Segunda mano':/vivienda nueva|nueva/.test(name)?'Vivienda nueva':/\bgeneral\b|total vivienda/.test(name)?'General':null;
 const metric=/variacion anual|tasa anual|interanual/.test(name)?'Variación anual':/variacion trimestral|tasa trimestral/.test(name)?'Variación trimestral':parts.some(s=>/^indices?$/.test(s))?'Índice':null;
 if(!kind||!metric)continue;
 for(const d of a.Data){if(!d||typeof d.Valor!=='number'||!Number.isFinite(d.Valor)||!Number.isFinite(Number(d.Fecha))||!d.Fecha)continue;const dt=new Date(Number(d.Fecha)),y=dt.getUTCFullYear(),q=Math.floor(dt.getUTCMonth()/3)+1;if(y!==Number(d.Anyo)||y<2007||!q)continue;const k=y*10+q;if(period&&period!==y+' T'+q)continue;if(k>latest){latest=k;out.clear()}if(k!==latest)continue;const key=kind+'|'+metric,row={name:kind+' · '+metric,period:y+' T'+q,value:d.Valor,unit:metric==='Índice'?'':'%'};if(out.has(key)&&JSON.stringify(out.get(key))!==JSON.stringify(row))out.set(key,null);else if(!out.has(key))out.set(key,row);}
 }return [...out.values()].filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
async function gIneRows(province){const region=gIneRegions[String(province||'').padStart(2,'0')];if(!region)return null;
 if(!gIneCache||Date.now()-gIneTime>300000){if(!gInePending)gInePending=(async()=>{try{const req=new Request('https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/79563?nult=100');req.timeoutInterval=8;const data=await req.loadJSON();if(Array.isArray(data)&&data.length){gIneCache=data;gIneTime=Date.now()}}catch(_){}finally{gInePending=null}})();await gInePending;}
 const rows=gIneParse(gIneCache,region);if(rows.length){const periods=new Set();for(const a of gIneCache){for(const d of a.Data||[]){if(!d||!d.Fecha)continue;const dt=new Date(Number(d.Fecha));if(dt.getUTCFullYear()===Number(d.Anyo))periods.add(d.Anyo+' T'+(Math.floor(dt.getUTCMonth()/3)+1));}}const history=[];for(const p of periods){const x=gIneParse(gIneCache,region,p).find(x=>x.name==='General · Índice');if(x&&x.value>0)history.push({period:p,value:x.value});}return {region,rows,history,source:'Tabla 79563',retrievedAt:new Date(gIneTime).toISOString()};}
 const fallback={'Navarra':9.5,'País Vasco':10,'Cataluña':10.1,'Canarias':11,'Castilla-La Mancha':11.7,'Andalucía':11.9,'Extremadura':12.8,'Galicia':12.9,'Madrid':12.9,'Valenciana':13,'Cantabria':13.5,'Balears':13.7,'Melilla':13.8,'Murcia':14.4,'Rioja':14.4,'Aragón':14.6,'Castilla y León':14.8,'Asturias':15,'Ceuta':15.2};
 return {region,source:'Nota de prensa INE · 2026 T2 (respaldo)',rows:[{name:'General · Variación anual',period:'2026 T2',value:fallback[region],unit:'%'}].filter(x=>Number.isFinite(x.value))};
}


function gPublicOfferParseSantaCruz(html,type){const plain=decodeOfficialHtml(html),m=plain.match(/(\d[\d.,]*)\s*€\s*\/\s*m[2²]\s*Precio del m[2²] en Santa Cruz de Tenerife en (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+(20\d{2})/i);if(!m)return [];const value=parseSpanishOfficialNumber(m[1]),month=monthNumberEs(m[2]);if(!(value>0)||!month)return [];const period=m[3]+'-'+String(month).padStart(2,'0');const out=[{scope:'Municipio',name:'Santa Cruz de Tenerife',type,value,period,live:true}];for(const name of ['Centro-Ifara','La Salud-La Salle','Ofra-Costa Sur','Santa Cruz Suroeste']){const re=new RegExp(name+'\\s+(\\d[\\d.,]*)\\s*€\\s*\\/\\s*m[2²]','i'),x=plain.match(re);if(x){const v=parseSpanishOfficialNumber(x[1]);if(v>0)out.push({scope:'Distrito',name,type,value:v,period,live:true});}}return out;}

const gOfferProvinces={38:{slug:'santa-cruz-de-tenerife-provincia',name:'Santa Cruz de Tenerife provincia'},35:{slug:'las-palmas',name:'Las Palmas provincia'}};
const gOfferFallback={38:[['Santa Cruz de Tenerife',2913,14.2],['Adeje',4759,19.3],['Arafo',1687],['Arico',2418],['Arona',4082,18.8],['Buenavista del Norte',1893],['Candelaria',2837,14.2],['El Paso',2537],['El Rosario',2573,14.7],['Granadilla de Abona',3005,15.7],['Guía de Isora',4563,17.8],['Icod de los Vinos',null,10.8],['La Matanza de Acentejo',2362],['Los Llanos de Aridane',2523],['Los Realejos',2486,12],['Puerto de la Cruz',3462,16.6],['San Cristóbal de La Laguna',2414,12.6],['San Miguel de Abona',3153,17.8],['Santa Cruz de La Palma',2143],['Santa Úrsula',2630,11.4],['Santiago del Teide',3673,16.1],['El Sauzal',2917],['Tacoronte',2533],['Villa de Mazo',1868]],35:[['Las Palmas de Gran Canaria',2865,14.7],['Agüimes',2158,13.2],['Antigua',3097],['Arrecife',2541],['Arucas',1795,10.5],['Gáldar',1595],['Haría',3044],['Ingenio',1622],['La Oliva',3712,18.2],['Mogán',4680,20.5],['Moya',1585],['Pájara',3468],['Puerto del Rosario',2206,11.9],['San Bartolomé',3064],['San Bartolomé de Tirajana',4745,21],['Santa Brígida',1998],['Santa Lucía de Tirajana',1910,10.9],['Santa María de Guía de Gran Canaria',1462],['Teguise',3468],['Telde',2037,11.6],['Teror',1656],['Tías',4189],['Tuineje',2516],['Valsequillo de Gran Canaria',1643],['Yaiza',3898]]};
function gOfferNorm(s){let x=String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');return x==='sauzal'?'el sauzal':x}
function gOfferProvinceParse(html,type,province){const p=gOfferProvinces[province];if(!p)return [];const plain=decodeOfficialHtml(html),m=plain.match(/Precio del m[2²] en (.+?) en (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+(20\d{2})/i);if(!m||![gOfferNorm(p.name),gOfferNorm(p.name.replace(' provincia',''))].includes(gOfferNorm(m[1])))return [];const period=m[3]+'-'+String(monthNumberEs(m[2])).padStart(2,'0'),prefix='/sala-de-prensa/informes-precio-vivienda/'+type.toLowerCase()+'/canarias/'+p.slug+'/',out=[];for(const row of String(html).match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)||[]){const cells=Array.from(row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi),x=>x[1]);if(cells.length<2)continue;const link=cells[0].match(/href\s*=\s*["']([^"']+)["']/i);if(!link)continue;const path=link[1].replace(/^https:\/\/www\.idealista\.com/i,'');if(!path.startsWith(prefix)||!/^[-a-z0-9]+\/$/.test(path.slice(prefix.length)))continue;const name=decodeOfficialHtml(cells[0]),v=decodeOfficialHtml(cells[1]).match(/^(\d[\d.,]*)\s*(?:€\s*\/\s*m[2²])?$/);if(!name||!v)continue;const value=parseSpanishOfficialNumber(v[1]);if(value>0)out.push({scope:'Municipio',name,type,value,period,live:true})}return out}
const gOfferProvinceCache=new Map();
async function gOfferProvinceRows(province,type){const key=province+'|'+type,c=gOfferProvinceCache.get(key);if(c&&Date.now()-c.at<300000)return c.job;const job=(async()=>{try{const req=new Request('https://www.idealista.com/sala-de-prensa/informes-precio-vivienda/'+type.toLowerCase()+'/canarias/'+gOfferProvinces[province].slug+'/');req.timeoutInterval=8;return gOfferProvinceParse(await req.loadString(),type,province)}catch(_){return []}})();gOfferProvinceCache.set(key,{at:Date.now(),job});return job}
async function gPublicOffer(province,municipality){province=String(province).padStart(2,'0');if(!gOfferProvinces[province])return null;const key=gOfferNorm(municipality);if(!key)return null;const f=gOfferFallback[province].find(r=>gOfferNorm(r[0])===key);const lists=await Promise.all(['Venta','Alquiler'].map(async type=>{let data=[];if(province==='38'&&key==='santa cruz de tenerife'){try{const req=new Request(RENTAL_MARKET_URL.replace('/alquiler/','/'+type.toLowerCase()+'/'));req.timeoutInterval=8;data=gPublicOfferParseSantaCruz(await req.loadString(),type)}catch(_){}if(data.length)return data} else {const rows=await gOfferProvinceRows(province,type);data=rows.filter(r=>gOfferNorm(r.name)===key);if(data.length===1)return data}const value=f&&f[type==='Venta'?1:2];if(!(value>0))return [];let fallback=[[f[0],value]];if(province==='38'&&key==='santa cruz de tenerife')fallback=fallback.concat(type==='Venta'?[['Centro-Ifara',3621],['La Salud-La Salle',3000],['Ofra-Costa Sur',1996],['Santa Cruz Suroeste',2075]]:[['Centro-Ifara',15],['La Salud-La Salle',14.6],['Santa Cruz Suroeste',11.1]]);return fallback.map(([name,value],i)=>({scope:i?'Distrito':'Municipio',name,type,value,period:'2026-10',live:false}))}));return lists.flat().length?{rows:lists.flat()}:null}

// Cartografía municipal publicada por el Ayuntamiento de Santa Cruz de Tenerife (CC BY, 2019).
const gDistrictURL='https://www.santacruzdetenerife.es/opendata/dataset/f1728492-96a2-4b5f-8d89-ad932ff1f489/resource/0cae87a8-b1ba-4f9c-a963-2abcc1b926a2/download/distritos.geojson';
const gDistrictNames={'anaga':'Anaga','centroifara':'Centro-Ifara','saludlasalle':'La Salud-La Salle','lasaludlasalle':'La Salud-La Salle','ofracostasur':'Ofra-Costa Sur','suroeste':'Santa Cruz Suroeste','santacruzsuroeste':'Santa Cruz Suroeste'};
function gDistrictNorm(s){return gOfferNorm(s).replace(/[^a-z0-9]/g,'')}
function gDistrictRing(r,x,y){if(!Array.isArray(r)||r.length<4)return null;let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i];if(!Array.isArray(a)||!Array.isArray(b)||!a.slice(0,2).every(Number.isFinite)||!b.slice(0,2).every(Number.isFinite))return null;const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy;if(len){const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/len));if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<1e-7)return 2}if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside?1:0}
function gDistrictPolygon(poly,x,y){if(!Array.isArray(poly)||!poly.length)return null;const parts=poly.map(r=>gDistrictRing(r,x,y));if(parts.includes(null))return null;if(parts.includes(2))return 2;return parts[0]===1&&!parts.slice(1).includes(1)?1:0}
function gDistrictAt(data,lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<28||lat>29||lon< -17||lon> -16||!data||data.type!=='FeatureCollection'||!Array.isArray(data.features))return null;const found=[],names=new Set();for(const f of data.features){const name=gDistrictNames[gDistrictNorm(f.properties&&f.properties.DISTRITO)];if(!name||!f.geometry)return null;names.add(name);const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:null;if(!Array.isArray(polys)||!polys.length)return null;const results=polys.map(p=>gDistrictPolygon(p,lon,lat));if(results.includes(null)||results.includes(2))return null;if(results.includes(1))found.push(name)}return names.size===5&&new Set(found).size===1?found[0]:null}
let gDistrictCache=null,gDistrictPending=null;
async function gDistrictLookup(province,municipality,lat,lon){if(String(province).padStart(2,'0')!=='38'||gOfferNorm(municipality)!=='santa cruz de tenerife'||!Number.isFinite(lat)||!Number.isFinite(lon))return null;try{if(!gDistrictCache){if(!gDistrictPending)gDistrictPending=(async()=>{const req=new Request(gDistrictURL);req.timeoutInterval=8;return await req.loadJSON()})();try{gDistrictCache=await gDistrictPending}finally{gDistrictPending=null}}return gDistrictAt(gDistrictCache,lat,lon)}catch(_){return null}}



  var startupDeferPending=closeRecoveryMustDefer;
  var riskDraftWritten=typeof previousRecovery!=="undefined"&&!!(previousRecovery&&previousRecovery.state&&(previousRecovery.state.riskDraft86||previousRecovery.state.guaranteeDraft861||previousRecovery.state.titularDraft865))&&recoveryChoice===0;
  rhi85DiagStart();var rhi85LastLoop=Date.now(),rhi85LastPollTrace=0,rhi85LastRecoveryTrace=0;
  while (!dismissed) {
    await sleep(180);
    if (dismissed) break;
    var loopNow=Date.now(),gap=loopNow-rhi85LastLoop;rhi85LastLoop=loopNow;if(gap>2000)rhi85Diag('resume-gap',{gap:gap},true);
    if(startupDeferPending){startupDeferPending=false;try{deferActiveCloseRecovery()}catch(e){recordCloseRecoveryError('defer-startup',e)}}
    if(guaranteeResults.length){var gr=guaranteeResults.shift();try{await web.evaluateJavaScript("(function(){window["+JSON.stringify(gr.fn)+"]("+JSON.stringify(gr.data)+");return true;})()",false)}catch(e){if(!dismissed)console.error(cleanErrorText(e))}}
    // Guardar únicamente cambios reales posteriores a una edición humana.
    if(Date.now()-lastRecoveryCheckMs>=600){
      lastRecoveryCheckMs=Date.now();
      if(configDraftSession){try{var cfgProbe=JSON.parse(await web.evaluateJavaScript('window.configRecoveryReadState ? window.configRecoveryReadState() : "null";',false)||'null');configDraftSession.step(cfgProbe);if(configDraftFailed){configDraftFailed=false;await web.evaluateJavaScript('window.configRecoveryWarning(false);true;')}}catch(_){if(!configDraftFailed){configDraftFailed=true;try{await web.evaluateJavaScript('window.configRecoveryWarning(true);true;')}catch(_){}}}}
      try{
        var traceRecovery=Date.now()-rhi85LastRecoveryTrace>=5000;if(traceRecovery){rhi85LastRecoveryTrace=Date.now();rhi85Diag('recovery-start',null,true)}
        var probeText=await web.evaluateJavaScript("window.closeRecoveryReadState ? window.closeRecoveryReadState() : '';",false);
        if(traceRecovery)rhi85Diag('recovery-end');
        var probe=JSON.parse(probeText||'null');
        if(!probe || !probe.state)throw new Error('Supervisor no disponible');
        var recoveryText=(!probe.restoring && probe.dirty && probe.meaningful)?recoveryProbeSignature(probe):'';
        if(closeCleanupRetry!==null&&!discardCloseRecovery(closeCleanupRetry))throw closeStorageError();
        if(probe.discardPending){/* La orden expresa se procesa antes de crear otro respaldo. */}
        else if(recoveryText){
          if(recoveryText!==lastRecoverySignature||recoveryWriteFailed){
            if(closeRecoveryMustDefer)deferActiveCloseRecovery();
            writeActiveCloseRecovery(closeStore,JSON.stringify(recoveryProbeBundle(probe,Date.now())));
            lastRecoverySignature=recoveryText;recoveryWriteFailed=false;riskDraftWritten=!!(probe.state.riskDraft86||probe.state.guaranteeDraft861||probe.state.titularDraft865);
          }
        }else{
          if(riskDraftWritten&&!probe.restoring&&!probe.dirty){discardCloseRecovery(true);riskDraftWritten=false;}lastRecoverySignature=null;recoveryWriteFailed=false;
        }
      }catch(e){recoveryWriteFailed=true;recordCloseRecoveryError('snapshot-write',e)}
    }

    var raw = "";
    try {
      var tracePoll=Date.now()-rhi85LastPollTrace>=5000;if(tracePoll){rhi85LastPollTrace=Date.now();rhi85Diag('poll-start',null,true)}
      var packet=JSON.parse(await web.evaluateJavaScript("if(window.rhiDocumentSupervisorIdle)window.rhiDocumentSupervisorIdle(); JSON.stringify({raw:window.consumeNativeAction?window.consumeNativeAction():'',diag:window.rhiDocumentLifeSample?window.rhiDocumentLifeSample():null});"));raw=packet.raw;
      if(tracePoll||packet.diag)rhi85Diag('poll-ok',packet.diag,!!packet.diag);
    } catch (e) {
      if (dismissed) break;
      if(tracePoll)rhi85Diag('poll-error',null,true);
      continue;
    }
    if (!raw) continue;

    var msg;
    try { msg = JSON.parse(raw); } catch (_) { continue; }
    if (!msg || !msg.kind) continue;
    // 6.63: preservar el guardado del QR existente; exportaciones antiguas al cliente bloqueadas.
    if (["historicalPdf","pdf","emailDetailedPdfStart","emailPagePdfStart","sectionA4PdfStart","pagePdfStart"].includes(msg.kind)) continue;

    if(msg.kind==='discardRecovery'){discardCloseRecovery(true);lastRecoverySignature=null;riskDraftWritten=false;continue}
    if(msg.kind==='storageDiagnosticRead'){
      var requestId=null,report=null;
      try{var req=JSON.parse(msg.payload||'{}');if(!Number.isSafeInteger(req.id)||req.id<=0)throw Error('Solicitud no válida');requestId=req.id;
        var diagPath=fm.joinPath(assetsDir,'Simulador_Almacenamiento_Diagnostico.js');
        if(!fm.fileExists(diagPath)||!fm.isFileDownloaded(diagPath))throw Error('Módulo no disponible');
        var diagnostic=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Almacenamiento_Diagnostico');
        report=diagnostic.inventory({local:()=>FileManager.local(),cloud:()=>FileManager.iCloud(),keys:Keychain,profileStatus:function(id){
          if(id==='profileAuthority'){return professionalMarker()?'verified':'absent'}
          var r=professionalKeyRead(id==='profileMain'?professionalKeys.main:professionalKeys.backup);return !r.exists?'absent':r.config?'verified':'review';
        }});
        var conservationRows=null;
        // ALM.A01.04b.01: independent read-only reconciliation; inventory remains available on failure.
        try{
          for(var moduleFile of ['Simulador_Almacenamiento_Conciliacion.js','Simulador_Postal_Local.js','Simulador_Registro_Local.js','Simulador_Caches_Storage.js']){var mp=fm.joinPath(assetsDir,moduleFile);if(!fm.fileExists(mp)||!fm.isFileDownloaded(mp))throw Error('Módulo no disponible')}
          var reconciliation=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Almacenamiento_Conciliacion');
          var postalValidation=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Postal_Local'),registryValidation=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Registro_Local'),cacheValidation=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Caches_Storage');
          conservationRows=cacheValidation.normalizeRows;
          report.conciliation=reconciliation.reconcile({local:()=>FileManager.local(),cloud:()=>FileManager.iCloud(),profileRaw:id=>{var k=id==='main'?professionalKeys.main:professionalKeys.backup;return Keychain.contains(k)?Keychain.get(k):null},profileAuthority:professionalMarker,profileValidate:professionalConfigSchema,recoveryValidate:validRecovery,catalogValidate:(kind,x)=>kind==='Clasificaciones'?officialCatalogsValid(x):!!x&&Number.isSafeInteger(x.checkedAt)&&x.checkedAt>0&&x.checkedAt<=Date.now()&&(kind==='Postal'?postalValidation.validateIndex(x):registryValidation.validIndex(x)),populationValidate:raw=>!!postalValidation.parsePopulation(raw),normalizeCacheRows:cacheValidation.normalizeRows});
        }catch(_){report.conciliation=null}
        try{report.conservation=diagnostic.conservation({local:()=>FileManager.local(),normalizeRows:conservationRows})}catch(_){report.conservation=null}
      }catch(_){}
      if(requestId!==null)try{await web.evaluateJavaScript('window.storageDiagnosticResult('+JSON.stringify(requestId)+','+JSON.stringify(report)+');true;')}catch(_){}
      continue;
    }
    // ALM.A01.04b.02: no paths or file contents are accepted from the WebView.
    if(msg.kind==='storageLegacyReview'){
      var rid=null,legacyResult='blocked';
      try{
        var lr=JSON.parse(msg.payload||'{}');if(!Number.isSafeInteger(lr.id)||lr.id<=0||Object.keys(lr).length!==1)throw Error('Solicitud no válida');rid=lr.id;
        var stillOpen=async()=>await web.evaluateJavaScript('window.storageLegacyIsOpen('+JSON.stringify(rid)+');')===true;
        if(!await stillOpen())throw Error('Solicitud cancelada');
        for(var lf of ['Simulador_Almacenamiento_Retirada.js','Simulador_Postal_Local.js','Simulador_Registro_Local.js']){var lp=fm.joinPath(assetsDir,lf);if(!fm.fileExists(lp)||!fm.isFileDownloaded(lp))throw Error('Módulo no disponible')}
        var removal=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Almacenamiento_Retirada'),pv=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Postal_Local'),rv=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Registro_Local');
        var lm=removal.manager({local:()=>FileManager.local(),cloud:()=>FileManager.iCloud(),profileRaw:id=>{var k=id==='main'?professionalKeys.main:professionalKeys.backup;return Keychain.contains(k)?Keychain.get(k):null},profileAuthority:professionalMarker,profileValidate:professionalConfigSchema,catalogValidate:(kind,x)=>kind==='Clasificaciones'?officialCatalogsValid(x):!!x&&Number.isSafeInteger(x.checkedAt)&&x.checkedAt>0&&x.checkedAt<=Date.now()&&(kind==='Postal'?pv.validateIndex(x):rv.validIndex(x)),fromBase64:x=>Data.fromBase64String(x)});
        var candidates=lm.scan(),archived=[];try{archived=lm.archives()}catch(_){}
        var options=candidates.candidates.map(c=>({mode:'retire',entry:c})).concat(archived.map(a=>({mode:'restore',entry:a})));
        if(!options.length)legacyResult='none';else{
          var sel=new Alert();sel.title='Archivos históricos';sel.message='Selecciona un archivo. Cada actuación requiere confirmación individual. Los archivos no verificables permanecen protegidos';
          for(var option of options)sel.addAction((option.mode==='restore'?'Restaurar · ':option.entry.target.kind==='Profile'?'Retirar · ':'Cuarentena · ')+option.entry.label);
          sel.addCancelAction('Cancelar');var chosen=await sel.presentSheet();legacyResult='cancelled';
          if(Number.isInteger(chosen)&&chosen>=0&&chosen<options.length&&await stillOpen()){
            var opt=options[chosen],entry=opt.entry,isProfile=entry.target.kind==='Profile',restore=opt.mode==='restore';
            var question=restore?'Se restaurará el catálogo en su ubicación histórica sin sobrescribir archivos y se conservará la cuarentena':isProfile?'Se eliminará definitivamente este JSON histórico. El perfil principal y el respaldo de Keychain deben coincidir. No se creará otra copia en texto claro y no podrás recuperar el archivo retirado':'Se guardará una copia íntegra en la biblioteca local de cuarentena antes de retirar el original. Podrás restaurarlo desde esta misma opción';
            var confirmation=new Alert();confirmation.title=entry.label;confirmation.message=question;
            if(isProfile&&!restore)confirmation.addDestructiveAction('Eliminar definitivamente');else confirmation.addAction(restore?'Restaurar catálogo':'Trasladar a cuarentena');confirmation.addCancelAction('Cancelar');
            var answer=await confirmation.presentAlert();
            if(answer===0&&await stillOpen())legacyResult=restore?lm.restore(entry,true):lm.execute(entry,true);
          }
        }
      }catch(_){}
      if(rid!==null)try{await web.evaluateJavaScript('window.storageLegacyResult('+JSON.stringify(rid)+','+JSON.stringify(legacyResult)+');true;')}catch(_){}
      continue;
    }
    if(msg.kind==='professionalConfigDiscardDraft'){
      var cfgDiscard={};try{if(!configDraftSession)throw professionalDraftError();configDraftSession.clear()}catch(_){cfgDiscard.error=professionalDraftError().message}
      await web.evaluateJavaScript('window.configRecoveryDiscardResult('+JSON.stringify(cfgDiscard)+');true;');continue;
    }
    if(msg.kind==='professionalConfigSave'){
      var response;try{if(!professionalConfigLoaded)throw professionalStorageError();if(!configDraftSession)throw professionalDraftError();var cfgSaved=configDraftSession.save(JSON.parse(msg.payload||'{}'));response={config:cfgSaved.config};if(cfgSaved.warning)response.notice=cfgSaved.warning;else if(professionalConfigNotice)response.notice=professionalConfigNotice}catch(_){response={error:'No se pudo guardar y verificar Configuración. Se conservan los cambios pendientes'}}
      await web.evaluateJavaScript('window.configSaveResult('+JSON.stringify(response)+');true;');continue;
    }
    if(msg.kind==='configurationVcardDestination'){
      try{var card=cleanProfessionalConfig({vcard:JSON.parse(msg.payload||'{}').vcard}).vcard;if(!card)throw Error('Configura primero tu VCard');await presentOwnedVCard(card)}catch(e){await projectInfo(web,'No se pudo abrir el destino',cleanErrorText(e))}continue;
    }
    if(msg.kind==='serviceQrDestination'){
      try{var key=JSON.parse(msg.payload||'{}').key;var links={app:'https://b-san.es/?entw=70d69a030f66c2b406f2630ea82a958d',appointment:'https://www.bancosantander.es/particulares/banca-digital/cita-previa',collections:'https://online.bancosantander.es/landings/recobros'};if(Object.prototype.hasOwnProperty.call(links,key)){Safari.open(links[key])}else if(key==='vcard'){if(!professionalConfigLoaded)throw professionalStorageError();if(historicalStart&&historicalStart.policy.active())historicalStart.policy.profile();var card=(historicalStart&&historicalStart.policy.active()?historicalStart.config:loadProfessionalConfig()).vcard;if(!card)throw Error('Configura primero tu VCard');await presentOwnedVCard(card)}else throw Error('Destino no autorizado')}catch(e){await projectInfo(web,'No se pudo abrir el destino',cleanErrorText(e))}continue;
    }
    if (msg.kind === 'guaranteeRegistryWarmup') {if(gRegistryModule)gRegistryModule.getDirectory().then(index=>{catalogNotice("Registros de la Propiedad",gRegistryModule.catalogStatus());guaranteeResults.push({fn:'guaranteeRegistryResult',data:{index:index||null,persisted:gRegistryModule.isPersisted()}})}).catch(()=>guaranteeResults.push({fn:'guaranteeRegistryResult',data:{index:null}}));else guaranteeResults.push({fn:'guaranteeRegistryResult',data:{index:null}});continue;}
    if (msg.kind === 'guaranteePostalWarmup') {if(gPostalIndexModule)gPostalIndexModule.getIndex().then(()=>catalogNotice("Códigos postales",gPostalIndexModule.catalogStatus())).catch(()=>{});continue;}
    if (msg.kind === 'guaranteePostal') {
      (async function(q){var rr={token:q.token,rows:[]};try{
        var cp=/^\d{5}$/.test(String(q.cp||''))?String(q.cp):'',street=String(q.street||'').trim().slice(0,200),city=String(q.city||'').trim().slice(0,100),province=String(q.province||'').trim().slice(0,100),rc=String(q.rc||'');
        var cacheModule=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Caches_Storage'),cartoCache=cacheModule.createCache(FileManager.local(),'Candidatos');
        async function candidates(text,filter){var key=JSON.stringify([text,filter]),prev=cartoCache.get(key);if(cacheModule.fresh(prev))return prev.rows;
          var request=new Request('https://www.cartociudad.es/geocoder/api/geocoder/candidates?q='+encodeURIComponent(text)+'&limit=33'+(filter?'&cod_postal_filter='+encodeURIComponent(filter):''));request.timeoutInterval=6;var data;try{data=await request.loadJSON();if(request.response.statusCode!==200||!Array.isArray(data))throw Error('Respuesta postal no válida')}catch(e){if(prev)return cacheModule.previous(prev.rows);throw e}
          var rows=cacheModule.normalizeRows('Candidatos',key,data.slice(0,100));if(rows.length)cartoCache.put(key,rows);return rows;
        }
        var catPromise=(!cp||!city||!province)&&/^[A-Z0-9]{20}$/.test(rc)?(async()=>{try{var req=new Request('https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC='+encodeURIComponent(rc));req.timeoutInterval=8;var xml=await req.loadString();return req.response.statusCode===200?xml:''}catch(_){return ''}})():Promise.resolve('');
        catPromise.then(xml=>{if(xml)guaranteeResults.push({fn:'guaranteePostalResult',data:{token:q.token,catXml:xml,rows:[],partial:true}})}).catch(()=>{});
        var cachedPostal=cp&&gPostalIndexModule?gPostalIndexModule.peekIndex():null,cachedRows=cachedPostal?gPostalIndexModule.rowsFor(cachedPostal,cp):[];
        var localPromise=cp&&gPostalIndexModule?gPostalIndexModule.getIndex().then(index=>{catalogNotice("Códigos postales",gPostalIndexModule.catalogStatus());return gPostalIndexModule.rowsFor(index,cp)}).catch(()=>[]):Promise.resolve([]);
        localPromise.then(rows=>{if(rows.length&&!cachedRows.length)guaranteeResults.push({fn:'guaranteePostalResult',data:{token:q.token,rows,partial:true}})}).catch(()=>{});
        var cpPromise=cp?candidates(cp,'').catch(()=>null):Promise.resolve([]);
        var filteredPromise=cp?candidates(cp,cp).catch(()=>null):Promise.resolve([]);
        var streetPromise=street&&(cp||city||province)?candidates([street,cp,city,province].filter(Boolean).join(', '),cp).catch(()=>null):Promise.resolve([]);
        if(cachedRows.length)guaranteeResults.push({fn:'guaranteePostalResult',data:{token:q.token,rows:cachedRows,partial:true}});
        var results=await Promise.all([streetPromise,cpPromise,filteredPromise]),online=results.filter(Array.isArray).reduce((a,b)=>a.concat(b),[]);
        if(online.length)guaranteeResults.push({fn:'guaranteePostalResult',data:{token:q.token,rows:online,partial:true}});
        var localRows=await localPromise;rr.catXml=await catPromise;rr.rows=(localRows.length?localRows:cachedRows).concat(online);if(!rr.rows.length&&!rr.catXml&&results.every(x=>x===null))rr.error=true;
      }catch(e){rr.error=true}guaranteeResults.push({fn:'guaranteePostalResult',data:rr});})(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});continue;
    }
    if (msg.kind === 'guaranteeCatWeb') {
      try{var q=JSON.parse(msg.payload||'{}'),rc=String(q.rc||''),url=String(q.url||'');if(!/^[A-Z0-9]{20}$/.test(rc)||!/^https:\/\/www1\.sedecatastro\.gob\.es\/CYCBienInmueble\/(?:OVCBusqueda\.aspx|OVCListaBienes\.aspx\?|OVCConCiud\.aspx\?)/.test(url))throw Error('Referencia catastral inválida');if(gLastCatWeb.rc===rc&&Date.now()-gLastCatWeb.at<900)continue;gLastCatWeb={rc:rc,at:Date.now()};if(url.endsWith('OVCBusqueda.aspx'))Pasteboard.copyString(rc);Safari.open(url)}catch(e){await projectInfo(web,'No se pudo abrir Catastro',cleanErrorText(e))}continue;
    }
    if (msg.kind === 'guaranteeLookup') {
      (async function(q){var result={token:q.token,rc:q.rc};
      try {
        if (!/^[A-Z0-9]{20}$/.test(q.rc)) throw new Error('Referencia catastral inválida');
        var req = new Request('https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC='+encodeURIComponent(q.rc));
        req.timeoutInterval=8;
        await Promise.all([ (async function(){result.xml=await req.loadString()})(), (async function(){
        try { var coord = new Request('https://ovc.catastro.meh.es/ovcservweb/ovcswlocalizacionrc/ovccoordenadas.asmx/Consulta_CPMRC?Provincia=&Municipio=&SRS=EPSG:4326&RC='+encodeURIComponent(q.rc.slice(0,14)));coord.timeoutInterval=8;result.coords=await coord.loadString(); } catch(_) {}
        })()]);
      } catch(e) { result.error=cleanErrorText(e); }
      guaranteeResults.push({fn:'guaranteeLookupResult',data:result});if(!result.error){var photoResult={token:q.token,rc:q.rc};await (async function(){try { var pReq=new Request('https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral='+encodeURIComponent(q.rc.slice(0,14)));pReq.timeoutInterval=8;var pData=await pReq.load();var p64=pData.toBase64String();var ct=String((pReq.response.headers||{})['Content-Type']||(pReq.response.headers||{})['content-type']||'').toLowerCase();if(pReq.response.statusCode===200&&p64.length<1800000&&((ct.includes('image/jpeg')&&p64.startsWith('/9j/'))||(ct.includes('image/png')&&p64.startsWith('iVBORw0KGgo')))){photoResult.photo='data:'+ (p64.startsWith('/9j/')?'image/jpeg':'image/png')+';base64,'+p64;photoResult.date=new Date().toLocaleDateString('es-ES');} } catch(_) {}
        })();guaranteeResults.push({fn:'guaranteePhotoResult',data:photoResult});}
      })(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});
      continue;
    }
    if (msg.kind === 'guaranteeIdealista') {
      try {var rc=String(JSON.parse(msg.payload).rc||'');if(!/^[A-Z0-9]{20}$/.test(rc))throw new Error('Referencia catastral no válida');Pasteboard.copyString(rc);Safari.open('https://www.idealista.com/maps/');}catch(e){await projectInfo(web,'No se pudo abrir Idealista',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));}
      continue;
    }
    if (msg.kind === 'guaranteeExternal') {
      try { var u=String(JSON.parse(msg.payload).url||'');if(!/^https:\/\/(geoportal\.registradores\.org\/geoportal$|www\.google\.com\/maps\/|www1\.sedecatastro\.gob\.es\/|www\.idealista\.com\/|www\.registradores\.org\/documents\/d\/guest\/eri_3t_2026$)/.test(u))throw new Error('Enlace no autorizado');Safari.open(u); } catch(e){await projectInfo(web,'No se pudo abrir el enlace',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));}
      continue;
    }
    if (msg.kind === 'guaranteeMivau') {
      (async function(q){var rr={token:q.token,rc:q.rc};try {var req=new Request("https://cdn.mivau.gob.es/portal-web-mivau/Datos_MIVAU/CSV/VDP006_01.csv");req.timeoutInterval=8;var csv=await req.loadString();if(req.response.statusCode===200){rr.row=(function parseMivau(raw,province){
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
 const code=String(province||'').padStart(2,'0');if(!/^\d{2}$/.test(code)||code==='00')return null;
 let lines=String(raw||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(lines.length<2)return null;
 const sep=lines[0].includes(';')?';':lines[0].includes('\t')?'\t':',';
 function split(s){let a=[],v='',q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}else if(c===sep&&!q){a.push(v);v=''}else v+=c}a.push(v);return q?[]:a}
 const head=split(lines.shift()).map(norm),idx=['ano','trimestre','valor','regimen','cpro','provincia'].map(k=>head.indexOf(k));if(idx.some(i=>i<0))return null;
 let periods=new Map();for(const line of lines){let r=split(line);if(r.length!==head.length)continue;let [year,q,value,reg,pr,name]=idx.map(i=>r[i].trim());if(!/^\d{4}$/.test(year)||!/^[1-4]$/.test(q)||String(pr).padStart(2,'0')!==code||norm(reg)!=='libre'||!name)continue;
 if(!/^\d+(?:[.,]\d+)?$/.test(value)&&!/^\d{1,3}(?:\.\d{3})+,\d+$/.test(value))continue;
 let n=Number(value.includes(',')?value.replace(/\./g,'').replace(',','.'):value);if(!Number.isFinite(n)||n<=0)continue;
 let k=Number(year)*10+Number(q);let row={year:Number(year),quarter:Number(q),value:n,province:name,code};if(periods.has(k)&&JSON.stringify(periods.get(k))!==JSON.stringify(row))periods.set(k,null);else if(!periods.has(k))periods.set(k,row);
 }const keys=[...periods.keys()].sort((a,b)=>b-a);return keys.length?periods.get(keys[0]):null;
})(csv,q.province);if(rr.row)rr.row.retrievedAt=new Date().toISOString();}}catch(_){}guaranteeResults.push({fn:'guaranteeMivauResult',data:rr});})(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});continue;
    }
    if (msg.kind === 'guaranteeDistrict') {
      (async function(q){var district=await gDistrictLookup(q.province,q.municipality,q.lat,q.lon);guaranteeResults.push({fn:'guaranteeDistrictResult',data:{token:q.token,rc:q.rc,district}});})(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});continue;
    }
    if (msg.kind === 'guaranteeIdealistaMarket') {
      (async function(q){var market=await gPublicOffer(q.province,q.municipality);guaranteeResults.push({fn:'guaranteeIdealistaMarketResult',data:{token:q.token,rc:q.rc,market}});})(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});continue;
    }
    if (msg.kind === 'guaranteeIne') {
      (async function(q){var rr={token:q.token,rc:q.rc,province:q.province,ine:await gIneRows(q.province)};guaranteeResults.push({fn:'guaranteeIneResult',data:rr});})(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});continue;
    }
    if (msg.kind === 'guaranteeReportSources') {
      (async function(rq){var rr={token:rq.token};
      async function gFetchImage(url) {
        try { var r=new Request(url);r.timeoutInterval=8;var d=await r.load();var b=d.toBase64String();if(r.response.statusCode!==200||b.length>1800000)return '';return b.startsWith('/9j/')?'data:image/jpeg;base64,'+b:b.startsWith('iVBORw0KGgo')?'data:image/png;base64,'+b:''; }catch(_){return ''}
      }
      await Promise.all([(async function(){var lat=Number(rq.lat),lon=Number(rq.lon);
      if(rq.lat!=null&&rq.lon!=null&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<85&&Math.abs(lon)<=180){
        var x=lon*20037508.34/180,y=Math.log(Math.tan((90+lat)*Math.PI/360))*20037508.34/Math.PI;
        var bbox=[x-180,y-120,x+180,y+120].join(','),common='?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&SRS=EPSG:3857&BBOX='+bbox+'&WIDTH=900&HEIGHT=600&STYLES=&FORMAT=image/jpeg&LAYERS=';
        var maps=await Promise.all([gFetchImage('https://www.ign.es/wms-inspire/pnoa-ma'+common+'OI.OrthoimageCoverage'),gFetchImage('https://ovc.catastro.meh.es/cartografia/INSPIRE/spadgcwms.aspx'+common+'CP.CadastralParcel')]);rr.ortho=maps[0];rr.parcel=maps[1];
      }})(),(async()=>{if(rq.municipality&&['35','38'].includes(String(rq.province).padStart(2,'0'))){try{rr.market=await gPublicOffer(rq.province,rq.municipality)}catch(_){} }})(),(async()=>{if(rq.municipality){try{rr.district=await gDistrictLookup(rq.province,rq.municipality,Number(rq.lat),Number(rq.lon))}catch(_){} }})(),(async()=>{if(rq.municipality&&['35','38'].includes(String(rq.province).padStart(2,'0'))){try{rr.ine=await gIneRows(rq.province)}catch(_){} }})()]);
      guaranteeResults.push({fn:'guaranteeReportSourcesResult',data:rr});
      })(JSON.parse(msg.payload||'{}')).catch(function(e){console.error(cleanErrorText(e))});
      continue;
    }

    if (msg.kind === 'guaranteeReport') {
      try { var gp=JSON.parse(msg.payload);var ge=importModule('Calculadora_de_Refinanciaciones_9.3/Simulador_Page_PDF_Engine');var gd=ge.buildPagePdf(gp,true);var gf=FileManager.local();var gpath=gf.joinPath(gf.temporaryDirectory(),'Informe patrimonial del inmueble '+String(gp.id||'G').replace(/[^G0-9]/g,'')+'.pdf');gf.write(gpath,gd);await QuickLook.present(gpath,true); }
      catch(e){await projectInfo(web,'No se pudo generar el informe patrimonial del inmueble',String(e));}
      continue;
    }

    if (msg.kind === "historicalPdf") {
      try {
        var historicalPayload = JSON.parse(msg.payload || "{}");
        if (!historicalPayload.sim) throw new Error("No hay una simulación activa para generar el informe");
        if (!historicalPdfEngine) {
          historicalPdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Historical_PDF_Engine");
        }
        if (!historicalPdfEngine || typeof historicalPdfEngine.buildDetailedReportPdf !== "function") {
          throw new Error("No se pudo cargar el motor histórico del informe");
        }
        var historicalData = historicalPdfEngine.buildDetailedReportPdf(historicalPayload);
        var historicalLocal = FileManager.local();
        var historicalPath = historicalLocal.joinPath(historicalLocal.temporaryDirectory(), historicalPayload.filename || "Informe de simulación.pdf");
        historicalLocal.write(historicalPath, historicalData);
        await QuickLook.present(historicalPath, true);
      } catch (e) {
        await projectInfo(web, "No se pudo generar el informe", String(e));
      }
    } else if (msg.kind === "pdf") {
      try {
        await setPdfButton(web, "Generando PDF…", true);
        var sim = JSON.parse(msg.payload || "{}");

        if (!pdfEngine) {
          pdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_PDF_Engine");
        }
        if (!pdfEngine || typeof pdfEngine.buildVectorPdf !== "function") {
          throw new Error("No se pudo cargar el motor vectorial del PDF");
        }

        var pdfData = pdfEngine.buildVectorPdf(sim);
        var local = FileManager.local();
        var pdfPath = local.joinPath(local.temporaryDirectory(), sim.filename || "Simulacion_de_refinanciacion.pdf");
        local.write(pdfPath, pdfData);
        await setPdfButton(web, "Resumen de simulación (PDF)", false);

        await QuickLook.present(pdfPath, true);

      } catch (e) {
        await setPdfButton(web, "Resumen de simulación (PDF)", false);
        await projectInfo(web, "No se pudo generar el PDF", String(e));
      }
    } else if (msg.kind === "detailedPdf") {
      try {
        await setDetailedPdfStatus(web, "Generando informe…", true);
        var detailedPayload = JSON.parse(msg.payload || "{}");
        if (!detailedPayload.sim) throw new Error("No hay una simulación activa para generar el informe");

        if (!reportPdfEngine) {
          reportPdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Report_PDF_Engine");
        }
        if (!reportPdfEngine || typeof reportPdfEngine.buildDetailedReportPdf !== "function") {
          throw new Error("No se pudo cargar el motor de refinanciación");
        }

        var detailedData = reportPdfEngine.buildDetailedReportPdf(detailedPayload);
        var localDetailed = FileManager.local();
        var detailedPath = localDetailed.joinPath(
          localDetailed.temporaryDirectory(),
          detailedPayload.filename || "Simulación de refinanciación.pdf"
        );
        localDetailed.write(detailedPath, detailedData);
        await setDetailedPdfStatus(web, "Generar informe (PDF)", false);
        await QuickLook.present(detailedPath, true);
        await projectToast(web, "Informe PDF generado");
        try { await web.evaluateJavaScript("window.restoreConsolidatedPdfPosition && window.restoreConsolidatedPdfPosition();'ok';"); } catch (_) {}

      } catch (e) {
        await setDetailedPdfStatus(web, "Generar informe (PDF)", false);
        await projectInfo(web, "No se pudo generar la refinanciación", String(e));
      }
      continue;
    } else if (msg.kind === "detailedPdfDownload") {
      try {
        var detailedDownloadPayload = JSON.parse(msg.payload || "{}");
        if (!detailedDownloadPayload.sim) throw new Error("No hay una simulación activa para generar el informe");
        if (!reportPdfEngine) reportPdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Report_PDF_Engine");
        var detailedDownloadData = reportPdfEngine.buildDetailedReportPdf(detailedDownloadPayload);
        var detailedDownloadTarget = downloadsBookmarkTarget();
        var detailedDownloadName = safePagePdfFilename(detailedDownloadPayload.filename || "Simulación de refinanciación.pdf");
        var detailedDownloadPath = detailedDownloadTarget.fm.joinPath(detailedDownloadTarget.dir, detailedDownloadName);
        detailedDownloadTarget.fm.write(detailedDownloadPath, detailedDownloadData);
        await projectToast(web, "Informe PDF descargado");
      } catch (e) {
        await projectInfo(web, "No se pudo generar el PDF", String(e));
      }
      continue;
    } else if (msg.kind === "emailDetailedPdfStart") {
      try {
        var emailDetailedPayload = JSON.parse(msg.payload || "{}");
        var emailDetailedTo = String(emailDetailedPayload.to || "").trim();
        if (!emailDetailedTo) throw new Error("No se indicó un destinatario");
        if (!emailDetailedPayload.sim) throw new Error("No hay una simulación activa para generar el informe");
        if (!reportPdfEngine) reportPdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Report_PDF_Engine");
        if (!reportPdfEngine || typeof reportPdfEngine.buildDetailedReportPdf !== "function") throw new Error("No se pudo cargar el motor de refinanciación");
        var emailDetailedData = reportPdfEngine.buildDetailedReportPdf(emailDetailedPayload);
        var emailDetailedLocal = FileManager.local();
        var emailDetailedName = safePagePdfFilename(emailDetailedPayload.filename || "Simulación de refinanciación.pdf");
        var emailDetailedPath = emailDetailedLocal.joinPath(emailDetailedLocal.temporaryDirectory(), emailDetailedName);
        emailDetailedLocal.write(emailDetailedPath, emailDetailedData);
        await web.evaluateJavaScript("window.setDetailedEmailStatus && window.setDetailedEmailStatus('',false,false);'ok';");
        var detailedMail = new Mail();
        detailedMail.toRecipients = [emailDetailedTo];
        detailedMail.subject = "Simulación orientativa y sin validez contractual";
        detailedMail.body = "Se adjunta simulación de refinanciación.\n\n(*) Simulación orientativa y sin validez contractual, calculada según los datos introducidos por el usuario mediante el sistema de amortización francés (cuota constante), con carencia técnica inicial de solo intereses cuando la fecha de efecto no coincide con el último día natural del mes. No incluye comisiones, seguros u otros gastos asociados que pudieran aplicarse. Financiación sujeta a la aprobación crediticia del solicitante conforme a los criterios de riesgo, solvencia, documentación y política interna de la entidad. En caso de duda, consulta con tu oficina.\n\nValidez máxima: 15 días desde su emisión";
        detailedMail.addFileAttachment(emailDetailedPath);
        await detailedMail.send();
      } catch (e) {
        try { await web.evaluateJavaScript("window.setDetailedEmailStatus && window.setDetailedEmailStatus('No se pudo preparar el correo.',false,false);'ok';"); } catch (_) {}
        await projectInfo(web, "No se pudo preparar el correo", String(e));
      }
      continue;
    } else if (msg.kind === "emailPagePdfStart") {
      var emailJobFinished = false;
      try {
        var emailMeta = JSON.parse(msg.payload || "{}");
        var emailPageCount = Math.max(0, Math.floor(Number(emailMeta.pageCount) || 0));
        var emailTo = String(emailMeta.to || "").trim();
        if (!emailPageCount || emailPageCount > 120) throw new Error("Número de páginas no válido para el envío");
        if (!emailTo) throw new Error("No se indicó un destinatario");
        if (!pagePdfEngine) pagePdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Page_PDF_Engine");
        if (!pagePdfEngine || typeof pagePdfEngine.buildPagePdf !== "function") throw new Error("No se pudo cargar el motor de impresión de página completa");
        var emailPages = [];
        for (var emailPageIndex = 0; emailPageIndex < emailPageCount; emailPageIndex++) {
          var emailRenderScript = "(function(){window.renderPagePdfPageForNative(" + emailPageIndex + ").then(function(r){completion(r)}).catch(function(e){completion(JSON.stringify({error:String(e&&e.message?e.message:e)}))});return null;})();";
          var emailPageRaw = await web.evaluateJavaScript(emailRenderScript, true);
          var emailPage = typeof emailPageRaw === "string" ? JSON.parse(emailPageRaw) : emailPageRaw;
          if (!emailPage || emailPage.error) throw new Error(emailPage && emailPage.error ? emailPage.error : "No se pudo renderizar la página " + (emailPageIndex + 1));
          if (!emailPage.base64 || !emailPage.width || !emailPage.height) throw new Error("La página " + (emailPageIndex + 1) + " llegó incompleta");
          emailPages.push(emailPage);
        }
        var emailPdfData = pagePdfEngine.buildPagePdf({ pages: emailPages });
        var emailLocal = FileManager.local();
        var emailPdfName = safePagePdfFilename(emailMeta.filename || "Refinanciación.pdf");
        var emailPdfPath = emailLocal.joinPath(emailLocal.temporaryDirectory(), emailPdfName);
        emailLocal.write(emailPdfPath, emailPdfData);
        await web.evaluateJavaScript("window.finishPagePdfJob && window.finishPagePdfJob();'ok';");
        emailJobFinished = true;
        var mail = new Mail();
        mail.toRecipients = [emailTo];
        mail.subject = String(emailMeta.subject || "Informe de refinanciación");
        mail.body = "Adjunto se remite el informe de refinanciación generado desde la simulación.";
        mail.addFileAttachment(emailPdfPath);
        await mail.send();
      } catch (e) {
        if (!emailJobFinished) { try { await web.evaluateJavaScript("window.finishPagePdfJob && window.finishPagePdfJob();'ok';"); } catch (_) {} }
        await projectInfo(web, "No se pudo preparar el correo", String(e));
      }
      continue;
    } else if (msg.kind === "pagePdfBlocked") {
      await projectInfo(web, "Datos pendientes", String(msg.payload || "Completa todos los datos de entrada antes de imprimir en PDF"));
      continue;
    } else if (msg.kind === "pagePdfPrepareError") {
      await projectInfo(web, "No se pudo preparar el PDF", String(msg.payload || "Error desconocido"));
      continue;
    } else if (msg.kind === "sectionA4PdfStart") {
      try {
        var a4Meta = JSON.parse(msg.payload || "{}");
        var a4Page = a4Meta.page || null;
        if (!a4Page || !a4Page.base64 || !a4Page.width || !a4Page.height) throw new Error("El informe A4 llegó incompleto");
        if (!pagePdfEngine) pagePdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Page_PDF_Engine");
        if (!pagePdfEngine || typeof pagePdfEngine.buildPagePdf !== "function") throw new Error("No se pudo cargar el motor PDF A4");
        var a4Data = pagePdfEngine.buildPagePdf({ pages: [a4Page] });
        var a4Target = downloadsBookmarkTarget();
        var a4Name = safePagePdfFilename(a4Meta.filename || ((a4Meta.app || "Informe") + ".pdf"));
        var a4Path = a4Target.fm.joinPath(a4Target.dir, a4Name);
        a4Target.fm.write(a4Path, a4Data);
        await web.evaluateJavaScript("window.finishSectionA4Pdf && window.finishSectionA4Pdf();'ok';");
        await projectInfo(web, "PDF guardado", a4Name + "\n\nArchivos > Descargas");
      } catch (e) {
        try { await web.evaluateJavaScript("window.finishSectionA4Pdf && window.finishSectionA4Pdf();'ok';"); } catch (_) {}
        await projectInfo(web, "No se pudo generar el PDF", String(e && e.message ? e.message : e));
      }
    } else if (msg.kind === "pagePdfStart") {
      var pageJobFinished = false;
      try {
        var pageMeta = JSON.parse(msg.payload || "{}");
        var pageCount = Math.max(0, Math.floor(Number(pageMeta.pageCount) || 0));
        if (!pageCount || pageCount > 120) throw new Error("Número de páginas no válido para la exportación");

        var target = downloadsBookmarkTarget();
        if (!pagePdfEngine) {
          pagePdfEngine = importModule("Calculadora_de_Refinanciaciones_9.3/Simulador_Page_PDF_Engine");
        }
        if (!pagePdfEngine || typeof pagePdfEngine.buildPagePdf !== "function") {
          throw new Error("No se pudo cargar el motor de impresión de página completa");
        }

        var pages = [];
        for (var pageIndex = 0; pageIndex < pageCount; pageIndex++) {
          var renderScript =
            "(function(){" +
            "window.renderPagePdfPageForNative(" + pageIndex + ")" +
            ".then(function(r){completion(r)})" +
            ".catch(function(e){completion(JSON.stringify({error:String(e&&e.message?e.message:e)}))});" +
            "return null;" +
            "})();";
          var pageRaw = await web.evaluateJavaScript(renderScript, true);
          var page = typeof pageRaw === "string" ? JSON.parse(pageRaw) : pageRaw;
          if (!page || page.error) throw new Error(page && page.error ? page.error : "No se pudo renderizar la página " + (pageIndex + 1));
          if (!page.base64 || !page.width || !page.height) throw new Error("La página " + (pageIndex + 1) + " llegó incompleta");
          pages.push(page);
        }

        var pagePdfData = pagePdfEngine.buildPagePdf({ pages: pages });
        var pagePdfName = safePagePdfFilename(pageMeta.filename);
        var pagePdfPath = target.fm.joinPath(target.dir, pagePdfName);
        target.fm.write(pagePdfPath, pagePdfData);
        await web.evaluateJavaScript("window.finishPagePdfJob && window.finishPagePdfJob();'ok';");
        pageJobFinished = true;

        await projectInfo(web, "PDF guardado", pagePdfName + "\n\nArchivos > Descargas");
      } catch (e) {
        if (!pageJobFinished) {
          try { await web.evaluateJavaScript("window.finishPagePdfJob && window.finishPagePdfJob();'ok';"); } catch (_) {}
        }
        await projectInfo(web, "No se pudo guardar el PDF", String(e));
      }
      continue;
    } else if (msg.kind === "qrSave") {
      try {
        var qrPayload = JSON.parse(msg.payload || "{}");
        if (!qrPayload.base64 || !qrPayload.name) throw new Error("No se pudo preparar la imagen del código QR");
        var qrData = Data.fromBase64String(qrPayload.base64);
        var qrImage = Image.fromData(qrData);
        if (!qrImage) throw new Error("No se pudo crear la imagen del código QR");

        await Photos.save(qrImage);

        await projectToast(web, "Código QR guardado");
      } catch (e) {
        await projectInfo(web,'No se pudo guardar el QR',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "graphOpen") {
      try {
        var graphOpenPayload = JSON.parse(msg.payload || "{}");
        if (!graphOpenPayload.html) throw new Error("No se pudo preparar la vista ampliada del gráfico");
        var graphWeb = new WebView();
        await graphWeb.loadHTML(graphOpenPayload.html);
        await graphWeb.present(true);
      } catch (e) {
        await projectInfo(web,'No se pudo abrir el gráfico',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "graphSave") {
      try {
        var graphPayload = JSON.parse(msg.payload || "{}");
        if (!graphPayload.base64 || !graphPayload.name) throw new Error("No se pudo preparar la imagen del gráfico");
        var graphData = Data.fromBase64String(graphPayload.base64);
        var graphImage = Image.fromData(graphData);
        if (!graphImage) throw new Error("No se pudo crear la imagen del gráfico");

        await Photos.save(graphImage);

        await projectToast(web, "Gráfico guardado");
      } catch (e) {
        await projectInfo(web,'No se pudo guardar el gráfico',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "facadePhotoSave") {
      try {
        var facadePayload = JSON.parse(msg.payload || "{}");
        if (!facadePayload.base64 || !/^(jpeg|png)$/.test(facadePayload.type || "")) throw new Error("Fotografía no disponible");
        var facadeImage = Image.fromData(Data.fromBase64String(facadePayload.base64));
        if (!facadeImage) throw new Error("No se pudo preparar la fotografía");
        await Photos.save(facadeImage);
        await projectToast(web, "Fotografía guardada");
      } catch (e) {
        await projectInfo(web,'No se pudo guardar la fotografía',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "confirmDeleteOperation") {
      try {
        var delReq = {};
        try { delReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        var kind = String(delReq.operationKind || "");
        var idx = Number(delReq.index) || 0;
        var affected = Number(delReq.affected) || 0;
        var delTitle = kind === "S" ? "Eliminar simulación" : "Eliminar operación vigente";
        var summary = String(delReq.summary || (kind + idx));
        var delMessage = summary;
        if (affected) delMessage += "\n\n" + (affected === 1 ? "Se anulará una vinculación asociada" : "Se anularán " + affected + " vinculaciones asociadas");
        if (await projectConfirm(web,delTitle,delMessage,"Eliminar","Cancelar")) {
          await web.evaluateJavaScript(
            "window.onMultiDeleteDecision && window.onMultiDeleteDecision(" +
            JSON.stringify(kind) + "," + JSON.stringify(String(delReq.id || "")) + ",true);'ok';"
          );
        }
      } catch (e) {
        await projectCritical(web,'No se pudo eliminar',n18SafeNativeError(e,'Comprueba el estado actual antes de volver a intentarlo'));
      }
      continue;
    } else if (msg.kind === "confirmDeleteHolder") {
      try {
        var holderReq = {};
        try { holderReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        var holderId = String(holderReq.id || "");
        var holderIndex = Number(holderReq.index) || 0;
        if (await projectConfirm(web,"Eliminar titular","¿Quieres eliminar el titular T" + holderIndex + " y todos sus datos?","Eliminar","Cancelar")) {
          await web.evaluateJavaScript(
            "window.onHolderDeleteDecision && window.onHolderDeleteDecision(" +
            JSON.stringify(holderId) + ",true);'ok';"
          );
        }
      } catch (e) {
        await projectCritical(web,'No se pudo eliminar',n18SafeNativeError(e,'Comprueba el estado actual antes de volver a intentarlo'));
      }
      continue;
    } else if (msg.kind === "confirmResetSection") {
      try {
        var resetReq = {};
        try { resetReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        var resetSection = String(resetReq.section || "");
        var resetLabel = String(resetReq.label || "esta sección");
        var resetSubject = resetSection === "simulation" ? "esta simulación" : resetSection === "comparison" ? "esta comparativa" : resetSection === "detail" ? "esta sección de detalle de cliente" : "esta sección de refinanciación";
        var resetMessage = resetSection === "report"
          ? "¿Reiniciar todos los campos de entrada de " + resetSubject + "? Los resultados calculados no se eliminarán."
          : "¿Reiniciar todos los formularios de entrada de " + resetSubject + "? Podrás deshacer esta acción.";
        if (await projectConfirm(web,"Reiniciar " + resetLabel,resetMessage,"Reiniciar","Cancelar")) {
          await web.evaluateJavaScript(
            "window.onSectionResetDecision && window.onSectionResetDecision(" +
            JSON.stringify(resetSection) + ",true);'ok';"
          );
        }
      } catch (e) {
        await projectCritical(web,'No se pudo reiniciar',n18SafeNativeError(e,'Comprueba el estado actual antes de volver a intentarlo'));
      }
      continue;
    } else if (msg.kind === "draftBrowserList") {
      try {
        var listReq = {}; try { listReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        rhi85Diag('list-start',null,true);var browserData = listMultiDraftBrowserItems(listReq.relativeDir || "");rhi85Diag('list-end',null,true);
        await web.evaluateJavaScript(
          "window.setDocumentsBrowserItems && window.setDocumentsBrowserItems(" + JSON.stringify(browserData.items) + "," + JSON.stringify(browserData.relativeDir) + "," + JSON.stringify(listReq.requestId||null) + ");'ok';"
        );
      } catch (e) {
        rhi85Diag('list-error',null,true);await projectInfo(web,'No se pudieron cargar los documentos',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "draftBrowserSearch") {
      try {
        var searchReq = {}; try { searchReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        rhi85Diag('search-start',null,true);var searchData = searchMultiDraftBrowserItems(searchReq.query || "");rhi85Diag('search-end',null,true);
        await web.evaluateJavaScript(
          "window.setDocumentsSearchResults && window.setDocumentsSearchResults(" + JSON.stringify(searchData.items) + "," + JSON.stringify(searchData.query) + "," + JSON.stringify(searchReq.requestId||null) + ");'ok';"
        );
      } catch (e) {
        rhi85Diag('search-error',null,true);await projectInfo(web,'No se pudo realizar la búsqueda',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "draftBrowserFolders") {
      try {
        var folders = listDraftFoldersRecursively();
        await web.evaluateJavaScript("window.setDocumentsFolderPicker && window.setDocumentsFolderPicker(" + JSON.stringify(folders) + ");'ok';");
      } catch (e) {
        await projectInfo(web,'No se pudieron cargar las carpetas',n18SafeNativeError(e,'Comprueba la disponibilidad del destino y vuelve a intentarlo'));
      }
      continue;
    } else if (msg.kind === "draftBrowserRecovery") {
      try { await docsRecoveryBrowser(web); } catch(e) { await projectCritical(web,'No se pudo completar la recuperación',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserUndo") {
      try { await undoDocumentsAction(web); } catch(e) { await projectCritical(web,'No se pudo deshacer',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserRename") {
      try { await documentsMutation(web,msg,renameMultiDraftFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudo renombrar la simulación',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserCreateFolder") {
      try { await documentsMutation(web,msg,createDraftFolderFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudo crear la carpeta',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserRenameFolder") {
      try { await documentsMutation(web,msg,renameDraftFolderFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudo renombrar la carpeta',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserDeleteFolder") {
      try { await documentsMutation(web,msg,deleteDraftFolderFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudo eliminar la carpeta',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserMove") {
      try { await documentsMutation(web,msg,moveMultiDraftsFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudieron mover las simulaciones',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserMoveFolder") {
      try { await documentsMutation(web,msg,moveDraftFolderFromBrowser); }
      catch (e) { await projectCritical(web,'No se pudo mover la carpeta',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación')); }
      continue;
    } else if (msg.kind === "draftBrowserOpen") {
      var draftOpened=false,docRequestId=null;
      try {docRequestId=JSON.parse(msg.payload||"{}").requestId;draftOpened=(await openMultiDraftFromBrowser(web, msg))===true; }
      catch (e) { /* El cierre del flujo presenta un único aviso persistente. */ }
      finally {await finishDraftBrowserOpen(web,draftOpened,docRequestId)}
      continue;
    } else if (msg.kind === "draftBrowserDelete") {
      try { await documentsMutation(web,msg,deleteMultiDraftsFromBrowser); }
      catch (e) {
        await projectCritical(web,'No se pudieron eliminar las simulaciones',n18SafeNativeError(e,'Comprueba Documentos y Recuperar eliminados antes de repetir la operación'));
      }
      continue;
    } else if (msg.kind === "draftSave") {
      try { await saveMultiDraft(web, msg); }
      catch (e) {
        try { await web.evaluateJavaScript("window.onMultiDraftSaveFailed && window.onMultiDraftSaveFailed();'ok';"); } catch (_) {}
        await projectCritical(web,'No se pudo guardar la simulación',n18SafeNativeError(e,'Comprueba Documentos y la disponibilidad de iCloud antes de volver a guardar'));
      }
      continue;
    } else if (msg.kind === "draftOpen") {
      try { await openMultiDraft(web); }
      catch (e) {
        await projectCritical(web,'No se pudo abrir la simulación',n18SafeNativeError(e,'Comprueba el estado actual antes de volver a intentarlo'));
      }
      continue;
    } else if (msg.kind === "notificationsRead" || msg.kind === "notificationsUnread") {
      try {
        var readReq = {};
        try { readReq = JSON.parse(msg.payload || "{}"); } catch (_) {}
        var updatedNotifications = setEconomicNotificationsRead(readReq.ids || [], msg.kind === "notificationsRead");
        await web.evaluateJavaScript(
          "window.setHomeNotifications && window.setHomeNotifications(" + JSON.stringify(updatedNotifications) + ");'ok';"
        );
      } catch (_) {}
      continue;
    } else if (msg.kind === "euribor") {
      try {
        var freshEuribor = await loadOfficialEuribor();
        var freshEconomic = await loadOfficialEconomicReferences();
        var freshNotifications = syncEconomicNotifications(freshEuribor,freshEconomic);
        await web.evaluateJavaScript(
          "window.setEuriborData && window.setEuriborData(" + JSON.stringify(freshEuribor) + ");" +
          "window.setOfficialEconomicReferences && window.setOfficialEconomicReferences(" + JSON.stringify(freshEconomic) + ");" +
          "window.setHomeNotifications && window.setHomeNotifications(" + JSON.stringify(freshNotifications) + ");'ok';"
        );
      } catch (_) {}
      continue;
    } else if (msg.kind === "exit") {
      exitRequestedByApp = true;
      discardCloseRecovery(true);
      await requestCleanExit();
      break;
    }
  }

  try { await presentation; } catch (_) {}
  rhi85Diag('end',null,true);
  // No se realizan escrituras del expediente después de Close: la copia ya quedó persistida.

}

var closeOnly = args.queryParameters && args.queryParameters.closeSimulator === "1";
if (closeOnly) {
  // Esta segunda ejecución no abre ninguna WebView. Solo manda a Inicio y termina.
  runExitShortcut();
  Script.complete();
} else {
  await runSimulator();
  Script.complete();
}
