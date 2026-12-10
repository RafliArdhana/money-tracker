/* Lapisan data: Google Sheets API langsung dari browser (tanpa server). */
(function(){
var CFG=window.MT_CONFIG||{};
var SCOPE='https://www.googleapis.com/auth/spreadsheets';
var KAT=['Jajan','Makan','Bensin','Belanja','Hiburan','Urgent','Keluarga','Investasi'];
var token=null,tokenExp=0,client=null,sheetIdCache=null;
try{token=localStorage.getItem('mt_tok');tokenExp=+localStorage.getItem('mt_exp')||0;if(Date.now()>=tokenExp-60000){token=null;tokenExp=0}}catch(e){}
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function clientId(){try{var q=new URLSearchParams(location.search).get('cid');if(q){lsSet('mt_client_id',q.trim());lsSet('mt_signed','0');history.replaceState(null,'',location.pathname)}}catch(e){}return CFG.CLIENT_ID||lsGet('mt_client_id')||''}
function sid(){return lsGet('mt_sheet_id')||CFG.SPREADSHEET_ID}
var API={
  clientId:clientId,
  setClientId:function(v){lsSet('mt_client_id',v.trim())},
  hasSession:function(){return lsGet('mt_signed')==='1'},
  signedIn:function(){return !!token&&Date.now()<tokenExp-60000},
  // prompt: '' = diam-diam jika sudah pernah setuju; 'select_account' = pilih akun
  signIn:function(silent){
    return new Promise(function(res,rej){
      if(!window.google||!google.accounts){rej(new Error('Layanan Google belum termuat. Periksa koneksi.'));return}
      if(!clientId()){rej(new Error('Client ID belum diisi'));return}
      if(!client){
        client=google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:SCOPE,callback:function(){} });
      }
      client.callback=function(r){
        if(r.error){rej(new Error(r.error_description||r.error));return}
        token=r.access_token;tokenExp=Date.now()+(r.expires_in||3600)*1000;lsSet('mt_signed','1');lsSet('mt_tok',token);lsSet('mt_exp',String(tokenExp));res();
      };
      client.error_callback=function(e){rej(new Error((e&&e.type)||'Login dibatalkan'))};
      client.requestAccessToken({prompt:silent?'':'select_account'});
    });
  },
  signOut:function(){try{if(token&&google.accounts)google.accounts.oauth2.revoke(token,function(){})}catch(e){}token=null;tokenExp=0;lsSet('mt_signed','0')}
};
function ensure(){return API.signedIn()?Promise.resolve():API.signIn(true)}
function call(method,path,body){
  return ensure().then(function(){
    return fetch('https://sheets.googleapis.com/v4/spreadsheets/'+sid()+path,{method:method,headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  }).then(function(r){
    if(r.status===401){token=null;lsSet('mt_exp','0');throw new Error('Sesi habis, ketuk sinkron lagi')}
    return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('Error '+r.status));return j});
  });
}
function pad(n){return n<10?'0'+n:''+n}
function serialToStr(v){
  if(typeof v==='string')return v;
  var d=new Date(Math.round((v-25569)*86400)*1000); // UTC
  return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
}
function parseSeed(txt){
  var out=[];String(txt).trim().split('\n').forEach(function(l){
    var p=l.trim().split('|');if(p.length<4||!/^\d{4}-\d{2}-\d{2}$/.test(p[0]))return;
    out.push(['T'+('0000'+(out.length+1)).slice(-4),p[0],p[1],p[2],parseInt(p[3],10)]);
  });return out;
}
function rowVals(t){return [t.id,t.tanggal,t.ket,t.jenis,t.jumlah]}
function clean(t){
  var j=Math.round(Number(t.jumlah));
  if(!(j>0))throw new Error('Jumlah harus lebih dari 0');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(t.tanggal))throw new Error('Tanggal tidak valid');
  if(!String(t.ket||'').trim())throw new Error('Keterangan wajib diisi');
  return {id:t.id,tanggal:t.tanggal,ket:String(t.ket).trim(),jenis:t.jenis,jumlah:j};
}
function sheetMeta(){
  return call('GET','?fields=sheets.properties(sheetId,title)').then(function(m){
    var out={};m.sheets.forEach(function(s){out[s.properties.title]=s.properties.sheetId});return out;
  });
}
function setup(){
  return sheetMeta().then(function(meta){
    if(meta.Data!=null){sheetIdCache=meta.Data;return}
    var reqs=[{addSheet:{properties:{title:'Data',gridProperties:{frozenRowCount:1}}}}];
    if(meta.Kategori==null)reqs.push({addSheet:{properties:{title:'Kategori'}}});
    if(meta.Ringkasan==null)reqs.push({addSheet:{properties:{title:'Ringkasan'}}});
    return call('POST',':batchUpdate',{requests:reqs}).then(function(r){
      sheetIdCache=r.replies[0].addSheet.properties.sheetId;
      var rows=[['ID','Tanggal','Keterangan','Jenis','Jumlah']];
      rows=rows.concat(parseSeed(window.SEED||''));
      var ring=[['Bulan'].concat(KAT,['Total'])];
      var cols='BCDEFGHI';
      for(var m=1;m<=12;m++){
        var r=m+1,row=['=DATE(2026,'+m+',1)'];
        for(var c=0;c<8;c++)row.push('=SUMIFS(Data!$E$2:$E,Data!$D$2:$D,'+cols[c]+'$1,Data!$B$2:$B,">="&$A'+r+',Data!$B$2:$B,"<"&EDATE($A'+r+',1))');
        row.push('=SUM(B'+r+':I'+r+')');ring.push(row);
      }
      var tot=['Total'];'BCDEFGHIJ'.split('').forEach(function(c){tot.push('=SUM('+c+'2:'+c+'13)')});ring.push(tot);
      var data=[{range:'Data!A1',values:rows},{range:'Ringkasan!A1',values:ring}];
      if(meta.Kategori==null)data.push({range:'Kategori!A1',values:[['Jenis']].concat(KAT.map(function(k){return [k]}))});
      return call('POST','/values:batchUpdate',{valueInputOption:'USER_ENTERED',data:data}).then(function(){
        var rid=sheetIdCache;
        return call('POST',':batchUpdate',{requests:[
          {repeatCell:{range:{sheetId:rid,startRowIndex:0,endRowIndex:1},cell:{userEnteredFormat:{backgroundColor:{red:.008,green:.13,blue:.37},textFormat:{bold:true,foregroundColor:{red:1,green:1,blue:1}}}},fields:'userEnteredFormat(backgroundColor,textFormat)'}},
          {repeatCell:{range:{sheetId:rid,startRowIndex:1,startColumnIndex:1,endColumnIndex:2},cell:{userEnteredFormat:{numberFormat:{type:'DATE',pattern:'dd mmm yyyy'}}},fields:'userEnteredFormat.numberFormat'}},
          {repeatCell:{range:{sheetId:rid,startRowIndex:1,startColumnIndex:4,endColumnIndex:5},cell:{userEnteredFormat:{numberFormat:{type:'NUMBER',pattern:'"Rp "#,##0'}}},fields:'userEnteredFormat.numberFormat'}}
        ]});
      });
    });
  });
}
function dataSheetId(){
  if(sheetIdCache!=null)return Promise.resolve(sheetIdCache);
  return sheetMeta().then(function(m){sheetIdCache=m.Data;return m.Data});
}
function findRow(id){
  return call('GET','/values/Data!A:A').then(function(r){
    var v=r.values||[];for(var i=1;i<v.length;i++)if(v[i][0]===id)return i+1;return 0;
  });
}
API.apiLoad=function(){
  return setup().then(function(){
    return call('GET','/values/Data!A2:E?valueRenderOption=UNFORMATTED_VALUE');
  }).then(function(r){
    var rows=[];(r.values||[]).forEach(function(v){
      if(v[0]==null||v[0]===''||v[1]===''||v[1]==null)return;
      rows.push({id:String(v[0]),tanggal:serialToStr(v[1]),ket:String(v[2]==null?'':v[2]),jenis:String(v[3]==null?'':v[3]),jumlah:Number(v[4])||0});
    });
    return call('GET','/values/Kategori!A2:A').then(function(k){
      var kat=((k.values||[]).map(function(x){return String(x[0])}).filter(String));
      return {rows:rows,kategori:kat.length?kat:KAT};
    },function(){return {rows:rows,kategori:KAT}});
  });
};
API.importSeed=function(txt){
  var rows=parseSeed(txt);if(!rows.length)return Promise.reject(new Error('File tidak berisi data yang dikenali'));
  return setup().then(function(){return call('GET','/values/Data!A:A')}).then(function(r){
    if((r.values||[]).length>1)throw new Error('Tab Data sudah berisi data, impor dibatalkan');
    return call('PUT','/values/Data!A2:E'+(rows.length+1)+'?valueInputOption=USER_ENTERED',{values:rows});
  }).then(function(){return rows.length});
};
API.apiSave=function(t){
  t=clean(t);
  return findRow(t.id).then(function(row){
    var q='?valueInputOption=USER_ENTERED';
    if(row)return call('PUT','/values/Data!A'+row+':E'+row+q,{values:[rowVals(t)]});
    return call('POST','/values/Data!A:E:append'+q+'&insertDataOption=INSERT_ROWS',{values:[rowVals(t)]});
  }).then(function(){return {ok:true}});
};
API.apiDelete=function(id){
  return findRow(id).then(function(row){
    if(!row)return {ok:true};
    return dataSheetId().then(function(s){
      return call('POST',':batchUpdate',{requests:[{deleteDimension:{range:{sheetId:s,dimension:'ROWS',startIndex:row-1,endIndex:row}}}]});
    });
  }).then(function(){return {ok:true}});
};
window.MT_API=API;
})();
