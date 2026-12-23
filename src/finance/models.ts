export function median(values:number[]){
  if(!values.length)return 0;
  const sorted=values.slice().sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
}
export function mad(values:number[]){
  const center=median(values);
  return median(values.map(value=>Math.abs(value-center)));
}
export function ewma(values:number[],alpha=0.35){
  return values.length?values.slice(1).reduce((previous,value)=>alpha*value+(1-alpha)*previous,values[0]):null;
}
export function linearRegression(values:number[]){
  if(values.length<2)return null;
  const meanX=(values.length-1)/2,meanY=values.reduce((a,b)=>a+b,0)/values.length;
  let numerator=0,denominator=0;
  values.forEach((value,index)=>{numerator+=(index-meanX)*(value-meanY);denominator+=(index-meanX)**2;});
  const slope=numerator/denominator;
  return {slope,intercept:meanY-slope*meanX};
}
const stopwords=new Set(["yang","di","ke","dari","saya","aku","gue","gw","ku","ini","itu","dong","ya","mengenai","untuk","tolong","apa","berapa","kah","apakah","ada","bisa"]);
export function tokenize(text:string){
  return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter(t=>t&&!stopwords.has(t));
}
export interface TrainingExample{question:string;intent:string}
export function classify(question:string,examples:TrainingExample[]){
  const vocabulary=new Set<string>();
  const classes=new Map<string,{documents:number;words:Map<string,number>;count:number}>();
  for(const example of examples){
    const cls=classes.get(example.intent)??{documents:0,words:new Map<string,number>(),count:0};
    cls.documents++;
    for(const word of tokenize(example.question)){vocabulary.add(word);cls.words.set(word,(cls.words.get(word)??0)+1);cls.count++;}
    classes.set(example.intent,cls);
  }
  const tokens=tokenize(question).filter(t=>vocabulary.has(t));
  if(!tokens.length||!classes.size)return {intent:null,confidence:0};
  const scores=[...classes].map(([intent,cls])=>({intent,log:Math.log(cls.documents/examples.length)+tokens.reduce((sum,word)=>sum+Math.log(((cls.words.get(word)??0)+1)/(cls.count+vocabulary.size)),0)})).sort((a,b)=>b.log-a.log);
  const highest=scores[0].log;
  const confidence=1/scores.reduce((sum,item)=>sum+Math.exp(item.log-highest),0);
  return {intent:confidence>=0.28&&(!scores[1]||highest-scores[1].log>=0.2)?scores[0].intent:null,confidence};
}
