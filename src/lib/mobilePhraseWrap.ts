// Japanese phrase wrapping on every screen width, including newly rendered CMS data.
import type { Parser } from 'budoux';
const protectedTerms=[
 '― ふたりだけの','アンサンブル ―','-ふたりだけの','アンサンブル-」','ふたりだけの','アンサンブル','での公演','声と打楽器のための','食べられるオペラ','企業ソングのレコーディング','企業ソング','歌入り劇伴歌唱','劇伴レコーディング','リサイタル企画・出演','コンサート','ワークショップ','レコーディング','メンバーシップ','東京藝術大学','ドレミ','お子様向けに','お問い合わせ','メンデルスゾーン','バリトンソロ','ミュージカル','ショート動画','動画・配信','アニメ・映画など','歌詞でうたって','ドレミでうたう','声楽家夫婦デュオ',
 '対象年齢や','対象年齢','会場に合わせて','合わせた','合わせて','演奏プログラムを','声楽を軸にした'
].sort((a,b)=>b.length-a.length);
// Use one parser and one set of typographic constraints on every browser.
// Remove boundaries inside protected ranges rather than splitting the parser input.
const terms=[...protectedTerms,'詳しく追いかけたい','追いかけたい','リサイタルなど','場の雰囲気に合わせた','ひととき','丸の内仲通り','丸の内二重橋ビル','丸の内','幅広い世代','あしたの歌','コンサートサロン','決まり次第','芸能企画団体うたがすき','うたがすき','その他'];
const protectedPatterns=[
 new RegExp(terms.sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu'),
 /[\p{Script=Katakana}ー]+/gu,
 /(?:(?:受付|集合|開場|開演|開始|食事|休憩|終演|終了)[ 　]?)?(?:[（(]?[0-9０-９]{1,2}[:：][0-9０-９]{2}(?:開場|開演|開始|食事|休憩|終演|終了)?(?:[（(][^()（）\r\n]+[）)]|[\p{Script=Han}]{1,4}[）)])?)/gu,
 /(?:[A-Za-zＡ-Ｚａ-ｚ0-9０-９]+席|一般|学生|大人|子ども|小人|[\p{Script=Han}]{1,8}(?:席|券|料金))[ \t　：:]*[¥￥]?[0-9０-９][0-9０-９,，]*(?:円)?[、，,]?/gu,
 /[「『《〈【（(][^\r\n」』》〉】）)]{1,18}[」』》〉】）)]/gu,
 /[\p{Script=Han}]+(?:市|区|町|村|通り|ビル)/gu,
 /(?:など|ひととき|幅広い)/gu,
 /[A-Za-z][A-Za-z0-9'’&.@_-]*/gu
];
const TIME_PATTERN=2,PRICE_PATTERN=3;
const forbiddenStart=/^[、。，．！？!?）)」』】］\]〉》〕：；・,]/u;
const forbiddenEnd=/[（(「『【［\[〈《〔]$/u;
const jp=/[ぁ-んァ-ヶ一-龯]/;
const scope='main :is(h1,h2,h3,h4,p,li,dt,dd,label,legend,.last strong),footer :is(p,li)';
const processed=new WeakMap<Text,string>();
// 文節がこの文字数までなら途中では分けず、1つのまとまりのまま次の行へ送る。
const MAX_WHOLE_UNIT=12;
const hiraganaStart=/^[ぁ-ん]/u;
// 文末や空白の前に付く絵文字は、直前の言葉から離さない。
const trailingEmoji=/^[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]+(?:$|[\s、。，．！？!?）)」』])/u;
export function phraseUnits(value:string,parser:Parser){
 const parsed=parser.parse(value);if(parsed.join('')!==value)return [value];
 const matches=protectedPatterns.map(pattern=>Array.from(value.matchAll(pattern),m=>[m.index!,m.index!+m[0].length]));
 const ranges=matches.flat();
 const allowed=(offset:number)=>offset>0&&offset<value.length
  // Punctuation belongs with the preceding word, opening brackets with the following word.
  &&!ranges.some(([a,b])=>a<offset&&offset<b)&&!forbiddenStart.test(value.slice(offset))&&!/^(?:など|[ 	　])/.test(value.slice(offset))&&!forbiddenEnd.test(value.slice(0,offset))&&!trailingEmoji.test(value.slice(offset));
 const strong=new Set<number>();let offset=0;
 for(const part of parsed){offset+=part.length;strong.add(offset);}
 // The model sometimes treats an entire address or all times as one phrase.
 // Permit breaks around times and prices, at spaces and after separating punctuation.
 for(const [a,b] of [...matches[TIME_PATTERN],...matches[PRICE_PATTERN]]){strong.add(a);strong.add(b);}
 for(const match of value.matchAll(/[ 	　]+|[・／]/gu))strong.add(match.index!+match[0].length);
 // Other term boundaries only divide a phrase that is too long to stay whole,
 // and never leave a particle or suffix at the start of a line.
 const weak=[...new Set(ranges.flat())].filter(o=>allowed(o)&&!hiraganaStart.test(value.slice(o))).sort((a,b)=>a-b);
 const cuts=[0,...[...strong].filter(allowed).sort((a,b)=>a-b),value.length];
 const units:string[]=[];
 for(let i=1;i<cuts.length;i++){let start=cuts[i-1];const end=cuts[i];
  if(end-start>MAX_WHOLE_UNIT)for(const o of weak)if(o>start&&o<end){units.push(value.slice(start,o));start=o;}
  units.push(value.slice(start,end));
 }
 return units.filter(Boolean);
}
function process(node:Text,parser:Parser){
 if(processed.get(node)===node.data||!node.parentElement||node.parentElement.closest('script,style,textarea,select,option,a[href^="mailto:"],.btn,summary,.tag,.lg0,.jp-keep-phrase')||!node.parentElement.closest(scope)||!jp.test(node.data))return;
 processed.set(node,node.data);
 const value=node.data,fragment=document.createDocumentFragment();
 const units=value.split(/(\r?\n)/).flatMap(p=>/^[\r\n]+$/.test(p)?[p]:phraseUnits(p,parser));
 if(units.length===1&&units[0]===value&&!value.trim())return;
 let hasUnit=false;
 units.forEach(p=>{if(!p)return;if(/^[\r\n]+$/.test(p)){const n=document.createTextNode(p);processed.set(n,p);fragment.append(n);hasUnit=false;return;}if(hasUnit)fragment.append(document.createElement('wbr'));const span=document.createElement('span');span.className='jp-keep-phrase';span.textContent=p;fragment.append(span);hasUnit=true;});
 node.replaceWith(fragment);
}
export async function installMobilePhraseWrap(){
 const parser=await import("./phraseModel").then(m=>m.makeJapanesePhraseParser()).catch(()=>null);
 if(!parser)return;
 document.documentElement.classList.add('jp-fallback-phrase');
 const scan=(root:Node)=>{if(root.nodeType===Node.TEXT_NODE){process(root as Text,parser);return;}
  if(root.nodeType!==Node.ELEMENT_NODE&&root.nodeType!==Node.DOCUMENT_NODE&&root.nodeType!==Node.DOCUMENT_FRAGMENT_NODE)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes:Text[]=[];while(walker.nextNode())nodes.push(walker.currentNode as Text);nodes.forEach(node=>process(node,parser));};
 scan(document.body);
 const observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')scan(r.target);else for(const n of r.addedNodes)scan(n);}});
 observer.observe(document.body,{childList:true,subtree:true,characterData:true});
}
