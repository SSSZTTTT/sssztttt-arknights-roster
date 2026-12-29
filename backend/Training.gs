/** 育成保存の共通処理。公開RPCから直接呼べない末尾 _ の関数。 */
function webSaveTraining_(payload) {
  if(!payload||typeof payload.name!=='string'||typeof payload.version!=='string')throw Error('保存要求が不正です。');
  var lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw Error('別の保存処理が進行中です。少し待ってください。');
  try{
    var settings=PropertiesService.getScriptProperties().getProperties();
    var ss=webSpreadsheet_(settings),record=webFindOperator_(ss,Ark.name(payload.name),settings),op=webOperator_(record.values,record.headers,true);
    if(op.version!==payload.version)throw Error('この記録は別の画面で変更されています。編集を閉じて一覧を更新してから、もう一度入力してください。');
    var values=Ark.validate(payload.values,op.rarity),changes=[];
    // 保存直前にも行と版を確認する（シートを直接並べ替えた場合など）。
    var current=record.sheet.getRange(record.row,1,1,record.headers.length).getValues()[0];
    var currentOperator=webOperator_(current,record.headers,true);
    if(currentOperator.version!==op.version)throw Error('保存前に行が変更されました。一覧を更新してください。');
    Ark.fields.forEach(k=>{var col=record.headers.indexOf(Ark.columns[k]);if(record.values[col]!==values[k])changes.push({col:col,value:values[k]});});
    if(!changes.length)return currentOperator;
    var formulas=record.sheet.getRange(record.row,1,1,record.headers.length).getFormulas()[0];
    if(changes.some(c=>formulas[c.col]))throw Error('編集対象に数式があります。シートを確認してください。');
    const saved=webWriteChanges_(record,changes,settings);
    if(Ark.name(saved[record.headers.indexOf('オペレーター名')])!==op.name)
      throw Error('保存中に行の位置が変更されました。シートを確認してください。');
    if(changes.some(change=>(saved[change.col]??'')!==change.value))
      throw Error('保存結果を確認できませんでした。一覧を更新してください。');
    return webOperator_(saved,record.headers,true);
  }finally{lock.releaseLock();}
}

// 変更セルだけをRAWでまとめて更新する。通信エラー時に再送せず、再読込で結果を確認する。
function webWriteChanges_(record,changes,settings){
  const {sheet,row,headers}=record;
  const api=typeof Sheets!=='undefined'&&Sheets.Spreadsheets&&Sheets.Spreadsheets.Values;
  const batch=String(settings.ROSTER_READ_MODE||'auto').trim().toLowerCase()!=='legacy'
    &&api&&typeof api.batchUpdate==='function'&&typeof api.get==='function';
  changes.sort((a,b)=>a.col-b.col);
  const groups=[];
  for(const change of changes){
    const last=groups[groups.length-1];
    if(last&&last.start+last.values.length===change.col)last.values.push(change.value);
    else groups.push({start:change.col,values:[change.value]});
  }
  try{
    if(batch){
      const id=settings.SPREADSHEET_ID.trim();
      const prefix="'"+sheet.getName()+"'!";
      const data=groups.map(group=>({
        range:prefix+sheet.getRange(row,group.start+1,1,group.values.length).getA1Notation(),
        values:[group.values]
      }));
      api.batchUpdate({valueInputOption:'RAW',data},id);
      const result=api.get(id,prefix+row+':'+row,{
        valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'
      });
      if(!result.values||!result.values[0])throw Error('Missing row');
      return headers.map((_,index)=>result.values[0][index]??'');
    }
    for(const group of groups)sheet.getRange(row,group.start+1,1,group.values.length).setValues([group.values]);
    SpreadsheetApp.flush();
    return sheet.getRange(row,1,1,headers.length).getValues()[0];
  }catch(error){
    throw Error('保存結果を確認できませんでした。一覧を更新してから記録を確認してください。');
  }
}
