// العدد مع معدوده بصيغته الصحيحة: يوم واحد، يومان، 5 أيام، 15 يومًا، 100 يوم.
// المفرد، المفرد مع «واحد»، المثنى، المثنى بعد «بعد» و«نحو»، الجمع، المفرد المنصوب
const forms={
 يوم:['يوم واحد','يومان','يومين','أيام','يومًا'],
 شهر:['شهر واحد','شهران','شهرين','أشهر','شهرًا'],
 سنة:['سنة واحدة','سنتان','سنتين','سنوات','سنة'],
 ساعة:['ساعة واحدة','ساعتان','ساعتين','ساعات','ساعة'],
 دقيقة:['دقيقة واحدة','دقيقتان','دقيقتين','دقائق','دقيقة'],
 ثانية:['ثانية واحدة','ثانيتان','ثانيتين','ثوانٍ','ثانية'],
 وحدة:['وحدة واحدة','وحدتان','وحدتين','وحدات','وحدة'],
 قطعة:['قطعة واحدة','قطعتان','قطعتين','قطع','قطعة'],
 شخص:['شخص واحد','شخصان','شخصين','أشخاص','شخصًا']
}
export function counted(n,noun,after=false){
 const [one,two,twoAfter,many,single]=forms[noun],value=Math.round(n*100)/100
 if(value===1)return one
 if(value===2)return after?twoAfter:two
 const rest=value%100
 return value.toLocaleString('en-US',{maximumFractionDigits:2})+' '+(!Number.isInteger(value)?noun:rest>=3&&rest<=10?many:rest>=11?single:noun)
}
// يجمع الأجزاء ويترك ما قيمته صفر: «3 سنوات و5 أيام».
export function countedParts(parts){
 const shown=parts.filter(([n])=>n)
 return (shown.length?shown:parts.slice(-1)).map(([n,noun])=>counted(n,noun)).join(' و')
}
