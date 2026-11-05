import {createArtwork} from './artwork.js';
import {readVariant,saveVariant} from './variants.js';
const groups=[['Storage walls',['B1','B2'],'wide'],['Outer wings',['A4','A3'],'wide'],['Screen surrounds',['A1','A5','A2'],''],['Upper identity',['C1','C2'],'wide'],['Counter sides and top',['H1','H2','CT'],''],['Hanging banner · full circumference',['G'],'banner'],['Curves and ceilings',['D1','D2','E1','E2','F1','F2'],''],['Door and surround',['I','J','K1','K2'],''],['Display content',['TV1','TV2','TV3'],'screens']];
const selector=document.getElementById('artwork-variant'),status=document.getElementById('load');
let currentVariant=readVariant();selector.value=currentVariant;
async function renderGallery(variant,{persist=true}={}){
  selector.disabled=true;status.hidden=false;status.textContent='Preparing Variant '+variant+' artwork…';
  try{
  const arts=await createArtwork({variant}),gallery=document.createDocumentFragment();
  for(const [title,ids,cls] of groups){
    const section=document.createElement('section');section.className='group '+cls;const h=document.createElement('h2');h.textContent=title;section.append(h);
    const cards=document.createElement('div');cards.className='cards';section.append(cards);
    for(const id of ids){const a=arts.get(id),card=document.createElement('article');card.className='card';const image=document.createElement('div');image.className='art';image.append(a.canvas);a.canvas.setAttribute('role','img');a.canvas.setAttribute('aria-label',id+' '+a.description);card.append(image);
      const d=document.createElement('div');d.className='details';const label=document.createElement('h3');label.textContent=id;d.append(label);const button=document.createElement('button');button.textContent='Download PNG';button.setAttribute('aria-label','Download '+id+' PNG');button.onclick=()=>{const link=document.createElement('a');link.download='Mercor-NeurIPS-Variant-'+variant+'-'+id+'-CONCEPT.png';link.href=a.canvas.toDataURL('image/png');link.click();};d.append(button);card.append(d);
      const size=document.createElement('div');size.className='size';size.textContent=id.startsWith('TV')?'1920 × 1080 px':id==='G'?'15,708 × 1,000 mm · full circumference':a.width.toLocaleString()+' × '+a.height.toLocaleString()+' mm';card.append(size);const caption=document.createElement('div');caption.className='caption';caption.textContent=a.description;card.append(caption);cards.append(card);
    }gallery.append(section);
  }
  document.getElementById('gallery').replaceChildren(gallery);
  document.getElementById('booth-link').href='/?variant='+variant;
  document.getElementById('design-source').href='https://www.figma.com/design/AaTcQv1cJxejKOGVAzpkx7/Manan--Mercor-?node-id='+(variant==='B'?'5495-8981':'5495-5194');
  currentVariant=variant;document.documentElement.dataset.variant=variant;
  if(persist)saveVariant(variant);status.hidden=true;
  }catch(error){selector.value=currentVariant;status.textContent=error.message;}
  finally{selector.disabled=false;}
}
selector.addEventListener('change',()=>renderGallery(selector.value));
renderGallery(currentVariant,{persist:false});
