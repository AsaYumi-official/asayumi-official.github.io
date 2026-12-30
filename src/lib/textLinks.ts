export type TextPart={text:string;href?:string};
const isUrl=(value:string)=>{try{new URL(value);return true;}catch{return false;}};
// 本文中のURLをリンクにする。直後の「）」「。」などはリンクに含めない。
export function linkParts(value:string):TextPart[]{
 const parts:TextPart[]=[];let last=0;
 for(const match of value.matchAll(/https?:\/\/[^\s<>（）「」『』【】、。，．！？]+/g)){
  const url=match[0].replace(/[.,!?;:)}\]]+$/,'');
  if(!isUrl(url))continue;
  const start=match.index??0;
  if(start>last)parts.push({text:value.slice(last,start)});
  parts.push({text:url,href:url});last=start+url.length;
 }
 if(last<value.length)parts.push({text:value.slice(last)});
 return parts;
}
