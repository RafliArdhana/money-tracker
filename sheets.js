/* Penyimpanan lokal di HP (tanpa Google, tanpa server). Data di localStorage. */
(function(){
var KAT=['Jajan','Makan','Bensin','Belanja','Hiburan','Urgent','Keluarga','Investasi'];
var KEY='mt_local_rows',KKEY='mt_local_kat';
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return []}}
function write(rows){localStorage.setItem(KEY,JSON.stringify(rows))}
function clean(t){
  var j=Math.round(Number(t.jumlah));
  if(!(j>0))throw new Error('Jumlah harus lebih dari 0');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(t.tanggal))throw new Error('Tanggal tidak valid');
  if(!String(t.ket||'').trim())throw new Error('Keterangan wajib diisi');
  return {id:t.id,tanggal:t.tanggal,ket:String(t.ket).trim(),jenis:t.jenis,jumlah:j};
}
function parseSeed(txt){
  var out=[];String(txt).trim().split('\n').forEach(function(l){
    var p=l.trim().split('|');if(p.length<4||!/^\d{4}-\d{2}-\d{2}$/.test(p[0]))return;
    out.push({id:'T'+('0000'+(out.length+1)).slice(-4),tanggal:p[0],ket:p[1],jenis:p[2],jumlah:parseInt(p[3],10)});
  });return out;
}
var API={
  persist:function(){try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}},
  apiLoad:function(){
    var kat=KAT.slice();try{var k=JSON.parse(localStorage.getItem(KKEY)||'null');if(k&&k.length)kat=k}catch(e){}
    return Promise.resolve({rows:read(),kategori:kat});
  },
  apiSave:function(t){
    return new Promise(function(res){
      t=clean(t);var rows=read(),i=rows.findIndex(function(r){return r.id===t.id});
      if(i>=0)rows[i]=t;else rows.push(t);write(rows);res({ok:true});
    });
  },
  apiDelete:function(id){return new Promise(function(res){write(read().filter(function(r){return r.id!==id}));res({ok:true})})},
  importSeed:function(txt){
    var rows=parseSeed(txt);if(!rows.length)return Promise.reject(new Error('File tidak berisi data yang dikenali'));
    if(read().length)return Promise.reject(new Error('Data sudah ada, impor dibatalkan'));
    write(rows);return Promise.resolve(rows.length);
  },
  exportText:function(){
    return read().slice().sort(function(a,b){return a.tanggal<b.tanggal?-1:a.tanggal>b.tanggal?1:0}).map(function(r){return [r.tanggal,r.ket,r.jenis,r.jumlah].join('|')}).join('\n')+'\n';
  },
  count:function(){return read().length}
};
window.MT_API=API;
})();
