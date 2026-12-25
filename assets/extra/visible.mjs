export function firstVisibleIndex(book){
  const index=book.SheetNames.findIndex((_,i)=>!book.Workbook?.Sheets?.[i]?.Hidden);
  if(index<0)throw Error('لا توجد ورقة ظاهرة لقراءة بياناتها.');
  return index;
}

export function visibleRows(XLSX,sheet,{s,e},omitEmpty=false){
    const data = [];
    for(let r=s.r;r<=e.r;r++){
      if(sheet['!rows']?.[r]?.hidden) continue;
      const row=[];
      for(let c=s.c;c<=e.c;c++){
        if(sheet['!cols']?.[c]?.hidden) continue;
        const cell=sheet[XLSX.utils.encode_cell({r,c})];
        row.push(cell ? XLSX.utils.format_cell(cell) : '');
      }
      if(!omitEmpty || row.some(value=>value!==''))data.push(row);
    }
    return data;
}

// SheetJS otherwise falls back to parsing arbitrary text as a one-column sheet.
export function readExcel(XLSX,bytes,allowLegacy=false){
  const header = new Uint8Array(bytes).subarray(0,8);
  const starts = signature => signature.every((value,i)=>header[i]===value);
  const modern = starts([0x50,0x4b,3,4]);
  const legacy = starts([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]) ||
    (header[0]===9 && [0,2,4,8].includes(header[1]));
  if(!modern && !(allowLegacy && legacy))
    throw Error('الملف فارغ أو ليس مصنف Excel صالحًا. افتح الملف الأصلي وأعد حفظه بصيغة XLSX.');
  const book=XLSX.read(bytes,{type:'array',cellStyles:true,cellNF:true});
  if(!book.SheetNames.length)throw Error('لا توجد أوراق في المصنف.');
  return book;
}

export function cellCount({s,e}){
  if(![s.r,s.c,e.r,e.c].every(n=>Number.isSafeInteger(n)&&n>=0) || e.r<s.r || e.c<s.c)
    throw Error('نطاق الخلايا غير صالح.');
  return (e.r-s.r+1)*(e.c-s.c+1);
}

export function checkExcelOutput(rows){
  if(rows.length>1048576)throw Error('تجاوز الناتج 1048576 صفًا. قسّم الجدول قبل التصدير.');
  for(const [i,row] of rows.entries()){
    if(row.length>16384)throw Error('يتجاوز الجدول 16384 عمودًا. راجع الفاصل أو قسّم الجدول.');
    const col=row.findIndex(value=>typeof value==='string' && value.length>32767);
    if(col!==-1)throw Error('نص الخلية في الصف '+(i+1)+' والعمود '+(col+1)+' يتجاوز 32767 حرفًا. قسّمه قبل التصدير إلى Excel.');
  }
}
