// Keep the multiline input as the canonical value for calculations and paste.
const layouts={
 baggage:['حقيبة','الحقيبة','الوزن بالكيلو','الحد المسموح'],
 'project-cost':['مرحلة','المرحلة','الساعات'],
 milestones:['دفعة','المرحلة','النسبة ٪'],
 'client-offers':['عرض','المشروع','الأجر','المصاريف','نسبة العمولة ٪','الساعات'],
 guests:['دعوة','الاسم','عدد الأشخاص',['حالة الرد','مؤكد','بانتظار الرد','اعتذر']],
 'event-cost':['بند','البند','التكلفة'],
 agenda:['فقرة','الفقرة','الدقائق'],
 'floor-area':['غرفة','الغرفة','الطول (م)','العرض (م)'],
 transport:['وسيلة','الوسيلة','التكلفة','المدة بالدقائق'],
 recipe:['مكوّن','المكوّن ووحدته','الكمية'],
 bill:['شخص','الاسم','المبلغ'],
 trip:['مسافر','الاسم','المبلغ المدفوع'],
 prices:['منتج','المنتج','السعر','الكمية'],
 shopping:['صنف','الصنف','سعر الوحدة','العدد'],
 offers:['عرض','العرض','السعر','الخصم ٪','الشحن'],
 budget:['مصروف','البند','التكلفة'],
 subs:['اشتراك','الخدمة','المبلغ',['الدورية','شهري','سنوي']],
 quote:['بند','الصنف','الكمية','سعر الوحدة'],
 gpa:['مقرر','المقرر','النقاط','الساعات'],
 jobs:['وظيفة','الوظيفة','الراتب','البدلات','النقل','الساعات'],
 priority:['مهمة','المهمة',['الأهمية','مهمة','عادية'],['الموعد','عاجلة','لاحقة']]
}
export function entries(key,inputs,onEdit){
 if(!Object.hasOwn(layouts,key))return ()=>{}
 const [noun,...columns]=layouts[key]
 const source=inputs.find(el=>el.tagName==='TEXTAREA')
 const label=source.parentElement
 const min=['bill','trip','prices','offers','jobs','transport','client-offers'].includes(key)?2:1
 const root=document.createElement('div')
 root.className='entries'
 label.before(root)
 const create=(tag,parent,text='')=>{
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
 }
 const toggle=create('button',root,'الصق قائمة')
 const table=create('div',root)
 const add=create('button',root,'+ أضف '+noun+(noun.endsWith('ة')?'':'ًا'))
 toggle.type=add.type='button'
 const report=create('p',root)
 report.setAttribute('role','status')
 source.placeholder='الصق صفوفًا من Excel أو اكتب القيم بفواصل'
 function sync(){
  source.value=Array.from(table.children,row=>Array.from(row.querySelectorAll('input,select'),el=>el.value.trim()).join('، ')).join('\n')
  onEdit()
 }
 function refresh(){
  const count=table.childElementCount
  add.hidden=key==='jobs'||count>=100
  Array.from(table.children).forEach((row,i)=>{
   row.querySelector('legend').textContent=noun+' '+(i+1)
   const remove=row.querySelector('button')
   remove.disabled=count<=min
   remove.setAttribute('aria-label','احذف ال'+noun+' '+(i+1))
  })
 }
 function insert(values=[]){
  const row=create('fieldset',table)
  create('legend',row)
  columns.forEach((col,i)=>{
   const options=Array.isArray(col)
   const cell=create('label',row,options?col[0]:col)
   const field=create(options?'select':'input',cell)
   if(options)for(const value of col.slice(1))field.add(new Option(value,value))
   else{
    field.pattern='[^،,]+'
    field.title=i?'اكتب الرقم دون فاصلة الآلاف، مثل 1250.50':'اكتب الاسم دون فاصلة.'
    if(i)field.inputMode='decimal'
   }
   field.required=true
   if(values[i]!=null)field.value=values[i]
  })
  const remove=create('button',row,'احذف')
  remove.type='button'
  remove.onclick=()=>{
   const target=row.nextElementSibling||row.previousElementSibling
   row.remove();refresh();sync();target?.querySelector('input').focus()
  }
  return row
 }
 function display(raw){
  label.hidden=raw===false
  source.disabled=!raw
  table.hidden=add.hidden=raw
  table.replaceChildren()
  toggle.textContent=raw?'عرض كحقول':'الصق قائمة'
  report.textContent=''
 }
 function load(){
  const rows=source.value.split(/\r?\n/).filter(x=>x.trim()).map(x=>x.split(/[,،\t]/).map(v=>v.trim()))
  if(key==='jobs'&&rows.length>2){display(true);report.textContent='أدخل وظيفتين فقط.';return}
  if(rows.length>100||rows.some(row=>row.length!==columns.length||columns.some((col,i)=>Array.isArray(col)&&!col.slice(1).includes(row[i])))){
   display(true)
   report.textContent=rows.length>100?'القائمة أكثر من 100 بند. عدّلها هنا نصًا.':'في أحد الأسطر قيمة ناقصة أو فاصلة زائدة. صحّحه ثم اضغط «عرض كحقول».'
   return
  }
  display(false)
  while(rows.length<min)rows.push([])
  rows.forEach(insert)
  refresh()
 }
 toggle.onclick=()=>{
  if(label.hidden){
   sync();display(true);source.focus();source.select()
  }else{
   load()
   if(label.hidden){sync();table.querySelector('input').focus()}
  }
 }
 add.onclick=()=>{
  const row=insert()
  refresh();sync();row.querySelector('input').focus()
 }
 table.oninput=sync
 load()
 return load
}
